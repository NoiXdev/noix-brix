import { useLayoutEffect, useRef, useState } from 'react';
import type { ComponentPropsWithRef } from 'react';
import { STEPPER_LABELS, formatLabel, stepperPosition } from '@noix-dev/brix-core';
import type { StepperState, StepperStep } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useComposedRef } from '../../lib/Slot';
import { CheckIcon, CircleAlertIcon } from '../icon';

export type StepperProps = Omit<ComponentPropsWithRef<'ol'>, 'children' | 'aria-label'> & {
    /** The steps, in order, each with its own state. */
    steps: StepperStep[];
    /** `vertical` (default), `horizontal`, or the `compact` count and bar. */
    layout?: 'vertical' | 'horizontal' | 'compact';
    /** A width in pixels: below it the stepper draws the compact form. No default. */
    compactBelow?: number;
    /** The list's, or the compact group's, accessible name. */
    label?: string;
    /**
     * Called when the label of a done or error step is pressed, with the step's index in `steps`
     * (0-based) and the step. Without it nothing in the stepper takes focus.
     */
    onStepSelect?: (index: number, step: StepperStep) => void;
};

const ROOT = 'm-0 grid list-none p-0';
const STEP_VERTICAL = 'relative grid grid-cols-[24px_minmax(0,1fr)] gap-x-3 pb-[22px] last:pb-0';
const STEP_HORIZONTAL = 'relative grid grid-cols-[minmax(0,1fr)] gap-y-1.5 pe-3';
const MARK =
    'grid size-6 place-items-center rounded-full border text-[11.5px] font-bold tabular-nums';
const MARK_STATE: Record<StepperState, string> = {
    upcoming: 'border-muted-foreground text-muted-foreground',
    done: 'border-primary bg-primary text-primary-foreground',
    current: 'border-2 border-primary bg-primary/10 text-primary-on-wash',
    error: 'border-destructive bg-destructive/10 text-destructive-on-wash',
};
const LABEL = 'text-[13.5px] leading-6';
const LABEL_BUTTON =
    'justify-self-start rounded-[3px] text-start hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const DESCRIPTION = 'text-[12.5px] text-muted-foreground';

/**
 * An ordered list of steps and where you are in it. It is display only: the caller owns the
 * forms and decides what is done, and the stepper draws no title. Each step has one of four
 * states and each state has a mark of its own, so none depends on colour: `done` is a tick on a
 * filled disc, `current` its number in a ring, `upcoming` its number in a quiet circle and
 * `error` an exclamation mark.
 *
 * The list is an `ol` named `label`. Every step's label starts with its state as hidden text
 * (the label contract's `stepperDone`, `stepperCurrent`, `stepperUpcoming`, `stepperError`),
 * the first `current` step is marked `aria-current="step"` (a second `current` step is drawn
 * the same and not marked), and only an `error` step prints its word visibly, before its
 * description. An empty `steps` renders nothing. Nothing is announced when the current step
 * changes: the caller moves focus to the new step's heading.
 *
 * GOING BACK. With `onStepSelect` the label of a `done` or `error` step is a
 * `<button type="button">` and the callback gets the step's index in `steps` (0-based) and the
 * step. Without it nothing in the stepper takes focus. A `current` or `upcoming` step is never
 * a button.
 *
 * LAYOUT. `vertical` (default) puts the label and description beside the mark, `horizontal`
 * puts them under it, and `compact` draws the count, the name of the step the position falls
 * on and a bar: the first `current` step, else the first `error`, else the first `upcoming`,
 * else the last. The name starts with that step's state as hidden text, as in the list. For an
 * `error` it also draws the alert glyph and that step's description, or the error word when the
 * step has none, so an error differs from the current step by more than the bar's colour. With
 * `compactBelow` the stepper draws the compact form whenever its own width is under that many
 * pixels; without `ResizeObserver` it never switches. `compact` sets no width of its own. The
 * width is the stepper's own, so it must be a block that takes its container's width: in a
 * content-sized box (a flex item, `w-fit`) the compact group is narrower than the list it
 * replaced and stays compact when the box grows.
 *
 * The attributes you pass and `className` land on the root (the `ol`, or the compact `div`).
 */
