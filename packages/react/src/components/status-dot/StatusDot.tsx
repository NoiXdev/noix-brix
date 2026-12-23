import { useMemo, type ComponentPropsWithRef } from 'react';
import { STATUS_DOT_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import type { ColourTone, StateTone } from '../badge';
import { Tooltip } from '../tooltip';
import {
    STATUS_DOT_DOT,
    STATUS_DOT_DOT_LG,
    STATUS_DOT_DOT_SM,
    STATUS_DOT_DOT_XL,
    STATUS_DOT_HOLLOW,
    STATUS_DOT_HOLLOW_XL,
    STATUS_DOT_FOCUS,
    STATUS_DOT_ROOT,
    STATUS_DOT_STATE,
    STATUS_DOT_STATE_HIDDEN,
} from './statusDotClasses';
import { statusDotTone } from './statusDotTone';

/** The state a status dot says: the semantic tones. */
export type StatusDotTone = StateTone;

// `title` is the dot's own prop: it is drawn in a tooltip rather than as the native hint.
type StatusDotBase = Omit<ComponentPropsWithRef<'span'>, 'children' | 'title'> & {
    /**
     * What the state is of: "Server". Required unless `bare` or `decorative`, which ignore it;
     * with a colour tone it names the item in every form but `decorative`.
     */
    label?: string;
    /**
     * The state, as a semantic tone: fine, slow, down, unknown, or active as `info`. Or a colour
     * tone, `{ colour }` or a derived tone, which says no state word.
     */
    tone?: StatusDotTone | ColourTone;
    /** The state word, in place of the label contract's word for the tone; not with a colour tone. */
    state?: string;
    /** A detail drawn in a tooltip; the item then becomes a tab stop. */
    title?: string;
    /** `sm` is the 6px dot for the build stamp's 10px line; `lg` the 10px dot beside a page heading; `xl` the 20px swatch beside text of 24px and up. */
    size?: 'default' | 'sm' | 'lg' | 'xl';
    /** Draws the dot alone, as an image named by the state word, or by the label for a colour. */
    bare?: boolean;
    /** Draws the dot alone and hides it from assistive technology; implies `bare`. */
    decorative?: boolean;
};

// A semantic tone, with its state word.
type StatusDotStateProps = { tone?: StatusDotTone };

// A colour tone, which says no state word: the label names the item. The arm takes a semantic
// tone too, so that a value that may hold either kind, with a label, is accepted.
type StatusDotColourProps = { tone: StatusDotTone | ColourTone; state?: never };

// `label` is required unless the dot is drawn alone; with a colour tone, unless it is decorative.
export type StatusDotProps = StatusDotBase &
    (
        | (StatusDotStateProps & ({ label: string } | { bare: true } | { decorative: true }))
        | (StatusDotColourProps & ({ label: string } | { decorative: true }))
    );

/**
 * A small dot in a tone beside a label in text, for the state of something the application
 * depends on ("Server", "Live updates"). The dot is decoration and hidden from assistive
 * technology; the WORDS carry the state, so nothing is told by colour alone (WCAG 1.4.1):
 *
 * - every tone but `success` prints its state word after the label, at weight 600 ("Server
 *   down"); `success` keeps one word on screen and gives its word to a screen reader only
 *   ("Server, reachable" is read, "Server" is seen);
 * - `neutral`, the unknown state, is a hollow ring rather than a filled dot, so it differs in
 *   shape too;
 * - the words default to the label contract (`statusDotSuccess` "reachable", `statusDotWarning`
 *   "slow", `statusDotDanger` "down", `statusDotNeutral` "unknown", `statusDotInfo` "active"), and
 *   `state` replaces them.
 *
 * The ink is the host's: the item draws no text colour, so in the build stamp it is the stamp's
 * `--muted-foreground`. The dots are `indicators` entries of `contract.json` against the page, a
 * card and the sidebar, at 3:1: those three grounds are measured, and any other ground a host puts
 * the item on (a popover, a hovered table row, a code surface) is the host's to measure.
 *
 * NOTHING MOVES AND NOTHING SPEAKS. There is no pulse or other animation, so there is nothing for
 * reduced motion to stop, and a change of tone is not announced: no live region, and the labelled
 * item has no role. Polling and the connection state are the application's; a caller who wants a
 * change announced raises a toast or a live region of its own.
 *
 * With `title` the item is the trigger of a `Tooltip` that describes it, so it becomes a tab stop
 * with the focus ring and the detail ("Checked 12 s ago") is reachable by keyboard. Without it,
 * nothing is focusable. `className` lands on the root and replaces what it collides with.
 *
 * BARE: `bare` draws the dot alone, for a row or a heading that already prints the thing's name.
 * The root is then `role="img"`, named by the state word (`state`, trimmed, or the contract's word
 * for the tone) and carries `data-bare`; no label and no state word are printed, and for a
 * semantic tone `label` is ignored (for a colour tone, below, `label` names the dot). Its tooltip
 * shows the state word on pointer hover and names it (`as="label"`); the dot is no tab stop, so a
 * caller who puts bare dots in a list says the state in words somewhere else as well. Given a
 * `title`, the tooltip shows the title as a description instead and the dot is a tab stop with
 * the focus ring, as the labelled item is; its name stays the state word.
 *
 * DECORATIVE: `decorative` draws the bare look hidden from assistive technology (`aria-hidden`, no
 * role, no name, no tooltip, no tab stop; `title` is ignored), for a dot beside words that already
 * say the state, so it never changes the name of the heading or the link it sits in. It implies
 * `bare`.
 *
 * A COLOUR TONE: `tone` also takes a colour, `{ colour }` (`#fde68a`, `rgb()`, `oklch()`,
 * `oklab()`), or a tone derived ahead with `toneFromColour` from `@noix-dev/brix-tokens/tone`, the
 * same shapes `Badge` takes, for a dot in a colour stored for a thing (a category, a bay) in a list
 * or a legend. The dot is then the derived tone's mark at full strength, the calendar view's
 * colour dot: always filled, with one exception: a colour the maths refuses is an unknown state,
 * and draws the unknown state's hollow ring. A colour says no state, so no state word is printed
 * or read, and `state` is not taken. The item is named by `label`, which the type requires in
 * every form but `decorative` (a blank one draws the item with no name):
 *
 * - labelled, the item prints the label alone after the dot ("Bay 1");
 * - `bare`, the root is `role="img"` named by the label, trimmed, and its tooltip shows the label;
 * - `decorative` is as for any tone, hidden and unnamed.
 *
 * The root carries `data-tone="colour"`. A colour the maths refuses (translucent, or a function it
 * does not read) is the one exception to the filled dot: it is an unknown state, so it draws the
 * unknown state's hollow ring and `data-tone="neutral"`, keeps the colour tone's words, and is said
 * once in development. The derived mark is measured at 3:1 against the page, a card, a popover,
 * `--muted` and `--sidebar` of the three shipped themes when it is derived, and those readings are
 * the consumer's to hold in their own test, as for `Badge`; no `contract.json` entry measures a
 * consumer's colour. A theme of one's own passes its grounds to `toneFromColour` and gives the
 * derived tone.
 */
export function StatusDot({
    label,
    tone: given = 'neutral',
    state,
    title,
    size = 'default',
    bare: bareGiven = false,
    decorative = false,
    className,
    ...rest
}: StatusDotProps) {
    const labels = useFamilyLabels(STATUS_DOT_LABELS);
    // Held in `useMemo`, as the Vue family holds it in `computed`, so that `parity:check` reads the
    // tone's classes through it on both sides (a plain call is not a symbol it follows).
    const parts = useMemo(() => statusDotTone(given), [given]);
    // The semantic tone whose word is said, or `null` for a colour tone, which says none.
    const tone: StateTone | null = parts.state;
    const words = {
        success: labels.statusDotSuccess,
        warning: labels.statusDotWarning,
        danger: labels.statusDotDanger,
        neutral: labels.statusDotNeutral,
        info: labels.statusDotInfo,
    };
    const word = tone === null ? '' : state?.trim() ? state : words[tone];
    // What a bare dot is named by: the state word, or the label for a colour tone.
    const name = tone === null ? (label ?? '').trim() : word.trim();
    const bare = bareGiven || decorative;
    const titled = !decorative && Boolean(title?.trim());
    // A bare dot without a title is named by its tooltip; any other item is described by it. A
    // colour dot with no label has no name to show, so its tooltip is kept shut and names nothing.
    const named = bare && !titled && Boolean(name);
    const rootClass = cn(STATUS_DOT_ROOT, titled && STATUS_DOT_FOCUS, className);
    const dotClass = cn(
        size === 'sm'
            ? STATUS_DOT_DOT_SM
            : size === 'lg'
              ? STATUS_DOT_DOT_LG
              : size === 'xl'
                ? STATUS_DOT_DOT_XL
                : STATUS_DOT_DOT,
        size === 'xl' && parts.fill === STATUS_DOT_HOLLOW ? STATUS_DOT_HOLLOW_XL : parts.fill,
    );

    if (decorative)
        return (
            <span
                {...rest}
                data-slot="status-dot"
                data-tone={parts.name}
                data-bare=""
                aria-hidden="true"
                className={rootClass}
            >
                <span
                    data-slot="status-dot-dot"
                    aria-hidden="true"
                    className={dotClass}
                    style={parts.style}
                />
            </span>
        );

    return (
        <Tooltip
            as={named ? 'label' : 'description'}
            disabled={!titled && !named}
            content={titled ? title : name}
            trigger={
                <span
                    {...rest}
                    data-slot="status-dot"
                    data-tone={parts.name}
                    data-bare={bare ? '' : undefined}
                    role={bare ? 'img' : undefined}
                    aria-label={bare && name ? name : undefined}
                    tabIndex={titled ? 0 : undefined}
                    className={rootClass}
                >
                    <span
                        data-slot="status-dot-dot"
                        aria-hidden="true"
                        className={dotClass}
                        style={parts.style}
                    />
                    {bare ? null : (
                        <>
                            <span data-slot="status-dot-label">{label}</span>
                            {tone === null ? null : (
                                <span
                                    data-slot="status-dot-state"
                                    className={
                                        tone === 'success'
                                            ? STATUS_DOT_STATE_HIDDEN
                                            : STATUS_DOT_STATE
                                    }
                                >
                                    {` ${word}`}
                                </span>
                            )}
                        </>
                    )}
                </span>
            }
        />
    );
}
