import { useMemo, useState } from 'react';
import { ChevronDown, RotateCcw } from 'lucide-react';
import {
  ENDURANCE_CIRCUITS,
  SKILL_ROADMAPS,
  countMasteredSteps,
  computeLevelFromXp,
  getBestPr,
  getLevelTitle,
} from '../data/calilevelData';
import { AppState, LiftId } from '../types';
import { BackupSection } from './BackupSection';

interface ProgressViewProps {
  state: AppState;
  onResetProgress: () => void;
  onExported: (date: string) => void;
  onImport: (backup: AppState) => void;
}

export function ProgressView({ state, onResetProgress, onExported, onImport }: ProgressViewProps) {
  const [chartLift, setChartLift] = useState<LiftId>('pullup');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const levelInfo = computeLevelFromXp(state.profile.xp);

  const totalSessions = state.sessions.length;
  const totalMinutes = Math.round(
    state.sessions.reduce((acc, s) => acc + s.durationSec, 0) / 60,
  );
  const totalSkillSteps = SKILL_ROADMAPS.reduce((acc, r) => acc + r.steps.length, 0);
  const skillPct = Math.round((countMasteredSteps(state.masteredStepIds) / totalSkillSteps) * 100);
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
    <div className="animate-view-in space-y-4 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-muted">
            Reps, unlocked steps, and PRs
          </p>
          <h1
            className="font-display mt-0.5 font-black leading-[0.95] text-text text-[38px]"
          >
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
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            confirmReset
              ? 'border-danger bg-danger text-on-danger'
              : 'border-line-strong bg-card text-text'
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {confirmReset ? 'Tap to delete all' : 'Reset'}
        </button>
      </div>

      {/* Rank KPIs */}
      <section className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-line bg-card p-4">
          <div className="text-xs text-muted">Rank</div>
          <div className="font-display mt-1 text-3xl font-black leading-none text-text">
            Lvl {levelInfo.level}
          </div>
          <div className="mt-1 text-[11px] font-medium text-signal-text">
            {getLevelTitle(levelInfo.level)}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4">
          <div className="text-xs text-muted">Sessions</div>
          <div className="font-display font-mono-num mt-1 text-3xl font-black leading-none text-text">
            {totalSessions}
          </div>
          <div className="mt-1 font-mono-num text-[11px] text-muted">
            {totalMinutes} min
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4">
          <div className="text-xs text-muted">Skills</div>
          <div className="font-display font-mono-num mt-1 text-3xl font-black leading-none text-text">
            {countMasteredSteps(state.masteredStepIds)}/{totalSkillSteps}
          </div>
          <div className="mt-1 font-mono-num text-[11px] text-muted">
            {skillPct}% done
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4">
          <div className="text-xs text-muted">Weighted PR</div>
          <div className="font-display font-mono-num mt-1 text-3xl font-black leading-none text-text">
            +{bestPull.addedKg}/{bestDip.addedKg}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            kg Pull / Dip
          </div>
        </div>
      </section>

      <div className="space-y-4">
        <section
          className="rounded-2xl border border-line bg-card p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-text">
                Strength curve
              </h2>
              <p className="text-xs text-muted">
                Top belt load (kg)
              </p>
            </div>
            <div className="flex rounded-lg bg-control p-1">
              {(['pullup', 'dip'] as LiftId[]).map((lift) => (
                <button
                  key={lift}
                  onClick={() => setChartLift(lift)}
                  className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    chartLift === lift
                      ? 'bg-signal-fill text-on-fill shadow-sm'
                      : 'text-muted'
                  }`}
                >
                  {lift === 'pullup' ? 'Pull-Up' : 'Dip'}
                </button>
              ))}
            </div>
          </div>

          {chartData ? (
            <div className="mt-3">
              <svg
                viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                className="h-auto w-full overflow-visible"
                role="img"
                aria-label={`${chartLift === 'pullup' ? 'Weighted pull-up' : 'Weighted dip'} load progression chart`}
              >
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
                        className="stroke-line"
                        strokeDasharray="3 4"
                      />
                      <text
                        x={chartData.padX - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-muted font-mono text-[11px]"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                <path d={chartData.areaPath} className="fill-iron/10" />
                <path
                  d={chartData.linePath}
                  fill="none"
                  className="stroke-iron"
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
                      className="fill-card stroke-iron"
                      strokeWidth="3"
                    />
                    <text
                      x={p.x}
                      y={p.y - 12}
                      textAnchor="middle"
                      className="fill-text font-mono text-[12px] font-bold"
                    >
                      +{p.entry.addedKg}
                    </text>
                    <text
                      x={p.x}
                      y={chartData.height - 4}
                      textAnchor="middle"
                      className="fill-muted font-mono text-[11px]"
                    >
                      {p.entry.date.slice(5)}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          ) : (
            <p className="mt-5 text-sm text-muted">
              Log a weighted set in Paths to build your chart.
            </p>
          )}
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-line bg-card p-4">
            <h2 className="font-display text-2xl font-extrabold text-text">
              Path balance
            </h2>
            <div className="mt-3 space-y-3">
              {[
                { label: 'Skills', pct: skillPct, color: 'bg-signal' },
                { label: 'Endurance', pct: endurancePct, color: 'bg-park' },
                { label: 'Weighted', pct: weightedPct, color: 'bg-iron' },
              ].map((bar) => (
                <div key={bar.label}>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-text">{bar.label}</span>
                    <span className="font-mono-num text-muted">
                      {bar.pct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-control">
                    <div
                      className={`h-full rounded-full ${bar.color} transition-all`}
                      style={{ width: `${Math.max(4, bar.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-text">
                10-week consistency
              </h2>
              <span className="font-mono-num text-xs text-muted">
                70 days
              </span>
            </div>
            <div className="mt-3 grid grid-cols-10 gap-1.5">
              {heatmapCells.map((cell) => (
                <div
                  key={cell.iso}
                  title={`${cell.label}: ${cell.count} session${cell.count === 1 ? '' : 's'}`}
                  className={`aspect-square rounded-[4px] ${
                    cell.count >= 2
                      ? 'bg-signal'
                      : cell.count === 1
                        ? 'bg-signal'
                        : 'bg-control'
                  }`}
                />
              ))}
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted">
              <span>10 weeks ago</span>
              <span>Today</span>
            </div>
          </section>
        </div>
      </div>

      {/* Session History */}
      <section className="rounded-2xl border border-line bg-card">
        <div className="border-b border-line px-4 py-3.5">
          <h2 className="font-display text-2xl font-extrabold text-text">
            Recent sessions
          </h2>
        </div>

        {sortedSessions.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted">
            No sessions completed yet.
          </div>
        ) : (
          <div className="divide-y divide-line">
            {sortedSessions.map((session) => {
              const isOpen = expandedSessionId === session.id;
              return (
                <div key={session.id}>
                  <button
                    onClick={() => setExpandedSessionId(isOpen ? null : session.id)}
                    className="flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-page"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-text">
                        {session.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted">
                        <span className="font-mono-num">{session.date}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{Math.max(1, Math.round(session.durationSec / 60))}m</span>
                        <span aria-hidden="true"> · </span>
                        <span>{session.totalSetsCompleted} sets</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono-num text-xs font-bold text-signal-text">
                        +{session.xpEarned} XP
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-muted transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-line bg-page px-4 py-3">
                      {session.highlights.length > 0 && (
                        <p className="mb-1.5 text-xs font-semibold text-park">
                          {session.highlights.join(' · ')}
                        </p>
                      )}
                      <ul className="space-y-1 text-xs text-text">
                        {session.exercises.map((ex, i) => (
                          <li key={i} className="flex items-center justify-between gap-2">
                            <span>{ex.name}</span>
                            <span className="font-mono-num text-muted">
                              {ex.setsCompleted} sets · {ex.unit === 'kg' ? `+${ex.bestValue}kg` : `${ex.bestValue} ${ex.unit}`}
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

      <BackupSection state={state} onExported={onExported} onImport={onImport} />
    </div>
  );
}
