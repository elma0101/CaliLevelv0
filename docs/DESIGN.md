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
- `e2e/contrast.spec.ts` measures every text of the tabs, the level form and the workout where it really is. It cannot measure text on a picture: look at it.

## Components

None yet: they come with `src/ui/`, in part B of step 2.

## Layout

- There is one layout, for the phone. A wide screen shows it in the centre, at most 480 px wide (`app-width`).
- What is fixed to the screen also gets `app-width`, for example the tab bar, a sheet and the workout.
