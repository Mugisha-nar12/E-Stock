# Interface guide

The interface uses Tailwind CSS with small components in the style of
[shadcn/ui](https://ui.shadcn.com/). The code lives in this repository. Radix supplies the behaviour
of complex parts, such as dialogs.

## Colours

Colours are named tokens in `apps/web/src/index.css`. Use the names, such as `bg-surface` or
`text-ink-muted`, and never a raw colour. Do not rely on colour alone: pair it with words or an icon.

| Token               | Use                                 |
| ------------------- | ----------------------------------- |
| `canvas`            | Page background                     |
| `surface`           | Cards, menus and other raised areas |
| `ink`               | Main text                           |
| `ink-muted`         | Supporting text                     |
| `line`              | Dividers and card borders           |
| `control`           | Borders of buttons and form fields  |
| `primary`           | Main actions and focus outlines     |
| `success`, `danger` | Results and problems                |

## Components

| Component     | Use                                                                 |
| ------------- | ------------------------------------------------------------------- |
| `PageHeader`  | Title, description and main action. Also sets the browser title.    |
| `Card`        | Groups related content                                              |
| `Button`      | `primary` for the main action, `secondary` and `ghost` for the rest |
| `Badge`       | A short state, always with words                                    |
| `Skeleton`    | Holds the place of content that is loading                          |
| `ErrorNotice` | Says what went wrong and what to do next                            |

## Layout

- Design for a 360-pixel phone first, then widen.
- Below 1024 pixels, navigation is in a menu. From 1024 pixels, it is a fixed sidebar.
- Buttons and links in menus are at least 44 pixels tall.
- Tables become cards on phones.

## Every screen

- Handle loading, empty, success and error states.
- Use one `h1`, real buttons and links, and a label for each field.
- Everything must work with the keyboard, with a visible focus outline.
- Add a page to `apps/web/src/app/navigation.ts` only when it works.
