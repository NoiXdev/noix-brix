import type { LinkTarget } from '@noix-dev/brix-core';

/**
 * One row of a `UserMenu`. A row with no `kind` (or `kind: 'action'`) is the action row every
 * existing `items` array means: choosing it calls `onSelect` with its `id`.
 *
 * An action row may say what it opens with `opens`, `'dialog'` or `'menu'`: it then carries
 * `aria-haspopup` with that value and draws the menu family's own chevron at its end (the one a
 * sub-menu's trigger draws, `aria-hidden`), after the hint when it has one. Choosing it still
 * calls `onSelect`; the caller opens the dialog or the panel.
 * `'menu'` means the caller opens a `role="menu"` panel on select: the row is not a sub-menu
 * (compose `MenuSub` for that) and ArrowRight does not open it. A link row has no `opens`.
 *
 * A `link` row is the same row drawn over an anchor, so it can be opened in a new tab or copied:
 * give exactly one of `to`, an in-application destination (a path or a route object) drawn
 * through the application's link door (`LinkDoorProvider`) or handed to `UserMenu`'s `onNavigate`
 * (a plain anchor without either), and `href`, which is always a plain anchor, for another origin. A `target` other than `_self` adds `rel="noopener noreferrer"`. Choosing it
 * follows it and still calls `onSelect`. A disabled link row draws no destination at all.
 * `download` (`true` for the attribute with no value, a string for a file name) saves the file
 * instead of opening it: such a row is a plain anchor even with `to`, its `href` may also be a
 * `blob:` address, and a disabled row draws none.
 * It carries the same `data-slot` as an action row, the menu row's own, so a selector for the
 * menu's rows finds it too.
 *
 * A `radio` row is a labelled set of options, the shape `Dropdown`'s `radio` kind ships; a choice
 * calls `onChoose` with the row's `id` and the option's value. The list is controlled: pass the new
 * `value` back in.
 */
export type UserMenuItem =
    | {
          kind?: 'action';
          id: string;
          label: string;
          hint?: string;
          opens?: 'dialog' | 'menu';
          disabled?: boolean;
      }
    | {
          kind: 'link';
          id: string;
          label: string;
          to?: LinkTarget;
          href?: string;
          target?: string;
          download?: boolean | string;
          hint?: string;
          disabled?: boolean;
      }
    | {
          kind: 'radio';
          id: string;
          label: string;
          value: string;
          options: { value: string; label: string; disabled?: boolean }[];
      };
