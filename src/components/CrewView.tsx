import { useState } from 'react';
import { Check, Copy, Plus, Trash2, Users } from 'lucide-react';
import {
  SKILL_ROADMAPS,
  computeLevelFromXp,
  getBestPr,
  getLevelTitle,
} from '../data/calilevelData';
import { AppState, LocalChallenge, PathKey } from '../types';

interface CrewViewProps {
  state: AppState;
  onAddChallenge: (challenge: Omit<LocalChallenge, 'id'>) => void;
  onIncrementChallenge: (id: string, delta: number) => void;
  onDeleteChallenge: (id: string) => void;
}

export function CrewView({
  state,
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
    `Skills unlocked: ${state.masteredStepIds.length}/${totalSkillSteps}`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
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
    <div className="animate-view-in space-y-6 pb-8">
      <div>
        <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          Your benchmark card and personal challenges
        </p>
        <h1 className="font-display mt-0.5 text-[40px] font-black leading-[0.95] text-neutral-950 dark:text-white sm:text-[52px]">
          Crew & benchmarks
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Shareable Park Benchmark Card */}
        <section className="concrete-grid rounded-2xl border border-neutral-900 bg-neutral-950 p-6 text-white lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-white/65">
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

          <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-white/15 py-4 text-sm">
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
            className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-neutral-950 transition-colors hover:bg-neutral-200 active:scale-[0.98]"
          >
            {copied ? <Check className="h-4 w-4 text-[#0D6E4C]" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Benchmark copied' : 'Copy benchmark to share'}
          </button>
        </section>

        {/* Personal Challenges Tracker */}
        <section className="rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-neutral-950 dark:text-white">
                Active challenges
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Track solo goals now before head-to-head challenges launch
              </p>
            </div>
            <button
              onClick={() => setShowNewForm((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-neutral-950 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              New goal
            </button>
          </div>

          {showNewForm && (
            <form
              onSubmit={handleCreate}
              className="space-y-3 border-b border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950/60"
            >
              <div>
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Challenge name
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. 200 push-ups in one park session"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-neutral-950 placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                  required
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    Target
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={target}
                    onChange={(e) => setTarget(Number(e.target.value) || 1)}
                    className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    Path
                  </label>
                  <select
                    value={path}
                    onChange={(e) => setPath(e.target.value as PathKey)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-2.5 text-sm text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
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
                  className="min-h-[40px] rounded-lg px-3.5 text-xs font-semibold text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-lg bg-[#E83F0E] px-4 text-xs font-bold text-white hover:bg-[#CC340A]"
                >
                  Add challenge
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {state.challenges.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
                No active challenges yet. Tap <strong className="font-semibold">New goal</strong> to start one.
              </p>
            ) : (
              state.challenges.map((ch) => {
                const pct = Math.min(100, Math.round((ch.currentValue / ch.targetValue) * 100));
                const done = ch.currentValue >= ch.targetValue;
                const stepSize = ch.targetValue >= 40 ? 5 : 1;

                return (
                  <div key={ch.id} className="space-y-2.5 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-neutral-500 dark:text-neutral-400">
                          {ch.path === 'skills'
                            ? 'Skills'
                            : ch.path === 'endurance'
                              ? 'Endurance'
                              : 'Weighted'}{' '}
                          · {ch.deadlineLabel}
                          {done ? ' · Completed' : ''}
                        </div>
                        <h3 className="mt-0.5 text-base font-bold text-neutral-950 dark:text-white">
                          {ch.title}
                        </h3>
                      </div>
                      <button
                        aria-label={`Remove ${ch.title}`}
                        onClick={() => onDeleteChallenge(ch.id)}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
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

                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono-num text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                        {ch.currentValue} / {ch.targetValue} {ch.unit} ({pct}%)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => onIncrementChallenge(ch.id, -stepSize)}
                          className="min-h-[38px] min-w-[44px] rounded-lg border border-neutral-300 px-2.5 text-xs font-bold text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                        >
                          −{stepSize}
                        </button>
                        <button
                          onClick={() => onIncrementChallenge(ch.id, stepSize)}
                          className="min-h-[38px] min-w-[44px] rounded-lg bg-neutral-950 px-2.5 text-xs font-bold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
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

      {/* Honest Future Crew Preview */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-white">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#E83F0E]">Coming soon</div>
              <h3 className="font-display mt-0.5 text-2xl font-extrabold text-neutral-950 dark:text-white sm:text-3xl">
                Train with your park crew
              </h3>
              <p className="mt-1 max-w-2xl text-sm text-neutral-600 dark:text-neutral-400">
                Compare verified CaliLevel ranks side by side, send 1v1 endurance circuit heats, and track muscle-up milestones together. Every benchmark you log now is ready to carry over.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
