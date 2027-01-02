import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ENDURANCE_CIRCUITS,
  SKILL_ROADMAPS,
  calculateCalibration,
  countMasteredSteps,
  computeLevelFromXp,
  getBestPr,
  getLevelTitle,
} from '../data/calilevelData';
import { formatDay, formatNumber } from '../i18n/format';
import type { AppState, CompletedSession } from '../types';
import { Button, Card, NumberTile, ProgressBar, Row } from '../ui';
import { localDate, useToday } from '../utils/date';
import { groupSets, notEmpty } from '../utils/workout';
import { Goals, type GoalActions } from './Goals';
import { RecordsChart } from './RecordsChart';

interface ProgressViewProps extends GoalActions {
  state: AppState;
  onGoToToday: () => void;
}

/** Nothing was done yet. What came with the level form does not count. */
function isNew({ sessions, weightedPrs, completedCircuitIds, masteredStepIds, profile }: AppState): boolean {
  const { starterMastered } = calculateCalibration(profile.maxPullUps, profile.maxDips, profile.handstandBaseline);
  return sessions.length + weightedPrs.length + completedCircuitIds.length === 0 && masteredStepIds.every((id) => starterMastered.includes(id));
}

export function ProgressView({ state, onGoToToday, ...goalActions }: ProgressViewProps) {
  const { t, i18n } = useTranslation(['progress', 'common']);
  const number = (value: number) => formatNumber(value, i18n.language);
  const goals = <Goals goals={state.challenges} {...goalActions} />;

  if (isNew(state)) {
    return (
      <div className="animate-view-in space-y-5 pb-6">
        <h1 className="font-display text-title font-black text-text">{t('title')}</h1>
        <Card>
          <p className="text-base">{t('empty')}</p>
          <Button kind="main" className="mt-4 w-full" onClick={onGoToToday}>
            {t('toToday')}
          </Button>
        </Card>
        {goals}
      </div>
    );
  }

  const { level } = computeLevelFromXp(state.profile.xp);
  const { bodyweightKg } = state.profile;
  const workouts = notEmpty(state.sessions);
  const minutes = Math.round(workouts.reduce((sum, session) => sum + session.durationSec, 0) / 60);
  const allSteps = SKILL_ROADMAPS.reduce((sum, roadmap) => sum + roadmap.steps.length, 0);
  const steps = countMasteredSteps(state.masteredStepIds);
  const skills = Math.round((steps / allSteps) * 100);
  const endurance = Math.round((state.completedCircuitIds.length / ENDURANCE_CIRCUITS.length) * 100);
  const pullup = getBestPr(state.weightedPrs, 'pullup', bodyweightKg);
  const dip = getBestPr(state.weightedPrs, 'dip', bodyweightKg);
  const weighted = Math.min(100, Math.round(((pullup.est1RmAdded + dip.est1RmAdded) / bodyweightKg / 1.5) * 100));

  return (
    <div className="animate-view-in space-y-5 pb-6">
      <div>
        <p className="text-sm font-medium text-muted">{t('subtitle')}</p>
        <h1 className="mt-0.5 font-display text-title font-black text-text">{t('title')}</h1>
      </div>

      <div className="flex flex-wrap gap-3">
        <NumberTile label={t('level')} value={level} detail={getLevelTitle(level)} />
        <NumberTile label={t('workouts')} value={number(workouts.length)} detail={t('common:minutes', { count: minutes })} />
        <NumberTile label={t('skills')} value={`${steps} / ${allSteps}`} detail={t('skillsDone', { percent: skills })} />
        <NumberTile
          label={t('record')}
          value={
            <>
              <span className="whitespace-nowrap">+{number(pullup.addedKg)} /</span> <span className="whitespace-nowrap">+{number(dip.addedKg)} kg</span>
            </>
          }
          detail={t('recordLifts')}
        />
      </div>

      <Card>
        <RecordsChart records={state.weightedPrs} />
      </Card>

      {goals}

      <Card>
        <h2 className="font-display text-heading font-extrabold">{t('balance')}</h2>
        <div className="mt-3 space-y-4">
          {(
            [
              ['skills', skills, 'signal'],
              ['endurance', endurance, 'park'],
              ['weighted', weighted, 'iron'],
            ] as const
          ).map(([path, percent, tone]) => (
            <div key={path}>
              <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-base font-semibold">
                <span>{t(`common:path.${path}`)}</span>
                <span className="number font-mono text-sm text-muted">{t('percent', { percent })}</span>
              </div>
              <ProgressBar percent={percent} tone={tone} />
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <TenWeeks sessions={workouts} />
      </Card>

      <History sessions={state.sessions} />
    </div>
  );
}

/** Empty, full, or full with a hole: not only a colour. */
function DayMark({ workouts, className = '' }: { workouts: number; className?: string }) {
  return (
    <span className={`flex aspect-square items-center justify-center rounded-sm ${workouts === 0 ? 'bg-control' : 'bg-signal'} ${className}`}>
      {workouts > 1 && <span className="size-2/5 rounded-full bg-card" />}
    </span>
  );
}

/** One column is one week. The last mark is today. */
function TenWeeks({ sessions }: { sessions: CompletedSession[] }) {
  const { t } = useTranslation('progress');
  const today = useToday();
  const days = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { date } of sessions) counts.set(date, (counts.get(date) ?? 0) + 1);
    return Array.from({ length: 70 }, (_, index) => {
      const day = new Date(`${today}T12:00`);
      day.setDate(day.getDate() - (69 - index));
      return counts.get(localDate(day)) ?? 0;
    });
  }, [sessions, today]);
  const trained = days.filter((count) => count > 0).length;
  const twice = days.filter((count) => count > 1).length;

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-display text-heading font-extrabold">{t('weeks.title')}</h2>
        <span className="text-sm text-muted">{t('weeks.days')}</span>
      </div>
      <div
        role="img"
        aria-label={[t('weeks.summary', { count: trained }), ...(twice > 0 ? [t('weeks.twice', { count: twice })] : [])].join(' ')}
        className="mt-3 grid grid-flow-col grid-cols-10 grid-rows-7 gap-1"
      >
        {days.map((count, index) => (
          <DayMark key={index} workouts={count} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm text-muted">
        <span>{t('weeks.start')}</span>
        <span>{t('weeks.end')}</span>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-sm">
        {(['none', 'one', 'more'] as const).map((key, workouts) => (
          <li key={key} className="flex items-center gap-2">
            <DayMark workouts={workouts} className="size-5 shrink-0" />
            {t(`weeks.${key}`)}
          </li>
        ))}
      </ul>
    </>
  );
}

function HistoryItem({ name, children }: { name: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-3">
      <span>{name}</span>
      <span className="text-sm text-muted">{children}</span>
    </li>
  );
}

function History({ sessions }: { sessions: CompletedSession[] }) {
  const { t, i18n } = useTranslation(['progress', 'common']);
  const [openId, setOpenId] = useState<string | null>(null);
  const number = (value: number) => formatNumber(value, i18n.language);
  const newestFirst = useMemo(() => [...sessions].sort((a, b) => b.timestamp - a.timestamp), [sessions]);

  return (
    <Card className="overflow-hidden">
      <h2 className="border-b border-line px-4 py-3.5 font-display text-heading font-extrabold">{t('history.title')}</h2>
      {sessions.length === 0 && <p className="p-4 text-base text-muted">{t('history.none')}</p>}
      <div className="divide-y divide-line">
        {newestFirst.map((session) => (
          <Row
            key={session.id}
            title={session.title}
            detail={
              <>
                <span className="whitespace-nowrap">{formatDay(session.date, i18n.language)}</span> ·{' '}
                <span className="whitespace-nowrap">{t('common:minutes', { count: Math.max(1, Math.round(session.durationSec / 60)) })}</span> ·{' '}
                <span className="whitespace-nowrap">{t('common:sets', { count: session.totalSetsCompleted })}</span>
              </>
            }
            end={<span className="number font-mono text-sm font-bold text-signal-text">{t('common:xp', { count: session.xpEarned })}</span>}
            open={openId === session.id}
            onClick={() => setOpenId(openId === session.id ? null : session.id)}
          >
            {session.highlights.length > 0 && <p className="mb-2 font-semibold text-park">{session.highlights.join(' · ')}</p>}
            <ul className="space-y-2">
              {session.sets
                ? groupSets(session.sets).map(({ name, lines }, index) => (
                    <HistoryItem key={index} name={name}>
                      {lines.map(({ unit, values, addedKg }, line) => (
                        <span key={line} className="block">
                          <span className="number">
                            {t(`common:done.${unit}`, { count: values.length > 1 ? values.length : values[0]!, values: values.map(number).join(' · ') })}
                          </span>
                          {addedKg !== undefined && (
                            <>
                              {' '}
                              <span className="number whitespace-nowrap">({t('common:load', { kg: addedKg })})</span>
                            </>
                          )}
                        </span>
                      ))}
                    </HistoryItem>
                  ))
                : // An older workout: how many sets, and the best one.
                  session.exercises.map((exercise, index) => (
                    <HistoryItem key={index} name={exercise.name}>
                      {t('common:sets', { count: exercise.setsCompleted })} ·{' '}
                      <span className="number">{t(`common:amount.${exercise.unit}`, { count: exercise.bestValue })}</span>
                    </HistoryItem>
                  ))}
            </ul>
          </Row>
        ))}
      </div>
    </Card>
  );
}
