import { useState } from 'react';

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
        className="min-h-[48px] w-full rounded-xl bg-[#E83F0E] px-4 text-sm font-bold text-white transition-colors hover:bg-[#CC340A] active:scale-[0.98]"
      >
        Try again
      </button>
    </main>
  );
}

export function DamagedDataNotice({ onClose }: { onClose: () => void }) {
  return (
    <section
      role="alert"
      className="mb-4 rounded-xl border border-[#E83F0E] bg-white p-4 text-sm leading-relaxed dark:bg-neutral-900"
    >
      <h2 className="font-bold">Some of your saved data was damaged</h2>
      <p className="mt-1">
        A copy of it was kept on this device. What could not be used was replaced by sample data.
      </p>
      <button
        onClick={onClose}
        className="mt-3 min-h-[48px] rounded-xl border border-neutral-300 px-4 font-semibold dark:border-neutral-700"
      >
        Got it
      </button>
    </section>
  );
}

/** Stays until a save works. */
export function SaveFailedNotice({ onRetry }: { onRetry: () => void }) {
  const [retried, setRetried] = useState(false);
  return (
    <section
      role="alert"
      className="flex items-center gap-3 rounded-xl border border-[#E83F0E] bg-white p-3 text-sm leading-snug text-neutral-950 dark:bg-neutral-900 dark:text-white"
    >
      <div className="grow">
        <h2 className="font-bold">{retried ? 'Still not saved' : 'Your last changes are not saved'}</h2>
        <p className="mt-0.5">The storage may be full. Keep the app open, free some space, then try again.</p>
      </div>
      <button
        onClick={() => {
          setRetried(true);
          onRetry();
        }}
        className="min-h-[48px] shrink-0 rounded-xl bg-[#E83F0E] px-4 font-bold text-white transition-colors hover:bg-[#CC340A] active:scale-[0.98]"
      >
        Try again
      </button>
    </section>
  );
}
