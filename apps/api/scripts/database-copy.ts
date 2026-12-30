/**
 * Saves the database of compose.yaml to a file, and restores such a file.
 * A restore always goes into a new database, so it can never damage the one in use.
 *
 *   pnpm db:backup
 *   pnpm db:restore backups/<file>            tests the file
 *   pnpm db:restore backups/<file> --replace  also puts it in use, and keeps the old database
 */
import { spawnSync, type StdioOptions } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, renameSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const REPOSITORY_ROOT = resolve(import.meta.dirname, '../../..');
const BACKUP_FOLDER = join(REPOSITORY_ROOT, 'backups');

/** A mistake that the person can fix. It is shown without a stack trace. */
class Problem extends Error {}

/** Runs a program inside the database container, which has the right PostgreSQL version. */
function run(program: string[], stdio: StdioOptions = ['ignore', 'pipe', 'inherit']): string {
  const result = spawnSync('docker', ['compose', 'exec', '-T', 'database', ...program], {
    cwd: REPOSITORY_ROOT,
    stdio,
    encoding: 'utf8',
  });
  if (result.error || result.status !== 0) {
    throw new Problem(
      `"${program[0] ?? ''}" failed. If no reason is shown above, check that Docker is running and run "docker compose up -d --wait".`,
    );
  }
  // Without a pipe, there is no output to return.
  return ((result.stdout as string | null) ?? '').trim();
}

const readSetting = (name: string) => run(['printenv', name]);

function runSql(user: string, database: string, statements: string[]): string {
  const commands = statements.flatMap((statement) => ['-c', statement]);
  return run([
    ...['psql', '-U', user, '-d', database, '-v', 'ON_ERROR_STOP=1', '--no-psqlrc'],
    ...['--quiet', '--tuples-only', '--no-align'],
    ...commands,
  ]);
}

/** Such as 20261230_161500, in UTC. */
function timestamp(): string {
  return new Date().toISOString().slice(0, 19).replaceAll(/[-:]/g, '').replace('T', '_');
}

function useFile<T>(path: string, mode: 'r' | 'wx', action: (file: number) => T): T {
  const file = openSync(path, mode);
  try {
    return action(file);
  } finally {
    closeSync(file);
  }
}

function checkFileIsBackup(path: string): void {
  useFile(path, 'r', (file) => run(['pg_restore', '--list'], [file, 'ignore', 'inherit']));
}

function backUp(): void {
  const user = readSetting('POSTGRES_USER');
  const database = readSetting('POSTGRES_DB');
  mkdirSync(BACKUP_FOLDER, { recursive: true });
  const path = join(BACKUP_FOLDER, `e-stock-${timestamp()}.dump`);
  // The final name appears only when the file is complete.
  const unfinished = `${path}.unfinished`;
  useFile(unfinished, 'wx', (file) =>
    run(['pg_dump', '--format=custom', '-U', user, database], ['ignore', file, 'inherit']),
  );
  checkFileIsBackup(unfinished);
  renameSync(unfinished, path);

  const size = (statSync(path).size / 1024 / 1024).toFixed(1);
  console.log(`Saved ${relative(REPOSITORY_ROOT, path)} (${size} MB).`);
  console.log('Copy it to another place too, such as a USB drive. It contains all business data.');
}

/** Counts what came back, and adds up the stock ledger again to prove that nothing is missing. */
function checkRestored(user: string, database: string): void {
  const wrongBalances = runSql(user, database, [
    `SELECT count(*)
     FROM (SELECT location_id, product_id, sum(quantity_change) AS quantity
           FROM stock_movements GROUP BY location_id, product_id) ledger
     FULL JOIN stock_balances balance USING (location_id, product_id)
     WHERE COALESCE(ledger.quantity, 0) <> COALESCE(balance.quantity, 0)`,
  ]);
  if (wrongBalances !== '0') {
    throw new Problem(
      `${wrongBalances} stock quantities do not match their history in "${database}". It is not in use.`,
    );
  }
  const counts = runSql(user, database, [
    `SELECT (SELECT count(*) FROM companies) || ' companies, '
       || (SELECT count(*) FROM products) || ' products, '
       || (SELECT count(*) FROM purchases) || ' purchases, '
       || (SELECT count(*) FROM sales) || ' sales and '
       || (SELECT count(*) FROM stock_movements) || ' stock movements'`,
  ]);
  console.log(`The backup holds ${counts}. All stock quantities match their history.`);
}

function requireStoppedApp(user: string, database: string): void {
  const connections = runSql(user, 'postgres', [
    `SELECT count(*) FROM pg_stat_activity WHERE datname = '${database}'`,
  ]);
  if (connections !== '0') {
    throw new Problem('The app still uses the database. Stop the app, and run this again.');
  }
}

function putInUse(user: string, database: string, restored: string, time: string): void {
  const previous = `${database}_before_${time}`;
  runSql(user, 'postgres', [
    'BEGIN',
    `ALTER DATABASE "${database}" RENAME TO "${previous}"`,
    `ALTER DATABASE "${restored}" RENAME TO "${database}"`,
    'COMMIT',
  ]);
  console.log(`The backup is now in use. The old database is kept as "${previous}".`);
  console.log('Run "pnpm db:migrate" before you start the app, in case the backup is older.');
}

function restore(file: string, replace: boolean): void {
  const path = resolve(file);
  if (!existsSync(path)) {
    throw new Problem(`There is no file ${path}.`);
  }
  checkFileIsBackup(path);

  const user = readSetting('POSTGRES_USER');
  const database = readSetting('POSTGRES_DB');
  if (replace) {
    requireStoppedApp(user, database);
  }
  const time = timestamp();
  const restored = `${database}_restored_${time}`;
  runSql(user, 'postgres', [`CREATE DATABASE "${restored}"`]);
  useFile(path, 'r', (input) =>
    run(
      ['pg_restore', '-U', user, '-d', restored, '--no-owner', '--single-transaction'],
      [input, 'inherit', 'inherit'],
    ),
  );
  checkRestored(user, restored);

  if (replace) {
    putInUse(user, database, restored, time);
  } else {
    console.log(`It is restored as "${restored}". The app still uses "${database}".`);
    console.log(
      `To delete this test copy: docker compose exec database dropdb -U ${user} ${restored}`,
    );
  }
}

function main(): void {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { replace: { type: 'boolean', default: false } },
  });
  const [command, file] = positionals;
  if (command === 'backup') {
    backUp();
  } else if (command === 'restore' && file) {
    restore(file, values.replace);
  } else {
    throw new Problem('Use "pnpm db:backup" or "pnpm db:restore <file> [--replace]".');
  }
}

try {
  main();
} catch (error) {
  if (!(error instanceof Problem)) {
    throw error;
  }
  console.error(error.message);
  process.exitCode = 1;
}
