import type { ComponentPropsWithRef } from 'react';
import { STATUS_DOT_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { stateToneDotClasses, type StateTone } from '../badge';
import { Tooltip } from '../tooltip';
import {
    STATUS_DOT_DOT,
    STATUS_DOT_DOT_SM,
    STATUS_DOT_FOCUS,
    STATUS_DOT_HOLLOW,
    STATUS_DOT_ROOT,
    STATUS_DOT_STATE,
    STATUS_DOT_STATE_HIDDEN,
} from './statusDotClasses';

/** The state a status dot says: the semantic tones. */
export type StatusDotTone = StateTone;

// `title` is the dot's own prop: it is drawn in a tooltip rather than as the native hint.
export type StatusDotProps = Omit<ComponentPropsWithRef<'span'>, 'children' | 'title'> & {
    /** What the state is of: "Server". */
    label: string;
    /** The state, as a semantic tone: fine, slow, down, unknown, or active as `info`. */
    tone?: StatusDotTone;
    /** The state word, in place of the label contract's word for the tone. */
    state?: string;
    /** A detail drawn in a tooltip; the item then becomes a tab stop. */
    title?: string;
    /** `sm` is the 6px dot for the build stamp's 10px line. */
    size?: 'default' | 'sm';
};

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
 * reduced motion to stop, and a change of tone is not announced: no live region, no role. Polling
 * and the connection state are the application's; a caller who wants a change announced raises a
 * toast or a live region of its own.
 *
 * With `title` the item is the trigger of a `Tooltip` that describes it, so it becomes a tab stop
 * with the focus ring and the detail ("Checked 12 s ago") is reachable by keyboard. Without it,
 * nothing is focusable. `className` lands on the root and replaces what it collides with.
 */
export function StatusDot({
    label,
    tone: given = 'neutral',
    state,
    title,
    size = 'default',
    className,
    ...rest
}: StatusDotProps) {
    const labels = useFamilyLabels(STATUS_DOT_LABELS);
    const tone: StateTone = Object.hasOwn(stateToneDotClasses, given) ? given : 'neutral';
    const words = {
        success: labels.statusDotSuccess,
        warning: labels.statusDotWarning,
        danger: labels.statusDotDanger,
        neutral: labels.statusDotNeutral,
        info: labels.statusDotInfo,
    };
    const word = state?.trim() ? state : words[tone];
    const titled = Boolean(title?.trim());

    return (
        <Tooltip
            as="description"
            disabled={!titled}
            content={title}
            trigger={
                <span
                    {...rest}
                    data-slot="status-dot"
                    data-tone={tone}
                    tabIndex={titled ? 0 : undefined}
                    className={cn(STATUS_DOT_ROOT, titled && STATUS_DOT_FOCUS, className)}
                >
                    <span
                        data-slot="status-dot-dot"
                        aria-hidden="true"
                        className={cn(
                            size === 'sm' ? STATUS_DOT_DOT_SM : STATUS_DOT_DOT,
                            tone === 'neutral' ? STATUS_DOT_HOLLOW : stateToneDotClasses[tone],
                        )}
                    />
                    <span data-slot="status-dot-label">{label}</span>
                    <span
                        data-slot="status-dot-state"
                        className={tone === 'success' ? STATUS_DOT_STATE_HIDDEN : STATUS_DOT_STATE}
                    >
                        {` ${word}`}
                    </span>
                </span>
            }
        />
    );
}
