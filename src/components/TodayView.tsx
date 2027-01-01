import { Fragment, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Check,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ENDURANCE_CIRCUITS,
  IMAGES,
  SKILL_ROADMAPS,
  amountLabel,
  countMasteredSteps,
  computeLevelFromXp,
  generateTodayWorkout,
  getBestPr,
  getFocus,
  getLevelTitle,
  trainsWithWeights,
} from '../data/calilevelData';
import { AppState, FocusMode, PathKey, TabKey, WorkoutPlan } from '../types';
import { Button, Card, Choices, Label, PictureCard, ProgressBar, Row, type Tone } from '../ui';
import { EasierNote, SafetyNotes } from './RoadmapContent';

interface TodayViewProps {
  state: AppState;
  onSetFocus: (focus: FocusMode) => void;
  onStartWorkout: (plan: WorkoutPlan) => void;
  onOpenCalibration: () => void;
  onJumpToPath: (path: PathKey) => void;
  onNavigateTab: (tab: TabKey) => void;
}

const FOCUS_OPTIONS: { key: FocusMode; label: string }[] = [
  { key: 'balanced', label: 'Balanced' },
  { key: 'skills', label: 'Skills' },
  { key: 'endurance', label: 'Endurance' },
  { key: 'weighted', label: 'Weighted' },
];

const PATHS: Record<PathKey, { label: string; tone: Tone }> = {
  skills: { label: 'Skills', tone: 'signal' },
  endurance: { label: 'Endurance', tone: 'park' },
  weighted: { label: 'Weighted', tone: 'iron' },
};

