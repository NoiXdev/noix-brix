import { contrastRatio, formatHex, parseColor, wash } from '@noix-dev/brix-tokens/contrast';

/**
 * What a page can say about the colours it is painted in, read back off the document.
 *
 * WHAT THIS CANNOT SEE. The walk follows DOM ancestry and the `background-color` of each
 * ancestor, which is how a browser composites the common case and nothing else. Six ways of
 * painting a colour are invisible to it, and each would yield a confident wrong figure
 * rather than the refusal that makes the rest of this module trustworthy:
 *
 *   - `mix-blend-mode` and `background-blend-mode`, which combine layers by a rule other
 *     than alpha compositing;
 *   - `filter` and `backdrop-filter` on the element or any ancestor, which change the
 *     colours after they are resolved;
 *   - `background-clip: text` and `-webkit-text-fill-color`, where the ink on screen is not
 *     the computed `color` at all;
 *   - a positioned sibling or overlay painted between the ancestor and the element, which is
 *     not on the ancestor chain and so is never read;
 *   - `opacity` below 1 anywhere above the element — guarded, but by refusing the whole
 *     reading rather than by working the blend out;
 *   - a colour that is not a plain colour (a gradient), which is refused.
 *
 * Nothing in slice A0 draws any of the first four; the image cropper and the charts of a
 * later slice will. A family that does needs a guard here before its page's figure means
 * anything.
 *
 * WHOSE JOB THE GUARDS ARE. `readContrast` holds all of them: it walks the ancestors for
 * `display`, `visibility` and `opacity` and only then asks for a background. `backgroundUnder`
 * is exported for the same walk's sake and does **none** of its own — a caller that uses it
 * directly gets the colour under a hidden element as readily as under a visible one.
 */

/**
 * A state of a page that only exists while something is open, and that the measurement drives
 * itself: a dialog, a dropdown, a toast, an expanded row of actions. Almost everything an
 * overlay family draws exists only after an interaction, so without this a page of them is
 * measured empty and the panel reports a clean page about nothing.
 *
 * `open` and `close` are the page's own code — a ref flipped, a trigger clicked — and may be
 * async when the component needs a tick to mount its surface. `name` is what the panel prints
 * beside any finding taken while the state was open, so it names the state as a reader would
 * ("list open", "with the create row highlighted"), not the component.
 *
 * `close` runs even when `open` or a reading throws: a state left open would be measured again
 * under the next one and change what that one means.
 *
 * **The whole contract, because this is the file a page author reads.** Look the surface up
 * when the state is **driven**, not when it is declared: the first walk runs inside
 * `onMounted`, so `open` is called before `mount()` has returned and anything captured after
 * that is still undefined. **Throw** when what you reach for is absent, naming the identifier
 * you were looking for — the walk prints a throw as "Not measured", and a state that quietly
 * does nothing is instead measured as a clean surface under its own name, which is a worse
 * answer than no answer. And **expect a refusal if the state adds no element**: the walk
 * compares what the page has before and after, and says "opened nothing" when they match,
 * which is its own backstop against the silent no-op above.
 *
 * **Whether it is driven at all is a switch**, off by default: see `openStates.ts`. A page
 * author writes these the same way either way — the pass that reads them arms it once — and
 * the panel names the states it left closed rather than passing over them in silence.
 *
 * One thing it cannot see: a surface must land inside the page or as a child of
 * `document.body`. A portal aimed at some container **inside the application shell** is in
 * neither, and is as invisible as it was before any of this existed.
 */
export interface OpenState {
    name: string;
    open: () => Promise<void> | void;
    close: () => Promise<void> | void;
    /**
     * "I add no element; verify me another way." Set it on a state that only recolours what the
     * page already has (a dropzone's drag accent), where the walk's "opened nothing" refusal
     * would otherwise stand on the panel for good, and a standing refusal camouflages the real
     * one the day a state genuinely fails to open.
     *
     * It switches that guard off for this state, so it must be earned: a state may carry it only
     * where its own `open()` asserts the change it makes and **throws** when the change is
     * absent. That assertion replaces the element count. Without one, leave the flag off and
     * accept the refusal.
     */
    addsNoElement?: boolean;
}

/**
 * Two frames past the last transition, so the figure comes from a finished transition and not
 * from its last step. Added to every `settleDelay` a caller waits out.
 */
