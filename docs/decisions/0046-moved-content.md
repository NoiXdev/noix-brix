# 0046 — A panel's content is moved between two places, never built twice

## Context

A panel of `PanelStack` (#306) is written in at the foot of the page, folded to a bar, enlarged into
the shipped dialog and folded again. What the caller puts into it, a form or a rich editor, holds
state no prop carries: typed text, a caret, an undo history, a scroll position.

The dialog is `DialogSurface`, whose content is portalled. Drawing the panel's content once in the row
and once in the dialog builds it anew on each change of place, and both frameworks build a portalled
tree anew when its target changes. A trial compared two ways in Chromium with real focus:

- **A, one element, moved.** The content is rendered once into an element of its own, and that
  element is moved between the row and the dialog.
- **B, no move.** One panel element that turns into the dialog where it stands, by classes and
  attributes. It leaves the shipped dialog unused: the focus trap, the scrim, the scroll lock and
  `aria-hidden` on the rest of the page would have to be written again beside it.

In A everything asked of it stayed (typed text, the caret and selection of a field, a rich editor's
document and history, scroll positions, and with `moveBefore` an embedded page), but for one thing: the browser's own undo history of a plain
text field ends with each move, with `moveBefore` and with `append` alike. A rich editor keeps its own
history, which stays. In B that history stayed too. One further
check, that a rich editor in React draws its selection after a scripted focus, failed in A and in B
alike, so it says nothing about the move and stands open. Safari and Firefox were not tried.

## Decision

- **A.** The owner accepted the loss of the plain fields' undo history on 2026-12-31.
- **The element is moved with `Element.moveBefore` where the browser has it**, and with `append`
  where it does not, or where it throws because one end is not on the page. `append` resets scroll
  positions and drops the focus, so both are read before and restored after, and an embedded page
  (`iframe`) loads again.
- **The rules are core's** (`panelStack.ts`, `movedContent.ts`, `panelStackSession.ts`); a component
  draws a layout and calls the session before and after. In React the content is a portal into a
  `display: contents` element that never changes; in Vue it is the panel's own child, moved by hand
  and handed back before Vue removes what is round it.
- **Nothing is moved while an input method composes in the panel.** The change is drawn once the
  composition is over.

## Consequences

- The content is not a child of the dialog in the component tree. The dialog family's title and
  close parts do not work in it, and in React an event inside an enlarged panel still reaches the
  stack's handlers, which a Vue listener on the root does not hear. The header has the title and the
  close button.
- The React dialog does not know what is inside it, so the stack draws the Tab loop and tells a press
  in its content from a press outside.
- A `<form>` has to be inside the content; one round the stack would be left by the move.
- A React server draws no panel's content, because the element it goes into is made on the page.
- A dialog of the caller's shares layer 50 with an enlarged panel. Of two at one layer the later in the
  document lies on top, so in Vue it is declared after the stack.

## What it costs if it turns out wrong

The move is behind `movedContent.ts` and the session. If a browser is found where it loses more, the
way back is B: the panel's element keeps its place and takes the dialog's behaviour itself. The
components' public API would not change.
