import { useState } from 'react';
import { Check, Copy, Plus, Trash2, Users } from 'lucide-react';
import {
  SKILL_ROADMAPS,
  countMasteredSteps,
  computeLevelFromXp,
  getBestPr,
  getLevelTitle,
} from '../data/calilevelData';
import { AppState, LocalChallenge, PathKey } from '../types';

interface CrewViewProps {
  state: AppState;
  isMobile?: boolean;
  onAddChallenge: (challenge: Omit<LocalChallenge, 'id'>) => void;
  onIncrementChallenge: (id: string, delta: number) => void;
  onDeleteChallenge: (id: string) => void;
}

export function CrewView({
  state,
  isMobile = false,
  onAddChallenge,
  onIncrementChallenge,
  onDeleteChallenge,
}: CrewViewProps) {
  const [copied, setCopied] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState(50);
  const [unit, setUnit] = useState('reps');
  const [path, setPath] = useState<PathKey>('endurance');

  const levelInfo = computeLevelFromXp(state.profile.xp);
  const bestPull = getBestPr(state.weightedPrs, 'pullup', state.profile.bodyweightKg);
  const bestDip = getBestPr(state.weightedPrs, 'dip', state.profile.bodyweightKg);
  const totalSkillSteps = SKILL_ROADMAPS.reduce((acc, r) => acc + r.steps.length, 0);

  const shareText = [
    `CaliLevel — ${state.profile.name}`,
    `Level ${levelInfo.level} · ${getLevelTitle(levelInfo.level)}`,
    `Pull-Ups: ${state.profile.maxPullUps} strict | Dips: ${state.profile.maxDips} strict`,
    `Weighted PR: +${bestPull.addedKg}kg Pull-Up / +${bestDip.addedKg}kg Dip`,
    `Skills unlocked: ${countMasteredSteps(state.masteredStepIds)}/${totalSkillSteps}`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
    } catch {
      // Fallback confirmation still shown
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddChallenge({
      title: trimmed,
      targetValue: Math.max(1, target),
      currentValue: 0,
      unit: unit.trim() || 'reps',
      deadlineLabel: 'Personal target',
      path,
    });
    setTitle('');
    setTarget(50);
    setUnit('reps');
    setShowNewForm(false);
  };

  return (
    <div className={`animate-view-in ${isMobile ? 'space-y-4 pb-6' : 'space-y-6 pb-8'}`}>
      <div>
        <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          Your benchmark card and park goals
        </p>
        <h1
          className={`font-display mt-0.5 font-black leading-[0.95] text-neutral-950 dark:text-white ${
            isMobile ? 'text-[38px]' : 'text-[40px] sm:text-[52px]'
          }`}
        >
          Crew & benchmarks
        </h1>
      </div>

      <div
        className={
          isMobile ? 'space-y-4' : 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start'
        }
      >
        <section
          className={`concrete-grid rounded-2xl border border-neutral-900 bg-neutral-950 p-5 text-white ${
            isMobile ? '' : 'p-6 lg:col-span-5'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-medium text-white/65">
                CaliLevel benchmark card
              </div>
              <h2 className="font-display mt-1 text-4xl font-black leading-none text-white">
                {state.profile.name}
              </h2>
              <p className="mt-1 text-xs font-semibold text-[#E83F0E]">
                Level {levelInfo.level} · {getLevelTitle(levelInfo.level)}
              </p>
            </div>
            <div className="font-display font-mono-num text-5xl font-black leading-none text-white">
              {String(levelInfo.level).padStart(2, '0')}
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3.5 border-y border-white/15 py-3.5 text-sm">
            <div>
              <dt className="text-[11px] text-white/60">Strict pull-ups</dt>
              <dd className="font-mono-num mt-0.5 text-xl font-bold">{state.profile.maxPullUps}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-white/60">Strict dips</dt>
              <dd className="font-mono-num mt-0.5 text-xl font-bold">{state.profile.maxDips}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-white/60">Weighted pull-up</dt>
              <dd className="font-mono-num mt-0.5 text-xl font-bold">+{bestPull.addedKg}kg</dd>
            </div>
            <div>
              <dt className="text-[11px] text-white/60">Weighted dip</dt>
              <dd className="font-mono-num mt-0.5 text-xl font-bold">+{bestDip.addedKg}kg</dd>
            </div>
          </dl>

          <button
            onClick={handleCopy}
            className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-neutral-950 active:scale-[0.98]"
          >
            {copied ? <Check className="h-4 w-4 text-[#0D6E4C]" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Benchmark copied' : 'Copy benchmark to share'}
          </button>
        </section>

        <section
          className={`rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 ${
            isMobile ? '' : 'lg:col-span-7'
          }`}
        >
          <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3.5 dark:border-neutral-800">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
                Active challenges
              </h2>
            </div>
            <button
              onClick={() => setShowNewForm((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-neutral-950 px-3 text-xs font-bold text-white dark:bg-white dark:text-neutral-950 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              New goal
            </button>
          </div>

          {showNewForm && (
            <form
              onSubmit={handleCreate}
              className="space-y-3 border-b border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950/60"
            >
              <div>
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Challenge name
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. 200 push-ups today"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                  required
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300">
                    Target
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={target}
                    onChange={(e) => setTarget(Number(e.target.value) || 1)}
                    className="font-mono-num mt-1 min-h-[42px] w-full rounded-xl border border-neutral-300 bg-white px-2.5 text-sm text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-neutral-300 bg-white px-2.5 text-sm text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300">
                    Path
                  </label>
                  <select
                    value={path}
                    onChange={(e) => setPath(e.target.value as PathKey)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-neutral-300 bg-white px-2 text-xs text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                  >
                    <option value="skills">Skills</option>
                    <option value="endurance">Endurance</option>
                    <option value="weighted">Weighted</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  className="min-h-[38px] rounded-lg px-3 text-xs font-semibold text-neutral-600 dark:text-neutral-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[#E83F0E] px-4 text-xs font-bold text-white"
                >
                  Add goal
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {state.challenges.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
                No active challenges yet.
              </p>
            ) : (
              state.challenges.map((ch) => {
                const pct = Math.min(100, Math.round((ch.currentValue / ch.targetValue) * 100));
                const done = ch.currentValue >= ch.targetValue;
                const stepSize = ch.targetValue >= 40 ? 5 : 1;

                return (
                  <div key={ch.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          {ch.path === 'skills'
                            ? 'Skills'
                            : ch.path === 'endurance'
                              ? 'Endurance'
                              : 'Weighted'}{' '}
                          · {ch.deadlineLabel}
                          {done ? ' · Done' : ''}
                        </div>
                        <h3 className="mt-0.5 text-sm font-bold text-neutral-950 dark:text-white">
                          {ch.title}
                        </h3>
                      </div>
                      <button
                        aria-label={`Remove ${ch.title}`}
                        onClick={() => onDeleteChallenge(ch.id)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                      <div
                        className={`h-full rounded-full transition-all ${
                          done ? 'bg-[#0D6E4C]' : 'bg-[#E83F0E]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                        {ch.currentValue}/{ch.targetValue} {ch.unit}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => onIncrementChallenge(ch.id, -stepSize)}
                          className="min-h-[36px] min-w-[42px] rounded-lg border border-neutral-300 px-2 text-xs font-bold text-neutral-800 dark:border-neutral-700 dark:text-neutral-200"
                        >
                          −{stepSize}
                        </button>
                        <button
                          onClick={() => onIncrementChallenge(ch.id, stepSize)}
                          className="min-h-[36px] min-w-[42px] rounded-lg bg-neutral-950 px-2 text-xs font-bold text-white dark:bg-white dark:text-neutral-950"
                        >
                          +{stepSize}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-white">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#E83F0E]">Coming soon</div>
            <h3 className="font-display mt-0.5 text-2xl font-extrabold text-neutral-950 dark:text-white">
              Train with your park crew
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              Compare CaliLevel ranks side by side, send 1v1 endurance heats, and track muscle-up milestones together.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
