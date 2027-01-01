import { focusDialogTarget, dialogFocusTarget } from '../dom/dialogFocus';
import { takeFocusReturn } from '../dom/focusReturn';
import {
    moveContent,
    readContentPlace,
    restoreContentScroll,
    type ContentPlace,
} from '../dom/movedContent';
import {
    PANEL_STACK_METRICS,
    panelStackNext,
    type PanelStackLayout,
    type PanelStackMetrics,
    type PanelStackStop,
} from './panelStack';

/**
 * What a stack of panels does to the page round its markup, shared by the two component packages:
 * the elements that hold the panels' content and where they are, the focus and a composition
 * that must not be cut. A component calls `beforeDraw` with the layout it is about to draw,
 * draws it, and calls `afterDraw`; everything else follows from the two.
 *
 * It finds the parts by their `data-slot`: a panel and a bar carry their id in `data-panel`, a
 * panel holds one `panel-stack-slot`, and its content one `panel-stack-body` below the header.
 */
export interface PanelStackSession {
    /** The stack's root and the hidden element inside it that holds a content while its panel moves. */
    attach(root: HTMLElement | null, park: HTMLElement | null): void;
    /** A panel's content element has been made, or has its content now: puts it in its panel. */
    enter(id: string, content: HTMLElement): void;
    /** A panel's content element is going. */
    leave(id: string): void;
    /**
     * What to draw for `wanted`: `drawn` itself while the two are alike. While an input method
     * composes in a panel that the change would move, hide or take the focus from, it is `drawn`
     * less the panels that are gone, and `redraw` is called once the composition is over.
     */
    next(drawn: PanelStackLayout, wanted: PanelStackLayout, redraw: () => void): PanelStackLayout;
    /** Reads what the change would lose and decides where the focus goes. */
    beforeDraw(previous: PanelStackLayout, next: PanelStackLayout): void;
    /** `layout` is on the page: puts every content in its place, then its scroll and the focus. */
    afterDraw(layout: PanelStackLayout): void;
    /** The dialog's slot is on the page: takes the content of `id`. */
    toDialog(id: string, slot: HTMLElement): void;
    /** The dialog's slot is about to go: hands the content back to its panel. */
    fromDialog(id: string): void;
    /**
     * The panel in the row that an Escape minimises, or `null`. It cancels a key it takes. It
     * leaves one that something else took, that an input method composes with, or that belongs to a
     * layer open over the panel; a repeat of a held key is taken and does nothing.
     */
    escape(event: KeyboardEvent): string | null;
    /**
     * An engine is about to move the focus on its own, as its dialog or menu opens or closes: takes
     * that over when the stack knows a better place.
     */
    settle(event: Event): void;
    /** Where the focus goes once `id` has been closed, for a layer that returns it later. */
    successor(id: string): HTMLElement | null;
    /**
     * Reads the width and the metrics the stack is laid out by, or `null` where it is not laid out.
     * A panel's width is the caller's `--brix-panel-stack-panel-width`, in any unit of length.
     * It also says how high the stack is, room round it included, in `--brix-panel-stack-height` on
     * the page's root, or on the element round it where that one is a frame of its own for a fixed
     * box, and beside it, in `--brix-panel-stack-bars-height`, how high its bars alone are: `0px`
     * while there are none, whatever stands open.
     */
    measure(): { room: number; metrics: PanelStackMetrics } | null;
    /** The stack leaves the page: takes both heights back. */
    release(): void;
    /**
     * Starts listening on the page for the focus, for compositions and for F6; returns the stop. F6
     * goes from the page to the panel used last and back to the control it came from. It is taken
     * only while the stack holds something, without a modifier, and not under a modal layer.
     */
    listen(): () => void;
}

const slotOf = (part: string): string => `[data-slot="panel-stack-${part}"]`;

/** A layer that is open over the page and does not hold the focus itself, such as a tooltip. */
const OPEN_LAYERS = '[data-slot="tooltip"], [data-dismissable-layer]:not([data-state="closed"])';

/** A layer over the page: focus in one is not a place on the page to come back to. */
const LAYERS = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

/** The lengths the stack says its height and its bars' in, and the space it keeps above, in pixels. */
const HEIGHT = '--brix-panel-stack-height';
const BARS_HEIGHT = '--brix-panel-stack-bars-height';
const ROOM_ABOVE = 16;

/** How long a menu whose row opened a panel has to hand the focus to its trigger, in ms. */
const MENU_RETURN_MS = 500;

