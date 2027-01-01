import { useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { calculateCalibration, getLevelTitle } from '../data/calilevelData';
import { AthleteProfile } from '../types';
import { useBack } from '../utils/native';

export type Calibration = Pick<
  AthleteProfile,
  'name' | 'bodyweightKg' | 'maxPullUps' | 'maxDips' | 'handstandBaseline' | 'experience' | 'training'
>;

interface ChoiceProps<T extends string> {
  label: string;
  options: readonly { key: T; label: string }[];
  value: T | undefined;
  onChange: (key: T) => void;
}

function Choice<T extends string>({ label, options, value, onChange }: ChoiceProps<T>) {
  return (
    <div role="group" aria-label={label}>
      <div className="text-xs font-semibold text-muted">{label}</div>
      <div className="mt-2 grid auto-cols-fr grid-flow-col gap-1.5 rounded-xl bg-control p-1">
        {options.map((option) => (
          <button
            key={option.key}
            aria-pressed={value === option.key}
            onClick={() => onChange(option.key)}
            className={`min-h-[42px] rounded-lg px-2 text-xs font-bold transition-all whitespace-nowrap ${
              value === option.key
                ? 'bg-signal-fill text-on-fill shadow-sm'
                : 'text-muted'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const EXPERIENCE = [
  { key: 'new', label: 'I am new to it' },
  { key: 'trained', label: 'I trained before' },
] as const;
const TRAINING = [
  { key: 'bodyweight', label: 'Bodyweight' },
  { key: 'weighted', label: 'Weighted' },
] as const;
const HANDSTAND = [
  { key: 'none', label: 'Starting' },
  { key: 'wall', label: 'Wall hold' },
  { key: 'freestanding', label: 'Free 10s+' },
] as const;

interface CalibrationSheetProps {
  profile: AthleteProfile;
  onClose: () => void;
  onSave: (answers: Calibration) => void;
}

export function CalibrationSheet({
  profile,
  onClose,
  onSave,
}: CalibrationSheetProps) {
  const [name, setName] = useState(profile.calibrated ? profile.name : '');
  const [bodyweightKg, setBodyweightKg] = useState(String(profile.bodyweightKg));
  const [maxPullUps, setMaxPullUps] = useState(profile.maxPullUps);
  const [maxDips, setMaxDips] = useState(profile.maxDips);
  const [handstandBaseline, setHandstandBaseline] = useState<AthleteProfile['handstandBaseline']>(
    profile.handstandBaseline,
  );

  const [experience, setExperience] = useState(profile.experience);
  const [training, setTraining] = useState(profile.training);
  const answered = experience !== undefined && training !== undefined;

  useBack(true, onClose);

  const preview = calculateCalibration(maxPullUps, maxDips, handstandBaseline);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim/55 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up app-width overflow-y-auto bg-card p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-text shadow-2xl max-h-[90dvh] rounded-t-3xl"
      >
        <div
          className="mx-auto mb-3.5 h-1.5 w-10 rounded-full bg-line-strong"
        />

        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-signal-text">Level assessment</div>
            <h2 className="font-display mt-0.5 text-4xl font-black leading-none">
              Calibrate your rank
            </h2>
          </div>
          <button
            aria-label="Close calibration"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-control text-text hover:bg-control"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <Choice
            label="Have you trained calisthenics before?"
            options={EXPERIENCE}
            value={experience}
            onChange={(answer) => {
              setExperience(answer);
              if (answer === 'new') setTraining((chosen) => chosen ?? 'bodyweight');
            }}
          />
          <div>
            <Choice label="How do you want to train?" options={TRAINING} value={training} onChange={setTraining} />
            <p className="mt-1.5 text-xs text-muted">
              {training === 'weighted' ? 'You need a dip belt and plates.' : 'You can change this at any time.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted">
                Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-line-strong bg-page px-3.5 text-sm font-medium text-text"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted">
                Bodyweight (kg)
              </label>
              <input
                type="number"
                min={35}
                max={160}
                value={bodyweightKg}
                onChange={(e) => setBodyweightKg(e.target.value)}
                className="font-mono-num mt-1 min-h-[46px] w-full rounded-xl border border-line-strong bg-page px-3.5 text-sm font-bold text-text"
              />
            </div>
          </div>

          {/* Max Pull-Ups */}
          <div className="flex items-center justify-between rounded-xl border border-line bg-page p-3.5">
            <div>
              <div className="text-sm font-bold">Max strict pull-ups</div>
              <div className="text-xs text-muted">Dead hang to chin over bar</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                aria-label="Decrease pull-ups"
                onClick={() => setMaxPullUps((v) => Math.max(0, v - 1))}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-line-strong bg-card"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono-num w-9 text-center text-lg font-bold">{maxPullUps}</span>
              <button
                aria-label="Increase pull-ups"
                onClick={() => setMaxPullUps((v) => Math.min(40, v + 1))}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-line-strong bg-card"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Max Dips */}
          <div className="flex items-center justify-between rounded-xl border border-line bg-page p-3.5">
            <div>
              <div className="text-sm font-bold">Max strict dips</div>
              <div className="text-xs text-muted">Parallel bars, full lockout</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                aria-label="Decrease dips"
                onClick={() => setMaxDips((v) => Math.max(0, v - 1))}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-line-strong bg-card"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono-num w-9 text-center text-lg font-bold">{maxDips}</span>
              <button
                aria-label="Increase dips"
                onClick={() => setMaxDips((v) => Math.min(60, v + 1))}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-line-strong bg-card"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <Choice label="Handstand baseline" options={HANDSTAND} value={handstandBaseline} onChange={setHandstandBaseline} />

          {/* Live Calculated Level Preview */}
          <div className="flex items-center justify-between rounded-2xl bg-photo p-4 text-on-photo">
            <div>
              <div className="text-xs text-on-photo-muted">Estimated starting rank</div>
              <div className="font-display text-3xl font-black leading-none">
                Level {preview.level} · {getLevelTitle(preview.level)}
              </div>
            </div>
            <div className="font-mono-num text-right text-xs text-on-photo">
              {preview.starterMastered.length} steps
              <br />
              unlocked
            </div>
          </div>

          <button
            onClick={() => {
              const kg = Math.min(160, Math.max(35, Number(bodyweightKg) || profile.bodyweightKg));
              onSave({ name: name.trim() || 'Athlete', bodyweightKg: kg, maxPullUps, maxDips, handstandBaseline, experience, training });
              onClose();
            }}
            disabled={!answered}
            className="min-h-[52px] w-full rounded-xl bg-signal-fill text-sm font-bold text-on-fill transition-colors active:scale-[0.98] disabled:bg-control disabled:text-muted"
          >
            {answered ? 'Save & update my plan' : 'Answer the first two questions'}
          </button>
        </div>
      </div>
    </div>
  );
}
