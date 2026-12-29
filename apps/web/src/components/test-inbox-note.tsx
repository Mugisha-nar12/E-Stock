import { useTranslation } from 'react-i18next';

const TEST_INBOX_URL = 'http://localhost:8025';

/** Says where emails go on a developer's computer. Show it only when `import.meta.env.DEV` is true. */
export function TestInboxNote() {
  const { t } = useTranslation();
  return (
    <p>
      {t('testInbox.text')}{' '}
      <a
        href={TEST_INBOX_URL}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-primary-strong underline underline-offset-4 hover:text-primary"
      >
        {t('testInbox.open')}
      </a>
    </p>
  );
}
