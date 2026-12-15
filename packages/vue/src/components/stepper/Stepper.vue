<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { HTMLAttributes } from 'vue';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { STEPPER_LABELS, formatLabel, stepperPosition } from '@noix-dev/brix-core';
import type { StepperState, StepperStep } from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { useListened } from '../../lib/listened';
import { useFamilyLabels } from '../../lib/familyLabels';
import { CheckIcon, CircleAlertIcon } from '../icon';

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
 * GOING BACK. With a `step-select` listener the label of a `done` or `error` step is a
 * `<button type="button">` and the event carries the step's index in `steps` (0-based) and the
 * step. Without a listener nothing in the stepper takes focus. A `current` or `upcoming` step
 * is never a button. The listener is read at render, and Vue does not render a component again
 * for a change in its listeners alone: one that appears or goes away with no other prop changing
 * shows at the stepper's next render.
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
 * The attributes you pass and `class` land on the root (the `ol`, or the compact `div`).
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The steps, in order, each with its own state. */
            steps: StepperStep[];
            /** `vertical` (default), `horizontal`, or the `compact` count and bar. */
            layout?: 'vertical' | 'horizontal' | 'compact';
            /** A width in pixels: below it the stepper draws the compact form. No default. */
            compactBelow?: number;
            /** The list's, or the compact group's, accessible name. */
            label?: string;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { layout: 'vertical' },
);

const emit = defineEmits<{
    /** A done or error step's label was pressed: its index in `steps` and the step itself. */
    'step-select': [index: number, step: StepperStep];
}>();

const labels = useFamilyLabels(STEPPER_LABELS);
const listens = useListened();
const listened = () => listens('onStepSelect');

const root = ref<HTMLElement | null>(null);
const narrow = ref(false);
let observer: ResizeObserver | undefined;

const compact = computed(() => props.layout === 'compact' || narrow.value);
const horizontal = computed(() => props.layout === 'horizontal');
const position = computed(() => stepperPosition(props.steps));
const named = computed(() => props.steps[position.value.index - 1]);
const listName = computed(() => props.label ?? labels.value.stepperLabel);

function measure(): void {
    const el = root.value;
    const limit = props.compactBelow;
    narrow.value = el !== null && limit !== undefined && el.clientWidth < limit;
}

/** Watches the root while a `compactBelow` is given; it is built only then. */
function watchRoot(): void {
    observer?.disconnect();
    observer = undefined;
    const el = root.value;
    if (typeof ResizeObserver === 'undefined' || !el || props.compactBelow === undefined) {
        narrow.value = false;
        return;
    }
    observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
}

onMounted(watchRoot);
// The root is a different element in the compact form, so it is watched again when it changes.
watch([root, () => props.compactBelow], watchRoot, { flush: 'post' });
onBeforeUnmount(() => observer?.disconnect());

function prefix(state: StepperState): string {
    const l = labels.value;
    return {
        done: l.stepperDone,
        current: l.stepperCurrent,
        upcoming: l.stepperUpcoming,
        error: l.stepperError,
    }[state];
}

const firstCurrent = computed(() => props.steps.findIndex((step) => step.state === 'current'));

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

function connectorClass(step: StepperStep): string {
    return cn(
        'absolute rounded-[1px]',
        step.state === 'done' ? 'bg-primary' : 'bg-border',
        horizontal.value ? 'start-8 end-2 top-[11px] h-0.5' : 'start-[11px] top-7 bottom-1 w-0.5',
    );
}

function labelClass(step: StepperStep, button: boolean): string {
    return cn(
        LABEL,
        step.state === 'upcoming'
            ? 'font-medium text-muted-foreground'
            : 'font-semibold text-foreground',
        horizontal.value && 'leading-[1.3]',
        button && LABEL_BUTTON,
    );
}