export const SETTLE_CUSHION_MS = 32;

/**
 * How long after an appearance change a transition is still allowed to correct the figure.
 * Generous on purpose: the cost of listening is one re-measure per transition that ends in the
 * window, and the cost of stopping too early is a published number that is wrong.
 *
 * Exported, with `SETTLE_CUSHION_MS`, because a test that has to line an event up with the end
 * of a window cannot line it up against a number it cannot see. Held privately, the timings in
 * `FamilyPage.test.ts` hard-coded `500 + 2990` and were silently right only at 3000: raise this
 * to 6000 and the orphaned-close-timer case passes **with the defect present**, lower it to
 * 2000 and the second switch lands on an idle page and the test passes while testing nothing.
 * A false green, in the one task whose subject is an instrument that must not go quiet.
 */
export const SETTLE_WINDOW_MS = 3000;

/**
 * The hard end of a watch window, however many late transitions keep arriving inside it.
 *
 * The window above is **extended** by each `transitionend`, because the thing it waits for does
 * not run on the clock it is measured in: in a backgrounded pane a declared 150ms transition
 * took **2061ms**, with frames at about 64ms and timers throttled to roughly a second. A window
 * fixed at 3000ms from the appearance change therefore expired while the walk was still
 * running, and the correction the late event had asked for was discarded unread — the panel
 * published `#fafafa on #ffffff` at **1.04**, the previous appearance's ink against the new
 * one's ground, and left it standing. That reproduced in one switch of five here and two of six
 * on the confirm-dialog page.
 *
 * A cap is needed rather than optional, because driving a state is itself a source of
 * transitions: closing one moves focus back to its trigger and restarts `transition-colors`,
 * whose end would extend the window again, which would arm another walk, which would close
 * another state. Nothing in that loop converges on its own. This is what bounds it.
 */
export const SETTLE_LIMIT_MS = 15000;

/** What a page prints when it falls below AA: the figure, and the two colours behind it. */
export interface Reading {
    ratio: number;
    text: string;
    background: string;
}

type Read = (el: Element) => CSSStyleDeclaration;

/**
 * What an element is actually painted over, as `#rrggbb`: its own background and every
 * ancestor's, composited from the first opaque one down to the element.
 *
 * `null` means "no colour can be named", and the callers show nothing for it. That is the
 * answer for a `background-image` other than `none` — a gradient is not a colour, and a
 * harness that read `background-color` (transparent), walked past it and measured the page
 * behind reported a ratio of 1.00 for a button that was fine — and for a walk that reaches
 * the root without finding an opaque colour, where what lies behind is the browser's canvas.
 *
 * A colour `parseColor` refuses throws out of here on purpose: the refusal is what makes the
 * figure trustworthy, and a catch would turn it into a guess.
 *
 * This is the walk the module note above scopes, and it carries no visibility guard of its
 * own: `readContrast` is where an element that is not on screen is refused.
 */
export function backgroundUnder(element: Element, read: Read = defaultRead): string | null {
    const translucent: string[] = [];
    for (let el: Element | null = element; el; el = el.parentElement) {
        const style = read(el);
        if (style.backgroundImage !== 'none' && style.backgroundImage !== '') {
            return null;
        }
        const value = style.backgroundColor.trim();
        if (value === 'transparent') {
            continue;
        }
        const color = parseColor(value);
        if (color.alpha === 0) {
            continue;
        }
        if (color.alpha === 1) {
            // Layers were collected nearest-first; they go onto the base farthest-first.
            return translucent.reduceRight(
                (below, layer) => wash(layer, below, 1),
                formatHex(color),
            );
        }
        translucent.push(value);
    }
    return null;
}

/**
 * Why there is no figure for an element. Three answers, and they are **not** worth the same
 * to a reader, which is the whole reason this exists:
 *
 * - `faded` — the element, or something above it, is drawn below full opacity. That is how
 *   this system draws a disabled control (`opacity-50`, the control-state recipe), and WCAG
 *   1.4.3 exempts inactive components, so refusing it is the right answer rather than a gap
 *   in the walk. A page of one family can carry eight of these.
 * - `hidden` — `display: none`, `visibility: hidden` or `collapse`. Nothing is painted, so
 *   there is nothing to measure either; but a surface that is hidden when the walk reaches it
 *   is a surface the walk did not get at, which is a different thing from an exemption.
 * - `no-ground` — no colour can be named behind it: a gradient, or a walk that reached the
 *   root without an opaque colour. The element is on screen and its ink is unmeasured.
 */
