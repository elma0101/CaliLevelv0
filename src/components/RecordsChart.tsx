import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDay, formatNumber, formatShortDay } from '../i18n/format';
import type { LiftId, WeightedPrEntry } from '../types';
import { Choices } from '../ui';
import { useMeasured } from '../ui/fit';

/** With more records, only the most important ones have a point: they would lie over each other. */
const MOST_POINTS = 12;

/** The newest, the best and the first, then the others, evenly spread: the first ones get a label when there is room. */
function byImportance(records: WeightedPrEntry[], best: number): number[] {
  const order = new Set([records.length - 1, best, 0]);
  for (let step = records.length / 2; order.size < records.length; step = Math.max(1, step / 2)) {
    for (let at = step; at < records.length; at += step) order.add(Math.floor(at));
  }
  return [...order];
}

/** Puts each label at its `data-at` (0 to 1), inside the row. One that would touch an earlier one is not shown. */
function spread(row: HTMLElement): void {
  const labels = [...row.children] as HTMLElement[];
  for (const label of labels) label.style.display = '';
  const width = row.clientWidth;
  const shown: { start: number; end: number }[] = [];
  const places = labels.map((label) => {
    const start = Math.max(0, Math.min(width - label.offsetWidth, Number(label.dataset.at) * width - label.offsetWidth / 2));
    const end = start + label.offsetWidth;
    const free = shown.every((other) => end + 8 <= other.start || start >= other.end + 8);
    if (free) shown.push({ start, end });
    return { start, free };
  });
  for (const [index, { start, free }] of places.entries()) {
    labels[index]!.style.left = `${start}px`;
    labels[index]!.style.display = free ? '' : 'none';
  }
}

export function RecordsChart({ records }: { records: WeightedPrEntry[] }) {
  const { t, i18n } = useTranslation(['progress', 'common']);
  const [lift, setLift] = useState<LiftId>('pullup');
  const entries = records.filter((record) => record.lift === lift).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-heading font-extrabold">{t('chart.title')}</h2>
          <p className="text-sm text-muted">{t('chart.subtitle')}</p>
        </div>
        <Choices
          label={t('chart.lift')}
          options={[
            { key: 'pullup', label: t('common:lift.pullup') },
            { key: 'dip', label: t('common:lift.dip') },
          ]}
          value={lift}
          onChange={setLift}
        />
      </div>
      {entries.length > 0 ? <Chart key={lift} lift={lift} entries={entries} language={i18n.language} /> : <p className="mt-4 text-base text-muted">{t('chart.empty')}</p>}
    </>
  );
}

function Chart({ lift, entries, language }: { lift: LiftId; entries: WeightedPrEntry[]; language: string }) {
  const { t } = useTranslation('progress');
  const measure = useCallback(spread, []);
  const valuesRef = useMeasured<HTMLDivElement>(measure);
  const daysRef = useMeasured<HTMLDivElement>(measure);

  const loads = entries.map((entry) => entry.addedKg);
  const low = Math.max(0, Math.min(...loads) - 5);
  const high = Math.max(low + 10, Math.max(...loads) + 5);
  /** From 0 to 1: across, and down. */
  const points = entries.map((entry, index) => ({
    entry,
    x: entries.length === 1 ? 0.5 : index / (entries.length - 1),
    y: 1 - (entry.addedKg - low) / (high - low),
  }));
  const best = loads.indexOf(Math.max(...loads));
  const order = byImportance(entries, best).map((index) => points[index]!);
  const line = points.map(({ x, y }) => `${x * 100},${y * 100}`).join(' ');
  const describe = ({ addedKg, date }: WeightedPrEntry) => t('chart.point', { kg: addedKg, day: formatDay(date, language) });

  return (
    // Time goes from left to right, as the numbers do, in every language.
    <div
      role="img"
      aria-label={t(`chart.${lift}`, { count: entries.length, first: describe(entries[0]!), last: describe(entries.at(-1)!), best: describe(entries[best]!) })}
      dir="ltr"
      data-chart
      className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 font-mono text-xs leading-none"
    >
      <div className="my-[-0.5em] flex flex-col-reverse justify-between pt-6 text-end text-muted">
        {[0, 0.5, 1].map((part) => (
          <span key={part}>{formatNumber(Math.round(low + part * (high - low)), language)}</span>
        ))}
      </div>
      <div className="px-2 pt-6">
        <div className="relative h-40">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full overflow-visible [&_*]:[vector-effect:non-scaling-stroke]">
            {[0, 50, 100].map((y) => (
              <line key={y} x1="0" x2="100" y1={y} y2={y} className="stroke-line" strokeDasharray="3 4" />
            ))}
            {entries.length > 1 && (
              <>
                <polygon points={`0,100 ${line} 100,100`} className="fill-iron/10" />
                <polyline points={line} fill="none" className="stroke-iron" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </>
            )}
          </svg>
          {order.slice(0, points.length > MOST_POINTS ? 3 : undefined).map(({ entry, x, y }) => (
            <span
              key={entry.id}
              className="absolute -m-1.5 size-3 rounded-full border-[3px] border-iron bg-card"
              style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            />
          ))}
          <div ref={valuesRef} className="absolute inset-0">
            {order.map(({ entry, x, y }) => (
              <span
                key={entry.id}
                data-at={x}
                className="absolute -translate-y-[calc(100%+10px)] rounded-sm bg-card font-bold whitespace-nowrap"
                style={{ top: `${y * 100}%` }}
              >
                +{formatNumber(entry.addedKg, language)}
              </span>
            ))}
          </div>
        </div>
      </div>
      {/* The labels are not in the flow: the invisible digit makes the row as high as its text. */}
      <div ref={daysRef} className="relative col-start-2 mx-2 mt-3 text-muted before:invisible before:content-['0']">
        {order.map(({ entry, x }) => (
          <span key={entry.id} data-at={x} className="absolute whitespace-nowrap">
            {formatShortDay(entry.date, language)}
          </span>
        ))}
      </div>
    </div>
  );
}