/** How many closed panels are remembered for a dialog that returns the focus later. */
const REMEMBERED = 8;

/** Whether a focused place inside a panel still takes the focus, before it is asked to. */
const usable = (element: HTMLElement | undefined): element is HTMLElement =>
    element !== undefined && element.isConnected && !element.matches(':disabled');

const alike = (a: PanelStackLayout, b: PanelStackLayout): boolean =>
    a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * The element `root` is drawn straight into, where a fixed box stands in that element and not in the
 * window, as in a transformed frame; a plain container of overlays is none.
 */
function frameOf(root: HTMLElement): HTMLElement | null {
    const parent = root.parentElement;
    if (parent === null || parent === document.body) return null;
    const style = getComputedStyle(parent);
    const frames = [style.transform, style.translate, style.perspective, style.filter].some(
        (value) => value !== undefined && value !== '' && value !== 'none',
    );
    return frames || /paint|layout|strict|content/.test(style.contain ?? '') ? parent : null;
}

/**
 * The metrics the caller or the control size may have set on the stack, else the approved ones. A
 * custom property reads as it was written, `30rem` or a sum, so the panel's width is asked of the
 * hidden `park`, which the browser answers in pixels; where it does not, one in pixels is read.
 */
function readMetrics(root: HTMLElement, park: HTMLElement | null): PanelStackMetrics {
    const style = getComputedStyle(root);
    const read = (name: string, usual: number): number =>
        parseFloat(style.getPropertyValue(name)) || usual;
    const resolved = (name: string, usual: number): number => {
        const found = [style.getPropertyValue(name)];
        if (park !== null) {
            park.style.width = `var(${name}, ${usual}px)`;
            found.unshift(getComputedStyle(park).width);
            park.style.width = '';
        }
        return parseFloat(found.find((value) => /^\s*[\d.]+px\s*$/.test(value)) ?? '') || usual;
    };
    return {
        ...PANEL_STACK_METRICS,
        panel: resolved('--brix-panel-stack-panel-width', PANEL_STACK_METRICS.panel),
        barMin: read('--brix-panel-stack-bar-min', PANEL_STACK_METRICS.barMin),
        more: read('--brix-panel-stack-more', PANEL_STACK_METRICS.more),
    };
}

/** `layout` with only the panels `ids` names. */
function without(layout: PanelStackLayout, ids: readonly string[]): PanelStackLayout {
    const kept = (list: string[]): string[] => list.filter((id) => ids.includes(id));
    return {
        ...layout,
        order: kept(layout.order),
        asked: kept(layout.asked),
        open: kept(layout.open),
        bars: kept(layout.bars),
        more: kept(layout.more),
        folded: kept(layout.folded),
        dialog: layout.dialog !== null && ids.includes(layout.dialog) ? layout.dialog : null,
    };
}

