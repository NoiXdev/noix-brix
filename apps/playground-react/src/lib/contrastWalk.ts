import {
    SETTLE_CUSHION_MS,
    SETTLE_LIMIT_MS,
    SETTLE_WINDOW_MS,
    type Unreadable,
    readContrast,
    settleDelay,
    stillSettling,
    whyUnread,
} from '../../../playground/src/lib/measureContrast';

/**
 * The contrast instrument of a family page: the walk over the page's own sections, and the
 * settle window that decides when a reading may be taken. A restatement of the instrument in
 * `apps/playground/src/components/FamilyPage.vue`, without a framework in it, so the React page
 * is a view of its state and nothing more. Every rule below is that file's, and that file's
 * notes carry the measurements behind each; they are not repeated here, only named.
 *
 * **What is not here yet: the declared open states.** The Vue page can drive a state (a dialog,
 * a menu) and read the surface it opens; none of the families this application ports first
 * declares one, so the walk reads the resting page and the panel says so ("over the resting
 * page"). That also makes the walk synchronous, which is why the Vue page's guards against a
 * walk in flight (`walking`, `stale`, `generation`) have nothing to guard here. The first
 * family that declares a state brings them, with the switch that arms it.
 *
 * What carries over unchanged:
 *
 * - **No reading at all without the dev view.** The page never creates one of these with the
 *   dev view off, so there is no clean result left unprinted.
 * - **The settle window.** After an appearance change the figures are withdrawn at once and the
 *   panel says "Measuring…" until the window closes; a reading waits for one frame plus the
 *   longest declared transition (`settleDelay`) and for the last `transitionend`, plus a
 *   cushion; a late transition extends the window up to `SETTLE_LIMIT_MS`; and a page that
 *   says it is still animating (`stillSettling`) puts the read off.
 * - **A refusal at the ceiling.** Still moving at `SETTLE_LIMIT_MS`: the panel says "Nothing
 *   measured" and holds zero readings, because a figure read mid-change is of no appearance
 *   this page ships. It is never a pass.
 * - **A finished walk states its count**, and every element that produced no reading is named,
 *   under "Exempt" when faded and "No reading … That is not a pass" otherwise.
 */
export const WCAG_AA = 4.5;

export interface Finding {
    ratio: number;
    text: string;
    background: string;
    label: string;
    count: number;
}

export interface Refusal {
    label: string;
    message: string;
    count: number;
    /** The one refusal that means no figure was taken at all: the ceiling ran out. */
    abandoned?: boolean;
}

export interface Unread {
    label: string;
    count: number;
    why: Unreadable;
}

export interface WalkState {
    /** The figures are not final: a walk is waiting for the page to settle. */
    measuring: boolean;
    readCount: number;
    findings: Finding[];
    refusals: Refusal[];
    nothingRead: Unread[];
    /** Canvases inside the walked root: a canvas has no computed style, so none is a reading. */
    canvasCount: number;
}

/** The state before the first walk: measuring, because nothing has been read yet. */
export const BEFORE_FIRST_WALK: WalkState = {
    measuring: true,
    readCount: 0,
    findings: [],
    refusals: [],
    nothingRead: [],
    canvasCount: 0,
};

/** `<tag> "own text"`, the way the panel names an element. */
export function describeElement(el: Element): string {
    const own = [...el.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent?.trim() ?? '')
        .join(' ')
        .trim();
    const text = own.length > 40 ? `${own.slice(0, 40)}…` : own;

    return `<${el.tagName.toLowerCase()}> "${text}"`;
}

/** Elements whose text node is never painted. */
const UNPAINTED = new Set(['STYLE', 'SCRIPT', 'TEMPLATE', 'TITLE', 'NOSCRIPT']);

function paintsText(el: Element): boolean {
    if (UNPAINTED.has(el.tagName)) return false;

    return [...el.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '',
    );
}

/** Elements of the walked root that paint text of their own. */
export function textElements(host: Element): Element[] {
    return [...host.querySelectorAll('*')].filter(paintsText);
}

