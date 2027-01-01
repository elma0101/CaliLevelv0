import { Check, Copy, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { version } from '../../package.json';
import { SKILL_ROADMAPS, countMasteredSteps, computeLevelFromXp, getBestPr, getLevelTitle } from '../data/calilevelData';
import type { AppState, ThemeMode } from '../types';
import { BottomSheet, Button, Card, Choices } from '../ui';
import { BackupSection, Message, useExport, type BackupActions } from './BackupSection';

interface ProfileViewProps extends BackupActions {
  state: AppState;
  onOpenLevelForm: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeSound: (enabled: boolean) => void;
  onDeleteAll: () => void;
}

/** A long word gets smaller letters, so that it fits with large text too. */
const nameSize = (name: string) =>
  `font-display font-black wrap-anywhere ${name.split(/[\s-]/).some((word) => word.length > 9) ? 'text-heading' : 'text-title'}`;

/** The page behind the button in the top bar. Its title is in the top bar. */
export function ProfileView({ state, onOpenLevelForm, onChangeTheme, onChangeSound, onDeleteAll, ...backup }: ProfileViewProps) {
  const { t } = useTranslation(['profile', 'common']);
  const [deleting, setDeleting] = useState(false);
  const { profile } = state;
  const { level } = computeLevelFromXp(profile.xp);

  return (
    <div className="animate-view-in space-y-5 pb-6">
      <div>
        <h2 className={`${nameSize(profile.name)} text-text`}>{profile.name}</h2>
        <p className="mt-1 text-base font-semibold text-signal-text">{t('common:levelTitle', { level, title: getLevelTitle(level) })}</p>
      </div>

      <Card>
        <h2 className="font-display text-heading font-extrabold">{t('training.title')}</h2>
        <dl className="mt-1 divide-y divide-line">
          {[
            [t('training.bodyweight'), <span className="number">{t('training.kg', { kg: profile.bodyweightKg })}</span>],
            [t('training.pullups'), profile.maxPullUps],
            [t('training.dips'), profile.maxDips],
            [
              t('training.how'),
              profile.training === undefined ? t('training.unknown') : profile.training === 'weighted' ? t('training.withWeights') : t('training.withBodyweight'),
            ],
          ].map(([name, value]) => (
            <div key={String(name)} className="flex flex-wrap items-baseline justify-between gap-x-3 py-3 text-base">
              <dt className="text-muted">{name}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <Button className="mt-2 w-full" onClick={onOpenLevelForm}>
          {t('training.change')}
        </Button>
      </Card>

      <ShareCard state={state} />

      <Card>
        <h2 className="font-display text-heading font-extrabold">{t('settings.title')}</h2>
        <p className="mt-3 mb-1 text-base font-semibold">{t('settings.look')}</p>
        <Choices
          label={t('settings.look')}
          options={[
            { key: 'daylight', label: t('settings.light') },
            { key: 'night', label: t('settings.dark') },
          ]}
          value={state.theme}
          onChange={onChangeTheme}
        />
        <p className="mt-4 mb-1 text-base font-semibold">{t('settings.sound')}</p>
        <Choices
          label={t('settings.sound')}
          options={[
            { key: 'on', label: t('settings.on') },
            { key: 'off', label: t('settings.off') },
          ]}
          value={state.soundEnabled ? 'on' : 'off'}
          onChange={(key) => onChangeSound(key === 'on')}
        />
      </Card>

      <BackupSection state={state} {...backup} />

      <Button kind="danger" icon={Trash2} className="w-full" onClick={() => setDeleting(true)}>
        {t('delete.open')}
      </Button>
      <p className="text-center text-sm text-muted">{t('version', { version })}</p>

      {deleting && (
        <DeleteSheet
          state={state}
          onExported={backup.onExported}
          onClose={() => setDeleting(false)}
          onDelete={() => {
            setDeleting(false);
            onDeleteAll();
          }}
        />
      )}
    </div>
  );
}

function DeleteSheet({ state, onExported, onClose, onDelete }: { state: AppState; onExported: BackupActions['onExported']; onClose: () => void; onDelete: () => void }) {
  const { t } = useTranslation(['profile', 'common']);
  const { busy, message, exportData } = useExport(state, onExported);
  return (
    <BottomSheet title={t('delete.title')} closeLabel={t('common:close')} onClose={onClose}>
      <p className="text-base">{t('delete.what')}</p>
      <p className="mt-2 text-base font-bold">{t('delete.forever')}</p>
      <div className="mt-5 grid gap-3">
        <Button disabled={busy} onClick={() => void exportData()}>
          {t('delete.export')}
        </Button>
        <Message>{message}</Message>
        <Button kind="danger" icon={Trash2} disabled={busy} onClick={onDelete}>
          {t('delete.yes')}
        </Button>
        <Button onClick={onClose}>{t('common:cancel')}</Button>
      </div>
    </BottomSheet>
  );
}

function ShareCard({ state: { profile, weightedPrs, masteredStepIds } }: { state: AppState }) {
  const { t } = useTranslation(['profile', 'common']);
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);
  const { level } = computeLevelFromXp(profile.xp);
  const title = getLevelTitle(level);
  const pullupKg = getBestPr(weightedPrs, 'pullup', profile.bodyweightKg).addedKg;
  const dipKg = getBestPr(weightedPrs, 'dip', profile.bodyweightKg).addedKg;

  const copy = async () => {
    const text = t('share.text', {
      name: profile.name,
      level,
      title,
      pullups: profile.maxPullUps,
      dips: profile.maxDips,
      pullupKg,
      dipKg,
      done: countMasteredSteps(masteredStepIds),
      all: SKILL_ROADMAPS.reduce((sum, roadmap) => sum + roadmap.steps.length, 0),
    });
    try {
      await navigator.clipboard.writeText(text);
      setResult('copied');
      window.setTimeout(() => setResult((now) => (now === 'copied' ? null : now)), 2200);
    } catch (error) {
      console.error(error);
      setResult('failed');
    }
  };

  return (
    <div>
      <h2 className="font-display text-heading font-extrabold text-text">{t('share.title')}</h2>
      <section className="concrete-grid mt-2 rounded-2xl bg-photo p-4 text-on-photo">
        <p className="text-sm text-on-photo-muted">{t('share.card')}</p>
        <p className={`mt-1 ${nameSize(profile.name)}`}>{profile.name}</p>
        <p className="mt-1 text-sm font-semibold text-on-photo-signal">{t('common:levelTitle', { level, title })}</p>
        <dl className="my-4 flex flex-wrap gap-x-3 gap-y-4 border-y border-on-photo/15 py-4">
          {[
            [t('training.pullups'), profile.maxPullUps],
            [t('training.dips'), profile.maxDips],
            [t('share.weightedPullup'), t('common:load', { kg: pullupKg })],
            [t('share.weightedDip'), t('common:load', { kg: dipKg })],
          ].map(([name, value]) => (
            <div key={name} className="min-w-min flex-1 basis-[40%]">
              <dt className="text-sm text-on-photo-muted">{name}</dt>
              <dd className="mt-0.5 font-mono text-xl font-bold">
                <span className="number">{value}</span>
              </dd>
            </div>
          ))}
        </dl>
        <Button icon={result === 'copied' ? Check : Copy} className="w-full" onClick={() => void copy()}>
          <span aria-live="polite">{result === 'copied' ? t('share.copied') : t('share.copy')}</span>
        </Button>
        <Message>{result === 'failed' ? t('share.failed') : ''}</Message>
      </section>
    </div>
  );
}
