import type { InjectionKey } from 'vue';

/**
 * The element the menu's own panel is drawn in (`document.body`, a portal target, or the place
 * the menu is declared), which `MenuContent` provides to the sub-panels inside it. A sub-panel is
 * drawn there, beside the menu's panel and never inside it: the library closes a sub-panel on
 * ArrowLeft without stopping the key, and a sub-panel inside the panel above it would hand that
 * panel the same key, so one press would close two levels (`MenuSubContent`'s docblock).
 *
 * Private to the family, and so a plain `Symbol`: no other package provides or reads it.
 */
export const SUB_PANEL_HOST: InjectionKey<() => HTMLElement | null> = Symbol('menu-sub-panel-host');
