<script setup lang="ts">
import {
    TASK_LIST_LABELS,
    formatLabel,
    movePanelFocus,
    taskOutcome,
    taskSummary,
    type TaskGroup,
    type TaskLike,
} from '@noix-dev/brix-core';
import { computed, onMounted, ref, useAttrs, watch } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useListened } from '../../lib/listened';
import { cn } from '../../lib/cn';
import type { PlainButtonPassThrough } from '../../lib/passThrough';
import { UploadIcon } from '../icon';
import { METER_BAR_FILL, meterBarFillClass, meterBarTrackClass } from '../meter/meterBarClasses';
import { PopoverPanel } from '../popover-panel';
import { PROGRESS_BAR_SWEEP } from '../progress-bar/progressBarClasses';
import TaskList from './TaskList.vue';
import type { TaskItem } from './tasks';
import {
    TASK_TRAY_BAR,
    TASK_TRAY_FAILED,
    TASK_TRAY_GLYPH,
    TASK_TRAY_PANEL,
    TASK_TRAY_STATUS,
    TASK_TRAY_TRIGGER,
} from './taskListClasses';

/**
 * The status-bar summary of an application's background work, a button that opens the task list
 * above it.
 *
 * The trigger reads the caller's `summary`, else "{count} running" from the items, else "All tasks
 * finished" once nothing is left; it draws a small bar (`summaryValue`, 0 to 1, or indeterminate
 * while anything runs, and full in the outcome's tone once nothing is left: danger if a task failed,
 * warning if a done task carries that tone, else success) and the failure count as a solid badge.
 * Its name is the summary, and with failures the summary and the count. Without tasks the trigger
 * is not drawn, unless `persistent`, when it reads "Nothing running."; when it stops being drawn
 * while the panel is open, the panel closes.
 *
 * The panel is `PopoverPanel`, opening above the trigger and aligned to its end, with the
 * notification list's width; its focus, Escape and outside-press rules are the shell's. ArrowDown
 * and ArrowUp move focus through its controls, wrapping. Inside it is a `TaskList`, given every
 * list prop, model and slot, and every list event the tray's caller listens for, so the list's
 * "drawn only while listened for" holds through the tray. While the panel is shut, the list's
 * outcomes are spoken by the tray's own status line, outside the panel. `class` and every other
 * attribute land on the trigger.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The tasks, passed to the list. */
            items: TaskItem[];
            /** The list's name and the head's title. */
            label?: string;
            /** Draws the list's rows by state. */
            grouped?: boolean;
            /** The rows a group shows before its Show all button. */
            groupLimit?: number;
            /** Removes a done task this many ms after it is first seen done. */
            clearDoneAfter?: number;
            /** The trigger's text and the start of its name; "{count} running" when not given. */
            summary?: string;
            /** The trigger's bar, 0 to 1; indeterminate while anything runs when not given. */
            summaryValue?: number | null;
            /** Keeps the trigger drawn with no tasks. */
            persistent?: boolean;
        } & /* @vue-ignore */ Omit<
            PlainButtonPassThrough,
            'onCancel' | 'onPause' | 'onResume' | 'onRetry' | 'onOpen' | 'onRemove'
        >
    >(),
    {
        label: undefined,
        grouped: false,
        groupLimit: 5,
        clearDoneAfter: undefined,
        summary: undefined,
        summaryValue: undefined,
        persistent: false,
    },
);

const emit = defineEmits<{
    /** A task's Cancel was pressed: emitted with its id. */
    (e: 'cancel', id: string): void;
    /** A running task's Pause was pressed (with `pausable`). */
    (e: 'pause', id: string): void;
    /** A paused task's Resume was pressed. */
    (e: 'resume', id: string): void;
    /** A failed or cancelled task's Try again was pressed. */
    (e: 'retry', id: string): void;
    /** A done task's Open was pressed. */
    (e: 'open', id: string): void;
    /** A finished task's Remove was pressed, or `clearDoneAfter` ran out: the caller removes it. */
    (e: 'remove', id: string): void;
    /** The list's Cancel all was pressed. */
    (e: 'cancel-all'): void;
    /** The list's Clear finished was pressed. */
    (e: 'clear-finished'): void;
}>();

/** Whether the panel is open. */
const open = defineModel<boolean>('open', { default: false });
/** The list's groups shown in full. */
const expanded = defineModel<TaskGroup[]>('expanded', { default: () => [] });

defineSlots<{
    /** The glyph before a task's name, passed to the list. */
    icon?: (props: { item: TaskItem }) => unknown;
    /** More controls at the end of the list's head. */
    'head-action'?: () => unknown;
}>();

const attrs = useAttrs();
const listened = useListened();
const labels = useFamilyLabels(TASK_LIST_LABELS);

// A plain function, not a `computed`: see the notification list's trigger.
function triggerAttrs(): Record<string, unknown> {
    return Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class'));
}

/** The list's listeners: only the events the tray's caller listens for. */
function listListeners(): Record<string, unknown> {
    const forward = (name: string, event: string) =>
        listened(name as `on${string}`)
            ? {
                  [name]: (...args: unknown[]) =>
                      (emit as (...a: unknown[]) => void)(event, ...args),
              }
            : {};
    return {
        ...forward('onCancel', 'cancel'),
        ...forward('onPause', 'pause'),
        ...forward('onResume', 'resume'),
        ...forward('onRetry', 'retry'),
        ...forward('onOpen', 'open'),
        ...forward('onRemove', 'remove'),
        ...forward('onCancelAll', 'cancel-all'),
        ...forward('onClearFinished', 'clear-finished'),
    };
}