function message(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

export class ContrastWalk {
    private state: WalkState = BEFORE_FIRST_WALK;
    private stopped = false;
    private frame = 0;
    /** Separate handles for the read and the close, so neither displaces the other. */
    private settle = 0;
    private closing = 0;
    /** The earliest moment the colours may be read, as `Date.now()`. Only ever pushed back. */
    private readable = 0;
    /** When the page stops listening for a late transition. Pushed back by one. */
    private watchUntil = 0;
    /** How far `watchUntil` may ever be pushed. 0 until the first appearance change. */
    private watchLimit = 0;
    private listening: Element | null = null;

    constructor(
        private readonly host: Element,
        private readonly publish: (state: WalkState) => void,
    ) {}

    /**
     * The mount read. A page mounts into colours that are already final, so there is no
     * window to wait out: the walk runs now and the window closes behind it.
     */
    start(): void {
        this.watchUntil = 0;
        this.due();
    }

    /** The page is gone: nothing may publish, and nothing may stay scheduled. */
    stop(): void {
        this.stopped = true;
        this.stopSettling();
    }

    /**
     * An appearance changed. Withdraw the figures, say so, and read once the page has settled.
     * An arrow, so it can be handed to a subscription as it is.
     */
    remeasure = (): void => {
        if (this.stopped) return;
        this.stopSettling();
        this.set({ findings: [], refusals: [], nothingRead: [], measuring: true });
        this.readable = Date.now() + SETTLE_CUSHION_MS;
        this.watchUntil = Date.now() + SETTLE_WINDOW_MS;
        this.watchLimit = Date.now() + SETTLE_LIMIT_MS;
        this.listening = this.host;
        // `transitionend` bubbles, so one pair of listeners covers every element measured.
        this.host.addEventListener('transitionend', this.pushBack);
        this.host.addEventListener('transitioncancel', this.pushBack);
        this.frame = requestAnimationFrame(() => {
            // Pushed back, not assigned: a `transitionend` may already have moved it further.
            this.readable = Math.max(
                this.readable,
                Date.now() + settleDelay(textElements(this.host)) + SETTLE_CUSHION_MS,
            );
            this.arm();
        });
    };

    private set(next: Partial<WalkState>): void {
        if (this.stopped) return;
        this.state = { ...this.state, ...next };
        this.publish(this.state);
    }

    /** A transition finished: read a cushion after it, and keep the window open past that read. */
    private pushBack = (): void => {
        this.readable = Math.max(this.readable, Date.now() + SETTLE_CUSHION_MS);
        this.watchUntil = Math.min(
            this.watchLimit,
            Math.max(this.watchUntil, Date.now() + SETTLE_WINDOW_MS),
        );
        this.arm();
    };

    private arm(): void {
        clearTimeout(this.settle);
        this.settle = window.setTimeout(this.due, Math.max(0, this.readable - Date.now()));
    }

    private due = (): void => {
        if (this.stopped || this.waitForQuiet()) return;
        this.walk();
    };

    /**
     * Still moving, with time left: put the read off and keep the window open. At the ceiling,
     * refuse. Inert at mount, where `watchLimit` is 0.
     */
    private waitForQuiet(): boolean {
        if (this.watchLimit === 0) return false;
        if (!stillSettling(this.host)) return false;
        if (Date.now() >= this.watchLimit) {
            this.giveUp();

            return true;
        }
        this.readable = Math.max(this.readable, Date.now() + SETTLE_CUSHION_MS);
        this.watchUntil = Math.min(this.watchLimit, Date.now() + SETTLE_WINDOW_MS);
        this.arm();

        return true;
    }

    private giveUp(): void {
        this.set({
            findings: [],
            nothingRead: [],
            refusals: [
                {
                    label: 'the page',
                    message: `still moving after ${SETTLE_LIMIT_MS}ms: no figure was taken, because one read now would be of the middle of the change`,
                    count: 1,
                    abandoned: true,
                },
            ],
            readCount: 0,
        });
        this.closeWindow();
    }

    /** Read every text element of the root, publish, and close the window once it is over. */
    private walk(): void {
        const found: Finding[] = [];
        const refused: Refusal[] = [];
        const nulls: Unread[] = [];
        let total = 0;
        // One call per element, so one refusal stays one refusal.
        for (const el of textElements(this.host)) {
            const label = describeElement(el);
            total += 1;
            let reading;
            try {
                reading = readContrast(el);
            } catch (error) {
                const text = message(error);
                const seen = refused.find((entry) => entry.message === text);
                if (seen) seen.count += 1;
                else refused.push({ label, message: text, count: 1 });
                continue;
            }
            if (reading === null) {
                const why = whyUnread(el);
                const seen = nulls.find((entry) => entry.label === label && entry.why === why);
                if (seen) seen.count += 1;
                else nulls.push({ label, count: 1, why });
            } else if (reading.ratio < WCAG_AA) {
                // The same pair of colours on twenty elements is one finding, counted.
                const seen = found.find(
                    (entry) =>
                        entry.text === reading.text && entry.background === reading.background,
                );
                if (seen) seen.count += 1;
                else found.push({ ...reading, label, count: 1 });
            }
        }
        this.set({
            findings: found,
            refusals: refused,
            nothingRead: nulls,
            readCount: total,
            canvasCount: this.host.querySelectorAll('canvas').length,
        });

        if (!this.waitForQuiet()) {
            const left = this.watchUntil - Date.now();
            clearTimeout(this.closing);
            if (left <= 0) this.closeWindow();
            else this.closing = window.setTimeout(this.closeDue, left);
        }
    }

    /** The window is over: the last read stands. It checks, because the deadline moves. */
    private closeWindow(): void {
        const left = this.watchUntil - Date.now();
        if (left > 0) {
            clearTimeout(this.closing);
            this.closing = window.setTimeout(this.closeDue, left);

            return;
        }
        this.set({ measuring: false });
        this.stopSettling();
    }

    /** A close is due: close, unless the page is still moving. */
    private closeDue = (): void => {
        if (this.stopped || this.waitForQuiet()) return;
        this.closeWindow();
    };

    private stopSettling(): void {
        cancelAnimationFrame(this.frame);
        clearTimeout(this.settle);
        clearTimeout(this.closing);
        this.listening?.removeEventListener('transitionend', this.pushBack);
        this.listening?.removeEventListener('transitioncancel', this.pushBack);
        this.listening = null;
    }
}
