import { ArrowRight, Activity, BarChart3, Compass, Play, Sun, Trash2, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { IMAGES } from '../../data/calilevelData';
import { useBack } from '../../utils/native';
import {
  ActionBar,
  BottomSheet,
  Button,
  Card,
  Choices,
  Chosen,
  IconButton,
  Label,
  Notice,
  NumberTile,
  PictureCard,
  ProgressBar,
  Row,
  SetMarks,
  Stepper,
  TabBar,
  TextField,
  Timer,
  Toast,
  TopBar,
  Values,
} from '..';

const TABS = [
  { key: 'today', label: 'Today', icon: Activity },
  { key: 'paths', label: 'Paths', icon: Compass },
  { key: 'progress', label: 'Progress', icon: BarChart3 },
];
const ARABIC_TABS = ['اليوم', 'المسارات', 'التقدم'].map((label, index) => ({ ...TABS[index]!, label }));
/** The hardest case for white text. */
const WHITE_PHOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="9" height="9" fill="white"/></svg>')}`;
const LONG = 'Chest-to-bar pull-up with a slow way down and a full stop at the bottom';

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-heading font-black">{title}</h2>
      {children}
    </section>
  );
}

function Case({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm text-muted">{name}</p>
      {children}
    </div>
  );
}

const Arabic = ({ children }: { children: ReactNode }) => (
  <div lang="ar" dir="rtl" className="space-y-3">
    {children}
  </div>
);

