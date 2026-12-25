import type { InjectionKey } from 'vue';

/**
 * The name of a menu whose panel is a dialog, which `UserMenu` provides around its root when it
 * holds a control that is not a row (its `content` slot). `MenuContent` then draws the panel as
 * `role="dialog"` named by it, without `aria-orientation`, and the family puts the rows in a
 * `role="menu"` of their own inside it. The engine's
 * keyboard (the arrows, Home, End, type-ahead, Escape) stays on the panel and reaches the rows as
 * before. `undefined` keeps today's menu panel. The trigger's `aria-haspopup="dialog"` is the
 * family's to write: on an `as-child` trigger the child's own attribute wins over the engine's.
 *
 * Private to the family, and so a plain `Symbol`: it is exported from neither the family's index
 * nor the barrel, because the panel's `role` is otherwise the engine's and no consumer sets it.
 */
export const PANEL_DIALOG: InjectionKey<() => string | undefined> = Symbol('menu-panel-dialog');
