import { useState } from 'react';
import { Button, Card } from '../ui';
import { checkStorage, type CheckResult } from './checkStorage';
import { sqliteConnections } from './sqliteConnections';

/** Two at the same time would use one database. Also after leaving the page. */
let running: Promise<CheckResult[]> | null = null;

/** In Profile, in the test app on the phone. Like the component page, it is not translated. */
export default function StorageCheck() {
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<CheckResult[]>([]);

  const start = async () => {
    setBusy(true);
    setResults([]);
    try {
      running ??= sqliteConnections()
        .then(checkStorage)
        .finally(() => (running = null));
      setResults(await running);
    } catch (error) {
      console.error(error);
      setResults([{ name: 'Start', reason: error instanceof Error ? error.message : String(error), ms: 0 }]);
    }
    setBusy(false);
  };

  const failed = results.filter(({ reason }) => reason !== null).length;
  return (
    <div className="mb-6">
      <Button className="w-full" disabled={busy} onClick={() => void start()}>
        Check storage (test app only)
      </Button>
      <p role="status" className="mt-3 text-base font-semibold empty:hidden">
        {busy ? 'Checking…' : results.length === 0 ? '' : failed > 0 ? `${failed} of ${results.length} failed` : `All ${results.length} passed`}
      </p>
      {results.length > 0 && (
        <Card className="mt-3 p-4">
          <ul className="space-y-3 text-base">
            {results.map(({ name, reason, ms }) => (
              <li key={name} className="wrap-anywhere">
                {name}
                <br />
                <strong className={reason === null ? 'text-park' : 'text-danger'}>{reason === null ? `Passed, ${ms} ms` : `Failed: ${reason}`}</strong>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
