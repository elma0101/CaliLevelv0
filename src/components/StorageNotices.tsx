import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppState } from '../types';
import { BottomSheet, Button, Notice } from '../ui';
import { minimizeApp, useBackButton } from '../utils/native';
import { Message, useBackupFile } from './BackupSection';

interface UnreadDataScreenProps {
  retried: boolean;
  onRetry: () => void;
  /** False when it failed, and nothing was changed. */
  onStartAgain: (backup: AppState) => Promise<boolean>;
}

/** Instead of the app, as long as the saved data cannot be read: nothing can be saved over it. */
export function UnreadDataScreen({ retried, onRetry, onStartAgain }: UnreadDataScreenProps) {
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const { chosen, content, open, close, input } = useBackupFile(setMessage);
  useBackButton(minimizeApp);

  const startAgain = async (backup: AppState) => {
    close();
    setBusy(true);
    // When it works, this screen goes away.
    if (await onStartAgain(backup)) return;
    setMessage(t('storage.startAgainFailed'));
    setBusy(false);
  };

  return (
    <main className="pt-safe pb-safe app-width flex min-h-dvh flex-col justify-center gap-4 px-4 text-text">
      <div role="alert" className="space-y-4">
        <h1 className="font-display text-title font-black">{t('storage.unreadTitle')}</h1>
        <p className="text-base leading-relaxed">{retried ? t('storage.stillUnread') : t('storage.unread')}</p>
      </div>
      <Button kind="main" disabled={busy} onClick={onRetry}>
        {t('storage.tryAgain')}
      </Button>
      <Button disabled={busy} onClick={open}>
        {t('storage.startAgain')}
      </Button>
      {input}
      <Message>{message}</Message>

      {chosen && (
        <BottomSheet title={t('storage.startAgainTitle')} closeLabel={t('close')} onClose={close}>
          <p className="text-base font-semibold wrap-anywhere">{content}</p>
          <p className="mt-2 text-base">{t('storage.startAgainWhat')}</p>
          <p className="mt-2 text-base">{t('storage.startAgainKept')}</p>
          <div className="mt-5 grid gap-3">
            <Button kind="main" onClick={() => void startAgain(chosen)}>
              {t('storage.startAgainYes')}
            </Button>
            <Button onClick={close}>{t('cancel')}</Button>
          </div>
        </BottomSheet>
      )}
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
