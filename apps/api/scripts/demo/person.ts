import { setTimeout as wait } from 'node:timers/promises';
import type { NewAccount } from '@e-stock/contracts';
import { z } from 'zod';

/** A mistake that the person can fix. It is shown without a stack trace. */
export class Problem extends Error {}

export interface Addresses {
  api: string;
  web: string;
  inbox: string;
}

const searchSchema = z.object({ messages: z.array(z.object({ ID: z.string() })) });
const messageSchema = z.object({ Text: z.string() });
const problemSchema = z.object({ error: z.object({ message: z.string() }) });

async function open(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new Problem(
      `${new URL(url).origin} does not answer. Start the app with "pnpm dev" in another window, and try again.`,
    );
  }
}

/** Someone who uses the app like in a browser, so the demo follows every rule of the app. */
export class Person {
  readonly email: string;
  private readonly fullName: string;
  private readonly password: string;
  private readonly addresses: Addresses;
  private cookie = '';

  constructor(
    { email, fullName }: { email: string; fullName: string },
    password: string,
    addresses: Addresses,
  ) {
    this.email = email;
    this.fullName = fullName;
    this.password = password;
    this.addresses = addresses;
  }

  private get account(): NewAccount {
    return { fullName: this.fullName, password: this.password };
  }

  private async send(method: string, path: string, body?: object): Promise<Response> {
    const response = await open(`${this.addresses.api}/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Origin: this.addresses.web,
        Cookie: this.cookie,
      },
      ...(body && { body: JSON.stringify(body) }),
    });
    const [cookie] = response.headers.getSetCookie();
    if (cookie) {
      this.cookie = cookie.split(';')[0] ?? '';
    }
    return response;
  }

  /** Sends a request that must succeed. */
  async request(method: string, path: string, body?: object): Promise<unknown> {
    const response = await this.send(method, path, body);
    const text = await response.text();
    if (!response.ok) {
      const problem = problemSchema.safeParse(text.startsWith('{') ? JSON.parse(text) : null);
      const reason = problem.data?.error.message ?? `status ${response.status}`;
      throw new Problem(`${method} ${path} was refused for ${this.email}: ${reason}`);
    }
    return text ? JSON.parse(text) : undefined;
  }

  async post<Schema extends z.ZodType>(
    path: string,
    body: object,
    schema: Schema,
  ): Promise<z.output<Schema>> {
    return schema.parse(await this.request('POST', path, body));
  }

  /** Answers false when this person has no account with the demo password. */
  private async signIn(): Promise<boolean> {
    const { email, password } = this;
    const response = await this.send('POST', '/auth/sign-in', { email, password });
    if (!response.ok && response.status !== 401) {
      throw new Problem(`Signing in as ${email} failed with status ${response.status}.`);
    }
    return response.ok;
  }

  async signInOrSignUp(): Promise<void> {
    if (await this.signIn()) {
      return;
    }
    const token = await this.linkFrom(() =>
      this.request('POST', '/auth/sign-up', { email: this.email }),
    );
    await this.request('POST', '/auth/sign-up/complete', { ...this.account, token });
  }

  /** Joins a company with the link that the invitation sends. */
  async join(invite: () => Promise<unknown>): Promise<void> {
    const token = await this.linkFrom(invite);
    if (await this.signIn()) {
      await this.request('POST', '/invitation-links/accept', { token });
    } else {
      await this.request('POST', '/invitation-links/accept-as-new-user', {
        ...this.account,
        token,
      });
    }
  }

  /** Does something that sends an email to this person, and takes the secret value of its link. */
  private async linkFrom(action: () => Promise<unknown>): Promise<string> {
    const previous = await this.newestMessage();
    await action();
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const newest = await this.newestMessage();
      if (newest && newest !== previous) {
        const response = await open(`${this.addresses.inbox}/api/v1/message/${newest}`);
        const { Text } = messageSchema.parse(await response.json());
        const token = /#token=(\S+)/.exec(Text)?.[1];
        if (token) {
          return token;
        }
        throw new Problem(
          `The email to ${this.email} has no link. Does this account exist with another password?`,
        );
      }
      await wait(200);
    }
    throw new Problem(`No email for ${this.email} arrived in the test inbox.`);
  }

  private async newestMessage(): Promise<string | undefined> {
    const query = new URLSearchParams({ query: `to:"${this.email}"`, limit: '1' });
    const response = await open(`${this.addresses.inbox}/api/v1/search?${query.toString()}`);
    return searchSchema.parse(await response.json()).messages[0]?.ID;
  }
}
