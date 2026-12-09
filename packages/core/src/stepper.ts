/**
 * Where a step stands: `done`, the one the user is `current`ly on, `upcoming`, or in `error`
 * (needs attention before the sequence can go on).
 */
export type StepperState = 'done' | 'current' | 'upcoming' | 'error';

/** One step of a stepper. `id` is the render key when given; otherwise the index is. */
export interface StepperStep {
    /** The step's name. */
    label: string;
    /** A line under the name; for an `error` step it says what is wrong. */
    description?: string;
    /** Where the step stands. */
    state: StepperState;
    /** A stable render key. */
    id?: string;
}

/**
 * The step a compact stepper names, and how far along it is. `index` is 1-based and 0 only for an
 * empty list; `total` is the number of steps.
 */
export interface StepperPosition {
    index: number;
    total: number;
    state: StepperState;
}

/**
 * The step the compact form of a stepper names: the first `current` step, otherwise the first
 * `error` step, otherwise the first `upcoming` step, otherwise the last step (every step is
 * done). An empty list gives `{ index: 0, total: 0, state: 'upcoming' }`.
 */
export function stepperPosition(steps: readonly { state: StepperState }[]): StepperPosition {
    const total = steps.length;
    if (total === 0) return { index: 0, total: 0, state: 'upcoming' };
    for (const wanted of ['current', 'error', 'upcoming'] as const) {
        const at = steps.findIndex((step) => step.state === wanted);
        if (at >= 0) return { index: at + 1, total, state: wanted };
    }
    return { index: total, total, state: steps[total - 1]!.state };
}
