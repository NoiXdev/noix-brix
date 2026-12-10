/*
 * This module is the Vue family's `dropdown.ts`, under another name. Beside `Dropdown.tsx` on a
 * case-insensitive filesystem, `./Dropdown` resolved to a `dropdown.ts` (the types-only module)
 * and every render failed; the Vue file is kept apart from `Dropdown.vue` by its extension.
 */

/**
 * One entry of a `Dropdown`'s panel. The kinds are the ones the `menu/` parts can draw from a
 * plain description; the callback lives inside the item rather than in one event per kind,
 * which is the shape `row-actions/rowAction.ts` already ships, and the `action` variant keeps
 * that file's field names (`label`, `handler`, `hint`, `danger`, `disabled`, `testid`) on
 * purpose, so a reader who knows one knows the other.
 *
 * NORMALISING THE LIST IS THE CALLER'S JOB. A `heading` whose `items` filtered down to nothing
 * draws a heading over no rows, and a `separator` left at either end or doubled draws a stray
 * hairline. `items.filter(...)` is the common shape of a data-driven menu, so drop the empty
 * heading and the doubled separator in the same place the rows are dropped. The component draws
 * what it is given.
 */
export type DropdownItem =
    | {
          kind: 'action';
          label: string;
          handler: () => void;
          /**
           * A short note drawn on the row beside its label, typically why the action is
           * disabled, and referenced by the row's `aria-describedby`.
           */
          hint?: string;
          /** Draws the row in the destructive ink: a delete, a revoke. */
          danger?: boolean;
          /** Renders the row greyed out and non-interactive; its `handler` is never invoked. */
          disabled?: boolean;
          /**
           * Stable `data-testid` for the row. It is also the row's render key where it is
           * given, which is the one reason to set it on a row no test names: two rows labelled
           * the same would otherwise be told apart by their position only, and React could hand
           * one row's node (its danger ink, its disabled state, its focus) to a neighbour when
           * the list changes.
           */
          testid?: string;
      }
    | {
          /**
           * A row that is a link rather than a command: a page, a new tab, a file. It is the same
           * menu row drawn over a real anchor, so the browser's own gestures (a modified or middle
           * press, "open in new tab", "copy link") work on it, the shape `RowActions`' link rows
           * ship. `hint`, `danger`, `disabled` and `testid` mean what they mean on an `action`.
           */
          kind: 'link';
          label: string;
          /**
           * The destination. A plain press on an in-app path (one leading `/`) is handed to the
           * dropdown's `onNavigate`; anything else is the browser's. An address that can run script (`javascript:`,
           * `vbscript:`, `data:`) or an empty one draws the row with no `href`, disabled.
           */
          href: string;
          /** The anchor's `target`; `_blank` adds `rel="noopener"`, and any target but `_self` is never routed. */
          target?: string;
          /** The anchor's `download`: `true` for the attribute with no value, a string for a file name. Never routed. */
          download?: boolean | string;
          /** A short note drawn on the row beside its label, referenced by its `aria-describedby`. */
          hint?: string;
          /** Draws the row in the destructive ink. */
          danger?: boolean;
          /** Renders the row greyed out, with no `href`, skipped by the arrow keys. */
          disabled?: boolean;
          /** Test hook and render key, as on an `action`. */
          testid?: string;
      }
    | { kind: 'separator' }
    /** A heading names a group, so it wraps the rows it names rather than sitting between them. */
    | { kind: 'heading'; label: string; items: DropdownItem[] }
    | {
          kind: 'radio';
          /** The chosen option's value. The list is controlled: pass the new one back in. */
          value: string;
          options: { value: string; label: string; disabled?: boolean }[];
          onSelect: (value: string) => void;
      }
    | {
          kind: 'check';
          label: string;
          checked: boolean;
          onChange: (checked: boolean) => void;
          disabled?: boolean;
          /**
           * Closes the panel after the row is chosen. Off by default: a tickable row keeps the
           * panel open, because the use of a tickable menu is ticking several rows (the columns
           * to show, the filters to apply) and a panel that closes on every tick has to be
           * reopened for each. A `radio` list closes as it always did. The parts allow
           * `onSelect` with `event.preventDefault()` already, so this is that capability under a field's name.
           */
          closeOnSelect?: boolean;
          /** Test hook and render key, as on an `action`. */
          testid?: string;
      }
    | { kind: 'sub'; label: string; items: DropdownItem[]; disabled?: boolean };
