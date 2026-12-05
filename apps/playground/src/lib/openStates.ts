import { ref } from 'vue';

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
 */
const KEY = 'brix-playground:drive-open-states';

/**
 * Read at import, which is once per page load. A store that refuses — a private window, a
 * blocked store, a test environment without one — leaves the switch working and unremembered
 * rather than breaking the page it is on.
 */
function stored(): boolean {
    try {
        return window.sessionStorage.getItem(KEY) === 'on';
    } catch {
        return false;
    }
}

/** Reactive, because the panel's own wording turns on it as much as the walk does. */
export const driveOpenStates = ref(stored());

export function setDriveOpenStates(on: boolean): void {
    driveOpenStates.value = on;
    try {
        window.sessionStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
        // See `stored()`: the switch holds for this page either way.
    }
}
