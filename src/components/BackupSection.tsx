import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDay } from '../i18n/format';
import type { AppState } from '../types';
import { BottomSheet, Button, Card } from '../ui';
import { makeBackup, MAX_BACKUP_BYTES, parseBackup } from '../utils/backup';
import { localDate } from '../utils/date';
import { shareFile } from '../utils/shareFile';
import { notEmpty } from '../utils/workout';

export interface BackupActions {
  onExported: (date: string) => void;
  onImport: (backup: AppState) => void;
}

/** Makes the file and gives it to the user. `message`: how it went. */
export function useExport(state: AppState, onExported: BackupActions['onExported']) {
  const { t } = useTranslation('profile');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const exportData = async () => {
    setBusy(true);
    setMessage('');
    const now = new Date();
    const { name, text } = makeBackup(state, now);
    const result = await shareFile(name, text);
    if (result === 'done') onExported(localDate(now));
    if (result !== 'cancelled') setMessage(result === 'done' ? t('backup.made') : t('backup.failed'));
    setBusy(false);
  };
  return { busy, message, setMessage, exportData };
}

/** Read aloud when it changes. */
export function Message({ children }: { children: string }) {
  return (
    <p role="status" className="mt-3 text-base font-semibold empty:hidden">
      {children}
    </p>
  );
}

export function BackupSection({ state, onExported, onImport }: BackupActions & { state: AppState }) {
  const { t, i18n } = useTranslation(['profile', 'common']);
  const fileInput = useRef<HTMLInputElement>(null);
  const { busy, message, setMessage, exportData } = useExport(state, onExported);
  const [chosen, setChosen] = useState<AppState | null>(null);

  /** Checks the file and asks. Nothing is changed yet. */
  const chooseFile = async (file: File) => {
    setMessage('');
    try {
      const result = file.size > MAX_BACKUP_BYTES ? ({ ok: false, problem: 'too_large' } as const) : parseBackup(await file.text());
      if (result.ok === true) setChosen(result.state);
      else setMessage(t(`backup.problem.${result.problem}`));
    } catch (error) {
      console.error(error);
      setMessage(t('backup.unreadable'));
    }
  };

  const day = (date: string) => formatDay(date, i18n.language);
  const describe = ({ profile: { name }, sessions }: AppState) => {
    const dates = notEmpty(sessions).map(({ date }) => date).sort();
    if (dates.length === 0) return t('backup.contentEmpty', { name });
    return t('backup.content', { name, count: dates.length, first: day(dates[0]!), last: day(dates.at(-1)!) });
  };

  return (
    <Card>
      <h2 className="font-display text-heading font-extrabold">{t('backup.title')}</h2>
      <p className="mt-1 text-base">{t('backup.why')}</p>
      <p className="mt-2 text-base font-semibold">{state.lastBackup ? t('backup.last', { day: day(state.lastBackup) }) : t('backup.never')}</p>
      <div className="mt-4 grid gap-3">
        <Button onClick={() => void exportData()} disabled={busy}>
          {t('backup.export')}
        </Button>
        <Button onClick={() => fileInput.current?.click()} disabled={busy}>
          {t('backup.import')}
        </Button>
      </div>
      {/* No `accept`: some phones then hide the file. What is in it is checked instead. */}
      <input
        ref={fileInput}
        type="file"
        hidden
        aria-label={t('backup.file')}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ''; // the same file can be chosen again
          if (file) void chooseFile(file);
        }}
      />
      <Message>{message}</Message>

      {chosen && (
        <BottomSheet title={t('backup.askTitle')} closeLabel={t('common:close')} onClose={() => setChosen(null)}>
          <p className="text-base font-semibold wrap-anywhere">{describe(chosen)}</p>
          <p className="mt-2 text-base">{t('backup.merge')}</p>
          <div className="mt-5 grid gap-3">
            <Button
              kind="main"
              onClick={() => {
                setChosen(null);
                onImport(chosen);
              }}
            >
              {t('backup.yes')}
            </Button>
            <Button onClick={() => setChosen(null)}>{t('common:cancel')}</Button>
          </div>
        </BottomSheet>
      )}
    </Card>
  );
}
