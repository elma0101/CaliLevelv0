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
| `park-fill`, `iron-fill` | Endurance, weighted: behind white text |
| `on-fill` | Text on `signal-fill`, `park-fill` and `iron-fill` |
| `signal-soft`, `park-soft`, `iron-soft` | Soft backgrounds |
| `danger`, `on-danger` | Delete, errors, safety, and the text on it |
| `photo`, `on-photo`, `on-photo-muted`, `on-photo-park`, `on-photo-signal`, `scrim` | Pictures and dark panels, the same in light and dark |

- Text needs 4.5 : 1. Icons, and borders that are the only sign of something, need 3 : 1.
- A new pair of text and background goes into the list in `src/theme.test.ts`.
- `e2e/contrast.spec.ts` measures every text of the tabs, the level form and the workout where it really is. `e2e/design.spec.ts` does it for Today and the components, also on pictures.

## Rules

`src/ui/rules.test.ts` and `e2e/design.spec.ts` check these, in light and dark, at 100 % and 200 %, from left to right and from right to left.

- **Text:** 16 px is normal (`text-base`), 14 px the smallest (`text-sm`). Only the labels of the tab bar and of charts are 12 px (`text-xs`). Sizes are in `rem`, spacing is in px: the text setting of the phone makes only the text larger.
- **Fonts:** `font-display` for titles (`text-title`, `text-heading`), DM Sans for text, `font-mono` for numbers that change or line up. Cairo is behind them for Arabic. The browser reads it only when Arabic is shown.
- **Touch:** every button is at least 48 × 48 px, the main button 56 px high.
- **Large text:** it wraps. Never `truncate`, `line-clamp` or a fixed height around a text. `min-w-min` keeps a box as wide as its longest word, `flex-wrap` gives it its own line.
- **Direction:** `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`. An arrow gets `rtl:-scale-x-100`. A number with a sign or a unit gets `number`, so that `4 × 8` and `+20 kg` keep their order.
- **State:** never only a colour. Add a word, an icon or a shape.
- **Words:** a component gets them from outside and contains none. A button without text needs a `label`.

## Components

In `src/ui/`. Look at them with `npm run dev` at `/#components`, or in the test app under Progress. A normal build does not contain that page.

| Component | Use |
|---|---|
| `Button` | `main`: the next thing to do, one on a screen. `secondary`, `quiet` (only text), `danger` (deletes) |
| `IconButton` | An icon only, with a `label` |
| `Card` | A group. With `onClick` the whole card is a button |
| `Row` | A line in a card. With `children` it opens |
| `PictureCard` | Text on a photo: readable on a white photo and without one |
| `NumberTile` | A number with a label. Put them in a `flex flex-wrap` |
| `ProgressBar` | `signal`, `park` or `iron` |
| `Label` | What something belongs to |
| `Choices` | 2 to 4 choices. It becomes a list when the words do not fit |
| `Stepper` | − and + |
| `TextField` | With a hint or an error |
| `TopBar`, `TabBar` | The frame of the app |
| `BottomSheet` | Back closes it, the focus stays inside, the `footer` stays visible above the keyboard |
| `Notice` | Stays until its reason is gone |
| `Toast` | Goes away by itself |
| `Timer`, `SetMarks` | Training |

Today, the top bar, the tab bar and the two storage notices use them. The other screens follow in step 3.

## Layout

- There is one layout, for the phone. A wide screen shows it in the centre, at most 480 px wide (`app-width`).
- What is fixed to the screen also gets `app-width`, for example a sheet and the workout.
- The top bar and the tab bar are `sticky`, so they have their own room in the page and never cover its end.
