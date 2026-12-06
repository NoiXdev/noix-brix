import {
    type OpenState,
    SETTLE_CUSHION_MS,
    SETTLE_LIMIT_MS,
    SETTLE_WINDOW_MS,
    STATE_DEADLINE_MS,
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
 * **The declared open states are driven here too**, and the walk is asynchronous only when it
 * has a state to drive: a page that declares none, or whose switch is off (`openStatesState.ts`),
 * is read synchronously at mount, exactly as before. With the switch on, each declared state is
 * opened, allowed to settle, read over the page **and** every body-level subtree beside it (a
 * portaled surface), and closed, in order; a state whose `open` throws, that opens nothing
 * (unless it carries `addsNoElement`), or that does not finish inside `STATE_DEADLINE_MS` is
 * reported by name as not read. The guards of the Vue page come with it:
 *
 * - `walking`: one walk at a time, because two would interleave their `open()` and `close()`
 *   and each would measure the other's state. A re-arm that lands mid-walk marks the walk
 *   `stale` and it runs again before it lets go.
 * - `generation`: bumped by every `remeasure`. A walk started under one appearance never
 *   publishes under the next: its figures are dropped, what it opened is closed, and the window
 *   it was reading in is handed to a fresh walk.
 * - a walk overtaken by `stop()` closes what it opened and publishes nothing.
 *
 * The waits are timers and never frames (`requestAnimationFrame` does not fire in a hidden pane,
 * and a wait written as a frame poll never resolves while the page has already done the thing).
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
    /** The open state the reading was taken under, or `''` for the resting page. */
    state: string;
}

export interface Refusal {
    label: string;
    message: string;
    count: number;
    state: string;
    /** The one refusal that means no figure was taken at all: the ceiling ran out. */
    abandoned?: boolean;
}

export interface Unread {
    label: string;
    count: number;
    state: string;
    why: Unreadable;
}