export function Stepper({
    steps,
    layout = 'vertical',
    compactBelow,
    label,
    onStepSelect,
    className,
    ref,
    ...rest
}: StepperProps) {
    const labels = useFamilyLabels(STEPPER_LABELS);
    const root = useRef<HTMLElement | null>(null);
    const rootRef = useComposedRef(root, ref as never);
    const [narrow, setNarrow] = useState(false);

    const compact = layout === 'compact' || narrow;
    const horizontal = layout === 'horizontal';
    const position = stepperPosition(steps);
    const named = steps[position.index - 1];
    const listName = label ?? labels.stepperLabel;
    const drawn = steps.length > 0;

    // The root is a different element in the compact form, so it is watched again when it changes.
    useLayoutEffect(() => {
        const el = root.current;
        if (typeof ResizeObserver === 'undefined' || !el || compactBelow === undefined) {
            setNarrow(false);
            return undefined;
        }
        const measure = () => setNarrow(el.clientWidth < compactBelow);
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        measure();
        return () => observer.disconnect();
    }, [compact, compactBelow, drawn]);

    if (!drawn) return null;

    const prefixes: Record<StepperState, string> = {
        done: labels.stepperDone,
        current: labels.stepperCurrent,
        upcoming: labels.stepperUpcoming,
        error: labels.stepperError,
    };
    const firstCurrent = steps.findIndex((step) => step.state === 'current');

    if (compact) {
        return (
            <div
                {...(rest as ComponentPropsWithRef<'div'>)}
                ref={rootRef as never}
                data-slot="stepper"
                role="group"
                aria-label={listName}
                className={cn('grid gap-1.5 text-[13px]', className)}
            >
                <div>
                    <span data-slot="stepper-count" className="text-muted-foreground tabular-nums">
                        {formatLabel(labels.stepperCount, {
                            current: position.index,
                            total: position.total,
                        })}
                    </span>{' '}
                    ·{' '}
                    <b className="font-semibold">
                        <span className="sr-only">{named ? prefixes[named.state] : ''}</span>
                        {named?.label}
                    </b>
                </div>
                <div
                    data-slot="stepper-track"
                    aria-hidden="true"
                    className="h-1 overflow-hidden rounded-[2px] bg-muted"
                >
                    <span
                        data-slot="stepper-bar"
                        className={cn(
                            'block h-full',
                            position.state === 'error' ? 'bg-destructive' : 'bg-primary',
                        )}
                        style={{ width: `${(position.index / position.total) * 100}%` }}
                    />
                </div>
                {position.state === 'error' ? (
                    <div
                        data-slot="stepper-description"
                        className="flex items-center gap-1.5 text-[12.5px] text-destructive"
                    >
                        <CircleAlertIcon className="shrink-0" />
                        {named?.description ? (
                            named.description
                        ) : (
                            <span aria-hidden="true" className="font-semibold">
                                {labels.stepperErrorWord}
                            </span>
                        )}
                    </div>
                ) : null}
            </div>
        );
    }

    return (
        <ol
            {...rest}
            ref={rootRef as never}
            data-slot="stepper"
            aria-label={listName}
            className={cn(ROOT, horizontal && 'grid-flow-col auto-cols-[minmax(0,1fr)]', className)}
        >
            {steps.map((step, at) => {
                const button =
                    onStepSelect !== undefined && (step.state === 'done' || step.state === 'error');
                const labelClass = cn(
                    LABEL,
                    step.state === 'upcoming'
                        ? 'font-medium text-muted-foreground'
                        : 'font-semibold text-foreground',
                    horizontal && 'leading-[1.3]',
                    button && LABEL_BUTTON,
                );
                return (
                    <li
                        key={step.id ?? at}
                        data-slot="stepper-step"
                        data-state={step.state}
                        aria-current={at === firstCurrent ? 'step' : undefined}
                        className={cn(horizontal ? STEP_HORIZONTAL : STEP_VERTICAL)}
                    >
                        {at < steps.length - 1 ? (
                            <span
                                data-slot="stepper-connector"
                                aria-hidden="true"
                                className={cn(
                                    'absolute rounded-[1px]',
                                    step.state === 'done' ? 'bg-primary' : 'bg-border',
                                    horizontal
                                        ? 'start-8 end-2 top-[11px] h-0.5'
                                        : 'start-[11px] top-7 bottom-1 w-0.5',
                                )}
                            />
                        ) : null}
                        <span
                            data-slot="stepper-mark"
                            aria-hidden="true"
                            className={cn(MARK, MARK_STATE[step.state])}
                        >
                            {step.state === 'done' ? (
                                <CheckIcon className="size-[13px]" strokeWidth={3} />
                            ) : step.state === 'error' ? (
                                '!'
                            ) : (
                                at + 1
                            )}
                        </span>
                        {button ? (
                            <button
                                type="button"
                                data-slot="stepper-label"
                                className={labelClass}
                                onClick={() => onStepSelect(at, step)}
                            >
                                <span className="sr-only">{prefixes[step.state]}</span>
                                {step.label}
                            </button>
                        ) : (
                            <span data-slot="stepper-label" className={labelClass}>
                                <span className="sr-only">{prefixes[step.state]}</span>
                                {step.label}
                            </span>
                        )}
                        {step.description || step.state === 'error' ? (
                            <span
                                data-slot="stepper-description"
                                className={cn(
                                    DESCRIPTION,
                                    horizontal ? 'col-start-1' : 'col-start-2',
                                    step.state === 'error' && 'text-destructive',
                                )}
                            >
                                {step.state === 'error' ? (
                                    <>
                                        <span aria-hidden="true" className="font-semibold">
                                            {labels.stepperErrorWord}
                                        </span>
                                        {step.description ? ' ' : ''}
                                    </>
                                ) : null}
                                {step.description}
                            </span>
                        ) : null}
                    </li>
                );
            })}
        </ol>
    );
}
