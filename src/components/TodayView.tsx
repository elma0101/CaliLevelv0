import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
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
import { localDate, useToday } from '../utils/date';
import { notEmpty } from '../utils/workout';
import { EasierNote, SafetyNotes } from './RoadmapContent';

interface TodayViewProps {
  state: AppState;
  onSetFocus: (focus: FocusMode) => void;
  onStartWorkout: (plan: WorkoutPlan) => void;
  onOpenLevelForm: () => void;
  onJumpToPath: (path: PathKey) => void;
  onNavigateTab: (tab: TabKey) => void;
}

const FOCUSES: FocusMode[] = ['balanced', 'skills', 'endurance', 'weighted'];
const TONE: Record<PathKey, Tone> = { skills: 'signal', endurance: 'park', weighted: 'iron' };

export function TodayView({
  state,
  onSetFocus,
  onStartWorkout,
  onOpenLevelForm,
  onJumpToPath,
  onNavigateTab,
}: TodayViewProps) {
  const { t, i18n } = useTranslation(['today', 'common']);
  const today = useToday();
  const [expandedExId, setExpandedExId] = useState<string | null>(null);

  const levelInfo = computeLevelFromXp(state.profile.xp);
  const focus = getFocus(state);
  const focusOptions = FOCUSES.filter((key) => key !== 'weighted' || trainsWithWeights(state)).map((key) => ({
    key,
    label: key === 'balanced' ? t('balanced') : t(`common:path.${key}`),
  }));
  const workout = useMemo(
    () => generateTodayWorkout(state, getFocus(state)),
    // The day decides too: some exercises are never done on two days in a row.
    [state, today],
  );

  // Build current Mon-Sun week status from real logged sessions
  const weekDays = useMemo(() => {
    const now = new Date(`${today}T12:00`);
    const dayOfWeek = now.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const sessionDates = new Set(notEmpty(state.sessions).map((s) => s.date));

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now);
      d.setDate(now.getDate() + mondayOffset + i);
      const iso = localDate(d);
      const isToday = iso === today;
      return {
        label: d.toLocaleDateString(i18n.language, { weekday: 'narrow' }),
        name: d.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric' }),
        dayNum: d.getDate(),
        iso,
        isToday,
        done: sessionDates.has(iso),
      };
    });
  }, [state.sessions, i18n.language, today]);

  /** Null: today, also tomorrow. */
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const selectedDayIso = chosenDay ?? today;

  const selectedDaySessions = notEmpty(state.sessions).filter((s) => s.date === selectedDayIso);
  const isTodaySelected = selectedDayIso === today;

  const dayLabel = ({ name, done, isToday }: (typeof weekDays)[number]) => {
    const day = done ? t('trainedDay', { day: name }) : name;
    return isToday ? t('nowDay', { day }) : day;
  };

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
            {t('common:levelTitle', { level: levelInfo.level, title: getLevelTitle(levelInfo.level) })}
          </p>
          <h1 className="mt-0.5 font-display text-title font-black text-text">{t('title')}</h1>
        </div>
        <Button icon={SlidersHorizontal} onClick={onOpenLevelForm} aria-label={t('findLevel')}>
          {t('level')}
        </Button>
      </div>

      <Choices label={t('focus')} options={focusOptions} value={focus} onChange={onSetFocus} />

      <PictureCard
        src={heroImage}
        alt={t('picture', { title: workout.title })}
        className="min-h-72"
        top={
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <bdi>
              {t('common:exercises', { count: workout.exercises.length })} · {t('common:minutes', { count: workout.estimatedMin })}
            </bdi>
            <span className="number font-mono font-bold">{t('common:xp', { count: workout.xpReward })}</span>
          </div>
        }
      >
        <h2 className="font-display text-title font-black">{workout.title}</h2>
        <p className="mt-1 text-sm leading-snug">{workout.subtitle}</p>
        <Button kind="main" icon={Play} className="mt-3.5 w-full" onClick={() => onStartWorkout(workout)}>
          {t('start')}
        </Button>
      </PictureCard>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h3 className="font-display text-heading font-extrabold text-text">{t('paths')}</h3>
          <Button kind="quiet" onClick={() => onNavigateTab('paths')}>
            {t('viewAll')}
          </Button>
        </div>
        <div className="no-scrollbar -mx-4 mt-1 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
          <PathCard path="skills" value={t('steps', { done: masteredSkillsCount, count: totalSkillSteps })} onOpen={onJumpToPath}>
            <ProgressBar percent={Math.round((masteredSkillsCount / totalSkillSteps) * 100)} />
          </PathCard>
          <PathCard path="endurance" value={t('tier', { tier: Math.max(1, highestCircuitTier), count: ENDURANCE_CIRCUITS.length })} onOpen={onJumpToPath}>
            <bdi>{t('circuits', { count: state.completedCircuitIds.length })}</bdi>
          </PathCard>
          <PathCard path="weighted" value={t('loads', { pullup: bestPull.addedKg, dip: bestDip.addedKg })} onOpen={onJumpToPath}>
            {t('bestLoads')}
          </PathCard>
        </div>
      </section>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-x-3 border-b border-line px-4 py-3.5">
          <h3 className="font-display text-heading font-extrabold">{t('plan')}</h3>
          <span className="number font-mono text-sm text-muted">
            {t('common:sets', { count: workout.exercises.reduce((acc, ex) => acc + ex.sets, 0) })}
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
                  <Label tone={TONE[ex.path]}>{t(`common:path.${ex.path}`)}</Label> ·{' '}
                  <span className="whitespace-nowrap">{ex.restSec > 0 ? t('rest', { count: ex.restSec }) : t('noRest')}</span>
                </>
              }
              end={<Amount text={amountLabel(ex)} />}
              open={expandedExId === ex.id}
              onClick={() => setExpandedExId(expandedExId === ex.id ? null : ex.id)}
            >
              <span className="font-semibold">{t('cue')} </span>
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
          <h3 className="font-display text-heading font-extrabold text-text">{t('week')}</h3>
          <span className="number font-mono text-sm text-muted">{t('days', { count: weekDays.filter((d) => d.done).length })}</span>
        </div>
        <div className="-mx-4 mt-2 flex flex-wrap">
          {weekDays.map((day) => {
            const selected = day.iso === selectedDayIso;
            return (
              <button
                key={day.iso}
                type="button"
                aria-pressed={selected}
                aria-label={dayLabel(day)}
                onClick={() => setChosenDay(day.isToday ? null : day.iso)}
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
                    <span className="font-bold">{day.isToday ? t('now') : '—'}</span>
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
                {t('history')}
              </Button>
            </div>
          ) : isTodaySelected ? (
            <p>
              {t('ready')}
            </p>
          ) : (
            <p>{t('recovery')}</p>
          )}
        </div>
      </section>

      <Card>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-sm font-medium text-muted">{t('toLevel', { level: Math.min(12, levelInfo.level + 1) })}</span>
          <span className="number font-mono text-sm font-bold">
            {t('xp', { xp: levelInfo.xpInLevel, needed: levelInfo.xpNeeded, percent: levelInfo.progressPct })}
          </span>
        </div>
        <ProgressBar percent={levelInfo.progressPct} />
      </Card>
    </div>
  );
}

function PathCard({ path, value, onOpen, children }: { path: PathKey; value: string; onOpen: (path: PathKey) => void; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="flex w-54 shrink-0 snap-start">
      <Card onClick={() => onOpen(path)}>
        <span className="flex items-center justify-between gap-2">
          <Label tone={TONE[path]}>{t(`path.${path}`)}</Label>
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

/** `4×6 · +32.5 kg`: a new line only after the dot. */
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