export type Unreadable = 'faded' | 'hidden' | 'no-ground';

/**
 * Why `readContrast` returned `null` for this element — asked **only** after it did.
 *
 * It answers `no-ground` for an element that is perfectly readable, because the two checks it
 * does share are the only ones it does: it is a classifier for a refusal that has already
 * happened, not a second reader. The shared walk below is what keeps the two from drifting,
 * which a second copy of the ancestor loop would not.
 */
export function whyUnread(element: Element, read: Read = defaultRead): Unreadable {
    return notPainted(element, read) ?? 'no-ground';
}

/** The ancestor walk both of the above are built on: hidden, faded, or neither. */
function notPainted(element: Element, read: Read): Unreadable | null {
    for (let el: Element | null = element; el; el = el.parentElement) {
        const style = read(el);
        if (
            style.display === 'none' ||
            style.visibility === 'hidden' ||
            style.visibility === 'collapse'
        ) {
            return 'hidden';
        }
        // Any fade changes what reaches the screen, and the figure is not worked out here.
        if (Number(style.opacity) !== 1) {
            return 'faded';
        }
    }

    return null;
}

/**
 * The contrast of an element's text over what is painted behind it, or `null` when there is
 * nothing trustworthy to say: the element (or an ancestor) is not displayed, is hidden, or is
 * faded — a closed popover has no contrast — or its background cannot be determined.
 *
 * `whyUnread` above says which of those it was, for a caller that has to report it.
 */
export function readContrast(element: Element, read: Read = defaultRead): Reading | null {
    if (notPainted(element, read) !== null) {
        return null;
    }
    const background = backgroundUnder(element, read);
    if (background === null) {
        return null;
    }
    const text = wash(read(element).color, background, 1);
    return { ratio: contrastRatio(text, background), text, background };
}

/**
 * How long a state gets to open or close. `measuring` comes down only at the walk's tail, so
 * anything that keeps the walk from its tail sticks the panel on "Measuring…" for good — and
 * an `open()` whose promise settles on a reply that never comes is the natural shape for a
 * confirm prompt. Two seconds is far longer than mounting a surface takes and far shorter than
 * a reader's patience; expiry is reported like any other refusal.
 *
 * Exported beside the window constants for the same reason they are: a test that has to
 * make a walk outlast a window has to size the one against the other, and a literal that
 * happens to be right at today's values is a false green waiting for someone to move them.
 *
 * **Giving up is not cancelling.** Nothing stops the work this walked away from, so an
 * `open()` that expires here can still resolve afterwards and put its surface on the page —
 * where the states that follow will measure it and label what they find with **their** names,
 * not its. A page whose state can hang wants a `close()` that puts the surface away whether or
 * not `open()` got there, which is why `close()` runs after an expiry too.
 */
export const STATE_DEADLINE_MS = 2000;

/**
 * Are any of this page's colours still moving? Asked of the browser, which is the only thing
 * that answers in the clock the animations actually run on.
 *
 * This exists because every wall-clock estimate of "the colours have settled" is wrong on a
 * page the browser is throttling, and being wrong there is not rare. Measured in a backgrounded
 * pane: a declared **150ms** transition took **3140ms** to fire its `transitionend`, with frames
 * at about 64ms, while `getAnimations` reported 45 running transitions from 314ms through
 * 3094ms and nothing at 3195ms. So `settleDelay`'s floor expired some twenty times too early,
 * the watch window closed before the one event that would have corrected it, and the panel
 * published `#e9ecee on #c3c4c6` at **1.47** — one appearance's ink on a half-turned ground, a
 * pairing no theme ships — and left it standing. Both guesses are wrong; this is not a guess.
 *
 * Scoped like the walk itself: the page's own subtree plus the body-level subtrees that do not
 * contain it, so a portaled surface counts and the application's chrome does not. The page's
 * ground is an ancestor rather than a descendant and so is outside this — it declares no
 * transition today, and `settleDelay`, which does walk the ancestors, is what covers it if that
 * ever changes.
 *
 * An animation that never ends is not waited for: `iterations: Infinity` is a colour that will
 * not settle, and a spinner in the corner must not stop the page being measured at all. A
 * caller still needs its own ceiling for the opposite case, a transition that runs longer than
 * anyone wants to wait — `SETTLE_LIMIT_MS` is that ceiling.
 *
 * `false` where `getAnimations` is missing, which is the answer that leaves a caller with only
 * `settleDelay` — the behaviour this module had before, rather than a wait that never ends.
 */