function descriptionClass(step: StepperStep): string {
    return cn(
        DESCRIPTION,
        horizontal.value ? 'col-start-1' : 'col-start-2',
        step.state === 'error' && 'text-destructive',
    );
}

/** A done or error step is a button when the caller listens. */
function isButton(step: StepperStep): boolean {
    return listened() && (step.state === 'done' || step.state === 'error');
}
</script>

<template>
    <template v-if="steps.length > 0">
        <div
            v-if="compact"
            ref="root"
            v-bind="$attrs"
            data-slot="stepper"
            role="group"
            :aria-label="listName"
            :class="cn('grid gap-1.5 text-[13px]', props.class)"
        >
            <div>
                <span data-slot="stepper-count" class="text-muted-foreground tabular-nums">{{
                    formatLabel(labels.stepperCount, {
                        current: position.index,
                        total: position.total,
                    })
                }}</span>
                ·
                <b class="font-semibold"
                    ><span class="sr-only">{{ named ? prefix(named.state) : '' }}</span
                    >{{ named?.label }}</b
                >
            </div>
            <div
                data-slot="stepper-track"
                aria-hidden="true"
                class="h-1 overflow-hidden rounded-[2px] bg-muted"
            >
                <span
                    data-slot="stepper-bar"
                    :class="
                        cn(
                            'block h-full',
                            position.state === 'error' ? 'bg-destructive' : 'bg-primary',
                        )
                    "
                    :style="{ width: `${(position.index / position.total) * 100}%` }"
                />
            </div>
            <div
                v-if="position.state === 'error'"
                data-slot="stepper-description"
                class="flex items-center gap-1.5 text-[12.5px] text-destructive"
            >
                <CircleAlertIcon class="shrink-0" />
                <template v-if="named?.description">{{ named.description }}</template>
                <span v-else aria-hidden="true" class="font-semibold">{{
                    labels.stepperErrorWord
                }}</span>
            </div>
        </div>
        <ol
            v-else
            ref="root"
            v-bind="$attrs"
            data-slot="stepper"
            :aria-label="listName"
            :class="cn(ROOT, horizontal && 'grid-flow-col auto-cols-[minmax(0,1fr)]', props.class)"
        >
            <li
                v-for="(step, at) in steps"
                :key="step.id ?? at"
                data-slot="stepper-step"
                :data-state="step.state"
                :aria-current="at === firstCurrent ? 'step' : undefined"
                :class="cn(horizontal ? STEP_HORIZONTAL : STEP_VERTICAL)"
            >
                <span
                    v-if="at < steps.length - 1"
                    data-slot="stepper-connector"
                    aria-hidden="true"
                    :class="connectorClass(step)"
                />
                <span
                    data-slot="stepper-mark"
                    aria-hidden="true"
                    :class="cn(MARK, MARK_STATE[step.state])"
                >
                    <CheckIcon v-if="step.state === 'done'" class="size-[13px]" stroke-width="3" />
                    <template v-else-if="step.state === 'error'">!</template>
                    <template v-else>{{ at + 1 }}</template>
                </span>
                <button
                    v-if="isButton(step)"
                    type="button"
                    data-slot="stepper-label"
                    :class="labelClass(step, true)"
                    @click="emit('step-select', at, step)"
                >
                    <span class="sr-only">{{ prefix(step.state) }}</span>{{ step.label }}
                </button>
                <span v-else data-slot="stepper-label" :class="labelClass(step, false)">
                    <span class="sr-only">{{ prefix(step.state) }}</span>{{ step.label }}
                </span>
                <span
                    v-if="step.description || step.state === 'error'"
                    data-slot="stepper-description"
                    :class="descriptionClass(step)"
                >
                    <template v-if="step.state === 'error'"
                        ><span aria-hidden="true" class="font-semibold">{{
                            labels.stepperErrorWord
                        }}</span
                        >{{ step.description ? ' ' : '' }}</template
                    >{{ step.description }}
                </span>
            </li>
        </ol>
    </template>
</template>
