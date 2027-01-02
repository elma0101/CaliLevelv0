# Design

The look of the app, for everybody who changes a screen. The values are in `src/index.css`, and `src/theme.test.ts` checks them.

## Colours

A component uses only these tokens, for example `bg-card` or `text-muted`. Each has a light and a dark value, so a component never needs `dark:`. No hex colour and no colour of Tailwind, such as `neutral-500`: they do not exist here.

| Token | Use |
|---|---|
| `page` | Behind everything, and inside a card: fields and opened parts |
| `card` | Cards, sheets, tab bar |
| `control` | Behind a group of choices, empty progress, a disabled button |
| `text`, `muted` | Main text, secondary text |
| `line` | Between rows and around cards. Decoration only |
| `line-strong` | A border that is the only sign of a button or a field |
| `strong`, `on-strong` | The strongest button next to the main one, the selected day, and the text on it |
| `signal` | Progress bars, rings and icons. **Never text, never behind text**: it is too weak |
| `signal-fill` | Behind white text: the main button, the selected choice |
| `signal-text` | Orange text, the active tab |
| `park`, `iron` | Endurance, weighted: text, icons, borders |
| `park-fill` | What is done: behind a white check |
| `on-fill` | Text on `signal-fill` and `park-fill` |
| `signal-soft` | Behind the current step |
| `danger` | Delete, errors, safety |
| `photo`, `on-photo`, `on-photo-muted`, `on-photo-park`, `on-photo-signal`, `scrim` | Pictures and dark panels, the same in light and dark |

- Text needs 4.5 : 1. Icons, and borders that are the only sign of something, need 3 : 1.
- A new pair of text and background goes into the list in `src/theme.test.ts`.
- `e2e/contrast.spec.ts` measures every text of the tabs, the level form and the workout where it really is. `e2e/design.spec.ts` does it for every screen and for the components, also on pictures.

## Rules

`src/ui/rules.test.ts` and `e2e/design.spec.ts` check these, in light and dark, at 100 % and 200 %, in English and in the test language (see Words). The screens are checked with three people: nothing done yet, a little, and very much (`e2e/users.ts`).

- **Text:** 16 px is normal (`text-base`), 14 px the smallest (`text-sm`). Only the labels of the tab bar and of charts are 12 px (`text-xs`). Sizes are in `rem`, spacing is in px: the text setting of the phone makes only the text larger.
- **Fonts:** `font-display` for titles (`text-title`, `text-heading`), DM Sans for text, `font-mono` for numbers that change or line up. Cairo is behind them for Arabic. The browser reads it only when Arabic is shown.
- **Touch:** every button is at least 48 × 48 px, the main button 56 px high.
- **Large text:** it wraps. Never `truncate`, `line-clamp` or a fixed height around a text. `min-w-min` keeps a box as wide as its longest word, `flex-wrap` gives it its own line.
- **What people write,** such as a name or a goal, gets `wrap-anywhere`: it may have a word that is wider than the screen. Nothing else breaks inside a word.
- **Direction:** `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`. An arrow gets `rtl:-scale-x-100`. A number with a sign or a unit gets `number`, so that `4 × 8` and `+20 kg` keep their order.
- **State:** never only a colour. Add a word, an icon or a shape.
- **Words:** a component gets them from outside and contains none. A button without text needs a `label`.

## Words

- The words of a screen are in its file in `src/i18n/locales/en/`. `npm run lint` fails when a key is missing. Coaching content stays in `src/content` and `src/data`.
- **Sets in the history:** every set, in order: `5 · 4 · 3 · 2 reps`. With a load, a new line for each load: `5 · 5 reps (+20 kg)`. A workout from before January 2027 has only the number of sets and the best one.
- **One word for one thing:** Level (not rank), Workout (not session), Exercise (not move), Record (not PR), Estimated max (not 1RM), Goal (not challenge), Find your level (not calibrate). `src/i18n/i18n.test.ts` checks it. The titles of workouts are saved in the history and stay as they are.
- A number in a text is `{{count, number}}`. With a singular and a plural, the key has `_one` and `_other`. A date goes through `formatDay`: "Fri, Jan 1".
- **The test language** is English from right to left, 30 % longer, with every text in ⟦ ⟧: a text without the marks was written in the code. It is at `/?test-language` with `npm run dev` and in the test app. A normal build does not contain it.

## Components

In `src/ui/`. Look at them with `npm run dev` at `/#components`, or in the test app under Profile. A normal build does not contain that page.