const counts = computed(() => taskSummary(props.items));
const drawn = computed(() => props.items.length > 0 || props.persistent);

const summaryText = computed(() => {
    if (props.summary !== undefined) return props.summary;
    if (counts.value.unfinished > 0)
        return formatLabel(labels.value.taskListSummary, {
            count: String(counts.value.unfinished),
        });
    return props.items.length > 0 ? labels.value.taskListAllDone : labels.value.taskListEmpty;
});
const failedText = computed(() =>
    formatLabel(labels.value.taskListSummaryFailed, { count: String(counts.value.failed) }),
);
const name = computed(() =>
    counts.value.failed > 0
        ? formatLabel(labels.value.taskTrayName, {
              summary: summaryText.value,
              failed: failedText.value,
          })
        : summaryText.value,
);

/** The bar: `null` draws no fill, `'sweep'` the indeterminate third, else a width in percent. */
const bar = computed<{ width: number | 'sweep' | null; tone: typeof counts.value.tone }>(() => {
    if (counts.value.unfinished === 0)
        return { width: props.items.length > 0 ? 100 : null, tone: counts.value.tone };
    const value = props.summaryValue;
    if (value === undefined || value === null || !Number.isFinite(value))
        return { width: 'sweep', tone: null };
    const width = Math.min(Math.max(value, 0), 1) * 100;
    return { width: width > 0 ? width : null, tone: null };
});

watch(drawn, (isDrawn) => {
    if (!isDrawn && open.value) open.value = false;
});

// ---- Outcomes while the panel is shut ---------------------------------------------------------
const spoken = ref('');
let mounted = false;
const seen = (items: readonly TaskItem[]): TaskLike[] =>
    items.map(({ id, state, tone }) => ({ id, state, tone }));
let before = seen(props.items);

onMounted(() => {
    mounted = true;
});

watch(
    () => props.items,
    (items) => {
        const now = seen(items);
        const outcome = mounted && !open.value ? taskOutcome(before, now) : null;
        before = now;
        if (outcome === null) return;
        const item = items.find((task) => task.id === outcome.id);
        spoken.value =
            outcome.kind === 'all-done'
                ? labels.value.taskListAllDone
                : formatLabel(
                      outcome.kind === 'failed'
                          ? labels.value.taskListAnnounceFailed
                          : labels.value.taskListAnnounceDone,
                      { name: item?.name ?? '' },
                  );
    },
);
watch(open, (isOpen) => {
    if (isOpen) spoken.value = '';
});

const panel = ref<HTMLElement | null>(null);
function moveFocus(delta: number): void {
    movePanelFocus(panel.value, delta);
}
</script>

<template>
    <PopoverPanel
        v-if="drawn"
        v-model:open="open"
        side="top"
        align="end"
        :collision-padding="8"
        :class="TASK_TRAY_PANEL"
    >
        <template #trigger>
            <button
                type="button"
                data-slot="task-tray-trigger"
                v-bind="triggerAttrs()"
                :aria-label="name"
                :class="cn(TASK_TRAY_TRIGGER, attrs.class as string | undefined)"
            >
                <UploadIcon aria-hidden="true" :class="TASK_TRAY_GLYPH" />
                <span data-slot="task-tray-summary">{{ summaryText }}</span>
                <span
                    aria-hidden="true"
                    data-slot="task-tray-bar"
                    :class="cn(meterBarTrackClass('sm'), TASK_TRAY_BAR)"
                >
                    <span
                        v-if="bar.width === 'sweep'"
                        data-slot="task-tray-fill"
                        :class="cn(PROGRESS_BAR_SWEEP, meterBarFillClass())"
                    />
                    <span
                        v-else-if="bar.width !== null"
                        data-slot="task-tray-fill"
                        :class="cn(METER_BAR_FILL, meterBarFillClass(bar.tone))"
                        :style="{ width: `${bar.width}%` }"
                    />
                </span>
                <span
                    v-if="counts.failed > 0"
                    aria-hidden="true"
                    data-slot="task-tray-failed"
                    :class="TASK_TRAY_FAILED"
                    >{{ failedText }}</span
                >
            </button>
        </template>
        <template #panel>
            <div
                ref="panel"
                data-slot="task-tray"
                @keydown.down.prevent="moveFocus(1)"
                @keydown.up.prevent="moveFocus(-1)"
            >
                <TaskList
                    v-model:expanded="expanded"
                    :items="props.items"
                    :label="props.label"
                    :grouped="props.grouped"
                    :group-limit="props.groupLimit"
                    :clear-done-after="props.clearDoneAfter"
                    v-bind="listListeners()"
                >
                    <template v-if="$slots.icon" #icon="{ item }">
                        <slot name="icon" :item="item" />
                    </template>
                    <template v-if="$slots['head-action']" #head-action>
                        <slot name="head-action" />
                    </template>
                </TaskList>
            </div>
        </template>
    </PopoverPanel>
    <p data-slot="task-tray-status" role="status" :class="TASK_TRAY_STATUS">{{ spoken }}</p>
</template>