/** Makes the session of one stack. */
export function createPanelStackSession(): PanelStackSession {
    let root: HTMLElement | null = null;
    let park: HTMLElement | null = null;
    /** The layout on the page, or about to be. */
    let drawn: PanelStackLayout | null = null;
    const contents = new Map<string, HTMLElement>();
    /** What a panel lost when it became a bar. */
    const places = new Map<string, ContentPlace>();
    /** The control below the header that held the focus last. */
    const last = new Map<string, HTMLElement>();
    const openers = new Map<string, HTMLElement>();
    /** Where the focus goes after a closed panel, kept for a dialog that returns it later. */
    const after = new Map<string, { stops: PanelStackStop[]; opener: HTMLElement | undefined }>();
    let intent: { stops: PanelStackStop[]; opener?: HTMLElement } | null = null;
    /** Whether the draw under way made `intent`; a later draw leaves the focus where it is. */
    let due = false;
    /** Set while a menu whose row opened a panel is still open and would take the focus back. */
    let waiting: (() => void) | null = null;
    /** The stack is looking for a place for the focus: what it tries is nobody's last field. */
    let trying = false;
    /** The dialog's slot, while one is on the page. */
    let dialog: { id: string; slot: HTMLElement } | null = null;
    /** For F6: the panel the focus was in last, and the control outside the stack it was on last. */
    let lastIn: string | null = null;
    let lastOut: HTMLElement | null = null;
    /** The element that says the stack's heights. */
    let told: HTMLElement | null = null;
    let composing: string | null = null;
    let held: (() => void) | null = null;

    const part = (slot: string, id: string): HTMLElement | null =>
        [...(root?.querySelectorAll<HTMLElement>(slotOf(slot)) ?? [])].find(
            (element) => element.dataset.panel === id,
        ) ?? null;
    const rowSlot = (id: string): HTMLElement | null =>
        part('panel', id)?.querySelector<HTMLElement>(slotOf('slot')) ?? null;
    const barButton = (id: string): HTMLElement | null =>
        part('bar', id)?.querySelector<HTMLElement>('button') ??
        root?.querySelector<HTMLElement>(slotOf('more')) ??
        null;
    const untell = (): void => {
        told?.style.removeProperty(HEIGHT);
        told?.style.removeProperty(BARS_HEIGHT);
    };
    const active = (): Element | null => root?.ownerDocument.activeElement ?? null;
    const holds = (element: HTMLElement | null | undefined): boolean =>
        element?.contains(active()) === true;
    /** The panel an element is in, by its content, its row or its bar. */
    function owner(target: EventTarget | null): string | null {
        if (!(target instanceof Element)) return null;
        for (const [id, content] of contents) if (content.contains(target)) return id;
        const found = target.closest<HTMLElement>(`${slotOf('panel')}, ${slotOf('bar')}`);
        return found !== null && root?.contains(found) ? (found.dataset.panel ?? null) : null;
    }
    /** Whether a modal layer is over the stack, which then neither takes the focus nor gives it. */
    const covered = (): boolean =>
        root !== null && root.closest('[aria-hidden="true"], [inert]') !== null;

    /** A panel's parts, wherever its content is: the panel itself, or the dialog round it. */
    function parts(id: string): { panel: HTMLElement; body: HTMLElement } | null {
        const content = contents.get(id);
        const panel = content?.closest<HTMLElement>('[role="dialog"]');
        if (!content || !panel) return null;
        return { panel, body: content.querySelector<HTMLElement>(slotOf('body')) ?? content };
    }
    function element(stop: PanelStackStop): HTMLElement | null {
        if (stop.as === 'bar') return barButton(stop.id);
        const field = last.get(stop.id);
        if (usable(field)) return field;
        const found = parts(stop.id);
        return found === null ? null : dialogFocusTarget('first-field', found);
    }
    function into(id: string): boolean {
        const found = parts(id);
        if (found === null) return false;
        if (holds(contents.get(id))) return true;
        const field = last.get(id);
        if (usable(field)) {
            field.focus({ preventScroll: true });
            if (active() === field) return true;
        }
        focusDialogTarget('first-field', found);
        return holds(found.panel);
    }
    function apply(): boolean {
        if (intent === null || waiting !== null) return false;
        trying = true;
        try {
            return settled(intent);
        } finally {
            trying = false;
        }
    }
    function settled(intent: { stops: PanelStackStop[]; opener?: HTMLElement }): boolean {
        for (const stop of intent.stops) {
            if (stop.as === 'panel') {
                if (into(stop.id)) return true;
                continue;
            }
            const button = barButton(stop.id);
            button?.focus({ preventScroll: true });
            if (button !== null && active() === button) return true;
        }
        const { opener } = intent;
        if (!opener?.isConnected) return false;
        opener.focus({ preventScroll: true });
        return active() === opener;
    }

    /**
     * A menu row opened a panel: the menu holds the focus until it has closed and focused its own
     * trigger, after which the focus goes on to the panel.
     */
    function afterMenu(trigger: HTMLElement): void {
        const go = (): void =>
            void setTimeout(() => {
                if (waiting !== stop) return;
                stop();
                apply();
            }, 0);
        const stop = (): void => {
            clearTimeout(timer);
            trigger.removeEventListener('focus', go);
            waiting = null;
        };
        waiting?.();
        waiting = stop;
        const timer = setTimeout(go, MENU_RETURN_MS);
        trigger.addEventListener('focus', go);
    }

    /** Whether `id` has passed another panel: it was opened again, which makes it the newest. */
    function movedOn(id: string, previous: PanelStackLayout, next: PanelStackLayout): boolean {
        const later = previous.order.slice(previous.order.indexOf(id) + 1);
        const before = next.order.slice(0, next.order.indexOf(id));
        return later.some((other) => before.includes(other));
    }

    /** Whether an input method composing in `id` would be cut by the change. */
    function cuts(id: string, previous: PanelStackLayout, next: PanelStackLayout): boolean {
        if (!next.order.includes(id)) return false;
        return (
            previous.open.includes(id) !== next.open.includes(id) ||
            (previous.dialog === id) !== (next.dialog === id) ||
            next.open.some((other) => !previous.open.includes(other))
        );
    }

    function onFocusIn(event: FocusEvent): void {
        const target = event.target;
        if (trying || !(target instanceof HTMLElement)) return;
        const id = owner(target);
        if (id === null) {
            if (!root?.contains(target) && target.closest(LAYERS) === null) lastOut = target;
            return;
        }
        if (!contents.get(id)?.contains(target)) return;
        lastIn = id;
        const body = parts(id)?.body;
        if (body?.contains(target)) last.set(id, target);
    }
    function onKeyDown(event: KeyboardEvent): void {
        if (event.key !== 'F6' || event.defaultPrevented) return;
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (drawn === null || drawn.order.length === 0 || covered()) return;
        const target = event.target instanceof Element ? event.target : null;
        if (owner(target) !== null || root?.contains(target)) {
            if (!lastOut?.isConnected) return;
            event.preventDefault();
            // Scrolled to: the page may have moved meanwhile.
            if (!event.repeat) lastOut.focus();
            return;
        }
        // Another stack's, which takes the key back to the page.
        if (target?.closest('[data-slot="panel-stack"]')) return;
        event.preventDefault();
        if (event.repeat) return;
        const { open, bars } = drawn;
        const panel = lastIn !== null && open.includes(lastIn) ? lastIn : open.at(-1);
        if (panel === undefined) barButton(bars.at(-1) ?? '')?.focus({ preventScroll: true });
        else into(panel);
    }
    function onCompositionStart(event: Event): void {
        composing = owner(event.target);
    }
    function onCompositionEnd(): void {
        composing = null;
        const redraw = held;
        held = null;
        // After the field has taken the composed text.
        if (redraw !== null) setTimeout(redraw, 0);
    }
    return {
        attach(nextRoot, nextPark) {
            root = nextRoot;
            park = nextPark;
        },
        enter(id, content) {
            contents.set(id, content);
            const slot = dialog?.id === id ? dialog.slot : rowSlot(id);
            if (slot !== null) moveContent(content, slot);
            if (intent?.stops[0]?.id === id) apply();
        },
        leave(id) {
            contents.delete(id);
            places.delete(id);
            last.delete(id);
            if (composing === id) composing = null;
        },
        next(previous, wanted, redraw) {
            held = null;
            if (alike(previous, wanted)) return previous;
            if (composing === null || !cuts(composing, previous, wanted)) return wanted;
            held = redraw;
            const kept = without(previous, wanted.order);
            return alike(previous, kept) ? previous : kept;
        },
        beforeDraw(previous, next) {
            drawn = next;
            const gone = previous.order.filter((id) => !next.order.includes(id));
            const holder =
                previous.order.find((id) => holds(contents.get(id)) || holds(part('bar', id))) ??
                // The dialog's own panel is closed: the focus was in it, or in a question over it.
                gone.find((id) => id === previous.dialog) ??
                null;
            for (const id of gone) {
                after.set(id, { stops: panelStackNext(previous, id), opener: openers.get(id) });
                openers.delete(id);
            }
            for (const id of [...after.keys()].slice(0, -REMEMBERED)) after.delete(id);
            const opened = next.open.filter(
                (id) =>
                    !previous.open.includes(id) &&
                    (!previous.asked.includes(id) || movedOn(id, previous, next)),
            );
            // A menu row that opens a panel is gone by the time the panel closes.
            const trigger = opened.length > 0 ? takeFocusReturn() : null;
            for (const id of next.order) {
                if (previous.order.includes(id)) continue;
                after.delete(id);
                const opener = trigger ?? active();
                if (opener instanceof HTMLElement && opener.localName !== 'body') {
                    openers.set(id, opener);
                }
            }
            for (const id of previous.open) {
                const content = contents.get(id);
                if (content && !next.open.includes(id)) places.set(id, readContentPlace(content));
            }
            // A panel that moves to the end is moved by the framework: its content waits outside.
            for (const id of opened) {
                const content = contents.get(id);
                if (content && park && movedOn(id, previous, next)) moveContent(content, park);
            }

            const newest = opened.at(-1);
            const was = intent;
            intent = null;
            if (newest !== undefined) {
                const menu = trigger !== null && active()?.closest('[role="menu"]') != null;
                if (next.dialog === newest || menu || !covered()) {
                    intent = { stops: [{ id: newest, as: 'panel' }] };
                }
                if (menu) afterMenu(trigger);
            } else if (holder !== null && gone.includes(holder)) {
                const { stops, opener } = after.get(holder)!;
                intent = { stops, opener };
            } else if (previous.dialog !== next.dialog) {
                const id = next.dialog ?? previous.dialog!;
                if (next.order.includes(id)) {
                    intent = { stops: [{ id, as: next.open.includes(id) ? 'panel' : 'bar' }] };
                }
            } else if (
                holder !== null &&
                previous.open.includes(holder) &&
                !next.open.includes(holder)
            ) {
                intent = { stops: [{ id: holder, as: 'bar' }] };
            }
            due = intent !== null;
            // What the draw before asked for may still wait for a layer to close.
            const id = was?.stops[0]?.id;
            if (id !== undefined && previous.order.includes(id)) intent ??= was;
        },
        afterDraw(layout) {
            drawn = layout;
            for (const [id, content] of contents) {
                const slot = rowSlot(id);
                if (slot === null || dialog?.id === id) continue;
                moveContent(content, slot);
                const place = places.get(id);
                if (place && layout.open.includes(id)) {
                    restoreContentScroll(place);
                    places.delete(id);
                }
            }
            if (due) apply();
            due = false;
        },
        toDialog(id, slot) {
            dialog = { id, slot };
            const content = contents.get(id);
            if (!content) return;
            moveContent(content, slot);
            const place = places.get(id);
            if (place) {
                restoreContentScroll(place);
                places.delete(id);
            }
            if (intent !== null) apply();
            // A move that keeps the focus tells the dialog's focus trap nothing: say it once. It is
            // marked as dealt with, because no focus arrived: a tooltip would open on it otherwise,
            // and take the next Escape from the dialog.
            setTimeout(() => {
                if (!holds(slot)) return;
                const told = new FocusEvent('focusin', { bubbles: true, cancelable: true });
                told.preventDefault();
                active()?.dispatchEvent(told);
            }, 0);
        },
        fromDialog(id) {
            if (dialog?.id === id) dialog = null;
            const content = contents.get(id);
            const slot = rowSlot(id);
            if (!content) return;
            if (slot !== null) moveContent(content, slot);
            // The dialog may have given the focus back before its content left it.
            if (intent !== null) apply();
        },
        escape(event) {
            if (event.key !== 'Escape' || event.defaultPrevented) return null;
            if (event.isComposing || event.keyCode === 229) return null;
            const target = event.target;
            const id = owner(target);
            if (id === null || !drawn?.open.includes(id) || drawn.dialog === id) return null;
            for (const layer of document.querySelectorAll(OPEN_LAYERS)) {
                if (!layer.contains(target as Node)) return null;
            }
            event.preventDefault();
            event.stopPropagation();
            return event.repeat ? null : id;
        },
        settle(event) {
            waiting?.();
            // A panel that is in the dialog from the start asked for nothing: its first field, then.
            if (dialog !== null) intent ??= { stops: [{ id: dialog.id, as: 'panel' }] };
            if (apply()) event.preventDefault();
        },
        successor(id) {
            const found = after.get(id);
            if (found === undefined) return null;
            for (const stop of found.stops) {
                const target = element(stop);
                if (target !== null) return target;
            }
            return found.opener ?? null;
        },
        measure() {
            if (root === null) return null;
            const holder = frameOf(root) ?? document.documentElement;
            if (holder !== told) untell();
            told = holder;
            const below = parseFloat(getComputedStyle(root).bottom) || 0;
            const say = (name: string, height: number): void =>
                holder.style.setProperty(
                    name,
                    `${height === 0 ? 0 : Math.ceil(height + below + ROOM_ABOVE)}px`,
                );
            say(HEIGHT, root.offsetHeight);
            const bars = root.querySelectorAll<HTMLElement>(`${slotOf('bar')}, ${slotOf('more')}`);
            say(BARS_HEIGHT, Math.max(0, ...[...bars].map((bar) => bar.offsetHeight)));
            const room = root.clientWidth;
            return room > 0 ? { room, metrics: readMetrics(root, park) } : null;
        },
        release() {
            untell();
            told = null;
        },
        listen() {
            const page = document;
            page.addEventListener('keydown', onKeyDown);
            page.addEventListener('focusin', onFocusIn, true);
            page.addEventListener('compositionstart', onCompositionStart, true);
            page.addEventListener('compositionend', onCompositionEnd, true);
            return () => {
                waiting?.();
                page.removeEventListener('keydown', onKeyDown);
                page.removeEventListener('focusin', onFocusIn, true);
                page.removeEventListener('compositionstart', onCompositionStart, true);
                page.removeEventListener('compositionend', onCompositionEnd, true);
            };
        },
    };
}
