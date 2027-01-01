/**
 * The rules of a stack of panels at the foot of the page (issue #306): which panels stand, which
 * are bars, which of those the "+N" menu holds, and where the focus goes when one closes.
 * Framework-free, so the Vue and React packages fold alike.
 *
 * `order` runs from the panel opened longest ago to the newest. It is the stack's own: a panel
 * that is opened again counts as the newest and moves to the end, whatever the caller's list says.
 */

/** The widths a stack is laid out by, in pixels. */
export interface PanelStackMetrics {
    /** A panel's width. A single panel in less room takes what the "+N" button leaves of it. */
    panel: number;
    /** The narrowest a bar gets before the oldest one goes into the "+N" menu. */
    barMin: number;
    /** The width of the "+N" button. */
    more: number;
    /** The space between two of them. */
    gap: number;
}

/** The approved widths: a 380px panel, bars down to 140px, a 56px "+N", 12px apart. */
export const PANEL_STACK_METRICS: Readonly<PanelStackMetrics> = Object.freeze({
    panel: 380,
    barMin: 140,
    more: 56,
    gap: 12,
});

/** What `panelStackLayout` reads. */
export interface PanelStackInput {
    /** Every panel's id, from the one opened longest ago to the newest. */
    order: readonly string[];
    /** The ids asked to be bars. */
    minimised: readonly string[];
    /** The id asked to be enlarged, if any. It is so only while its panel is open. */
    enlarged?: string | null;
    /** The stack's own width in pixels; `null` or 0 while nothing has been laid out. */
    room: number | null;
    /** Whether the page is on a phone, where one panel at a time is open, in the dialog. */
    phone?: boolean;
    metrics?: PanelStackMetrics;
}

/** How a stack is drawn. Every list runs from the one opened longest ago to the newest. */
export interface PanelStackLayout {
    /** Every panel's id. */
    order: string[];
    /** The ids asked to be open, whether or not there is room. */
    asked: string[];
    /** The panels that stand. */
    open: string[];
    /** The bars that show. */
    bars: string[];
    /** The bars that have no room, which the "+N" menu holds. */
    more: string[];
    /** The panels asked to be open that have no room and are drawn as bars. */
    folded: string[];
    /** The open panel that is drawn in the dialog: the enlarged one, or on a phone the open one. */
    dialog: string | null;
    /** Whether the folding was measured, or on a phone needs no measure; a guess is not reported. */
    certain: boolean;
}

/**
 * Lays a stack out. As many panels as fit stand, the newest at the end; without room the one open
 * longest folds, never the enlarged one and never the last. Bars take what the panels leave, and
 * the oldest go into the "+N" menu. With nothing measured the newest panel stands and the rest are
 * bars.
 */
export function panelStackLayout({
    order,
    minimised,
    enlarged = null,
    room,
    phone = false,
    metrics = PANEL_STACK_METRICS,
}: PanelStackInput): PanelStackLayout {
    const { panel, barMin, more: moreWidth, gap } = metrics;
    const asked = order.filter((id) => !minimised.includes(id));
    const open = [...asked];
    const folded: string[] = [];
    const measured = room !== null && room > 0;
    const need = (count: number): number =>
        count * panel + (count - 1) * gap + (order.length > count ? moreWidth + gap : 0);
    while (open.length > 1 && (phone || !measured || need(open.length) > room)) {
        folded.push(...open.splice(open[0] === enlarged ? 1 : 0, 1));
    }

    const all = order.filter((id) => !open.includes(id));
    let shown = all.length;
    if (measured) {
        const rest = phone || open.length === 0 ? room : room - open.length * (panel + gap);
        const width = (count: number): number => count * barMin + (count - 1) * gap;
        if (width(shown) > rest) {
            while (shown > 0 && moreWidth + gap + width(shown) > rest) shown -= 1;
        }
    }
    const kept = open.find((id) => id === enlarged) ?? null;
    return {
        order: [...order],
        asked,
        open,
        bars: all.slice(all.length - shown),
        more: all.slice(0, all.length - shown),
        folded,
        dialog: phone ? (open[0] ?? null) : kept,
        certain: phone || measured,
    };
}

/**
 * The order after a change: ids that are gone leave, new ones join at the end in the caller's
 * order, and one that was a bar and is asked to be open again moves to the end as the newest.
 */
export function panelStackOrder(
    order: readonly string[],
    ids: readonly string[],
    wasMinimised: readonly string[],
    minimised: readonly string[],
): string[] {
    const known = order.filter((id) => ids.includes(id));
    const reopened = known.filter((id) => wasMinimised.includes(id) && !minimised.includes(id));
    return [
        ...known.filter((id) => !reopened.includes(id)),
        ...reopened,
        ...ids.filter((id) => !order.includes(id)),
    ];
}

/** A place the focus can go to in a stack: a panel's content, or its bar. */
export interface PanelStackStop {
    id: string;
    as: 'panel' | 'bar';
}

/**
 * Where the focus goes when `id` is closed, best first, read from the layout before it went. From
 * a panel: the next panel towards the end, the one before, the nearest bar, the "+N" menu. From a
 * bar: the next bar, the one before, the "+N" menu, a panel. A bar in the menu stands for the
 * "+N" button. With nothing left the list is empty, and the focus belongs to the opener.
 */
export function panelStackNext(layout: PanelStackLayout, id: string): PanelStackStop[] {
    const { open, bars, more } = layout;
    const panel = (found: string | undefined): PanelStackStop[] =>
        found === undefined || found === id ? [] : [{ id: found, as: 'panel' }];
    const bar = (found: string | undefined): PanelStackStop[] =>
        found === undefined || found === id ? [] : [{ id: found, as: 'bar' }];
    const at = open.indexOf(id);
    if (at >= 0) {
        return [
            ...panel(open[at + 1]),
            ...panel(open[at - 1]),
            ...bar(bars.at(-1)),
            ...bar(more.at(-1)),
        ];
    }
    const place = bars.indexOf(id);
    return [
        ...bar(bars[place + 1]),
        ...bar(bars[place - 1]),
        ...bar(more.at(-1)),
        ...panel(open[0]),
    ];
}
