import type { WorkflowCatalogue, WorkflowStep } from '@noix-dev/brix-core';
import { workflowEntry } from '@noix-dev/brix-core';
import { createElement, isValidElement, type ComponentType, type ReactNode } from 'react';
import {
    ArrowRightIcon,
    BellIcon,
    CircleAlertIcon,
    CircleStopIcon,
    ClockIcon,
    Columns3Icon,
    ExternalLinkIcon,
    FilterIcon,
    ListIcon,
    PlayIcon,
    RotateCcwIcon,
    RotateCwIcon,
    TriangleAlertIcon,
} from '../icon';

/** The glyph of each built-in kind; a step's catalogue entry's `icon` wins over it. */
const KIND_ICONS: Record<string, ComponentType> = {
    trigger: PlayIcon,
    action: ArrowRightIcon,
    condition: FilterIcon,
    switch: ListIcon,
    forEach: RotateCwIcon,
    repeatUntil: RotateCwIcon,
    repeatTimes: RotateCcwIcon,
    wait: ClockIcon,
    waitUntil: ClockIcon,
    waitForEvent: BellIcon,
    parallel: Columns3Icon,
    try: TriangleAlertIcon,
    callWorkflow: ExternalLinkIcon,
    end: CircleStopIcon,
};

/** A step's glyph: its entry's (a node or a component), its kind's, or an unknown step's alert. */
export function workflowIconOf(
    step: WorkflowStep | null | undefined,
    catalogue: WorkflowCatalogue<unknown> | undefined,
): ReactNode {
    if (step === null || step === undefined) return createElement(PlayIcon);
    const own = workflowEntry(step, catalogue)?.icon;
    if (isValidElement(own)) return own;
    if (typeof own === 'function' || (typeof own === 'object' && own !== null)) {
        return createElement(own as ComponentType);
    }
    return createElement(KIND_ICONS[step.kind] ?? CircleAlertIcon);
}
