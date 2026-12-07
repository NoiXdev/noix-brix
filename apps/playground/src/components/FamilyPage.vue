<script setup lang="ts">
import { Button } from '@noix-dev/brix-vue';
import { subscribeAppearance } from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, onMounted, provide, ref, useSlots, watch } from 'vue';
import facts from '../facts.generated.json';
import { copyRuns } from '../lib/copy';
import { devView } from '../lib/devView';
import { docsUrl, hasDocs } from '../lib/docs';
import { driveOpenStates, setDriveOpenStates } from '../lib/openStates';
import {
    type OpenState,
    SETTLE_CUSHION_MS,
    SETTLE_LIMIT_MS,
    STATE_DEADLINE_MS,
    SETTLE_WINDOW_MS,
    type Unreadable,
    readContrast,
    settleDelay,
    stillSettling,
    whyUnread,
} from '../lib/measureContrast';

/**
 * The one page every component family has: breadcrumb, title, lead, then four sections in a
 * fixed order — Variants, States, In a form, Usage.
 *
 * `family` is the key into `facts.generated.json` (the family's directory name), which is not
 * always the route name. The facts bar reads from there and nowhere else; a family with no
 * generated facts refuses to render rather than showing a bar of blanks — the refusal is at
 * setup, so it holds whether or not the bar is on the page.
 *
 * **The facts bar and the contrast panel are behind the dev view** (`devView.ts`). Both state
 * figures about the build rather than about the component, and a reader who opened this site
 * to see what a family looks like reads over them. Nothing is removed: `?dev` brings both
 * back, and a measuring sweep has to arm it or it will find no panel to read.
 *
 * "In a form" is required. A control looks right alone and wrong beside its neighbours, and
 * that section is also where the page-density axis becomes visible, so a page without one
 * throws at mount instead of quietly skipping the check.
 *
 * `tag` is the status beside the breadcrumb (`to port`, `to build`). A shipped family has none.
 *
 * Contrast: every element **that is in the DOM at the moment of the reading** and carries text
 * is read. The resting page at mount, and again each time an appearance change has finished
 * transitioning (`remeasure` below), as often inside that window as a late transition asks
 * for. The states the page declares are read **only while the switch in `openStates.ts` is
 * on**: driving one opens the real surface over the page, so leaving it to itself put a
 * dialog's scrim, a menu or the toast stack over every page the moment it loaded (that file
 * carries the measurements). A page that is not driving its states names the ones it left,
 * under "Left closed", so the figures it does have cannot be read as the whole page. A reading below 4.5 is printed as a
 * finding. A colour the instrument refuses to measure is printed as an error — never swallowed
 * — and one refusal does not stop the other elements from being measured. An element that
 * produced no reading at all is named, under "Exempt" when it is faded and under
 * "No reading … That is not a pass" otherwise (`Unread` below says why the two are split).
 *
 * **A finished walk says so, even with nothing to report.** The panel used to be `v-if`-gated
 * on having something to print, so a clean page rendered no panel at all and a reader could
 * not tell "measured, and clean" from "never measured" — the instrument's own central failure,
 * one level up in its presentation rather than in its measurement. It misled two readers of
 * this repository before it was found by opening a page rather than reading its code. The
 * panel is therefore always rendered **wherever it is rendered at all**: "Measuring…" while a
 * walk is in flight, and afterwards a line saying how many readings it took, over what, and
 * that nothing fell below the floor. A page whose instrument never ran says "Measuring…" for
 * ever, which is the honest answer. The dev view does not re-open this hole from the other
 * side: with it off the panel is absent **and no reading is taken at all**, so there is no
 * clean result left unprinted. What misled those two readers was an instrument that ran and
 * then said nothing.
 *
 * **"In flight" means `measuring || walking`, and the second half is not belt and braces.**
 * `closeWindow` can land mid-walk, deliberately, so `measuring` going false does not mean the
 * walk is over. Published on `measuring` alone, that line stated a reading count from a walk
 * that had opened none of its states under a scope naming every state the page declares — an
 * affirmative pass over surfaces nobody had looked at. The same rule `waitForQuiet` applies to
 * the refusal applies here: only the walk that did the walking gets to publish an answer.
 *
 * **What the walk covers.** At rest it is `root.value.querySelectorAll('*')`, which is the
 * page's four sections and nothing else. Then, for each state in `openStates`, the walk drives
 * that state and reads `root` **and** every body-level subtree that does not contain the page,
 * labelling everything it finds with the state's name. So the two surfaces that used to be
 * invisible are not:
 *
 * - a `v-if`-gated surface — the combobox's list, the search select's panel and its
 *   quick-create row — is in the DOM while its state is open, and is read there;
 * - a portaled surface — the whole select dropdown, which reka teleports to `document.body` —
 *   is reached beside the page (`openTextElements` says what that costs and why).
 *
 * Reading the resting page again under each state is deliberate rather than waste: a trigger
 * may recolour while its surface is open (`AppearancePicker`'s `aria-expanded` edge does), and
 * that pairing exists in no other state.
 *
 * **A surface reached only by a state no page declares is still invisible.** It is not in the
 * DOM when the walk runs, so it is neither measured nor counted — which is a different thing
 * from a hidden element, which **is** walked: `readContrast` returns `null` for it and the
 * panel says so under "No reading … That is not a pass". A page whose family opens something
 * and declares no state for it gets a clean panel that is evidence about nothing.
 */
const props = defineProps<{
    family: string;
    title: string;
    lead: string;
    crumb: string;
    tag?: string;
    openStates?: OpenState[];
}>();

const slots = useSlots();

// The four sections own the page's `h2`, so a block inside one is an `h3`.
provide('demoBlockLevel', 'h3');

if (!slots.form) {
    throw new Error(
        `The ${props.title} page has no "In a form" section: every family page needs one.`,
    );
}