const WEEK_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function TodayView({
  state,
  onSetFocus,
  onStartWorkout,
  onOpenCalibration,
  onJumpToPath,
  onNavigateTab,
}: TodayViewProps) {
  const [expandedExId, setExpandedExId] = useState<string | null>(null);

  const levelInfo = computeLevelFromXp(state.profile.xp);
  const focus = getFocus(state);
  const focusOptions = FOCUS_OPTIONS.filter(({ key }) => key !== 'weighted' || trainsWithWeights(state));
  const workout = useMemo(
    () => generateTodayWorkout(state, getFocus(state)),
    [state],
  );

  // Build current Mon-Sun week status from real logged sessions
  const weekDays = useMemo(() => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const sessionDates = new Set(state.sessions.map((s) => s.date));

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now);
      d.setDate(now.getDate() + mondayOffset + i);
      const iso = d.toISOString().slice(0, 10);
      const isToday = iso === now.toISOString().slice(0, 10);
      return {
        label: WEEK_LABELS[i],
        name: d.toLocaleDateString('en', { weekday: 'long', day: 'numeric' }),
        dayNum: d.getDate(),
        iso,
        isToday,
        done: sessionDates.has(iso),
      };
    });
  }, [state.sessions]);

  const [selectedDayIso, setSelectedDayIso] = useState<string>(
    () => new Date().toISOString().slice(0, 10),
  );

  const selectedDaySessions = state.sessions.filter((s) => s.date === selectedDayIso);
  const isTodaySelected = selectedDayIso === new Date().toISOString().slice(0, 10);

  const totalSkillSteps = SKILL_ROADMAPS.reduce((acc, r) => acc + r.steps.length, 0);
  const masteredSkillsCount = countMasteredSteps(state.masteredStepIds);
  const bestPull = getBestPr(state.weightedPrs, 'pullup', state.profile.bodyweightKg);
  const bestDip = getBestPr(state.weightedPrs, 'dip', state.profile.bodyweightKg);
  const highestCircuitTier = state.completedCircuitIds.reduce((max, id) => {
    const found = ENDURANCE_CIRCUITS.find((c) => c.id === id);
    return found ? Math.max(max, found.tier) : max;
  }, 0);

  const heroImage =
    focus === 'skills'
      ? IMAGES.muscleUp
      : focus === 'endurance'
        ? IMAGES.endurancePark
        : focus === 'weighted'
          ? IMAGES.weightedDips
          : IMAGES.heroPark;

  return (
    <div className="animate-view-in space-y-5 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
        <div className="flex-auto">
          <p className="text-sm font-medium text-muted">
            Level {levelInfo.level} · {getLevelTitle(levelInfo.level)}
          </p>
          <h1 className="mt-0.5 font-display text-title font-black text-text">Ready to train</h1>
        </div>
        <Button icon={SlidersHorizontal} onClick={onOpenCalibration} aria-label="Recalibrate level">
          Level
        </Button>
      </div>

      <Choices label="Training focus" options={focusOptions} value={focus} onChange={onSetFocus} />

      <PictureCard
        src={heroImage}
        alt={`${workout.title} outdoor park setup`}
        className="min-h-72"
        top={
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <bdi>
              {workout.exercises.length} moves · {workout.estimatedMin} min
            </bdi>
            <span className="number font-mono font-bold">+{workout.xpReward} XP</span>
          </div>
        }
      >
        <h2 className="font-display text-title font-black">{workout.title}</h2>
        <p className="mt-1 text-sm leading-snug">{workout.subtitle}</p>
        <Button kind="main" icon={Play} className="mt-3.5 w-full" onClick={() => onStartWorkout(workout)}>
          Start workout
        </Button>
      </PictureCard>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h3 className="font-display text-heading font-extrabold text-text">Your paths</h3>
          <Button kind="quiet" onClick={() => onNavigateTab('paths')}>
            View all
          </Button>
        </div>
        <div className="no-scrollbar -mx-4 mt-1 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
          <PathCard path="skills" value={`${masteredSkillsCount} / ${totalSkillSteps} steps`} onOpen={onJumpToPath}>
            <ProgressBar percent={Math.round((masteredSkillsCount / totalSkillSteps) * 100)} />
          </PathCard>
          <PathCard path="endurance" value={`Tier ${Math.max(1, highestCircuitTier)} / ${ENDURANCE_CIRCUITS.length}`} onOpen={onJumpToPath}>
            <bdi>{state.completedCircuitIds.length} circuits cleared</bdi>
          </PathCard>
          <PathCard path="weighted" value={`+${bestPull.addedKg} / +${bestDip.addedKg}kg`} onOpen={onJumpToPath}>
            Best Pull / Dip load
          </PathCard>
        </div>
      </section>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-x-3 border-b border-line px-4 py-3.5">
          <h3 className="font-display text-heading font-extrabold">Session plan</h3>
          <span className="number font-mono text-sm text-muted">
            {workout.exercises.reduce((acc, ex) => acc + ex.sets, 0)} sets
          </span>
        </div>
        <div className="divide-y divide-line">
          {workout.exercises.map((ex, idx) => (
            <Row
              key={ex.id}
              start={<span className="number font-mono text-sm font-bold text-muted">{String(idx + 1).padStart(2, '0')}</span>}
              title={ex.name}
              detail={
                <>
                  <Label tone={PATHS[ex.path].tone}>{PATHS[ex.path].label}</Label> ·{' '}
                  <span className="whitespace-nowrap">{ex.restSec > 0 ? `${ex.restSec}s rest` : 'No rest timer'}</span>
                </>
              }
              end={<Amount text={amountLabel(ex)} />}
              open={expandedExId === ex.id}
              onClick={() => setExpandedExId(expandedExId === ex.id ? null : ex.id)}
            >
              <span className="font-semibold">Form cue: </span>
              {ex.cue}
              {ex.amount && <p className="mt-1">{ex.amount}</p>}
              <EasierNote text={ex.easier} />
              <SafetyNotes items={ex.safety} />
            </Row>
          ))}
        </div>
      </Card>

      {/* Not in a card: seven days of 48 px need the whole width of a small phone. */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h3 className="font-display text-heading font-extrabold text-text">This week</h3>
          <span className="number font-mono text-sm text-muted">{weekDays.filter((d) => d.done).length} / 7 days</span>
        </div>
        <div className="-mx-4 mt-2 flex flex-wrap">
          {weekDays.map((day) => {
            const selected = day.iso === selectedDayIso;
            return (
              <button
                key={day.iso}
                type="button"
                aria-pressed={selected}
                aria-label={`${day.name}${day.done ? ', trained' : ''}${day.isToday ? ', now' : ''}`}
                onClick={() => setSelectedDayIso(day.iso)}
                className="min-h-18 min-w-min flex-1 p-0.5 text-sm"
              >
                <span
                  className={`flex h-full min-w-11 flex-col items-center justify-center rounded-xl border py-1.5 leading-tight ${
                    selected
                      ? 'border-strong bg-strong text-on-strong'
                      : day.done
                        ? 'border-line bg-control text-text'
                        : 'border-transparent text-muted'
                  }`}
                >
                  <span className="font-medium">{day.label}</span>
                  <span className="number font-mono font-bold">{day.dayNum}</span>
                  {day.done ? (
                    <Check className={`my-px size-4 stroke-[3] ${selected ? 'text-signal' : 'text-park'}`} />
                  ) : (
                    <span className="font-bold">{day.isToday ? 'Now' : '—'}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-2 text-base text-muted">
          {selectedDaySessions.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <span className="min-w-min flex-1 basis-0 font-semibold text-text">{selectedDaySessions[0].title}</span>
              <Button kind="quiet" onClick={() => onNavigateTab('progress')}>
                See log
              </Button>
            </div>
          ) : isTodaySelected ? (
            <p>
              Ready when you reach the bars. Tap <span className="font-semibold text-text">Start workout</span> above.
            </p>
          ) : (
            <p>Recovery day. Wrist prep or light hangs.</p>
          )}
        </div>
      </section>

      <Card>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-sm font-medium text-muted">To Level {Math.min(12, levelInfo.level + 1)}</span>
          <span className="number font-mono text-sm font-bold">
            {levelInfo.xpInLevel} / {levelInfo.xpNeeded} XP ({levelInfo.progressPct}%)
          </span>
        </div>
        <ProgressBar percent={levelInfo.progressPct} />
      </Card>
    </div>
  );
}

function PathCard({ path, value, onOpen, children }: { path: PathKey; value: string; onOpen: (path: PathKey) => void; children: ReactNode }) {
  return (
    <div className="flex w-54 shrink-0 snap-start">
      <Card onClick={() => onOpen(path)}>
        <span className="flex items-center justify-between gap-2">
          <Label tone={PATHS[path].tone}>{PATHS[path].label}</Label>
          <ArrowRight className="size-4 shrink-0 text-muted rtl:-scale-x-100" />
        </span>
        <span className="mt-3 mb-2 block font-display text-heading leading-none font-black">
          <span className="number">{value}</span>
        </span>
        <span className="block text-sm text-muted">{children}</span>
      </Card>
    </div>
  );
}

/** `4×6 · +32.5kg`: a new line only after the dot. */
function Amount({ text }: { text: string }) {
  return (
    <span className="number block w-min font-mono text-sm font-bold">
      {text.split(/(?<=·) /).map((part, index) => (
        <Fragment key={index}>
          {index > 0 && ' '}
          <span className="whitespace-nowrap">{part}</span>
        </Fragment>
      ))}
    </span>
  );
}
