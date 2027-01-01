import { useState } from 'react';
import { Button, Notice } from '../ui';

/** Instead of the app, as long as the saved data cannot be read: nothing can be saved over it. */
export function UnreadDataScreen({ retried, onRetry }: { retried: boolean; onRetry: () => void }) {
  return (
    <main
      role="alert"
      className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-6"
    >
      <h1 className="font-display text-3xl font-black leading-none">Your training data could not be read</h1>
      <p className="text-sm leading-relaxed">
        {retried
          ? 'It still could not be read. Nothing was deleted. Close the app, open it again, then try once more.'
          : 'Nothing was deleted. Try again to open your workouts and progress.'}
      </p>
      <button
        onClick={onRetry}
        className="min-h-[48px] w-full rounded-xl bg-signal-fill px-4 text-sm font-bold text-on-fill transition-colors active:scale-[0.98]"
      >
        Try again
      </button>
    </main>
  );
}

export function DamagedDataNotice({ onClose }: { onClose: () => void }) {
  return (
    <div className="mb-4">
      <Notice kind="danger" title="Some of your saved data was damaged" action={<Button onClick={onClose}>Got it</Button>}>
        A copy of it was kept on this device. What could not be used is empty now.
      </Notice>
    </div>
  );
}

/** Stays until a save works. */
export function SaveFailedNotice({ onRetry }: { onRetry: () => void }) {
  const [retried, setRetried] = useState(false);
  return (
    <Notice
      kind="danger"
      title={retried ? 'Still not saved' : 'Your last changes are not saved'}
      action={
        <Button
          onClick={() => {
            setRetried(true);
            onRetry();
          }}
        >
          Try again
        </Button>
      }
    >
      The storage may be full. Keep the app open, free some space, then try again.
    </Notice>
  );
}
