# Design reference

_Last updated: 2026-12-28_

How the app should look and behave. Read this before changing any screen. The owner picked this direction on 2026-12-28 after trying several others: it should be clean and work the way people already know from other to-do apps. When a familiar pattern and a clever one compete, use the familiar one.

![The list](images/dashboard.png)
![The board](images/board.png)

## How it works
- **Lists on the left, tasks on the right.** The side menu holds All tasks, To do, In progress and Done, each with its count. On a phone it becomes tabs along the top. The chosen list is in the address (`/dashboard?show=pending`), so Back works.
- **Adding takes one line.** The "Add a task" field is always on top. Enter saves and keeps the focus there for the next task. Description and status appear once the field is in use.
- **A round tick finishes a task.** Finishing or moving shows a short message with Undo.
- **Clicking a task opens it** in a dialog on top of the list. Nothing changes until Save. Closing with unsaved text asks first.
- **Everything else is in the three-dot menu**: edit, move, delete. Dragging on the board is an extra, never the only way.
- **Deleting asks first**, because the server cannot bring a task back.
- **List is the default view.** Board is a second view on wide screens, and the browser remembers the choice.
- **Done is folded away** in All tasks. Search still finds what is in it.

## Colour
All colours are variables at the top of `frontend/src/index.css`.

| Use | Variable | Value |
|---|---|---|
| Page behind the tasks | `--ground` | `#efeefc` lilac |
| Side menu and front page | `--side` | `#dedcf8` lilac |
| Rows, cards, fields, dialogs | `--sheet` | `#fff` |
| Main button, links, focus ring | `--main` | `#4a4599` |
| To do | `--todo` | `#fcd5df` pink |
| In progress | `--doing` | `#fbe8a6` butter |
| Done | `--done` | `#cbecd2` mint |

- Backgrounds are pastel, never plain white. White is for the things you read and type in.
- Pink, butter and mint always mean a status. Do not use them for anything else.
- Each status also has a `-deep` colour for outlines and ticks. A status is always named in words too, never shown by colour alone.
- One main button per form. Every other button is white with an outline.

## Type and shape
- One typeface, Instrument Sans, served from `frontend/src/fonts/`. Titles 24px, text 15px, descriptions 14px.
- Corners are 6px on buttons and fields, 8 to 12px on cards, groups and dialogs. Shadows only on things that float: menus and a card being dragged.
- No decorative animation.

## Words
- Buttons say what they do: "Add task", "Save", "Delete". The same action keeps the same name everywhere.
- Statuses read To do, In progress and Done. The API values stay `pending`, `in_progress` and `completed`.
- Errors say what failed and what happened to the user's work.

## Checks for a changed screen
- Works at 320px without sideways scrolling. Buttons are at least 44px tall on phones.
- Every action works from the keyboard, with a visible focus ring.
- The axe check in `frontend/e2e/tasks.e2e.ts` passes.