type ComposedFacts = {
    files: number;
    lines: number;
    roles: number;
    fixed: number;
    deps: string[];
};

type FamilyFacts = {
    source: string;
    files: number;
    lines: number;
    deps: string[];
    roles: number;
    fixed: number;
    tests: number;
    composes: Record<string, ComposedFacts>;
};

const entry = (facts as Record<string, FamilyFacts>)[props.family];
if (!entry) {
    throw new Error(`No generated facts for "${props.family}": run \`pnpm facts\`.`);
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/**
 * The family's own imports, then those it reaches only through an internal directory, marked
 * with the directory: a consumer reads this row to learn what to install, and a dependency
 * that arrives through an internal directory is as real as one imported here.
 */
const dependsOn = (() => {
    const own = new Set(entry.deps);
    const from = new Map<string, string[]>();
    for (const [dir, composed] of Object.entries(entry.composes)) {
        for (const dep of composed.deps) {
            if (own.has(dep)) continue;
            from.set(dep, [...(from.get(dep) ?? []), dir]);
        }
    }
    const via = [...from].map(([dep, dirs]) => `${dep} (via ${dirs.join(', ')})`);
    const all = [...entry.deps, ...via];
    return all.length ? all.join(', ') : 'nothing';
})();

const cells = [
    { label: 'Source', value: entry.source },
    {
        label: 'Size',
        value: `${plural(entry.files, 'file', 'files')} · ${plural(entry.lines, 'line', 'lines')}`,
    },
    { label: 'Depends on', value: dependsOn },
    {
        label: 'Roles',
        value: `${plural(entry.roles, 'utility', 'utilities')} · ${entry.fixed} fixed`,
    },
    { label: 'Tests', value: plural(entry.tests, 'suite', 'suites') },
];

/**
 * What the family draws that it does not own: the internal directories it imports (`icon/`),
 * each as its own entry. They are never added into the cells above, which are the
 * family's directory and nothing else, because a sum would count a shared directory's lines
 * once per family that imports it. Without these a family whose roles live in an internal
 * directory reported none beside a themed panel. A family that draws another *family* gets no
 * such entry: `split-button`'s bar omits the published menu's roles and dependencies today, and a
 * slice is owed for it.
 */
const composed = Object.entries(entry.composes).map(([name, facts]) => ({
    label: `+ ${name}`,
    value: [
        plural(facts.files, 'file', 'files'),
        plural(facts.lines, 'line', 'lines'),
        `${plural(facts.roles, 'utility', 'utilities')}`,
        `${facts.fixed} fixed`,
    ].join(' · '),
}));

const leadRuns = computed(() => copyRuns(props.lead));

const sections = [
    { key: 'variants', title: 'Variants' },
    { key: 'states', title: 'States' },
    { key: 'form', title: 'In a form' },
    { key: 'usage', title: 'Usage' },
] as const;
const present = sections.filter((section) => slots[section.key]);

const WCAG_AA = 4.5;

interface Finding {
    ratio: number;
    text: string;
    background: string;
    label: string;
    count: number;
    /** The open state the reading was taken under, or `''` for the resting page. */
    state: string;
}
interface Refusal {
    label: string;
    message: string;
    count: number;
    state: string;
    /**
     * True for the one refusal that means **no figure was taken at all**: the settle ceiling ran
     * out with the colours still moving. Every other refusal is per-element — one surface of many
     * could not be read, and the rest of the walk stands. The two used to share
     * `data-slot="contrast-error"` and the heading "Not measured", and the ceiling one renders as
     * "the page", so the line a reader must not miss was findable only by regex. It gets its own
     * slot, `contrast-abandoned`.
     */
    abandoned?: boolean;
}
/**
 * An element that was read and produced no reading. Named, not just counted: the count alone
 * said "9 of 150 … That is not a pass" and the one thing a reader needs out of it — whether a
 * surface of the *family* went unread — was not in there.
 *
 * **And split by `why`, which is the second half of the same lesson.** Most of these are the
 * house disabled form: `readContrast` refuses any element with `opacity !== 1` above it, which
 * is how this system draws a disabled control — and WCAG 1.4.3 exempts inactive components, so
 * that refusal is the correct answer rather than a gap. Filing it under "That is not a pass"
 * read as a gap anyway, and the ratio is what makes that expensive: one real signal sat among
 * **eight** exempt controls on one page of this slice, and that denominator grows with every
 * family. So a faded element is reported as exempt, and only `hidden` and `no-ground` — an
 * element that is on screen with ink nothing measured — keep the sentence that asks for work.
 */
interface Unread {
    label: string;
    count: number;
    state: string;
    why: Unreadable;
}

/** Where a line was read: the element, and the state that had to be open to reach it. */
function where(entry: { label: string; state: string }): string {
    return entry.state === '' ? entry.label : `${entry.state} · ${entry.label}`;
}

function times(entry: { label: string; state: string; count: number }): string {
    return entry.count > 1 ? `${where(entry)} (×${entry.count})` : where(entry);
}

/** What a reader is told an element was refused for, in the sentence it appears in. */
const REASON: Record<Unreadable, string> = {
    faded: 'faded',
    hidden: 'hidden',
    'no-ground': 'no ground colour',
};

const findings = ref<Finding[]>([]);
const refusals = ref<Refusal[]>([]);
const nothingRead = ref<Unread[]>([]);
const readCount = ref(0);
/**
 * `<canvas>` elements inside the walked root, counted each time a walk publishes. The
 * instrument reads computed styles off elements and a canvas has none, so whatever it paints
 * is never a reading: the panel says so rather than letting "Measured" stand for it.
 */
const canvasCount = ref(0);
/** Faded, and so exempt under WCAG 1.4.3 — see `Unread`. */
const exempt = computed(() => nothingRead.value.filter((entry) => entry.why === 'faded'));
/** On screen, with ink no figure covers. This is the half that asks for work. */
const unread = computed(() => nothingRead.value.filter((entry) => entry.why !== 'faded'));
const total = (entries: Unread[]): number => entries.reduce((sum, entry) => sum + entry.count, 0);
const exemptTotal = computed(() => total(exempt.value));
const unreadTotal = computed(() => total(unread.value));
const exemptList = computed(() => exempt.value.map(times).join(', '));
const unreadList = computed(() =>
    unread.value.map((entry) => `${times(entry)} (${REASON[entry.why]})`).join(', '),
);
/**
 * What a finished walk says it covered. `readCount` counts **readings**, not elements: the
 * resting page is read again under every state, deliberately (a trigger may recolour while its
 * surface is open), so the two numbers differ by design and the wording has to say which it is.
 */
const scope = computed(() => {
    const states = driven().length;

    return states === 0
        ? 'the resting page'
        : `the resting page and ${plural(states, 'declared state', 'declared states')}`;
});
/**
 * The states this page declares, and the ones the walk is actually driving.
 *
 * They differ because driving a state **opens the real surface** — a dialog's scrim over the
 * page, a menu, the toast stack — and `openStates.ts` says what that looked like when it
 * happened on its own on every load. Everything the panel says about scope is taken from
 * `driven()` rather than from the declaration, because the declaration is what the page
 * *could* measure and the panel may only ever claim what was walked.
 */
const declared = (): OpenState[] => props.openStates ?? [];
const driven = (): OpenState[] => (driveOpenStates.value ? declared() : []);
/**
 * The states that were left closed, by name. This is the half of the switch that keeps it
 * honest: a page measuring only its resting surfaces says so, in the panel, beside the figures
 * it does have — the one answer this instrument may never give is a silent one that reads like
 * "measured, and clean".
 */
const unmeasured = computed(() => (driveOpenStates.value ? [] : declared().map((s) => s.name)));
const declaredCount = computed(() => declared().length);

/**
 * A re-measure is in flight: the previous appearance's figures are gone and the new ones are
 * not yet final. Cleared only when the watch window closes (`closeWindow`), not by a read: a
 * read inside the window is provisional, because a late transition may still correct it. A
 * settle that never completes keeps saying so instead of leaving a stale figure standing.
 */
const measuring = ref(false);
const root = ref<HTMLElement | null>(null);

function describe(el: Element): string {
    const own = [...el.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent?.trim() ?? '')
        .join(' ')
        .trim();
    const text = own.length > 40 ? `${own.slice(0, 40)}…` : own;

    return `<${el.tagName.toLowerCase()}> "${text}"`;
}

/**
 * Elements whose text node is never painted. `<style>` is here because reka injects one into
 * the portal it teleports to the body — found by reading the named unread line on the select
 * page, where it sat among the real surfaces as an element that could not be read.
 */
const UNPAINTED = new Set(['STYLE', 'SCRIPT', 'TEMPLATE', 'TITLE', 'NOSCRIPT']);

function paintsText(el: Element): boolean {
    if (UNPAINTED.has(el.tagName)) return false;

    return [...el.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '',
    );
}

/** Elements of the sections that paint text of their own. */
function textElements(host: HTMLElement): Element[] {
    return [...host.querySelectorAll('*')].filter(paintsText);
}

/**
 * The same, while a state is open: the page's own sections **and** every body-level subtree
 * that does not contain the page, which is what a portaled surface is — reka teleports the
 * select's whole dropdown to `document.body`, outside `root`, and nothing inside `root` ever
 * sees it. De-duplicated, because a subtree reached both ways is still one element.
 *
 * Scoped that way rather than over the whole body, and this is a judgement with a number
 * behind it: walking the body took in the catalogue nav and the appearance picker, which put
 * **339 of 849** elements into the "No reading" count — no signal at all at that size — and
 * reported the picker's own 4.35 under three of the search select's state names. The shell
 * around the page is not evidence about the family, and the panel that reports the findings,
 * which also sits in it, least of all.
 *
 * **The invariant that buys**, and a declared state has to satisfy it: a surface must land
 * inside `root` or as a child of `document.body`. A portal whose target is some container
 * **inside the application shell** — an app-level toast viewport is the likely one — is in
 * neither half, and is as invisible to this walk as it was before any of it existed. Nothing
 * reports that, because nothing can tell a surface that went to the wrong place from a state
 * that opened nothing; the "opened nothing" refusal in `measure` is the only hint, and it
 * arrives only when the state adds no element anywhere.
 */
function openTextElements(host: HTMLElement): Element[] {
    const beside = [...document.body.children].filter((el) => !el.contains(host));
    const all = new Set<Element>([
        ...host.querySelectorAll('*'),
        ...beside.flatMap((el) => [el, ...el.querySelectorAll('*')]),
    ]);

    return [...all].filter(paintsText);
}

/** What one walk is building up: findings, refusals, what went unread, and how many were read. */
interface Tally {
    found: Finding[];
    refused: Refusal[];
    nulls: Unread[];
    total: number;
}

function note(tally: Tally, state: string, label: string, message: string): void {
    const seen = tally.refused.find((entry) => entry.message === message && entry.state === state);
    if (seen) seen.count += 1;
    else tally.refused.push({ label, message, count: 1, state });
}

function readEach(elements: Iterable<Element>, state: string, tally: Tally): void {
    // One call per element, so one refusal stays one refusal.
    for (const el of elements) {
        const label = describe(el);
        tally.total += 1;
        let reading;
        try {
            reading = readContrast(el);
        } catch (error) {
            note(tally, state, label, message(error));
            continue;
        }
        if (reading === null) {
            // Twenty disabled fields of one family are one line, counted — and the reason is
            // part of the identity, because an element that is faded and one that is hidden
            // belong in different sentences (`Unread`).
            const why = whyUnread(el);
            const seen = tally.nulls.find(
                (entry) => entry.label === label && entry.state === state && entry.why === why,
            );
            if (seen) seen.count += 1;
            else tally.nulls.push({ label, count: 1, state, why });
        } else if (reading.ratio < WCAG_AA) {
            // The same pair of colours on twenty badges is one finding, counted — but a
            // pairing that only happens under one state keeps that state's name.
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

function message(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

function publish(tally: Tally): void {
    findings.value = [...tally.found];
    refusals.value = [...tally.refused];
    nothingRead.value = [...tally.nulls];
    readCount.value = tally.total;
    canvasCount.value = root.value?.querySelectorAll('canvas').length ?? 0;
}

/**
 * Read the resting page, then each state the page declares, publishing after each so a slow
 * sequence shows what it has. On the first pass the resting figures are published **before the
 * first `await`**: a page with no open states is measured exactly as synchronously as it was.
 *
 * Each state is driven inside a `try`/`finally`: a state that cannot be opened, or whose
 * reading is refused, is printed rather than swallowed, and `close()` runs either way. A state
 * left open would still be open under the next one and change what that one measures.
 *
 * `settleFirst` is for a pass that follows one of these walks rather than an idle page.
 * **Driving a state perturbs the page the walk is about to read**: a close moves focus back to
 * the trigger and restarts its `transition-colors`, so a resting read taken on that frame
 * returns the old colour. Measured on the running playground with two appearance changes 200ms
 * apart, which is what puts a second pass behind a first one, the panel published `#e6eef0 on
 * #ffffff` at **1.18** for a control that is painted neither. Returns whether it drove a
 * state, which is what makes the next pass owe a settle.
 */
async function measure(settleFirst: boolean): Promise<boolean> {
    const host = root.value;
    if (!host) return false;
    if (settleFirst) {
        await nextFrame();
        await after(settleDelay(textElements(host)) + SETTLE_CUSHION_MS);
        if (!alive) return false;
    }
    const tally: Tally = { found: [], refused: [], nulls: [], total: 0 };
    readEach(textElements(host), '', tally);
    publish(tally);

    let drove = false;
    for (const state of driven()) {
        if (!alive) return drove;
        drove = true;
        // What the page has before this state is driven, taken through the same walk the
        // state's own reading uses and taken **per state**, after the previous one's close.
        // A host-only set taken once per pass made the check below vacuous as soon as one
        // text element existed beside the page — an always-mounted app-level portal target,
        // a dev overlay — and, worst of all, as soon as a previous state's `close()` had left
        // its surface up, which is exactly when something is already wrong.
        const already = new Set(openTextElements(host));
        try {
            await withDeadline(state.open(), 'open()');
            // These components carry `transition-colors`: a reading on the frame that starts
            // a transition returns the old colour, which is how slice A published three
            // figures that were not of any theme it ships.
            await nextFrame();
            await after(settleDelay(openTextElements(host)) + SETTLE_CUSHION_MS);
            const opened = openTextElements(host);
            // An `open()` that quietly did nothing — a trigger whose id has moved, a panel
            // that refused to mount — would otherwise have the walk read the resting page,
            // label what it finds with this state's name and publish it clean. Six later
            // tasks hand-write these states, so the instrument says so rather than trusting
            // each of them to throw. A state that declares `addsNoElement` is exempt from
            // this count, and only because its own `open()` asserts the change it makes and
            // throws without it (see `OpenState`): a state that merely recolours an element the
            // page already has, and does not say so, is refused here like any other no-op.
            if (state.addsNoElement !== true && !opened.some((el) => !already.has(el))) {
                note(
                    tally,
                    state.name,
                    'the state itself',
                    'opened nothing: not one element the page did not already have',
                );
            }
            readEach(opened, state.name, tally);
        } catch (error) {
            note(tally, state.name, 'the state itself', `not opened: ${message(error)}`);
        } finally {
            try {
                await withDeadline(state.close(), 'close()');
            } catch (error) {
                note(tally, state.name, 'the state itself', `not closed: ${message(error)}`);
            }
            // A frame, before the next state is driven. A close hands focus back to the
            // trigger it was opened from, and focusing an element that is off screen scrolls
            // it into view — synchronously, but the scroll **event** is dispatched a frame
            // later. Without this the next state has already opened its surface by then, and
            // reka dismisses an open menu on a scroll: the row-actions page refused its own
            // last state as "opened nothing" because the menu it had opened was gone three
            // milliseconds later, while the same menu driven by hand stayed open for two
            // seconds. The page itself was fine; the walk was reading the wreckage of its own
            // previous state.
            await nextFrame();
        }
        publish(tally);
    }

    return drove;
}

async function withDeadline(work: Promise<void> | void, what: string): Promise<void> {
    let timer = 0;
    const done = Promise.resolve(work).then(() => 'done' as const);
    // Once the deadline has won the race nothing is left to take a late rejection from
    // `work`, and an unhandled one is a warning in a console nobody is reading. The race
    // still sees the rejection; this only says it has an owner.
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

function nextFrame(): Promise<void> {
    return new Promise((resolve) => {
        requestAnimationFrame(() => resolve());
    });
}

function after(ms: number): Promise<void> {
    return new Promise((resolve) => {
        window.setTimeout(resolve, ms);
    });
}

let unsubscribe: (() => void) | null = null;
let frame = 0;
/**
 * Two handles, not one slot with two meanings. They used to share one: the tail assigned its
 * close timer over whatever was there without clearing it, so a read armed moments earlier
 * went on running where no `clearTimeout` could reach it. A later appearance change then
 * cleared the slot, attached its listeners and scheduled its frame, and the orphan fired after
 * it — withdrawing `measuring`, cancelling that frame and stripping those listeners, with
 * nothing left to re-arm. The generation check cannot help there: the caller is a stray timer,
 * not a walk. Separate handles mean `stopSettling` reaches both and neither displaces the other.
 */
let settle = 0;
let closing = 0;
/** The page is still mounted: a walk in flight stops between states once it is not. */
let alive = true;
/**
 * A walk is under way. A second one must not interleave its states with this one's — and the
 * panel must not present an answer while one is running, which is why this is a ref.
 *
 * `closeWindow` can land **mid-walk** (its own note says so, and says why that is deliberate),
 * so `measuring` alone does not mean "no walk is running". Gating only the refusal on this
 * flag, as `waitForQuiet` does, left the panel able to publish the opposite: a partial
 * `readCount` from a walk that had opened none of its states yet, under a `scope` that counts
 * every state the page declares, with "none below 4.5" after it. That is an affirmative pass
 * over surfaces nobody has looked at. Both halves of the answer now wait for the walk that
 * earned them.
 */
const walking = ref(false);
/** Something changed while a walk was under way, so what it published may be stale. */
let stale = false;
/**
 * Which appearance the open window belongs to, bumped by every `remeasure()`. A walk captures
 * it on entry: if it has moved by the time the walk reaches its tail, the window the walk is
 * about to close is not the window it was reading in.
 */
let generation = 0;
/** The earliest moment the colours may be read, as `Date.now()`. Only ever pushed back. */
let readable = 0;
/** When the page stops listening for a late transition, as `Date.now()`. Pushed back by one. */
let watchUntil = 0;
/** How far `watchUntil` may ever be pushed, as `Date.now()`. See `SETTLE_LIMIT_MS`. */
let watchLimit = 0;
let listening: HTMLElement | null = null;

/**
 * An appearance change does not repaint the page at once, and a reading taken before it has
 * is a blend of two themes — a pairing no theme ships. Measuring one animation frame into the
 * switch published kingfisher's 4.11 under graphite and hid the real one on the way back.
 *
 * So the reading waits for both of these, whichever is later:
 *
 *   - **the floor**, one frame for the root's new attributes to reach these elements and
 *     then the longest transition they declare (`settleDelay`). This is the whole answer
 *     when a switch transitions nothing, where no event below would ever arrive;
 *   - **the last `transitionend` in the page**, plus a cushion. Wall-clock time is not the
 *     whole story: a page whose rendering the browser is throttling advances its animations
 *     in bursts, and a 150ms transition then finishes whenever the next burst comes. Driving
 *     the picker in a backgrounded preview pane, the colours were still the previous theme's
 *     800ms after the switch — the floor alone read them and believed them.
 */
function remeasure(): void {
    // Nothing reads a reading with the panel off the page, and this is the most expensive
    // thing this page does: every text element, again after every appearance change, and —
    // once armed — a walk that opens every declared state (`openStates.ts` has the figures).
    // Both of this function's callers arrive here, which is why the guard is here and not at
    // each of them.
    if (!devView.value) return;
    const host = root.value;
    if (!host) return;
    stopSettling();
    // Whatever is on the panel was measured under the previous appearance: withdraw it.
    findings.value = [];
    refusals.value = [];
    nothingRead.value = [];
    measuring.value = true;
    // These three are set **synchronously**, inside the appearance event, because the frame
    // below is not the only thing that can run next. A walk already in flight can reach its
    // tail in the gap, and used to find `watchUntil` still in the past, close the window this
    // call had just opened, and — through `stopSettling` — cancel the very frame that was
    // going to arm the read and unhook the listeners attached just above. Nothing re-armed
    // after that: the switch was dropped whole, the previous appearance's figures stood, and
    // there was no placeholder left to say so. `generation` is what tells that walk the
    // figures it is holding belong to the appearance before this one.
    generation += 1;
    readable = Date.now() + SETTLE_CUSHION_MS;
    watchUntil = Date.now() + SETTLE_WINDOW_MS;
    watchLimit = Date.now() + SETTLE_LIMIT_MS;
    listening = host;
    // `transitionend` bubbles, so one pair of listeners covers every element being measured.
    host.addEventListener('transitionend', pushBack);
    host.addEventListener('transitioncancel', pushBack);
    frame = requestAnimationFrame(() => {
        // Pushed back, not assigned: the floor above is provisional, and a `transitionend`
        // may already have moved it further out than this frame's estimate.
        readable = Math.max(
            readable,
            Date.now() + settleDelay(textElements(host)) + SETTLE_CUSHION_MS,
        );
        arm();
    });
}

/**
 * A transition has just finished: nothing may be read until a cushion after it, **and the
 * window has to outlive the read that cushion arms**.
 *
 * Extending the window is the whole correction. The window is counted in wall-clock and the
 * transition it waits for is not: a backgrounded pane ran a declared 150ms transition in
 * 2061ms, at about 64ms a frame with timers throttled to roughly a second, so the walk was
 * still going when a fixed 3000ms window ran out. The read this event asked for was then
 * dropped by the loop's own `Date.now() < watchUntil`, and the tail closed the window over a
 * transient figure — `#fafafa on #ffffff` at 1.04, published and left standing. Listening for
 * a late transition and then refusing to wait for it is worse than not listening.
 */
function pushBack(): void {
    readable = Math.max(readable, Date.now() + SETTLE_CUSHION_MS);
    watchUntil = Math.min(watchLimit, Math.max(watchUntil, Date.now() + SETTLE_WINDOW_MS));
    arm();
}

function arm(): void {
    clearTimeout(settle);
    settle = window.setTimeout(due, Math.max(0, readable - Date.now()));
}

/**
 * Still moving, with time left to wait for it: put the read off and keep the window open.
 *
 * This is the one check that does not guess. `settleDelay`'s floor and the watch window are
 * both wall-clock, and on a throttled page the colours are not: a 150ms transition that takes
 * 3140ms expires the floor twenty times over and outlives the window, so the figure published
 * is the one from the middle of the switch and nothing is left to correct it. Asking the page
 * whether it is still animating costs one call and is true in whatever clock the page is on.
 *
 * `watchLimit` is the ceiling, and it is why this can only postpone and never hang. At the
 * ceiling the page is still moving and there is no more waiting to do, so the answer is a
 * **refusal** rather than whatever is painted at that instant: a figure read mid-animation is
 * of no appearance this page ships, and an instrument whose whole claim is that its number can
 * be believed has to be able to say it did not get one.
 *
 * **Inert at mount, on purpose.** `watchLimit` is written only by `remeasure`, so on the mount
 * read it is 0 and this returns before `stillSettling` is ever called — no probe, no poll, no
 * listener. That is wanted, not an oversight: a page mounts into colours that are already
 * final, which is why remounting into an appearance is the reliable way to measure one and
 * switching into it is not. So this whole mechanism protects a human driving the appearance
 * picker, and the acceptance run never reaches it. It is not dead code; it is code the
 * measurement method deliberately routes around.
 *
 * One way it would invert: under a `<KeepAlive>`, a deactivated page keeps `alive` true and a
 * live `root.value` whose `#app` ancestor no longer contains it — at which point
 * `stillSettling`'s body-sibling scope stops excluding the application shell and starts polling
 * the appearance picker for the length of the ceiling.
 */
function waitForQuiet(): boolean {
    const host = root.value;
    if (!host || watchLimit === 0) return false;
    if (!stillSettling(host)) return false;
    if (Date.now() >= watchLimit) {
        // **Only the walk that did the walking closes the window** (the invariant in `walk`'s
        // own note), and a refusal closes it. Reached from `due()` or `closeDue()` while a walk
        // is in flight, `giveUp()` empties the lists and withdraws `measuring`, and the walk's
        // next `publish()` writes straight over the refusal — permanently, if the page happens
        // to be quiet by that walk's tail. So the ceiling waits for the walk here; the tail
        // asks again, with `walking` false, and refuses there if the page is still moving.
        if (walking.value) return true;
        giveUp();

        return true;
    }
    readable = Math.max(readable, Date.now() + SETTLE_CUSHION_MS);
    watchUntil = Math.min(watchLimit, Date.now() + SETTLE_WINDOW_MS);
    arm();

    return true;
}

/** Out of time with the colours still moving: no figure was taken, and the panel says so. */
function giveUp(): void {
    findings.value = [];
    nothingRead.value = [];
    refusals.value = [
        {
            label: 'the page',
            message: `still moving after ${SETTLE_LIMIT_MS}ms: no figure was taken, because one read now would be of the middle of the change`,
            count: 1,
            state: '',
            abandoned: true,
        },
    ];
    readCount.value = 0;
    closeWindow();
}

/** Read, and keep listening until the window closes so a later transition can correct it. */
function due(): void {
    if (waitForQuiet()) return;
    void walk();
}

/**
 * One walk at a time, because two would interleave their `open()` and `close()` calls and
 * each would measure the other's state. A re-arm that lands mid-walk is not dropped: it marks
 * what was published stale, and the walk that holds the lock runs again before releasing it.
 *
 * Only the walk that did the walking closes the window. The one that bowed out must not, or
 * it would withdraw "Measuring…" while the other is still walking — the false all-clear this
 * panel already had once.
 *
 * The tail is in the `finally`, and for the same reason the deadline in `withDeadline` exists:
 * `measuring` is clearable only by `closeWindow()`, so every path out of here has to reach it
 * or the panel says "Measuring…" for ever.
 */
async function walk(): Promise<void> {
    if (walking.value) {
        stale = true;

        return;
    }
    walking.value = true;
    const mine = generation;
    try {
        let drove = false;
        do {
            stale = false;
            drove = await measure(drove);
        } while (stale && alive && Date.now() < watchUntil);
    } catch (error) {
        // A throw from outside the per-state guards — driving the list of states itself. The
        // resting figures this walk published stand, and what stopped it is said out loud
        // instead of leaving a placeholder that never comes down.
        refusals.value = [
            ...refusals.value,
            {
                label: 'the walk itself',
                message: `stopped: ${message(error)}`,
                count: 1,
                state: '',
            },
        ];
    } finally {
        walking.value = false;
        if (mine !== generation) {
            // An appearance change arrived while this walk was reading, so the open window is
            // that one's and the figures just published are the previous one's. Hand the
            // window over — closing it here is what dropped the switch whole.
            arm();
        } else if (!waitForQuiet()) {
            // Only once the page says it has stopped moving — a walk that outlasted the
            // window used to close it here over a figure read mid-switch.
            const left = watchUntil - Date.now();
            clearTimeout(closing);
            if (left <= 0) closeWindow();
            else closing = window.setTimeout(closeDue, left);
        }
    }
}

/**
 * The window is over: the last read stands as final.
 *
 * **It checks, because the deadline moves.** A timer armed for the end of a window outlives
 * every extension of it: `pushBack` and `waitForQuiet` both push `watchUntil` later and neither
 * touches an armed `closing`, and only a tail clears one — so a window extended while no walk
 * is in flight had nothing to cancel the timer the previous tail had left. It fired at the old
 * deadline, took the placeholder down and stripped the listeners, and nothing could re-arm:
 * the figure read **before** the transition that caused the extension had finished stood as
 * final. If that one passes where the settled page would not, it is a false all-clear. Guarding
 * here rather than clearing at each writer is deliberate — it survives the next writer, which
 * two more `clearTimeout` call sites would not.
 *
 * Since the close timer got its own handle this can still land **mid-walk**, which it could not
 * while the read and the close shared one slot. Deliberately not restored: the walk in flight
 * publishes over whatever this left standing, and it is the same appearance on both sides of
 * the close. The `do/while` is bounded by `watchLimit` rather than by this, which is what
 * changed when `watchUntil` became something an event can move.
 *
 * What that costs the **panel** is paid in the template rather than here: a close landing
 * mid-walk takes `measuring` down while the walk is still opening its states, so the panel
 * waits for `walking` as well before it says anything (see the note on `walking`). Restoring
 * `measuring` from here instead would fight the walk in flight for the same flag.
 *
 * **What it does not check is motion**, and it must not: `giveUp()` calls it, so a motion check
 * in here would send the refusal straight back into the check that produced it and recurse for
 * ever at the ceiling. Every *armed* close therefore goes through `closeDue` below, which is
 * where that check belongs; a direct call is made only from a caller that has already decided.
 */
function closeWindow(): void {
    const left = watchUntil - Date.now();
    if (left > 0) {
        clearTimeout(closing);
        closing = window.setTimeout(closeDue, left);

        return;
    }
    measuring.value = false;
    stopSettling();
}

/**
 * A close is due: close, unless the page is still moving.
 *
 * `closeWindow` consulted `watchUntil` and nothing else, which left one way to a false
 * all-clear that no amount of extending the window could reach. Both writers of `watchUntil`
 * clamp it to `watchLimit`, so at the ceiling `left` is exactly 0 — an armed close then fires,
 * takes `measuring` down over whatever figure stands, and `stopSettling()` cancels the 32ms
 * poll that is the **only** route to the refusal in `waitForQuiet`. A figure read before the
 * transitions had even started could therefore stand as final, with no refusal and no
 * placeholder, on a page that never stopped moving.
 *
 * It is not reachable on the path the acceptance walk measures with — a page mounts into final
 * colours, so `watchLimit` stays 0 there and this is inert — but it is squarely on the path a
 * human takes through the appearance picker, which is the path the whole mechanism exists for.
 */
function closeDue(): void {
    if (waitForQuiet()) return;
    closeWindow();
}

function stopSettling(): void {
    cancelAnimationFrame(frame);
    clearTimeout(settle);
    clearTimeout(closing);
    listening?.removeEventListener('transitionend', pushBack);
    listening?.removeEventListener('transitioncancel', pushBack);
    listening = null;
}

/**
 * The switch moved, so every figure on the panel was taken over a scope the page is no longer
 * claiming — in both directions: on, the states have not been read yet; off, the state findings
 * describe surfaces that are closed again.
 *
 * It goes down the path an appearance change takes, rather than a second one beside it. That
 * path already withdraws the figures, holds the placeholder and hands the window over to a walk
 * already in flight (`generation`), which is the case a switch flip can land in exactly as a
 * theme switch can. What it costs is a window spent waiting for transitions that are not
 * coming — the price of using the mechanism that is tested against the handover instead of
 * writing a second one that is not.
 */
watch(driveOpenStates, remeasure);

onMounted(() => {
    // The mount read is the one entry `remeasure`'s guard does not cover, because it does not
    // go through `remeasure`.
    if (!devView.value) return;
    // The mount read has no late-transition window of its own — nothing changed, so nothing
    // is transitioning — but it does have states to drive, and the placeholder stands until
    // the last of them has been read and closed. A page with no states clears it in the same
    // microtask, before a frame is ever painted.
    measuring.value = true;
    watchUntil = 0;
    // These two lines are in this order on purpose. `due()` runs the first walk's synchronous
    // prefix, which calls the first state's `open()` before returning — so an appearance
    // change made from inside that `open()` reaches nobody, because nothing is subscribed yet.
    // Nothing a page's own `open()` legitimately does is an appearance change, so this costs a
    // real page nothing; what depends on it is the test that pins the generation handover,
    // whose `await` exists only to get its switch past this line. Measured: with these two
    // lines swapped that `await` carries nothing and the test passes without it, which is how
    // a fact that has already cost this page one iteration would get lost again.
    due();
    unsubscribe = subscribeAppearance(remeasure);
});

onBeforeUnmount(() => {
    alive = false;
    unsubscribe?.();
    stopSettling();
});
</script>

<template>
    <div class="max-w-[1080px]">
        <div class="text-muted-foreground mb-1 flex items-center gap-2 text-[11.5px]">
            {{ crumb }}
            <span
                v-if="tag"
                data-slot="family-tag"
                class="bg-muted text-foreground rounded-full px-2 py-px text-[10px] font-semibold tracking-wide uppercase"
                >{{ tag }}</span
            >
        </div>
        <h1 class="font-heading mr-3 mb-1 inline-block text-[25px] font-extrabold tracking-tight">
            {{ title }}
        </h1>
        <a
            v-if="hasDocs(family)"
            data-slot="family-docs-link"
            :href="docsUrl(family)"
            target="_blank"
            rel="noopener"
            class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background rounded text-[12.5px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
            >Docs</a
        >
        <p class="text-muted-foreground mb-4 max-w-[66ch] text-sm">
            <template v-for="(run, index) in leadRuns" :key="index"
                ><code
                    v-if="run.code"
                    class="bg-muted text-foreground rounded px-1 py-0.5 font-mono text-[0.95em]"
                    >{{ run.text }}</code
                ><template v-else>{{ run.text }}</template></template
            >
        </p>

        <div
            v-if="devView"
            data-slot="family-facts"
            class="border-border bg-card mb-6 overflow-hidden rounded-[10px] border"
        >
            <dl class="flex flex-wrap">
                <div
                    v-for="cell in cells"
                    :key="cell.label"
                    class="border-border min-w-[132px] flex-1 border-r px-3 py-[9px] last:border-r-0"
                >
                    <dt
                        class="text-muted-foreground mb-0.5 text-[9.5px] font-bold tracking-[0.07em] uppercase"
                    >
                        {{ cell.label }}
                    </dt>
                    <dd class="text-[12.5px] font-semibold">{{ cell.value }}</dd>
                </div>
            </dl>
            <dl
                v-if="composed.length > 0"
                data-slot="family-composes"
                class="border-border flex flex-wrap border-t"
            >
                <div
                    v-for="cell in composed"
                    :key="cell.label"
                    class="border-border min-w-[132px] flex-1 border-r px-3 py-[9px] last:border-r-0"
                >
                    <dt
                        class="text-muted-foreground mb-0.5 text-[9.5px] font-bold tracking-[0.07em] uppercase"
                    >
                        {{ cell.label }}
                    </dt>
                    <dd class="text-[12.5px] font-semibold">{{ cell.value }}</dd>
                </div>
            </dl>
        </div>

        <div ref="root">
            <template v-for="section in present" :key="section.key">
                <!-- The form section is the application's own markup around the control: the
                     page-shape marker on one card, and the form-section hook the density
                     rules key on. Its heading is the section's `h2`, which the dense axis
                     moves into a column of its own. -->
                <div
                    v-if="section.key === 'form'"
                    data-brix-page-shape
                    class="border-border bg-card mb-6 rounded-[10px] border"
                >
                    <section data-slot="form-section" class="flex flex-col gap-4 px-4 py-4">
                        <h2
                            class="text-muted-foreground text-[10.5px] font-bold tracking-[0.08em] uppercase"
                        >
                            {{ section.title }}
                        </h2>
                        <div class="grid gap-4">
                            <slot name="form" />
                        </div>
                    </section>
                </div>
                <section v-else class="mb-6">
                    <h2
                        class="text-muted-foreground mb-2 text-[10.5px] font-bold tracking-[0.08em] uppercase"
                    >
                        {{ section.title }}
                    </h2>
                    <div class="grid gap-4">
                        <slot :name="section.key" />
                    </div>
                </section>
            </template>
        </div>

        <!-- The panel sits in the shell the open-state walk leaves alone, so the instrument
             never reports a finding about its own report. -->
        <div
            v-if="devView"
            data-slot="contrast-panel"
            class="border-border bg-muted text-muted-foreground mt-0 grid gap-1 rounded-[10px] border px-3 py-2 text-[11.5px]"
        >
            <p
                v-if="measuring || walking"
                data-slot="contrast-measuring"
                class="text-muted-foreground"
            >
                Measuring…
            </p>
            <p
                v-else-if="readCount > 0"
                data-slot="contrast-measured"
                class="text-muted-foreground"
            >
                <b>Measured</b> — {{ plural(readCount, 'reading', 'readings') }} over {{ scope
                }}<template v-if="findings.length === 0">, none below {{ WCAG_AA }}</template
                >.
            </p>
            <!-- "Left closed", not "Not measured": that lead belongs to a refusal below, where
                 the walk drove a state and could not read it. A state nobody opened is a third
                 answer and says so in its own words. -->
            <p v-if="unmeasured.length" data-slot="contrast-unarmed" class="text-foreground">
                <b>Left closed</b> —
                {{ plural(unmeasured.length, 'declared state', 'declared states') }} the walk did
                not drive, so nothing here is a reading of
                {{ unmeasured.length === 1 ? 'it' : 'them' }}: {{ unmeasured.join(', ') }}.
            </p>
            <!-- Same register as "Left closed", and for the same reason: the readings above are
                 true of what was read, and a canvas was not. -->
            <p v-if="canvasCount > 0" data-slot="contrast-canvas" class="text-foreground">
                <b>Not read</b> — {{ plural(canvasCount, 'canvas', 'canvases') }} on this page
                {{ canvasCount === 1 ? 'has' : 'have' }} no computed style, so none of the figures
                above are readings of {{ canvasCount === 1 ? 'it' : 'them' }}. Measure
                {{ canvasCount === 1 ? 'it' : 'them' }} by hand.
            </p>
            <p
                v-for="(finding, index) in findings"
                :key="`f${index}`"
                data-slot="contrast-finding"
                class="text-destructive"
            >
                <b>Contrast {{ finding.ratio.toFixed(2) }}</b> — {{ where(finding) }}:
                {{ finding.text }} on {{ finding.background }}, below {{ WCAG_AA }}
                <template v-if="finding.count > 1"> (×{{ finding.count }})</template>.
            </p>
            <p v-if="exempt.length" data-slot="contrast-exempt" class="text-muted-foreground">
                <b>Exempt</b> — {{ exemptTotal }} of {{ readCount }} readings were of a faded
                element, which is how a disabled control is drawn here and what WCAG 1.4.3 exempts:
                {{ exemptList }}.
            </p>
            <p v-if="unread.length" data-slot="contrast-unread" class="text-muted-foreground">
                <b>No reading</b> — {{ unreadTotal }} of {{ readCount }} readings produced none.
                That is not a pass: {{ unreadList }}.
            </p>
            <p
                v-for="(refusal, index) in refusals"
                :key="`r${index}`"
                :data-slot="refusal.abandoned === true ? 'contrast-abandoned' : 'contrast-error'"
                class="text-destructive"
            >
                <b>{{ refusal.abandoned === true ? 'Nothing measured' : 'Not measured' }}</b> —
                {{ where(refusal) }}: {{ refusal.message }}
                <template v-if="refusal.count > 1"> (×{{ refusal.count }} elements)</template>
            </p>
            <!-- The package's own `Button`, not a hand-styled one: the focus ring belongs to
                 the recipe, and `Button` is where the recipe lives (its gap is `--background`,
                 which `recipe.test.ts` requires of every ring in this app — it refused the
                 hand-styled control this replaced). The ink is the panel's own register rather
                 than the link variant's `--primary`, so the instrument's chrome stays one
                 colour. The panel sits outside the walked root, so nothing here is measured. -->
            <p v-if="declaredCount > 0" data-slot="contrast-arming" class="-ml-2.5">
                <Button
                    variant="link"
                    size="sm"
                    class="text-muted-foreground hover:text-foreground"
                    @click="setDriveOpenStates(!driveOpenStates)"
                >
                    {{
                        driveOpenStates
                            ? 'Leave the states closed'
                            : `Measure ${plural(declaredCount, 'declared state', 'declared states')}`
                    }}
                </Button>
            </p>
        </div>
    </div>
</template>
