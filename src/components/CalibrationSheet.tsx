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
      <div className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">{label}</div>
      <div className="mt-2 grid auto-cols-fr grid-flow-col gap-1.5 rounded-xl bg-neutral-200/80 p-1 dark:bg-neutral-800">
        {options.map((option) => (
          <button
            key={option.key}
            aria-pressed={value === option.key}
            onClick={() => onChange(option.key)}
            className={`min-h-[42px] rounded-lg px-2 text-xs font-bold transition-all whitespace-nowrap ${
              value === option.key
                ? 'bg-white text-neutral-950 shadow-sm dark:bg-neutral-950 dark:text-white'
                : 'text-neutral-600 dark:text-neutral-400'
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
  contained?: boolean;
  onClose: () => void;
  onSave: (answers: Calibration) => void;
}

export function CalibrationSheet({
  profile,
  contained = false,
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
      className={`${
        contained
          ? 'absolute inset-0 z-50 flex items-end justify-center'
          : 'fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4'
      } bg-black/55 backdrop-blur-sm`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-sheet-up w-full overflow-y-auto bg-white p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-neutral-950 shadow-2xl dark:bg-neutral-900 dark:text-white ${
          contained
            ? 'max-h-[88%] rounded-t-3xl'
            : 'max-h-[90dvh] max-w-lg rounded-t-3xl sm:rounded-3xl sm:p-6'
        }`}
      >
        <div
          className={`mx-auto mb-3.5 h-1.5 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700 ${
            contained ? '' : 'sm:hidden'
          }`}
        />

        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#E83F0E]">Level assessment</div>
            <h2 className="font-display mt-0.5 text-4xl font-black leading-none">
              Calibrate your rank
            </h2>
          </div>
          <button
            aria-label="Close calibration"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-200"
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
            <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
              {training === 'weighted' ? 'You need a dip belt and plates.' : 'You can change this at any time.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 text-sm font-medium text-neutral-950 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                Bodyweight (kg)
              </label>
              <input
                type="number"
                min={35}
                max={160}
                value={bodyweightKg}
                onChange={(e) => setBodyweightKg(e.target.value)}
                className="font-mono-num mt-1 min-h-[46px] w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 text-sm font-bold text-neutral-950 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
              />
            </div>
          </div>

          {/* Max Pull-Ups */}
          <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 dark:border-neutral-800 dark:bg-neutral-950">
            <div>
              <div className="text-sm font-bold">Max strict pull-ups</div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400">Dead hang to chin over bar</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                aria-label="Decrease pull-ups"
                onClick={() => setMaxPullUps((v) => Math.max(0, v - 1))}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-300 bg-white dark:border-neutral-700 dark:bg-neutral-900"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono-num w-9 text-center text-lg font-bold">{maxPullUps}</span>
              <button
                aria-label="Increase pull-ups"
                onClick={() => setMaxPullUps((v) => Math.min(40, v + 1))}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-300 bg-white dark:border-neutral-700 dark:bg-neutral-900"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Max Dips */}
          <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 dark:border-neutral-800 dark:bg-neutral-950">
            <div>
              <div className="text-sm font-bold">Max strict dips</div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400">Parallel bars, full lockout</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                aria-label="Decrease dips"
                onClick={() => setMaxDips((v) => Math.max(0, v - 1))}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-300 bg-white dark:border-neutral-700 dark:bg-neutral-900"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono-num w-9 text-center text-lg font-bold">{maxDips}</span>
              <button
                aria-label="Increase dips"
                onClick={() => setMaxDips((v) => Math.min(60, v + 1))}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-300 bg-white dark:border-neutral-700 dark:bg-neutral-900"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <Choice label="Handstand baseline" options={HANDSTAND} value={handstandBaseline} onChange={setHandstandBaseline} />

          {/* Live Calculated Level Preview */}
          <div className="flex items-center justify-between rounded-2xl bg-neutral-950 p-4 text-white dark:bg-neutral-950">
            <div>
              <div className="text-xs text-white/65">Estimated starting rank</div>
              <div className="font-display text-3xl font-black leading-none">
                Level {preview.level} · {getLevelTitle(preview.level)}
              </div>
            </div>
            <div className="font-mono-num text-right text-xs text-white/75">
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
            className="min-h-[52px] w-full rounded-xl bg-[#E83F0E] text-sm font-bold text-white transition-colors hover:bg-[#CC340A] active:scale-[0.98] disabled:bg-neutral-300 disabled:text-neutral-700 dark:disabled:bg-neutral-700 dark:disabled:text-neutral-200"
          >
            {answered ? 'Save & update my plan' : 'Answer the first two questions'}
          </button>
        </div>
      </div>
    </div>
  );
}
