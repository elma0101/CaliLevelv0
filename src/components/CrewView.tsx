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
    <div className="animate-view-in space-y-4 pb-6">
      <div>
        <p className="text-xs font-medium text-muted">
          Your benchmark card and park goals
        </p>
        <h1
          className="font-display mt-0.5 font-black leading-[0.95] text-text text-[38px]"
        >
          Crew & benchmarks
        </h1>
      </div>

      <div
        className="space-y-4"
      >
        <section
          className="concrete-grid rounded-2xl border border-photo bg-photo p-5 text-on-photo"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-medium text-on-photo-muted">
                CaliLevel benchmark card
              </div>
              <h2 className="font-display mt-1 text-4xl font-black leading-none text-on-photo">
                {state.profile.name}
              </h2>
              <p className="mt-1 text-xs font-semibold text-on-photo-signal">
                Level {levelInfo.level} · {getLevelTitle(levelInfo.level)}
              </p>
            </div>
            <div className="font-display font-mono-num text-5xl font-black leading-none text-on-photo">
              {String(levelInfo.level).padStart(2, '0')}
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3.5 border-y border-on-photo/15 py-3.5 text-sm">
            <div>
              <dt className="text-[11px] text-on-photo-muted">Strict pull-ups</dt>
              <dd className="font-mono-num mt-0.5 text-xl font-bold">{state.profile.maxPullUps}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-on-photo-muted">Strict dips</dt>
              <dd className="font-mono-num mt-0.5 text-xl font-bold">{state.profile.maxDips}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-on-photo-muted">Weighted pull-up</dt>
              <dd className="font-mono-num mt-0.5 text-xl font-bold">+{bestPull.addedKg}kg</dd>
            </div>
            <div>
              <dt className="text-[11px] text-on-photo-muted">Weighted dip</dt>
              <dd className="font-mono-num mt-0.5 text-xl font-bold">+{bestDip.addedKg}kg</dd>
            </div>
          </dl>

          <button
            onClick={handleCopy}
            className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-on-photo px-4 text-sm font-bold text-photo active:scale-[0.98]"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Benchmark copied' : 'Copy benchmark to share'}
          </button>
        </section>

        <section
          className="rounded-2xl border border-line bg-card"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-text">
                Active challenges
              </h2>
            </div>
            <button
              onClick={() => setShowNewForm((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-strong px-3 text-xs font-bold text-on-strong whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              New goal
            </button>
          </div>

          {showNewForm && (
            <form
              onSubmit={handleCreate}
              className="space-y-3 border-b border-line bg-page p-4"
            >
              <div>
                <label className="text-xs font-semibold text-text">
                  Challenge name
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. 200 push-ups today"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-line-strong bg-card px-3 text-sm text-text"
                  required
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-text">
                    Target
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={target}
                    onChange={(e) => setTarget(Number(e.target.value) || 1)}
                    className="font-mono-num mt-1 min-h-[42px] w-full rounded-xl border border-line-strong bg-card px-2.5 text-sm text-text"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-text">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-line-strong bg-card px-2.5 text-sm text-text"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-text">
                    Path
                  </label>
                  <select
                    value={path}
                    onChange={(e) => setPath(e.target.value as PathKey)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-line-strong bg-card px-2 text-xs text-text"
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
                  className="min-h-[38px] rounded-lg px-3 text-xs font-semibold text-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-signal-fill px-4 text-xs font-bold text-on-fill"
                >
                  Add goal
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-line">
            {state.challenges.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">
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
                        <div className="text-[11px] text-muted">
                          {ch.path === 'skills'
                            ? 'Skills'
                            : ch.path === 'endurance'
                              ? 'Endurance'
                              : 'Weighted'}{' '}
                          · {ch.deadlineLabel}
                          {done ? ' · Done' : ''}
                        </div>
                        <h3 className="mt-0.5 text-sm font-bold text-text">
                          {ch.title}
                        </h3>
                      </div>
                      <button
                        aria-label={`Remove ${ch.title}`}
                        onClick={() => onDeleteChallenge(ch.id)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-control"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-control">
                      <div
                        className={`h-full rounded-full transition-all ${
                          done ? 'bg-park' : 'bg-signal'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs font-semibold text-text">
                        {ch.currentValue}/{ch.targetValue} {ch.unit}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => onIncrementChallenge(ch.id, -stepSize)}
                          className="min-h-[36px] min-w-[42px] rounded-lg border border-line-strong px-2 text-xs font-bold text-text"
                        >
                          −{stepSize}
                        </button>
                        <button
                          onClick={() => onIncrementChallenge(ch.id, stepSize)}
                          className="min-h-[36px] min-w-[42px] rounded-lg bg-strong px-2 text-xs font-bold text-on-strong"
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

      <section className="rounded-2xl border border-line bg-card p-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-control text-text">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-signal-text">Coming soon</div>
            <h3 className="font-display mt-0.5 text-2xl font-extrabold text-text">
              Train with your park crew
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Compare CaliLevel ranks side by side, send 1v1 endurance heats, and track muscle-up milestones together.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
