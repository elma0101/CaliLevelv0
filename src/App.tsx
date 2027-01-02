import { Activity, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { Activity as TodayIcon, ArrowLeft, BarChart3, CircleUser, Compass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LevelForm, type LevelAnswers } from './components/LevelForm';
import { PainCheckScreen } from './components/PainCheckScreen';
import { PathsView } from './components/PathsView';
import { ProfileView } from './components/ProfileView';
import { ProgressView } from './components/ProgressView';
import { StepPage, findStep } from './components/StepPage';
import { DamagedDataNotice, NotMovedNotice, OpeningScreen, SaveFailedNotice, UnreadDataScreen } from './components/StorageNotices';
import { TodayView } from './components/TodayView';
import { UnfinishedWorkoutScreen } from './components/UnfinishedWorkoutScreen';
import { WorkoutPlayer } from './components/WorkoutPlayer';
import {
  calculateCalibration,
  computeEstimated1Rm,
  computeLevelFromXp,
  createInitialState,
} from './data/calilevelData';
import { choicesAfterLevelForm } from './data/easier';
import { hurtOn, isHurtToday, joinHurt } from './data/pain';
import type { AppStorage } from './storage/appStorage';
import { openStorage, startAgain } from './storage/openStorage';
import type { Opened } from './storage/phoneStorage';
import {
  AppState,
  CompletedSession,
  FocusMode,
  Joint,
  LiftId,
  LocalChallenge,
  PainCheck,
  PathKey,
  TabKey,
  WorkoutPlan,
  WorkoutProgress,
} from './types';
import { Button, IconButton, TabBar, Toast, TopBar } from './ui';
import { mergeBackup } from './utils/backup';
import { localDate } from './utils/date';
import { minimizeApp, setStatusBar, useBack, useBackButton } from './utils/native';
import { cancelRestNotice } from './utils/restNotice';
import { buildSession } from './utils/workout';

const TABS = [
  { key: 'today', icon: TodayIcon },
  { key: 'paths', icon: Compass },
  { key: 'progress', icon: BarChart3 },
] as const;
/** A page lies over the tab, or over another page. Back closes it. */
type Page = 'profile' | 'step' | 'levelForm';
type Screen = TabKey | Page | 'workout';

/** In `npm run dev` and in the test app. A normal build does not contain it: e2e/build.spec.ts checks that. */
const ComponentPage =
  import.meta.env.DEV || import.meta.env.MODE === 'test-app' ? lazy(() => import('./ui/page/ComponentPage')) : null;
/** Only on the phone: a browser does not have this storage. */
const StorageCheck = import.meta.env.DEV || import.meta.env.MODE === 'test-app' ? lazy(() => import('./storage/StorageCheck')) : null;

export default function App() {
  const [opened, setOpened] = useState<Opened | null>(null);
  const [retried, setRetried] = useState(false);
  const open = () => void openStorage().then(setOpened);
  useEffect(open, []);
  // The app is in front again: the notification of a rest is not needed.
  useEffect(cancelRestNotice, []);

  if (!opened) return <OpeningScreen />;
  const { storage, result, notMoved } = opened;
  if (result.status === 'unread') {
    return (
      <UnreadDataScreen
        retried={retried}
        onRetry={() => {
          setRetried(true);
          open();
        }}
        onStartAgain={async (backup) => {
          const next = await startAgain(backup);
          if (next) setOpened(next);
          return next !== null;
        }}
      />
    );
  }
  return <LoadedApp storage={storage} initialState={result.state} damaged={result.damaged} notMoved={notMoved} initialUnfinished={result.unfinished} />;
}

interface LoadedAppProps {
  storage: AppStorage;
  initialState: AppState;
  damaged: boolean;
  notMoved: boolean;
  initialUnfinished: WorkoutProgress | null;
}

function LoadedApp({ storage, initialState, damaged, notMoved, initialUnfinished }: LoadedAppProps) {
  const { t } = useTranslation(['common', 'paths', 'levelForm']);
  const [state, setState] = useState<AppState>(initialState);
  const [showDamaged, setShowDamaged] = useState(damaged);
  const [showNotMoved, setShowNotMoved] = useState(notMoved);
  const [saving, setSaving] = useState<'saved' | 'saving' | 'failed'>('saved');
  const saveFailed = saving === 'failed';
  const lastSave = useRef(0);
  /** "Delete everything" was pressed, and the copies are still there. */
  const deletingRef = useRef(false);
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  /** The newest last. */
  const [pages, setPages] = useState<Page[]>(initialState.profile.calibrated ? [] : ['levelForm']);
  const [stepId, setStepId] = useState('');
  const page = pages.at(-1);
  /** A tab that was opened stays there, hidden: with what is open in it, and its place. */
  const [openedTabs, setOpenedTabs] = useState<TabKey[]>(['today']);
  /** Where a screen was when another one came over it. */
  const places = useRef<Partial<Record<Screen, { top: number; focus: Element | null }>>>({});
  const pageClosed = useRef(false);
  const [activePath, setActivePath] = useState<PathKey>('skills');
  const [activeWorkout, setActiveWorkout] = useState<WorkoutPlan | null>(null);
  /** Before it starts: does anything hurt? */
  const [checking, setChecking] = useState<WorkoutPlan | null>(null);
  const [painAnswers, setPainAnswers] = useState<PainCheck>();
  const screen: Screen = activeWorkout || checking ? 'workout' : (page ?? activeTab);
  const [unfinished, setUnfinished] = useState(initialUnfinished);
  // The running workout. Not null: it is not in the history yet, so its saved copy must stay.
  const progressRef = useRef(initialUnfinished);
  const [progressFailed, setProgressFailed] = useState(false);
  const [showComponents, setShowComponents] = useState(window.location.hash === '#components');
  const [toast, setToast] = useState<string | null>(null);

  // Sync theme class on <html> for Tailwind v4 @custom-variant dark
  useEffect(() => {
    const root = document.documentElement;
    const isDark = state.theme === 'night';
    root.classList.toggle('dark', isDark);
    setStatusBar(isDark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', getComputedStyle(root).getPropertyValue('--color-page').trim());
    }
  }, [state.theme]);

  const persist = async (next: AppState): Promise<boolean> => {
    const turn = ++lastSave.current;
    setSaving((now) => (now === 'failed' ? now : 'saving'));
    const deleteCopies = deletingRef.current;
    const saved = await storage.save(next, { endWorkout: !progressRef.current, deleteCopies });
    if (saved && deleteCopies) deletingRef.current = false;
    // A newer save has its own answer.
    if (turn === lastSave.current) setSaving(saved ? 'saved' : 'failed');
    return saved;
  };

  // Opening the app saves nothing: only a change does.
  // A layout effect, so that a message of success is never seen before it is saved.
  useLayoutEffect(() => {
    if (state !== initialState) void persist(state);
  }, [state, initialState]);

  const keepPlace = () => {
    places.current[screen] = { top: window.scrollY, focus: document.activeElement };
  };

  const show = (tab: TabKey) => {
    keepPlace();
    setPages([]);
    setActiveTab(tab);
    setOpenedTabs((opened) => (opened.includes(tab) ? opened : [...opened, tab]));
  };

  const openPage = (next: Page) => {
    keepPlace();
    delete places.current[next];
    setPages((open) => [...open, next]);
  };

  const closePage = () => {
    pageClosed.current = true;
    setPages((open) => open.slice(0, -1));
  };

  useLayoutEffect(() => {
    const place = places.current[screen];
    window.scrollTo(0, place?.top ?? 0);
    // Back to the button that opened the page.
    if (pageClosed.current && place?.focus instanceof HTMLElement) place.focus.focus({ preventScroll: true });
    pageClosed.current = false;
  }, [screen]);

  useBack(page !== undefined, closePage);
  useBackButton(() => (activeTab === 'today' ? minimizeApp() : show('today')));

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2400);
  };

  const handleRetrySave = async () => {
    if (await persist(state)) showToast(t('toast.allSaved'));
  };

  const levelInfo = computeLevelFromXp(state.profile.xp);
  // Before the level form, it is only a number to start with.
  const bodyweightKg = state.profile.calibrated ? state.profile.bodyweightKg : undefined;

  const handleSetFocus = (focus: FocusMode) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, focus },
    }));
  };

  const handleJumpToPath = (path: PathKey) => {
    show('paths');
    if (path === activePath) return;
    // Another path: its beginning.
    setActivePath(path);
    delete places.current.paths;
  };

  const handleToggleSkillStep = (stepId: string) => {
    setState((prev) => {
      const already = prev.masteredStepIds.includes(stepId);
      const nextMastered = already
        ? prev.masteredStepIds.filter((id) => id !== stepId)
        : [...prev.masteredStepIds, stepId];
      const nextXp = Math.max(0, prev.profile.xp + (already ? -80 : 80));
      const nextLevel = computeLevelFromXp(nextXp).level;
      return {
        ...prev,
        masteredStepIds: nextMastered,
        profile: { ...prev.profile, xp: nextXp, level: nextLevel },
      };
    });
    showToast(
      state.masteredStepIds.includes(stepId)
        ? t('toast.stepUndone')
        : t('toast.stepDone'),
    );
  };

  const handleToggleCircuitComplete = (circuitId: string) => {
    setState((prev) => {
      const already = prev.completedCircuitIds.includes(circuitId);
      const nextIds = already
        ? prev.completedCircuitIds.filter((id) => id !== circuitId)
        : [...prev.completedCircuitIds, circuitId];
      const nextXp = Math.max(0, prev.profile.xp + (already ? -60 : 60));
      const nextLevel = computeLevelFromXp(nextXp).level;
      return {
        ...prev,
        completedCircuitIds: nextIds,
        profile: { ...prev.profile, xp: nextXp, level: nextLevel },
      };
    });
    showToast(
      state.completedCircuitIds.includes(circuitId)
        ? t('toast.circuitUndone')
        : t('toast.circuitDone'),
    );
  };

  const handleLogWeightedPr = (lift: LiftId, addedKg: number, reps: number) => {
    setState((prev) => {
      const est1Rm = computeEstimated1Rm(addedKg, reps, prev.profile.bodyweightKg);
      const entry = {
        id: `pr-${Date.now()}`,
        date: localDate(new Date()),
        lift,
        addedKg,
        reps,
        bodyweightKg: prev.profile.bodyweightKg,
        estimated1RmKg: est1Rm,
      };
      const nextXp = prev.profile.xp + 40;
      const nextLevel = computeLevelFromXp(nextXp).level;
      return {
        ...prev,
        weightedPrs: [...prev.weightedPrs, entry],
        profile: { ...prev.profile, xp: nextXp, level: nextLevel },
      };
    });
    showToast(t('toast.record', { kg: addedKg, reps }));
  };

  const handleStartWorkout = (plan: WorkoutPlan) => {
    keepPlace();
    setChecking(plan);
  };

  const handleChecked = (plan: WorkoutPlan, pain: PainCheck) => {
    setChecking(null);
    if (page === 'step') setPages((open) => open.slice(0, -1));
    progressRef.current = null;
    setProgressFailed(false);
    setPainAnswers(pain);
    setActiveWorkout(plan);
  };

  const handleProgress = (progress: WorkoutProgress) => {
    progressRef.current = progress;
    void storage.saveWorkout(progress).then((saved) => setProgressFailed(!saved));
  };

  const handleHurt = (joint: Joint | null, exerciseId: string) => {
    const date = localDate(new Date());
    setState((prev) => ({
      ...prev,
      hurtToday: joinHurt(isHurtToday(prev.hurtToday) && prev.hurtToday.date === date ? prev.hurtToday : undefined, {
        date,
        joints: joint ? [joint] : [],
        ended: [exerciseId],
        ...(joint === null && { elsewhere: true }),
      }),
    }));
  };

  const handleCancelWorkout = () => {
    progressRef.current = null;
    void storage.clearWorkout();
    pageClosed.current = true;
    setActiveWorkout(null);
  };

  const handleNothingDone = () => {
    handleCancelWorkout();
    showToast(t('toast.nothingDone'));
  };

  /** At the last set, before the summary: closing the app there must not lose the workout. */
  const handleCompleteWorkout = (session: CompletedSession) => {
    progressRef.current = null;
    setState((prev) => {
      const nextXp = prev.profile.xp + session.xpEarned;
      const nextLevel = computeLevelFromXp(nextXp).level;
      return {
        ...prev,
        sessions: [session, ...prev.sessions],
        profile: { ...prev.profile, xp: nextXp, level: nextLevel },
      };
    });
  };

  const handleFinishWorkout = (session: CompletedSession) => {
    setActiveWorkout(null);
    show('today');
    showToast(t('toast.workout', { xp: session.xpEarned }));
  };

  const handleSaveLevel = (answers: LevelAnswers) => {
    closePage();
    const calc = calculateCalibration(answers.maxPullUps, answers.maxDips, answers.handstandBaseline);
    setState((prev) => {
      const mergedMastered = Array.from(
        new Set([...prev.masteredStepIds, ...calc.starterMastered]),
      );
      return {
        ...prev,
        ...(prev.easierChoices && { easierChoices: choicesAfterLevelForm(prev.easierChoices) }),
        masteredStepIds: mergedMastered,
        profile: {
          ...prev.profile,
          ...answers,
          level: calc.level,
          xp: Math.max(prev.profile.xp, calc.xp),
          calibrated: true,
        },
      };
    });
    showToast(t('toast.level', { level: calc.level }));
  };

  const handleAddGoal = (goal: Omit<LocalChallenge, 'id'>) => {
    setState((prev) => ({
      ...prev,
      challenges: [{ ...goal, id: `ch-${Date.now()}` }, ...prev.challenges],
    }));
    showToast(t('toast.goal'));
  };

  const handleCountGoal = (id: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      challenges: prev.challenges.map((ch) =>
        ch.id !== id
          ? ch
          : {
              ...ch,
              currentValue: Math.max(
                0,
                Math.min(ch.targetValue, Math.round((ch.currentValue + delta) * 10) / 10),
              ),
            },
      ),
    }));
  };

  const handleRemoveGoal = (id: string) => {
    setState((prev) => ({
      ...prev,
      challenges: prev.challenges.filter((ch) => ch.id !== id),
    }));
  };

  const handleDeleteAll = () => {
    const fresh = createInitialState();
    deletingRef.current = true;
    setShowDamaged(false);
    setState({ ...fresh, theme: state.theme });
    openPage('levelForm');
    showToast(t('toast.deleted'));
  };

  const handleImport = (backup: AppState) => {
    setState((prev) => mergeBackup(prev, backup));
    showToast(t('toast.imported'));
  };

  const views: Record<TabKey | 'profile', () => ReactNode> = {
    today: () => (
      <TodayView
        state={state}
        onSetFocus={handleSetFocus}
        onStartWorkout={handleStartWorkout}
        onOpenLevelForm={() => openPage('levelForm')}
        onJumpToPath={handleJumpToPath}
        onNavigateTab={show}
      />
    ),
    paths: () => (
      <PathsView
        state={state}
        activePath={activePath}
        onChangePath={setActivePath}
        onOpenStep={(id) => {
          setStepId(id);
          openPage('step');
        }}
        onToggleCircuitComplete={handleToggleCircuitComplete}
        onLogWeightedPr={handleLogWeightedPr}
        saved={saving === 'saved'}
        onStartWorkout={handleStartWorkout}
      />
    ),
    progress: () => (
      <ProgressView
        state={state}
        onGoToToday={() => show('today')}
        onAddGoal={handleAddGoal}
        onCountGoal={handleCountGoal}
        onRemoveGoal={handleRemoveGoal}
      />
    ),
    profile: () => (
      <ProfileView
        state={state}
        onOpenLevelForm={() => openPage('levelForm')}
        onChangeTheme={(theme) => setState((prev) => ({ ...prev, theme }))}
        onChangeSound={(soundEnabled) => setState((prev) => ({ ...prev, soundEnabled }))}
        onExported={(lastBackup) => setState((prev) => ({ ...prev, lastBackup }))}
        onImport={handleImport}
        onDeleteAll={handleDeleteAll}
      />
    ),
  };

  if (unfinished) {
    return (
      <UnfinishedWorkoutScreen
        workout={unfinished}
        onContinue={() => {
          setActiveWorkout(unfinished.plan);
          setUnfinished(null);
        }}
        onSave={() => {
          const session = buildSession(unfinished, bodyweightKg);
          handleCompleteWorkout(session);
          handleFinishWorkout(session);
          setUnfinished(null);
        }}
        onDelete={() => {
          handleCancelWorkout();
          setUnfinished(null);
        }}
      />
    );
  }

  if (ComponentPage && showComponents) {
    return (
      <Suspense>
        <ComponentPage onClose={() => setShowComponents(false)} />
      </Suspense>
    );
  }

  const fullPage = page === 'step' || page === 'levelForm';
  const stepNumber = () => {
    const { roadmap, step } = findStep(stepId);
    return t('paths:stepOf', { order: step.order, count: roadmap.steps.length });
  };
  const title = page === 'step' ? stepNumber() : page === 'levelForm' ? t('levelForm:title') : t('openProfile');
  // The title of a step is in the page itself: it may be long.
  const PageTitle = page === 'step' ? 'p' : 'h1';

  const saveFailedNotice = saveFailed ? <SaveFailedNotice onRetry={() => void handleRetrySave()} /> : null;

  return (
    <div className="app-width relative flex min-h-dvh flex-col bg-page text-text">
      {/* Nothing of the app can be read or pressed behind a workout. */}
      <Activity mode={activeWorkout || checking ? 'hidden' : 'visible'}>
        <TopBar
          start={
            page ? (
              <div className="-ms-3 flex items-center">
                <IconButton icon={ArrowLeft} label={t('back')} onClick={closePage} className="rtl:-scale-x-100" />
                <PageTitle className="font-display text-heading font-black text-text">{title}</PageTitle>
              </div>
            ) : (
              <button type="button" onClick={() => show('today')} className="min-h-12 font-display text-heading font-black text-text">
                CaliLevel
              </button>
            )
          }
          end={
            !page && (
              <>
                <span className="text-sm font-bold text-muted">{t('level', { level: levelInfo.level })}</span>
                <IconButton icon={CircleUser} label={t('openProfile')} onClick={() => openPage('profile')} className="-me-3" />
              </>
            )
          }
          notice={saveFailedNotice}
        />

        {showNotMoved && (
          <div className="px-4 pt-4">
            <NotMovedNotice onClose={() => setShowNotMoved(false)} />
          </div>
        )}

        {showDamaged && (
          <div className="px-4 pt-4">
            <DamagedDataNotice onClose={() => setShowDamaged(false)} />
          </div>
        )}

        {/* What lies under a page stays as it is. */}
        <Activity mode={fullPage ? 'hidden' : 'visible'}>
          <main className="flex-1 px-4 pt-4">
            {openedTabs.map((tab) => (
              <Activity key={tab} mode={tab === screen ? 'visible' : 'hidden'}>
                {views[tab]()}
              </Activity>
            ))}
            {pages.includes('profile') && views.profile()}
            {ComponentPage && page === 'profile' && (
              <Button className="mb-6 w-full" onClick={() => setShowComponents(true)}>
                Component page (test app only)
              </Button>
            )}
            {StorageCheck && page === 'profile' && Capacitor.isNativePlatform() && (
              <Suspense>
                <StorageCheck />
              </Suspense>
            )}
          </main>
          <TabBar
            label={t('tabs.label')}
            items={TABS.map(({ key, icon }) => ({ key, icon, label: t(`tabs.${key}`) }))}
            active={page ? null : activeTab}
            onChange={show}
          />
        </Activity>

        {page === 'step' && (
          <StepPage
            state={state}
            stepId={stepId}
            onToggleMastered={handleToggleSkillStep}
            onTrain={handleStartWorkout}
          />
        )}
        {page === 'levelForm' && <LevelForm profile={state.profile} onSave={handleSaveLevel} />}
      </Activity>

      {checking && (
        <PainCheckScreen
          plan={checking}
          hurt={hurtOn(state, new Date())}
          onStart={handleChecked}
          onBack={() => {
            pageClosed.current = true;
            setChecking(null);
          }}
        />
      )}

      {activeWorkout && (
        <WorkoutPlayer
          painAnswers={painAnswers}
          plan={activeWorkout}
          bodyweightKg={bodyweightKg}
          progress={progressRef.current}
          onProgress={handleProgress}
          progressFailed={progressFailed}
          soundEnabled={state.soundEnabled}
          onToggleSound={() =>
            setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
          }
          mayAskForNotices={!state.askedForNotifications}
          onAskedForNotices={() => setState((prev) => ({ ...prev, askedForNotifications: true }))}
          onHurt={handleHurt}
          onChooseVersion={(exerciseId, easier) => setState((prev) => ({ ...prev, easierChoices: { ...prev.easierChoices, [exerciseId]: easier } }))}
          onCancel={handleCancelWorkout}
          saved={saving === 'saved'}
          saveFailedNotice={saveFailedNotice}
          onComplete={handleCompleteWorkout}
          onNothingDone={handleNothingDone}
          onFinish={handleFinishWorkout}
        />
      )}

      {toast && saving === 'saved' && <Toast>{toast}</Toast>}
    </div>
  );
}
