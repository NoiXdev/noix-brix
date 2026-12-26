import type { WorkflowCatalogue, WorkflowStep } from '@noix-dev/brix-core';
import { workflowEntry } from '@noix-dev/brix-core';
import type { Component } from 'vue';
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
const KIND_ICONS: Record<string, Component> = {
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

/** A step's glyph: its entry's, its kind's, or the alert of an unknown step. */
export function workflowIconOf(
    step: WorkflowStep | null | undefined,
    catalogue: WorkflowCatalogue<unknown> | undefined,
): Component {
    if (step === null || step === undefined) return PlayIcon;
    const own = workflowEntry(step, catalogue)?.icon;
    if (own !== undefined && own !== null) return own as Component;
    return KIND_ICONS[step.kind] ?? CircleAlertIcon;
}
