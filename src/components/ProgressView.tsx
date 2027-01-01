import { useMemo, useState } from 'react';
import { ChevronDown, RotateCcw } from 'lucide-react';
import {
  ENDURANCE_CIRCUITS,
  SKILL_ROADMAPS,
  computeLevelFromXp,
  getBestPr,
  getLevelTitle,
} from '../data/calilevelData';
import { AppState, LiftId } from '../types';

interface ProgressViewProps {
  state: AppState;
  onResetProgress: () => void;
}

export function ProgressView({ state, onResetProgress }: ProgressViewProps) {
  const [chartLift, setChartLift] = useState<LiftId>('pullup');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const levelInfo = computeLevelFromXp(state.profile.xp);

  const totalSessions = state.sessions.length;
  const totalMinutes = Math.round(
    state.sessions.reduce((acc, s) => acc + s.durationSec, 0) / 60,
  );
  const totalSkillSteps = SKILL_ROADMAPS.reduce((acc, r) => acc + r.steps.length, 0);
  const skillPct = Math.round((state.masteredStepIds.length / totalSkillSteps) * 100);
  const endurancePct = Math.round(
    (state.completedCircuitIds.length / ENDURANCE_CIRCUITS.length) * 100,
  );
  const bestPull = getBestPr(state.weightedPrs, 'pullup', state.profile.bodyweightKg);
  const bestDip = getBestPr(state.weightedPrs, 'dip', state.profile.bodyweightKg);
  const weightedPct = Math.min(
    100,
    Math.round(
      ((bestPull.est1RmAdded / state.profile.bodyweightKg +
        bestDip.est1RmAdded / state.profile.bodyweightKg) /
        1.5) *
        100,
    ),
  );

  // Build 10-week (70-day) consistency grid
  const heatmapCells = useMemo(() => {
    const counts = new Map<string, number>();
    state.sessions.forEach((s) => {
      counts.set(s.date, (counts.get(s.date) ?? 0) + 1);
    });
    const today = new Date();
    return Array.from({ length: 70 }, (_, idx) => {
      const daysAgo = 69 - idx;
      const d = new Date(today);
      d.setDate(today.getDate() - daysAgo);
      const iso = d.toISOString().slice(0, 10);
      return {
        iso,
        count: counts.get(iso) ?? 0,
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      };
    });
  }, [state.sessions]);

  // Build clean SVG line chart series for chosen weighted lift
  const chartData = useMemo(() => {
    const entries = state.weightedPrs
      .filter((p) => p.lift === chartLift)
      .sort((a, b) => a.date.localeCompare(b.date));

    if (entries.length === 0) return null;

    const width = 460;
    const height = 170;
    const padX = 36;
    const padY = 22;
    const values = entries.map((e) => e.addedKg);
    const minVal = Math.max(0, Math.min(...values) - 5);
    const maxVal = Math.max(minVal + 10, Math.max(...values) + 5);

    const points = entries.map((e, i) => {
      const x =
        entries.length === 1
          ? width / 2
          : padX + (i / (entries.length - 1)) * (width - padX * 2);
      const y =
        height - padY - ((e.addedKg - minVal) / (maxVal - minVal)) * (height - padY * 2);
      return { x, y, entry: e };
    });

    const linePath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

    return { width, height, padX, padY, minVal, maxVal, points, linePath, areaPath };
  }, [state.weightedPrs, chartLift]);

  const sortedSessions = [...state.sessions].sort((a, b) => b.timestamp - a.timestamp);

  return (
    <div className="animate-view-in space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Every rep, unlocked step, and personal record logged locally
          </p>
          <h1 className="font-display mt-0.5 text-[40px] font-black leading-[0.95] text-neutral-950 dark:text-white sm:text-[52px]">
            Your progress
          </h1>
        </div>

        <button
          onClick={() => {
            if (confirmReset) {
              onResetProgress();
              setConfirmReset(false);
            } else {
              setConfirmReset(true);
              setTimeout(() => setConfirmReset(false), 3500);
            }
          }}
          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            confirmReset
              ? 'border-[#E83F0E] bg-[#E83F0E] text-white'
              : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {confirmReset ? 'Tap again to reset' : 'Reset sample data'}
        </button>
      </div>

      {/* Rank Summary Banner */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900 sm:p-5">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">Current rank</div>
          <div className="font-display mt-1 text-4xl font-black leading-none text-neutral-950 dark:text-white">
            Lvl {levelInfo.level}
          </div>
          <div className="mt-1 text-xs font-medium text-[#E83F0E]">
            {getLevelTitle(levelInfo.level)}
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900 sm:p-5">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">Sessions logged</div>
          <div className="font-display font-mono-num mt-1 text-4xl font-black leading-none text-neutral-950 dark:text-white">
            {totalSessions}
          </div>
          <div className="mt-1 font-mono-num text-xs text-neutral-500 dark:text-neutral-400">
            {totalMinutes} total min
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900 sm:p-5">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">Skills mastered</div>
          <div className="font-display font-mono-num mt-1 text-4xl font-black leading-none text-neutral-950 dark:text-white">
            {state.masteredStepIds.length}/{totalSkillSteps}
          </div>
          <div className="mt-1 font-mono-num text-xs text-neutral-500 dark:text-neutral-400">
            {skillPct}% complete
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900 sm:p-5">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">Weighted best</div>
          <div className="font-display font-mono-num mt-1 text-4xl font-black leading-none text-neutral-950 dark:text-white">
            +{bestPull.addedKg}/{bestDip.addedKg}
          </div>
          <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            kg Pull / Dip
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Weighted Strength Curve */}
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-neutral-900 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white sm:text-3xl">
                Strength curve
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Top belt load (kg) over time
              </p>
            </div>
            <div className="flex rounded-lg bg-neutral-100 p-1 dark:bg-neutral-800">
              {(['pullup', 'dip'] as LiftId[]).map((lift) => (
                <button
                  key={lift}
                  onClick={() => setChartLift(lift)}
                  className={`min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    chartLift === lift
                      ? 'bg-white text-neutral-950 shadow-sm dark:bg-neutral-950 dark:text-white'
                      : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400'
                  }`}
                >
                  {lift === 'pullup' ? 'Pull-Up' : 'Dip'}
                </button>
              ))}
            </div>
          </div>

          {chartData ? (
            <div className="mt-4">
              <svg
                viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                className="h-auto w-full overflow-visible"
                role="img"
                aria-label={`${chartLift === 'pullup' ? 'Weighted pull-up' : 'Weighted dip'} load progression chart`}
              >
                {/* Horizontal gridlines */}
                {[0, 0.5, 1].map((t) => {
                  const y =
                    chartData.height -
                    chartData.padY -
                    t * (chartData.height - chartData.padY * 2);
                  const val = Math.round(
                    chartData.minVal + t * (chartData.maxVal - chartData.minVal),
                  );
                  return (
                    <g key={t}>
                      <line
                        x1={chartData.padX}
                        y1={y}
                        x2={chartData.width - chartData.padX}
                        y2={y}
                        className="stroke-neutral-200 dark:stroke-neutral-800"
                        strokeDasharray="3 4"
                      />
                      <text
                        x={chartData.padX - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-neutral-400 font-mono text-[10px]"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                <path
                  d={chartData.areaPath}
                  fill="#1B4D9B"
                  fillOpacity="0.10"
                />
                <path
                  d={chartData.linePath}
                  fill="none"
                  stroke="#1B4D9B"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {chartData.points.map((p) => (
                  <g key={p.entry.id}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="5"
                      className="fill-white stroke-[#1B4D9B] dark:fill-neutral-900"
                      strokeWidth="3"
                    />
                    <text
                      x={p.x}
                      y={p.y - 12}
                      textAnchor="middle"
                      className="fill-neutral-900 font-mono text-[11px] font-bold dark:fill-white"
                    >
                      +{p.entry.addedKg}
                    </text>
                    <text
                      x={p.x}
                      y={chartData.height - 4}
                      textAnchor="middle"
                      className="fill-neutral-400 font-mono text-[10px]"
                    >
                      {p.entry.date.slice(5)}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          ) : (
            <p className="mt-6 text-sm text-neutral-500 dark:text-neutral-400">
              No PR entries yet. Log your first belt set in Paths → Weighted.
            </p>
          )}
        </section>

        {/* Path Balance + Consistency Grid */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-neutral-900">
            <h2 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
              Path balance
            </h2>
            <div className="mt-4 space-y-4">
              {[
                { label: 'Skills', pct: skillPct, color: 'bg-[#E83F0E]' },
                { label: 'Endurance', pct: endurancePct, color: 'bg-[#0D6E4C]' },
                { label: 'Weighted', pct: weightedPct, color: 'bg-[#1B4D9B]' },
              ].map((bar) => (
                <div key={bar.label}>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-neutral-800 dark:text-neutral-200">{bar.label}</span>
                    <span className="font-mono-num text-neutral-500 dark:text-neutral-400">
                      {bar.pct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                    <div
                      className={`h-full rounded-full ${bar.color} transition-all`}
                      style={{ width: `${Math.max(4, bar.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
                10-week consistency
              </h2>
              <span className="font-mono-num text-xs text-neutral-500 dark:text-neutral-400">
                70 days
              </span>
            </div>
            <div className="mt-4 grid grid-cols-10 gap-1.5">
              {heatmapCells.map((cell) => (
                <div
                  key={cell.iso}
                  title={`${cell.label}: ${cell.count} session${cell.count === 1 ? '' : 's'}`}
                  className={`aspect-square rounded-[4px] transition-colors ${
                    cell.count >= 2
                      ? 'bg-[#E83F0E]'
                      : cell.count === 1
                        ? 'bg-neutral-900 dark:bg-[#E83F0E]/85'
                        : 'bg-neutral-200/80 dark:bg-neutral-800'
                  }`}
                />
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
              <span>10 weeks ago</span>
              <span>Today</span>
            </div>
          </section>
        </div>
      </div>

      {/* Session History Ledger */}
      <section className="rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
          <h2 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
            Recent sessions
          </h2>
        </div>

        {sortedSessions.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
            No sessions completed yet. Start a workout from Today to build your log.
          </div>
        ) : (
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {sortedSessions.map((session) => {
              const isOpen = expandedSessionId === session.id;
              return (
                <div key={session.id}>
                  <button
                    onClick={() => setExpandedSessionId(isOpen ? null : session.id)}
                    className="flex min-h-[68px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800/50"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-neutral-950 dark:text-white sm:text-base">
                        {session.title}
                      </div>
                      <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                        <span className="font-mono-num">{session.date}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{Math.max(1, Math.round(session.durationSec / 60))} min</span>
                        <span aria-hidden="true"> · </span>
                        <span>{session.totalSetsCompleted} sets</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-mono-num text-xs font-bold text-[#E83F0E]">
                        +{session.xpEarned} XP
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-neutral-400 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-neutral-100 bg-neutral-50 px-5 py-3.5 dark:border-neutral-800 dark:bg-neutral-950/50">
                      {session.highlights.length > 0 && (
                        <p className="mb-2 text-xs font-semibold text-[#0D6E4C] dark:text-[#34D399]">
                          {session.highlights.join(' · ')}
                        </p>
                      )}
                      <ul className="space-y-1 text-xs text-neutral-700 dark:text-neutral-300">
                        {session.exercises.map((ex, i) => (
                          <li key={i} className="flex items-center justify-between gap-2">
                            <span>{ex.name}</span>
                            <span className="font-mono-num text-neutral-500 dark:text-neutral-400">
                              {ex.setsCompleted} sets · best {ex.unit === 'kg' ? `+${ex.bestValue}kg` : `${ex.bestValue} ${ex.unit}`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