export interface WalkState {
    /** The figures are not final: a walk is waiting for the page to settle. */
    measuring: boolean;
    /**
     * A walk is driving states. The panel waits for this as well as for `measuring`, because the
     * window can close mid-walk and a count published from a walk that has opened none of its
     * states yet would be an affirmative pass over surfaces nobody has looked at.
     */
    walking: boolean;
    /** How many declared states the last published walk drove: what the panel may claim it covered. */
    drivenCount: number;
    /** How many declared states the walk drove and could not read (a refusal names each). */
    notReadCount: number;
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
    walking: false,
    drivenCount: 0,
    notReadCount: 0,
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

/**
 * The same, while a state is open: the page's own sections **and** every body-level subtree that
 * does not contain the page, which is what a portaled surface is. Scoped that way rather than
 * over the whole body because the shell around the page (the catalogue nav, the appearance
 * picker, the panel itself) is not evidence about the family, and put hundreds of elements into
 * the "No reading" count in the Vue measurement this restates. The invariant that buys: a surface
 * must land inside the page or as a child of `document.body`; a portal into a container inside
 * the application shell is in neither, and nothing can tell it from a state that opened nothing.
 */
export function openTextElements(host: Element): Element[] {
    const beside = [...document.body.children].filter((el) => !el.contains(host));
    const all = new Set<Element>([
        ...host.querySelectorAll('*'),
        ...beside.flatMap((el) => [el, ...el.querySelectorAll('*')]),
    ]);

    return [...all].filter(paintsText);
}

/** What one pass is building up: findings, refusals, what went unread, and how many were read. */
interface Tally {
    found: Finding[];
    refused: Refusal[];
    nulls: Unread[];
    total: number;
    /** Declared states driven and actually read, and driven and not. */
    read: number;
    notRead: number;
}

function note(tally: Tally, state: string, label: string, text: string): void {
    const seen = tally.refused.find((entry) => entry.message === text && entry.state === state);
    if (seen) seen.count += 1;
    else tally.refused.push({ label, message: text, count: 1, state });
}

function readEach(elements: Iterable<Element>, state: string, tally: Tally): void {
    // One call per element, so one refusal stays one refusal.
    for (const el of elements) {
        const label = describeElement(el);
        tally.total += 1;
        let reading;
        try {
            reading = readContrast(el);
        } catch (error) {
            note(tally, state, label, message(error));
            continue;
        }
        if (reading === null) {
            // The reason is part of the identity: an element that is faded and one that is
            // hidden belong in different sentences of the panel.
            const why = whyUnread(el);
            const seen = tally.nulls.find(
                (entry) => entry.label === label && entry.state === state && entry.why === why,
            );
            if (seen) seen.count += 1;
            else tally.nulls.push({ label, count: 1, state, why });
        } else if (reading.ratio < WCAG_AA) {
            // The same pair of colours on twenty elements is one finding, counted, but a pairing
            // that only happens under one state keeps that state's name.
            const seen = tally.found.find(
                (entry) =>
                    entry.text === reading.text &&
                    entry.background === reading.background &&
                    entry.state === state,
            );
            if (seen) seen.count += 1;
            else tally.found.push({ ...reading, label, count: 1, state });
        }
    }
}

/** A timer, never a frame: a frame does not fire in a hidden pane. */
function after(ms: number): Promise<void> {
    return new Promise((resolve) => {
        window.setTimeout(resolve, ms);
    });
}

/** About one frame, waited as a timer. */
const FRAME_MS = 16;

async function withDeadline(work: Promise<void> | void, what: string): Promise<void> {
    let timer = 0;
    const done = Promise.resolve(work).then(() => 'done' as const);
    // Once the deadline has won the race nothing is left to take a late rejection from `work`.
    done.catch(() => undefined);
    const expired = new Promise<'expired'>((resolve) => {
        timer = window.setTimeout(() => resolve('expired'), STATE_DEADLINE_MS);
    });
    try {
        if ((await Promise.race([done, expired])) === 'expired') {
            throw new Error(`${what} did not finish within ${STATE_DEADLINE_MS}ms`);
        }
    } finally {
        clearTimeout(timer);
    }
}

export interface WalkSource {
    /** The states the walk is to drive now: the declared ones when the switch is on, else none. */
    driven: () => OpenState[];
}

/**
 * The instance that is driving states, as a promise a successor waits on. Module-level on
 * purpose: the guard against two walks lives in one instance, and the case that needs it is two.
 */
let driver: Promise<void> = Promise.resolve();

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
    /** A walk is driving states. A second must not interleave its states with this one's. */
    private walking = false;
    /** Something changed while a walk was under way, so what it published may be stale. */
    private stale = false;
    /**
     * Which appearance the open window belongs to, bumped by every `remeasure()`. A pass
     * captures it on entry and publishes only while it still holds.
     */
    private generation = 0;
    /** The timer that starts state driving; `stop()` clears it. */
    private pending = 0;

    constructor(
        private readonly host: Element,
        private readonly publish: (state: WalkState) => void,
        private readonly source: WalkSource = { driven: () => [] },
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
        clearTimeout(this.pending);
        this.stopSettling();
    }

    /**
     * An appearance changed, or the switch moved. Withdraw the figures, say so, and read once
     * the page has settled. An arrow, so it can be handed to a subscription as it is.
     *
     * The timing fields and the generation are written **synchronously**, inside the event,
     * because a walk already in flight can reach its tail in the gap, and it must find a window
     * this call has just opened rather than one that is over.
     */
    remeasure = (): void => {
        if (this.stopped) return;
        this.stopSettling();
        this.set({ findings: [], refusals: [], nothingRead: [], measuring: true });
        this.generation += 1;
        this.readable = Date.now() + SETTLE_CUSHION_MS;
        this.watchUntil = Date.now() + SETTLE_WINDOW_MS;
        this.watchLimit = Date.now() + SETTLE_LIMIT_MS;
        this.listening = this.host;
        // `transitionend` bubbles, so one pair of listeners covers every element measured.
        this.host.addEventListener('transitionend', this.pushBack);
        this.host.addEventListener('transitioncancel', this.pushBack);
        this.frame = window.setTimeout(() => {
            // Pushed back, not assigned: a `transitionend` may already have moved it further.
            this.readable = Math.max(
                this.readable,
                Date.now() + settleDelay(textElements(this.host)) + SETTLE_CUSHION_MS,
            );
            this.arm();
        }, FRAME_MS);
    };