/** Every component in every state. Only in `npm run dev` and in the test app. */
export default function ComponentPage({ onClose }: { onClose: () => void }) {
  const root = document.documentElement;
  const [theme, setTheme] = useState(root.classList.contains('dark') ? 'dark' : 'light');
  const [size, setSize] = useState('100');
  const [direction, setDirection] = useState('ltr');
  const [focus, setFocus] = useState('balanced');
  const [long, setLong] = useState('new');
  const [arabic, setArabic] = useState('balanced');
  const [tab, setTab] = useState('today');
  const [load, setLoad] = useState(22.5);
  const [open, setOpen] = useState(true);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState(false);
  useBack(true, onClose);

  useEffect(() => {
    const wasDark = root.classList.contains('dark');
    return () => {
      root.classList.toggle('dark', wasDark);
      root.style.fontSize = '';
      root.dir = '';
    };
  }, [root]);
  useEffect(() => {
    root.classList.toggle('dark', theme === 'dark');
    root.style.fontSize = size === '100' ? '' : '200%';
    root.dir = direction;
  }, [root, theme, size, direction]);

  return (
    <div data-component-page className="app-width flex min-h-dvh flex-col bg-page text-text">
      <TopBar
        start={<h1 className="font-display text-heading font-black">Components</h1>}
        end={<IconButton icon={X} label="Close the component page" onClick={onClose} />}
      />
      <main className="flex-1 space-y-10 p-4">
        <Group title="Show as">
          <Choices label="Colours" value={theme} onChange={setTheme} options={[{ key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' }]} />
          <Choices label="Text size" value={size} onChange={setSize} options={[{ key: '100', label: '100 %' }, { key: '200', label: '200 %' }]} />
          <Choices
            label="Direction"
            value={direction}
            onChange={setDirection}
            options={[{ key: 'ltr', label: 'Left to right' }, { key: 'rtl', label: 'Right to left' }]}
          />
        </Group>

        <Group title="Button">
          {(['main', 'secondary', 'quiet', 'danger'] as const).map((kind) => (
            <Case key={kind} name={`${kind}: normal, pressed, disabled, long`}>
              <div className="flex flex-wrap gap-2">
                <Button kind={kind} icon={kind === 'danger' ? Trash2 : Play}>
                  {kind === 'danger' ? 'Delete' : 'Start'}
                </Button>
                <Button kind={kind} data-pressed>
                  Pressed
                </Button>
                <Button kind={kind} disabled>
                  Disabled
                </Button>
                <Button kind={kind} icon={kind === 'danger' ? Trash2 : Play}>
                  {LONG}
                </Button>
              </div>
            </Case>
          ))}
          <Arabic>
            <Button kind="main" icon={Play} className="w-full">
              ابدأ التمرين
            </Button>
          </Arabic>
        </Group>

        <Group title="Icon button">
          <Case name="normal, pressed, disabled, outlined">
            <div className="flex flex-wrap gap-2">
              <IconButton icon={Sun} label="Normal" />
              <IconButton icon={Sun} label="Pressed" data-pressed />
              <IconButton icon={Sun} label="Disabled" disabled />
              <IconButton icon={Sun} label="Outlined" outlined />
            </div>
          </Case>
        </Group>

        <Group title="Card, label and progress bar">
          <Card>
            <Label>Muted</Label> · <Label tone="signal">Skills</Label> · <Label tone="park">Endurance</Label> · <Label tone="iron">Weighted</Label>
            <div className="mt-3 space-y-3">
              <ProgressBar percent={35} label="Skills" />
              <ProgressBar percent={100} tone="park" label="Endurance" />
              <ProgressBar percent={0} tone="iron" label="Weighted" />
            </div>
          </Card>
          <Card onClick={() => undefined}>
            <span className="flex items-center justify-between gap-2">
              A card that is a button
              <ArrowRight className="size-5 shrink-0 text-muted rtl:-scale-x-100" />
            </span>
          </Card>
          <Card selected onClick={() => undefined}>
            <span className="flex items-center justify-between gap-2">
              The chosen one of several cards
              <Chosen />
            </span>
          </Card>
        </Group>

        <Group title="Values">
          <Card>
            <Values items={[{ name: 'Push-Ups', value: '12 reps' }, { name: LONG, value: <span className="number font-mono">+102.5 kg</span> }]} />
          </Card>
        </Group>

        <Group title="Row">
          <Card className="divide-y divide-line overflow-hidden">
            <Row title="Plain row" detail="Not a button" end={<span className="number font-mono font-bold">4 × 8</span>} />
            <Row
              start={<span className="number font-mono text-sm font-bold text-muted">01</span>}
              title={LONG}
              detail={<Label tone="iron">Weighted</Label>}
              end={<span className="number font-mono text-sm font-bold">4×6 · +32.5kg</span>}
              open={open}
              onClick={() => setOpen(!open)}
            >
              What is inside an opened row.
            </Row>
            <Row title="Closed row" onClick={() => undefined}>
              Hidden
            </Row>
            <Row title="A row that opens a page" detail={LONG} end="3 exercises" onClick={() => undefined} />
          </Card>
          <Arabic>
            <Card className="divide-y divide-line overflow-hidden">
              <Row title="سحب بالوزن" detail="راحة ١٢٠ ثانية" end={<span className="number font-mono font-bold">4 × 8 · +20 kg</span>} onClick={() => undefined}>
                شرح
              </Row>
            </Card>
          </Arabic>
        </Group>

        <Group title="Picture card">
          {(
            [
              ['photo', IMAGES.heroPark],
              ['white photo', WHITE_PHOTO],
              ['no photo', '/missing.jpg'],
            ] as const
          ).map(([name, src]) => (
            <Case key={name} name={name}>
              <PictureCard src={src} alt="" top={<span>5 moves · 40 min</span>}>
                <h3 className="font-display text-title font-black">Full Park Session</h3>
                <p className="mt-1 text-sm">{LONG}</p>
                <Button kind="main" icon={Play} className="mt-3 w-full">
                  Start workout
                </Button>
              </PictureCard>
            </Case>
          ))}
          <Case name="a button, chosen">
            <PictureCard src={WHITE_PHOTO} alt="" className="min-h-36 w-57" selected onClick={() => undefined} top={<Chosen className="text-on-photo" />}>
              <span className="font-display text-heading font-black">Handstand</span>
            </PictureCard>
          </Case>
          <Arabic>
            <PictureCard src={WHITE_PHOTO} alt="" top={<span>خمسة تمارين</span>}>
              <h3 className="font-display text-title font-black">حصة كاملة في الحديقة</h3>
            </PictureCard>
          </Arabic>
        </Group>

        <Group title="Number tile">
          <div className="flex flex-wrap gap-2.5">
            <NumberTile label="Sessions" value="3" detail="120 min" />
            <NumberTile label="Weighted PR" value={"+22.5\u00a0/ 37.5"} detail="kg Pull / Dip" />
            <NumberTile label="Total" value="1,234,567 XP" />
          </div>
          <Arabic>
            <div className="flex flex-wrap gap-2.5">
              <NumberTile label="الحصص" value="3" detail="هذا الأسبوع" />
              <NumberTile label="الوزن" value={"+22.5\u00a0/ 37.5\u00a0kg"} />
            </div>
          </Arabic>
        </Group>

        <Group title="Choices">
          <Case name="short words, one selected">
            <Choices
              label="Short words"
              value={focus}
              onChange={setFocus}
              options={['Balanced', 'Skills', 'Endurance', 'Weighted'].map((label) => ({ key: label.toLowerCase(), label }))}
            />
          </Case>
          <Case name="long words, one disabled">
            <Choices
              label="Long words"
              value={long}
              onChange={setLong}
              options={[
                { key: 'new', label: 'I have never trained before' },
                { key: 'trained', label: 'I trained before, and I can do ten strict pull-ups' },
                { key: 'other', label: 'Not possible now', disabled: true },
              ]}
            />
          </Case>
          <Arabic>
            <Choices
              label="اختيار"
              value={arabic}
              onChange={setArabic}
              options={[
                { key: 'balanced', label: 'متوازن' },
                { key: 'skills', label: 'مهارات' },
                { key: 'endurance', label: 'تحمّل' },
                { key: 'weighted', label: 'أوزان' },
              ]}
            />
          </Arabic>
        </Group>

        <Group title="Stepper">
          <Card>
            <Stepper
              label="Added weight"
              text={`+${load} kg`}
              value={load}
              step={2.5}
              min={0}
              max={120}
              decreaseLabel="Less weight"
              increaseLabel="More weight"
              onChange={setLoad}
            />
          </Card>
          <Card>
            <Stepper label="At the lowest value" value={0} min={0} max={20} decreaseLabel="Fewer reps" increaseLabel="More reps" onChange={() => undefined} />
          </Card>
        </Group>

        <Group title="Text field">
          <TextField label="Name" placeholder="Your name" hint="Only on this phone." />
          <TextField label="Bodyweight (kg)" defaultValue="500" inputMode="decimal" error="Write a number from 35 to 160." />
          <TextField label="Disabled" defaultValue="Sam" disabled />
          <Arabic>
            <TextField label="الاسم" placeholder="اسمك" hint="على هذا الهاتف فقط." />
          </Arabic>
        </Group>

        <Group title="Notice and toast">
          <Notice title="For your information">Your plan starts on Monday.</Notice>
          <Notice kind="done" title="The backup file was made" />
          <Notice kind="danger" title="Your last changes are not saved" action={<Button>Try again</Button>}>
            The storage may be full.
          </Notice>
          <Arabic>
            <Notice kind="danger" title="لم يتم حفظ التغييرات" action={<Button>حاول مرة أخرى</Button>}>
              قد تكون الذاكرة ممتلئة.
            </Notice>
          </Arabic>
          <Button
            onClick={() => {
              setToast(true);
              window.setTimeout(() => setToast(false), 2400);
            }}
          >
            Show a toast
          </Button>
        </Group>

        <Group title="Bottom sheet">
          <Button onClick={() => setSheet(true)}>Open the sheet</Button>
        </Group>

        <Group title="Training">
          <Timer text="120" label="seconds left" left={0.7} />
          <Timer text="12:30" label="minutes left" left={0.3} />
          <SetMarks total={4} done={1} current={1} label="Set 2 of 4" />
          <SetMarks total={4} done={2} current={2} label="2 of 4 sets done" onOpen={() => undefined} openLabel={(index) => `Change set ${index + 1}`} />
          <SetMarks total={4} done={3} current={3} failed={(index) => index === 1} label="3 of 4 sets done" onOpen={() => undefined} openLabel={(index) => `Change set ${index + 1}`} />
          <SetMarks total={8} done={8} label="8 of 8 sets done" />
          <Arabic>
            <Timer text="90" label="ثانية متبقية" left={0.5} />
          </Arabic>
        </Group>

        <Group title="Action bar">
          <div>
            <ActionBar>
              <Button kind="main" className="w-full">
                Train this step
              </Button>
            </ActionBar>
          </div>
        </Group>

        <Group title="Tab bar">
          <Arabic>
            <TabBar label="شريط" items={ARABIC_TABS} active="paths" onChange={() => undefined} />
          </Arabic>
        </Group>
      </main>
      <TabBar label="Sample" items={TABS} active={tab} onChange={setTab} />

      {toast && <Toast>Step mastered · +80 XP</Toast>}
      {sheet && (
        <BottomSheet
          title="Calibrate your rank"
          closeLabel="Close the sheet"
          onClose={() => setSheet(false)}
          footer={
            <Button kind="main" className="w-full" onClick={() => setSheet(false)}>
              Save
            </Button>
          }
        >
          <div className="space-y-4">
            <p>{LONG}. Back closes this sheet, and the keyboard does not hide the last field.</p>
            <TextField label="Name" />
            <TextField label="Maximum pull-ups" inputMode="numeric" />
            <TextField label="Bodyweight (kg)" inputMode="decimal" />
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