export function stillSettling(host: Element): boolean {
    const scope: Element[] = [host];
    for (const el of host.ownerDocument.body.children) {
        if (!el.contains(host)) scope.push(el);
    }

    return scope.some((el) => {
        const read = (el as Element & { getAnimations?: GetAnimations }).getAnimations;
        if (typeof read !== 'function') return false;

        return read.call(el, { subtree: true }).some((animation) => {
            if (animation.playState !== 'running') return false;

            return animation.effect?.getComputedTiming().iterations !== Infinity;
        });
    });
}

type GetAnimations = (options?: { subtree?: boolean }) => Animation[];

/**
 * How long to wait, in milliseconds, before these elements' colours can be believed again
 * after something changed what they resolve to — a theme switch, a mode switch.
 *
 * No role is swapped instantly. A component that declares a transition over `color` or
 * `background-color` interpolates to the new value, and `getComputedStyle` answers with the
 * colour of the moment: read an animation frame after the switch (about 16ms) and the figure
 * is a blend of two themes, which is a pairing no theme ships. `button/index.ts` carries
 * `transition-all` and `input/Input.vue` `transition-colors`, both at Tailwind's default
 * 150ms, so this is the normal case here rather than an exotic one.
 *
 * An **animation** counts for the same reason: an overlay that enters on keyframes is also
 * painting the colour of the moment while it runs, and reka's `SelectContent` enters on a
 * `duration-100` animation rather than a transition. The two end on their own clocks, so the
 * wait is the later of them, never their sum.
 *
 * The answer is an upper bound, not a measurement: for each element, and every ancestor the
 * background walk reads, the longest `transition-duration` declared on it plus the longest
 * `transition-delay`, against the same pair for `animation-*`. Each is a list, and taking the
 * two maxima separately is at least the largest `delay[i] + duration[i]` of any entry, so this
 * is never short. Being a little long costs a slightly later figure and nothing else, which is
 * the right way round: the point of this page is that its number can be believed.
 *
 * One thing it deliberately does not read is `animation-iteration-count`. A looping animation
 * is a colour that never settles, and there is no delay that fixes that — the figure would be
 * `Infinity` and the walk would never read anything. One iteration is the right answer for the
 * enter animations this is here for, and a family that loops a colour needs a reader that
 * samples rather than one that waits.
 */
export function settleDelay(elements: Iterable<Element>, read: Read = defaultRead): number {
    let longest = 0;
    // Once an element has been read, so has every ancestor of it.
    const seen = new Set<Element>();
    for (const element of elements) {
        for (let el: Element | null = element; el && !seen.has(el); el = el.parentElement) {
            seen.add(el);
            const style = read(el);
            // A transition and an animation both end on their own clock, so the wait is the
            // later of the two rather than their sum.
            const end = Math.max(
                maxTime(style.transitionDuration) + maxTime(style.transitionDelay),
                maxTime(style.animationDuration) + maxTime(style.animationDelay),
            );
            if (end > longest) longest = end;
        }
    }

    return longest;
}

/**
 * The longest time in a CSS time list (`0.15s, 2s`), in milliseconds. Anything unreadable
 * counts as 0, and so does a negative delay: a transition that starts partway through ends
 * earlier, never later, so ignoring it keeps the answer an upper bound.
 */
function maxTime(list: string | undefined): number {
    let longest = 0;
    for (const entry of (list ?? '').split(',')) {
        const text = entry.trim();
        const value = Number.parseFloat(text);
        if (!Number.isFinite(value)) continue;
        const ms = text.endsWith('ms') ? value : text.endsWith('s') ? value * 1000 : 0;
        if (ms > longest) longest = ms;
    }

    return longest;
}

function defaultRead(el: Element): CSSStyleDeclaration {
    return getComputedStyle(el);
}
