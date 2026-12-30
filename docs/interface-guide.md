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
| `warning`           | Something that needs attention soon |

## Components

| Component                                           | Use                                                                 |
| --------------------------------------------------- | ------------------------------------------------------------------- |
| `PageHeader`                                        | Title, description and main action. Also sets the browser title.    |
| `Card`                                              | Groups related content                                              |
| `Button`                                            | `primary` for the main action, `secondary` and `ghost` for the rest |
| `Badge`                                             | A short state, always with words                                    |
| `Skeleton`                                          | Holds the place of content that is loading                          |
| `ErrorNotice`                                       | Says what went wrong and what to do next                            |
| `SuccessNotice`                                     | Confirms a finished action                                          |
| `LoadError`                                         | Replaces content that could not load, with a way to try again       |
| `Dialog`                                            | A short task or a confirmation                                      |
| `Menu`                                              | Actions behind a button                                             |
| `DataList`                                          | A table that becomes cards on phones                                |
| `Pagination`                                        | Moves through a long list. The page number stays in the address.    |
| `StatusBadge`, `StatusField`                        | Shows or sets whether a record is in use                            |
| `BackLink`                                          | Leads from a page to the list it belongs to                         |
| `StockLevel`                                        | A bar that compares a quantity with the minimum stock               |
| `EditButton`                                        | The edit action of one row, named after its record                  |
| `ConfirmDialog`                                     | Asks before an action that cannot be undone                         |
| `NoAccess`                                          | Replaces a page that the role does not allow                        |
| `SearchField`                                       | A search that runs on Enter or its button                           |
| `Form`, `TextField`, `PasswordField`, `SelectField` | Forms with labels, hints and errors                                 |
| `DateField`                                         | A date that applies as soon as it is complete                       |
| `TextAreaField`                                     | A form field for a few sentences                                    |

`TextLink` is underlined. Use `isRowName` for the name of a row in a list, where many underlines are
hard to read.

## Drawings

`StockFigure`, beside the sign-in form on wide screens, is the only drawing. It follows the rules of
[Hairline](https://github.com/lucasmarkes/hairline): thin lines, no fills or glows, one bright crate,
and motion only when the pointer moves. Screens where people work get no decoration.

## Layout

- Design for a 360-pixel phone first, then widen.
- Below 768 pixels, navigation is in a menu. From 768 pixels, it is a sidebar of icons that can be
  opened. From 1024 pixels, the sidebar is always open.
- The menu groups pages by job. Put a new page in the group it belongs to.
- Buttons and links in menus are at least 44 pixels tall on touch screens. With a mouse, menu links and
  the buttons in table rows are smaller, so that more fits on the screen.
- Give a column of numbers `isNumeric`, so that they line up on the right.
- Tables become cards on phones, and stay tables on paper.
- Hide what only works on a screen with `print:hidden`. Use `useIsPrinting` when paper needs other
  content, such as every row of a long list.
- Keep searches and filters in the page address, so that Back and shared links work.

## Text

All text is in `apps/web/src/i18n/en.ts`, never in components. To add a language, add a file with the
same keys. Emails are written in `apps/api/src/modules/mail/account-emails.ts`.

## Every screen

- Handle loading, empty, success and error states.
- Use one `h1`, real buttons and links, and a label for each field.
- Everything must work with the keyboard, with a visible focus outline.
- Add a page to `apps/web/src/app/navigation.ts` only when it works.
