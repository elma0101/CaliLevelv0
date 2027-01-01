import { useRef, useState } from 'react';
import { AppState } from '../types';
import { localDate, makeBackup, MAX_BACKUP_BYTES, parseBackup, PROBLEMS } from '../utils/backup';
import { useBack } from '../utils/native';
import { shareFile } from '../utils/shareFile';

interface BackupSectionProps {
  state: AppState;
  onExported: (date: string) => void;
  onImport: (backup: AppState) => void;
}

const BUTTON = 'min-h-[48px] w-full rounded-xl px-4 text-sm font-bold active:scale-[0.98] disabled:opacity-60';
const PLAIN = `${BUTTON} border border-neutral-300 bg-white text-neutral-950 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white`;

export function BackupSection({ state, onExported, onImport }: BackupSectionProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [chosen, setChosen] = useState<AppState | null>(null);
  useBack(chosen !== null, () => setChosen(null));

  const exportData = async () => {
    setBusy(true);
    setMessage('');
    const now = new Date();
    const { name, text } = makeBackup(state, now);
    const result = await shareFile(name, text);
    if (result === 'done') onExported(localDate(now));
    if (result !== 'cancelled') setMessage(result === 'done' ? 'The backup file was made.' : 'The backup could not be made. Try again.');
    setBusy(false);
  };

  /** Checks the file and asks. Nothing is changed yet. */
  const chooseFile = async (file: File) => {
    setMessage('');
    setChosen(null);
    try {
      const result = file.size > MAX_BACKUP_BYTES ? ({ ok: false, problem: 'too_large' } as const) : parseBackup(await file.text());
      if (result.ok === true) setChosen(result.state);
      else setMessage(PROBLEMS[result.problem]);
    } catch (error) {
      console.error(error);
      setMessage('The file could not be read. Nothing was changed.');
    }
  };

  const dates = chosen ? chosen.sessions.map(({ date }) => date).sort() : [];

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-4 text-sm leading-relaxed text-neutral-700 sm:p-6 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300">
      <h2 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">Backup</h2>
      <p>Your workouts are only on this device. Export a backup to keep a copy or to move to another phone.</p>
      <p className="mt-1 font-semibold">Last backup: {state.lastBackup ?? 'never'}</p>

      {chosen ? (
        <div className="mt-3 space-y-2.5 rounded-xl border border-[#E83F0E] p-3.5">
          <h3 className="font-bold text-neutral-950 dark:text-white">Import this backup?</h3>
          <p>
            {chosen.profile.name}, {chosen.sessions.length} {chosen.sessions.length === 1 ? 'workout' : 'workouts'}
            {dates.length > 0 && `, from ${dates[0]} to ${dates.at(-1)}`}.
          </p>
          <p>Your profile comes from the backup. Workouts, records and marked steps that are only on this device stay.</p>
          <button
            onClick={() => {
              onImport(chosen);
              setChosen(null);
            }}
            className={`${BUTTON} bg-[#E83F0E] text-white hover:bg-[#CC340A]`}
          >
            Import
          </button>
          <button onClick={() => setChosen(null)} className={PLAIN}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <button onClick={() => void exportData()} disabled={busy} className={PLAIN}>
            Export a backup
          </button>
          <button onClick={() => fileInput.current?.click()} disabled={busy} className={PLAIN}>
            Import a backup
          </button>
        </div>
      )}
      {/* No `accept`: some phones then hide the file. What is in it is checked instead. */}
      <input
        ref={fileInput}
        type="file"
        hidden
        aria-label="Backup file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ''; // the same file can be chosen again
          if (file) void chooseFile(file);
        }}
      />
      <p role="status" className="mt-2 font-semibold text-neutral-950 empty:hidden dark:text-white">
        {message}
      </p>
    </section>
  );
}
