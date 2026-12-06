import { readonly, ref } from 'vue';
import {
    getDriveOpenStates,
    setDriveOpenStates as setStored,
    subscribeDriveOpenStates,
} from './openStatesState';

/**
 * Whether a family page drives the open states it declares when the contrast instrument walks
 * it. **Off by default**, and the default is the visible half of this switch.
 *
 * A colour is read where it is painted (`measureContrast`'s whole premise), so the walk opens
 * the real surface: a dialog's scrim over the page, a menu, the toast stack. Driven
 * automatically, that put those surfaces over every page the moment it loaded. Measured on the
 * running playground, over the portals at `document.body`: 255ms on the dialog page, 171ms on
 * the confirm-dialog page, 580ms on the split-button page, 635ms on the toast page and 3.9s on
 * the row-actions page — once per mount, again after every appearance change, and twice over a
 * reload. It read as a broken page rather than as an instrument working.
 *
 * The figures are not given up, they are asked for. A page that is not driving its states says
 * which ones it left unmeasured, in the panel, beside the figures it does have — the one thing
 * this instrument may never do is let "not measured" pass for "measured, and clean". The pass
 * that wants them is the deliberate run across every theme, mode and density before a release,
 * and that run arms this once.
 *
 * It is one switch for the whole playground, kept in `sessionStorage`, so arming it on one page
 * holds for every page of that tab until the tab is closed.
 *
 * The store, the key and the rule for a store that refuses are in `openStatesState.ts`, which
 * has no framework in it so that the React reference arms the same switch under the same key.
 * This file only makes the answer reactive.
 */

const state = ref(getDriveOpenStates());

/**
 * Reactive, because the panel's own wording turns on it as much as the walk does. Read-only: a
 * direct write would leave the store and the ref disagreeing, so the only way in is the setter.
 */
export const driveOpenStates = readonly(state);

// One-way and total: the plain module is the source, so a change made through either wrapper
// lands here.
subscribeDriveOpenStates(() => {
    state.value = getDriveOpenStates();
});

export function setDriveOpenStates(on: boolean): void {
    setStored(on);
}