    private set(next: Partial<WalkState>): void {
        if (this.stopped) return;
        this.state = { ...this.state, ...next, walking: this.walking };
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
     * refuse, but only the walk that did the walking may: reached while one is in flight,
     * `giveUp()` would be written straight over by that walk's next publish, so the ceiling waits
     * for it and the tail asks again. Inert at mount, where `watchLimit` is 0.
     */
    private waitForQuiet(): boolean {
        if (this.watchLimit === 0) return false;
        if (!stillSettling(this.host)) return false;
        if (Date.now() >= this.watchLimit) {
            if (this.walking) return true;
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
                    state: '',
                    abandoned: true,
                },
            ],
            readCount: 0,
            // A canvas count belongs to a walk that read something. This one did not.
            canvasCount: 0,
            drivenCount: 0,
            notReadCount: 0,
        });
        this.closeWindow();
    }

    private publishTally(tally: Tally): void {
        this.set({
            findings: [...tally.found],
            refusals: [...tally.refused],
            nothingRead: [...tally.nulls],
            readCount: tally.total,
            canvasCount: this.host.querySelectorAll('canvas').length,
            drivenCount: tally.read,
            notReadCount: tally.notRead,
        });
    }

    /**
     * One walk at a time. The resting page is read and published **before anything is awaited**,
     * and a walk with no state to drive finishes in the same call, so a page without open states
     * is measured exactly as synchronously as before them.
     */
    private walk(): void {
        if (this.walking) {
            this.stale = true;

            return;
        }
        const mine = this.generation;
        this.stale = false;
        if (this.source.driven().length === 0) {
            this.read(mine);
            this.leave(mine);

            return;
        }
        this.walking = true;
        // The resting page is read now, before anything waits; the states are driven from a
        // timer a `stop()` can clear. A dev double-mount (StrictMode) stops the first instance
        // inside the same tick it started, and without the timer that instance would already
        // have called `open()`.
        const tally = this.read(mine);
        this.set({});
        this.pending = window.setTimeout(() => {
            void this.walkStates(mine, tally);
        }, 0);
    }

    private async walkStates(mine: number, first: Tally): Promise<void> {
        // One driver at a time across every instance: a new instance waits until the previous
        // one has run its closes, because two walks calling one state's `open()` interleave
        // (a toggle-style `open()` closes the surface on its second call).
        const previous = driver;
        let release: () => void = () => undefined;
        driver = new Promise<void>((resolve) => {
            release = resolve;
        });
        try {
            await previous;
            let drove = this.stopped ? false : await this.measure(mine, false, first);
            while (
                this.stale &&
                !this.stopped &&
                mine === this.generation &&
                Date.now() < this.watchUntil
            ) {
                this.stale = false;
                drove = await this.measure(mine, drove);
            }
        } catch (error) {
            // A throw from outside the per-state guards. The resting figures this walk published
            // stand, and what stopped it is said out loud instead of leaving a placeholder.
            if (mine === this.generation) {
                this.set({
                    refusals: [
                        ...this.state.refusals,
                        {
                            label: 'the walk itself',
                            message: `stopped: ${message(error)}`,
                            count: 1,
                            state: '',
                        },
                    ],
                });
            }
        } finally {
            release();
            this.walking = false;
            this.set({});
            this.leave(mine);
        }
    }

    /** Read the resting page and publish it. Returns the tally, for the states to add to. */
    private read(mine: number): Tally {
        const tally: Tally = { found: [], refused: [], nulls: [], total: 0, read: 0, notRead: 0 };
        readEach(textElements(this.host), '', tally);
        if (mine === this.generation) this.publishTally(tally);

        return tally;
    }

    /**
     * The resting page, then each driven state, publishing after each so a slow sequence shows
     * what it has. `settleFirst` is for a pass that follows one of these walks: driving a state
     * perturbs the page the next read is about to take (a close moves focus back to the trigger
     * and restarts its colour transition), so a resting read on that frame returns the old
     * colour. Returns whether it drove a state, which is what makes the next pass owe a settle.
     */
    private async measure(mine: number, settleFirst: boolean, given?: Tally): Promise<boolean> {
        if (settleFirst) {
            await after(FRAME_MS);
            await after(settleDelay(textElements(this.host)) + SETTLE_CUSHION_MS);
            if (this.stopped || mine !== this.generation) return false;
        }
        const tally = given ?? this.read(mine);
        const states = this.source.driven();

        let drove = false;
        for (const state of states) {
            if (this.stopped || mine !== this.generation) return drove;
            drove = true;
            // Taken per state, after the previous one's close: a host-only set taken once per
            // pass would make the check below vacuous as soon as a previous `close()` had left
            // its surface up, which is exactly when something is already wrong.
            const already = new Set(openTextElements(this.host));
            try {
                await withDeadline(state.open(), 'open()');
                // A reading on the frame that starts a transition returns the old colour.
                await after(FRAME_MS);
                await after(settleDelay(openTextElements(this.host)) + SETTLE_CUSHION_MS);
                // Overtaken while it opened: close it (below) and report nothing.
                if (this.stopped || mine !== this.generation) continue;
                const opened = openTextElements(this.host);
                let counted = true;
                // An `open()` that quietly did nothing would otherwise have the walk read the
                // resting page, label it with this state's name and publish it clean. A state
                // that declares `addsNoElement` is exempt, and only because its own `open()`
                // asserts the change it makes and throws without it (see `OpenState`).
                if (state.addsNoElement !== true && !opened.some((el) => !already.has(el))) {
                    counted = false;
                    note(
                        tally,
                        state.name,
                        'the state itself',
                        'opened nothing: not one element the page did not already have',
                    );
                }
                // What was already on the page before this state opened, outside the page's own
                // sections, is not this state's: a previous `close()` that threw leaves its surface
                // up, and reading it here would publish it under the wrong name. The page's own
                // sections are read again on purpose (a trigger may recolour while open).
                readEach(
                    opened.filter((el) => this.host.contains(el) || !already.has(el)),
                    state.name,
                    tally,
                );
                if (counted) tally.read += 1;
                else tally.notRead += 1;
            } catch (error) {
                tally.notRead += 1;
                note(tally, state.name, 'the state itself', `not opened: ${message(error)}`);
            } finally {
                try {
                    await withDeadline(state.close(), 'close()');
                } catch (error) {
                    note(tally, state.name, 'the state itself', `not closed: ${message(error)}`);
                }
                // A frame before the next state: a close hands focus back to its trigger, and
                // focusing an off-screen element scrolls it, with the scroll **event** a frame
                // later, which dismisses a menu the next state has just opened.
                await after(FRAME_MS);
            }
            if (!this.stopped && mine === this.generation) {
                this.publishTally(tally);
            }
        }

        return drove;
    }

    /**
     * The walk is over. If an appearance change arrived while it was reading, the open window is
     * that one's and the figures just published are the previous one's: hand the window over,
     * because closing it here is what dropped the switch whole. Otherwise close it, once the page
     * says it has stopped moving.
     */
    private leave(mine: number): void {
        if (this.stopped) return;
        if (mine !== this.generation) {
            this.arm();

            return;
        }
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
        clearTimeout(this.frame);
        clearTimeout(this.settle);
        clearTimeout(this.closing);
        this.listening?.removeEventListener('transitionend', this.pushBack);
        this.listening?.removeEventListener('transitioncancel', this.pushBack);
        this.listening = null;
    }
}
