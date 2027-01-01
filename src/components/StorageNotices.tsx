import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Notice } from '../ui';

/** Instead of the app, as long as the saved data cannot be read: nothing can be saved over it. */
export function UnreadDataScreen({ retried, onRetry }: { retried: boolean; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <main
      role="alert"
      className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-6"
    >
      <h1 className="font-display text-3xl font-black leading-none">{t('storage.unreadTitle')}</h1>
      <p className="text-sm leading-relaxed">
        {retried
          ? t('storage.stillUnread')
          : t('storage.unread')}
      </p>
      <button
        onClick={onRetry}
        className="min-h-[48px] w-full rounded-xl bg-signal-fill px-4 text-sm font-bold text-on-fill transition-colors active:scale-[0.98]"
      >
        {t('storage.tryAgain')}
      </button>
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
