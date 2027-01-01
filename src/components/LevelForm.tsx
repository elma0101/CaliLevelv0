import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { calculateCalibration, getLevelTitle } from '../data/calilevelData';
import type { AthleteProfile } from '../types';
import { ActionBar, Button, Card, Choices, Stepper, TextField } from '../ui';

export type LevelAnswers = Pick<
  AthleteProfile,
  'name' | 'bodyweightKg' | 'maxPullUps' | 'maxDips' | 'handstandBaseline' | 'experience' | 'training'
>;

const LIGHTEST_KG = 35;
const HEAVIEST_KG = 160;

/** A page over the tabs. Its title and the way back are in the top bar. Nothing is kept until it is saved. */
export function LevelForm({ profile, onSave }: { profile: AthleteProfile; onSave: (answers: LevelAnswers) => void }) {
  const { t } = useTranslation(['levelForm', 'common']);
  const [name, setName] = useState(profile.calibrated ? profile.name : '');
  const [bodyweight, setBodyweight] = useState(profile.calibrated ? String(profile.bodyweightKg) : '');
  const [bodyweightLeft, setBodyweightLeft] = useState(false);
  const [maxPullUps, setMaxPullUps] = useState(profile.maxPullUps);
  const [maxDips, setMaxDips] = useState(profile.maxDips);
  const [handstandBaseline, setHandstandBaseline] = useState(profile.handstandBaseline);
  const [experience, setExperience] = useState(profile.experience);
  const [training, setTraining] = useState(profile.training);

  // Some keyboards write "82,5".
  const bodyweightKg = Number(bodyweight.replace(',', '.'));
  const bodyweightFits = bodyweightKg >= LIGHTEST_KG && bodyweightKg <= HEAVIEST_KG;

  const places = {
    experience: useRef<HTMLDivElement>(null),
    training: useRef<HTMLDivElement>(null),
    bodyweight: useRef<HTMLDivElement>(null),
  };
  const missing = experience === undefined ? 'experience' : training === undefined ? 'training' : bodyweightFits ? null : 'bodyweight';

  const goTo = (question: keyof typeof places) => {
    if (question === 'bodyweight') setBodyweightLeft(true);
    const place = places[question].current!;
    place.querySelector<HTMLElement>('button, input')!.focus({ preventScroll: true });
    place.scrollIntoView({ block: 'center' });
  };

  const preview = calculateCalibration(maxPullUps, maxDips, handstandBaseline);

  return (
    <>
      <main className="animate-view-in flex-1 space-y-6 px-4 py-4">
        <Question title={t('experience')} place={places.experience}>
          <Choices
            label={t('experience')}
            options={[
              { key: 'new', label: t('new') },
              { key: 'trained', label: t('trained') },
            ]}
            value={experience}
            onChange={(answer) => {
              setExperience(answer);
              if (answer === 'new') setTraining((chosen) => chosen ?? 'bodyweight');
            }}
          />
        </Question>
        <Question title={t('training')} place={places.training}>
          <Choices
            label={t('training')}
            options={[
              { key: 'bodyweight', label: t('bodyweight') },
              { key: 'weighted', label: t('weighted') },
            ]}
            value={training}
            onChange={setTraining}
          />
          <p className="mt-1.5 text-sm text-muted">{training === 'weighted' ? t('needs') : t('change')}</p>
        </Question>

        <TextField label={t('name')} value={name} onChange={(event) => setName(event.target.value)} />
        <div ref={places.bodyweight}>
          <TextField
            label={t('bodyweightKg')}
            inputMode="decimal"
            value={bodyweight}
            onChange={(event) => setBodyweight(event.target.value)}
            onBlur={() => setBodyweightLeft(true)}
            // Not while the first number is being written.
            error={bodyweightLeft && !bodyweightFits ? t('bodyweightWrong', { min: LIGHTEST_KG, max: HEAVIEST_KG }) : undefined}
          />
        </div>

        <Card>
          <Stepper
            label={t('pullups')}
            value={maxPullUps}
            min={0}
            max={40}
            decreaseLabel={t('fewerPullups')}
            increaseLabel={t('morePullups')}
            onChange={setMaxPullUps}
          />
          <p className="mt-2 text-center text-sm text-muted">{t('pullupsHow')}</p>
        </Card>
        <Card>
          <Stepper
            label={t('dips')}
            value={maxDips}
            min={0}
            max={60}
            decreaseLabel={t('fewerDips')}
            increaseLabel={t('moreDips')}
            onChange={setMaxDips}
          />
          <p className="mt-2 text-center text-sm text-muted">{t('dipsHow')}</p>
        </Card>

        <Question title={t('handstand')}>
          <Choices
            label={t('handstand')}
            options={[
              { key: 'none', label: t('starting') },
              { key: 'wall', label: t('wall') },
              { key: 'freestanding', label: t('freestanding') },
            ]}
            value={handstandBaseline}
            onChange={setHandstandBaseline}
          />
        </Question>

        <Card>
          <p className="text-sm text-muted">{t('estimate')}</p>
          <p className="mt-1 font-display text-heading font-black">
            {t('common:levelTitle', { level: preview.level, title: getLevelTitle(preview.level) })}
          </p>
          <p className="mt-1 text-sm text-muted">{t('unlocked', { count: preview.starterMastered.length })}</p>
        </Card>
      </main>

      <ActionBar>
        {missing ? (
          <Button className="min-h-14 w-full" onClick={() => goTo(missing)}>
            {t(missing === 'bodyweight' && !bodyweight.trim() ? 'missing.noBodyweight' : `missing.${missing}`)}
          </Button>
        ) : (
          <Button
            kind="main"
            className="w-full"
            onClick={() => onSave({ name: name.trim() || 'Athlete', bodyweightKg, maxPullUps, maxDips, handstandBaseline, experience, training })}
          >
            {t('save')}
          </Button>
        )}
      </ActionBar>
    </>
  );
}

function Question({ title, place, children }: { title: string; place?: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  return (
    <div ref={place}>
      <p className="mb-1 text-base font-semibold text-text">{title}</p>
      {children}
    </div>
  );
}