| Component | Use |
|---|---|
| `Button` | `main`: the next thing to do, one on a screen. `secondary`, `quiet` (only text), `danger` (deletes) |
| `IconButton` | An icon only, with a `label` |
| `Card` | A group. With `onClick` the whole card is a button. With `selected` it is the chosen one of several: show `Chosen` in it |
| `Row` | A line in a card. With `children` it opens. With only `onClick` it opens a page, and has an arrow |
| `Values` | Names with their values, one on a line: my training, a circuit, the calculator |
| `PictureCard` | Text on a photo: readable on a white photo and without one. `onClick` and `selected` as in `Card` |
| `NumberTile` | A number with a label. Put them in a `flex flex-wrap` |
| `ProgressBar` | `signal`, `park` or `iron` |
| `Label` | What something belongs to |
| `Choices` | 2 to 4 choices. It becomes a list when the words do not fit |
| `Stepper` | − and +. `large` in the workout |
| `TextField` | With a hint or an error. An example is a hint: a placeholder is cut with large text |
| `TopBar`, `TabBar` | The frame of the app |
| `ActionBar` | The main button of a page without tabs. Always visible, also above the keyboard |
| `BottomSheet` | Back closes it, the focus stays inside, the `footer` stays visible above the keyboard |
| `Notice` | Stays until its reason is gone |
| `Toast` | Goes away by itself |
| `Timer`, `SetMarks` | Training. With `onOpen`, the mark of a set that is done is a button |

Every screen uses them.

## Layout

- There is one layout, for the phone. A wide screen shows it in the centre, at most 480 px wide (`app-width`).
- What is fixed to the screen also gets `app-width`, for example a sheet and the workout.
- Three tabs: Today, Paths, Progress. Each keeps its place and what is open in it. Profile is a page over them, behind the button in the top bar.
- **Sheet or page:** a sheet asks one short thing. What is long, or needs the keyboard and many buttons, is a page: a step, the level form. Such a page has the way back in the top bar and an `ActionBar` in place of the tabs. Back returns to the same place, and to the button that opened it.
- A safety warning is never folded away, and comes before the instructions.
- Back closes what is open first, then goes to Today, then leaves the app.
- The top bar and the tab bar are `sticky`, so they have their own room in the page and never cover its end.

## The workout

People use it out of breath, in the sun, with chalk on their hands. `e2e/player.spec.ts` checks these rules.

- The number, the exercise, the set and the time left are the largest things on the screen: 30 px and more. With large text they stop growing before they push each other away: `useShrink(highest)`.
- The main button is at the bottom, at least 64 px high, and always visible. − and + are 64 px, everything else at least 48 px. Exit, sound and skip are at the top, at least 200 px from the main button.
- The set and the numbers stay above the main button. When the text of an exercise does not fit, only the text scrolls.
- The next set is the main button. Skipping the rest is not: it is a `secondary` button.
- Leaving asks with a sheet, and says how many sets would be lost. Once a set is done, it can also finish here and save. Back never ends a workout.
- Time comes from the clock of the phone (`src/utils/clock.ts`), never from counting: the phone sleeps in a pocket.
- A main button that comes where another one was ignores taps in its first 0.8 seconds (`useJustAppeared`). Until then it is `aria-disabled`, and looks as always.
- A set done as planned is one tap. A set that is done can be changed: the last one during the rest, each one by its mark.
- A set that did not work is saved with 0: the main button says "Save as not done", and its mark has a cross. It is in the history (`1 · 0 · 1 reps`), and never counts for a standard, a record or a higher load.
- The easier version can be chosen at every set, and back. Its sets have "(easier)" in their name. The choice stays for the next workout (`src/data/easier.ts`).
- The time of a workout stops 15 minutes after the last set or the end of its rest (`src/data/workoutTime.ts`).
- A hold counts up, and goes on past its target. Stop is then the main button.
- Before every workout: "Does anything hurt today?" Nothing hurts is one tap. The rules are the owner's and are in `src/data/pain.ts`. An exercise without an approved list of joints counts for every joint.
- "It hurts" asks where. A joint counts as 2 for what is left and for the whole day, and the app shows what changes. Somewhere else ends the workout and the training of this day. It is saved before the next screen.
- A workout that is shorter because something hurts is a full workout: all its XP, and no word of blame. What hurts is saved with the workout and in a backup, and is shown or sent nowhere else.
- Nothing of the app is behind it: what cannot be seen cannot be pressed or read aloud.
