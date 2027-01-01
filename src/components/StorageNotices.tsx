import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Notice } from '../ui';

/** Instead of the app, as long as the saved data cannot be read: nothing can be saved over it. */
export function UnreadDataScreen({ retried, onRetry }: { retried: boolean; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <main
      role="alert"
      className="pt-safe pb-safe app-width flex min-h-dvh flex-col justify-center gap-4 px-4 text-text"
    >
      <h1 className="font-display text-title font-black">{t('storage.unreadTitle')}</h1>
      <p className="text-base leading-relaxed">{retried ? t('storage.stillUnread') : t('storage.unread')}</p>
      <Button kind="main" onClick={onRetry}>
        {t('storage.tryAgain')}
      </Button>
    </main>
  );
}

export function DamagedDataNotice({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="mb-4">
      <Notice kind="danger" title={t('storage.damagedTitle')} action={<Button onClick={onClose}>{t('storage.gotIt')}</Button>}>
        {t('storage.damaged')}
      </Notice>
    </div>
  );
}

/** The app goes on with the old storage. */
export function NotMovedNotice({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Notice kind="danger" title={t('storage.notMovedTitle')} action={<Button onClick={onClose}>{t('storage.gotIt')}</Button>}>
      {t('storage.notMoved')}
    </Notice>
  );
}

/** Opening takes a moment. Only when it takes longer, there is a text. */
export function OpeningScreen() {
  const { t } = useTranslation();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), 800);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <main role="status" className="app-width flex min-h-dvh flex-col justify-center px-4 text-center text-base text-muted">
      {slow && t('storage.opening')}
    </main>
  );
}

/** Stays until a save works. */
export function SaveFailedNotice({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  const [retried, setRetried] = useState(false);
  return (
    <Notice
      kind="danger"
      title={retried ? t('storage.stillFailedTitle') : t('storage.failedTitle')}
      action={
        <Button
          onClick={() => {
            setRetried(true);
            onRetry();
          }}
        >
          {t('storage.tryAgain')}
        </Button>
      }
    >
      {t('storage.failed')}
    </Notice>
  );
}
