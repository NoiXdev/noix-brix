<script setup lang="ts">
import {
    WORKFLOW_BUILDER_LABELS,
    WORKFLOW_BUILT_IN_KINDS,
    applyWorkflowChange,
    emptyWorkflowHistory,
    formatLabel,
    migrateWorkflow,
    workflowHistoryRecord,
    workflowIsNewer,
    workflowFind,
    workflowLoadReport,
    workflowNewStep,
    workflowProblemWords,
    workflowProblems,
    workflowRedo,
    workflowBranchBadge,
    workflowStepTitle,
    workflowUndo,
    type WorkflowBranch,
    type WorkflowStep,
    type WorkflowCatalogue,
    type WorkflowKindEntry,
    type WorkflowChange,
    type WorkflowDocument,
    type WorkflowEdit,
    type WorkflowHistory,
    type WorkflowLoadReport,
    type WorkflowProblem,
    type WorkflowRun,
    type WorkflowView,
} from '@noix-dev/brix-core';
import type { HTMLAttributes, VNodeChild } from 'vue';
import { computed, nextTick, onMounted, ref, shallowRef, toRaw, useAttrs, watch } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useBreakpoint } from '../../lib/useBreakpoint';
import type { ElementPassThrough } from '../../lib/passThrough';
import Badge from '../badge/Badge.vue';
import Button from '../button/Button.vue';
import Callout from '../callout/Callout.vue';
import Dialog from '../dialog/Dialog.vue';
import { Undo2Icon } from '../icon';
import SegmentedChoice from '../segmented-choice/SegmentedChoice.vue';
import type {
    WorkflowAddEntry,
    WorkflowAddRequest,
    WorkflowBuilderAccepts,
    WorkflowSettingsSlotProps,
    WorkflowStepSlotProps,
} from './types';
import WorkflowAddMenu from './WorkflowAddMenu.vue';
import WorkflowCanvas from './WorkflowCanvas.vue';
import WorkflowOutline from './WorkflowOutline.vue';
import WorkflowPanel from './WorkflowPanel.vue';
import {
    WORKFLOW_BODY,
    WORKFLOW_BODY_ALONE,
    WORKFLOW_BUILDER,
    WORKFLOW_EMPTY,
    WORKFLOW_HEAD,
    WORKFLOW_PROBLEM_LINK,
    WORKFLOW_PROBLEM_LIST,
    WORKFLOW_SURFACE,
    WORKFLOW_SWITCH_COMPACT,
    WORKFLOW_TITLE,
} from './workflowBuilderClasses';

defineOptions({ inheritAttrs: false });

/**
 * A workflow builder (stage 24, part W): a trigger and its steps, with conditions, loops, waits,
 * parallel paths and an end, edited in an outline and on a canvas over **one serialisable
 * object** that holds the canvas positions too. A load emits nothing: the object comes back
 * exactly as it was given, unknown keys and positions kept, until a person changes something;
 * every change is one `update:modelValue` with the change as its second argument. The caller's
 * catalogue (`defineWorkflowCatalogue`) supplies the triggers, actions, events, kinds of its own
 * and the rule fields; the conditions are edited with `RuleBuilder`. It never runs a workflow:
 * `run` draws one the application read from its own engine.
 *
 * The outline is a `role="tree"`: the tree view's keys, type-ahead, Shift+F10 for a row's menu,
 * Space to lift a step (the arrows walk only the places its structure allows, Space or Enter
 * drops, Escape puts it back) and a pointer drag by the handle. Ctrl+Z and Ctrl+Shift+Z (Cmd on a
 * Mac) undo and redo outside a text field; a run of typing in one field is one undo step. Opening a
 * step moves the focus to its panel's first field. Under `md` the outline is drawn whatever the
 * stored view says, and the panel is a bottom sheet. Every attribute lands on the root.
 */
const props = withDefaults(
    defineProps<
        {
            /** The workflow: the saved object, positions included. */
            modelValue: WorkflowDocument;
            /** The builder's name: its heading, and the name of the outline and the canvas. */
            label?: string;
            /** The caller's triggers, actions, events, kinds and rule fields. */
            catalogue?: WorkflowCatalogue<unknown>;
            /** The built-in kinds "Add a step" offers; every one when not given. */
            kinds?: readonly string[];
            /** Draws the workflow with nothing to change: no handles, buttons or menus. */
            readonly?: boolean;
            /** A run to draw on top, read from the application's own engine; never written. */
            run?: WorkflowRun;
            /** Writes the view and the shut branches into the object; with `false` they are the
             * `view` and `collapsed` models. */
            storeView?: boolean;
            /** Undo and redo, 50 changes back. */
            history?: boolean;
            /** The ground the builder sits on: a card of its own, or the page. */
            surface?: 'card' | 'page';
            /** The caller's refusal of a place, on top of the structure's. */
            accepts?: WorkflowBuilderAccepts;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'onChange'>
    >(),
    {
        label: undefined,
        catalogue: undefined,
        kinds: undefined,
        run: undefined,
        storeView: true,
        history: true,
        surface: 'card',
        accepts: undefined,
    },
);

const emit = defineEmits<{
    /** The next object and what changed. */
    (e: 'update:modelValue', value: WorkflowDocument, change: WorkflowChange): void;
    /** What changed, after every update. */
    (e: 'change', change: WorkflowChange): void;
    /** The workflow's problems, on load and whenever they change. */
    (e: 'problems', problems: WorkflowProblem[]): void;
    /** What a load found (steps placed, unknown steps, stray bends, duplicate keys). */
    (e: 'load-report', report: WorkflowLoadReport): void;
    /** A step's or a branch's panel was opened. */
    (e: 'step-open', key: string): void;
}>();

/** The view, while `storeView` is `false`. */
const viewModel = defineModel<WorkflowView | undefined>('view', { default: undefined });
/** The shut steps and branches, while `storeView` is `false`. */
const collapsedModel = defineModel<string[] | undefined>('collapsed', { default: undefined });

const slots = defineSlots<{
    /** The settings of a step whose entry has no `settings` and no `form`. */
    settings?: (props: WorkflowSettingsSlotProps) => VNodeChild;
    /** A row's and a block's text. */
    step?: (props: WorkflowStepSlotProps) => VNodeChild;
    /** Drawn while the workflow has no steps. */
    empty?: () => VNodeChild;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(WORKFLOW_BUILDER_LABELS);

// ---- The object --------------------------------------------------------------------------------

/** The object drawn: the one given, or the last one emitted while the parent has not bound it. */
// A parent that holds the object in `ref()` hands its proxy back; the raw object is what was emitted.
const current = shallowRef<WorkflowDocument>(migrateWorkflow(toRaw(props.modelValue)));
let emitted: WorkflowDocument | null = null;
const historyState = shallowRef<WorkflowHistory>(emptyWorkflowHistory());

const newer = computed(() => workflowIsNewer(current.value));
const locked = computed(() => props.readonly || newer.value);

const problems = computed(() =>
    newer.value ? [] : workflowProblems(current.value, props.catalogue),
);
const problemsByKey = computed(() => {
    const out = new Map<string, WorkflowProblem[]>();
    for (const problem of problems.value) {
        const list = out.get(problem.key) ?? [];
        list.push(problem);
        out.set(problem.key, list);
    }
    return out;
});

function report(): void {
    emit('load-report', workflowLoadReport(current.value, props.catalogue));
}

watch(
    () => props.modelValue,
    (given) => {
        const next = toRaw(given);
        if (next === emitted || next === current.value) return;
        // An object the builder did not emit: a load. History is cleared and nothing is written.
        current.value = migrateWorkflow(next);
        historyState.value = emptyWorkflowHistory();
        emitted = null;
        // A run of typing does not go on into the new object.
        settle();
        report();
    },
);

let lastProblems = '';
watch(
    problems,
    (next) => {
        const text = JSON.stringify(next);
        if (text === lastProblems) return;
        lastProblems = text;
        emit('problems', next);
    },
    { immediate: true },
);
onMounted(report);

function commit(doc: WorkflowDocument, change: WorkflowChange): void {
    current.value = doc;
    emitted = doc;
    emit('update:modelValue', doc, change);
    emit('change', change);
}

/** The text field being typed in: its writes are one undo step until it settles. */
const SESSION_MS = 1000;
let session: string | null = null;
let sessionTimer: ReturnType<typeof setTimeout> | undefined;
function settle(): void {
    session = null;
    clearTimeout(sessionTimer);
}

function edit(next: WorkflowEdit, typing?: string): void {
    if (locked.value && next.kind !== 'view' && next.kind !== 'collapse') return;
    if (!props.storeView && next.kind === 'view') {
        viewModel.value = next.view;
        return;
    }
    if (!props.storeView && next.kind === 'collapse') {
        collapsedModel.value = [...next.collapsed];
        return;
    }
    if (locked.value) return;
    const before = current.value;
    const result = applyWorkflowChange(before, next, props.catalogue);
    if (result === null) return;
    if (props.history) {
        if (typing !== undefined && typing === session && result.change.undoable) {
            // The same edit session: the step recorded at its start stands for all of it.
            historyState.value = { past: historyState.value.past, future: [] };
        } else {
            historyState.value = workflowHistoryRecord(historyState.value, before, result.change);
        }
    }
    session = typing ?? null;
    clearTimeout(sessionTimer);
    if (typing !== undefined) sessionTimer = setTimeout(settle, SESSION_MS);
    commit(result.doc, result.change);
}

// A selected step that leaves the object (a remove, an undo of its add, a new object) closes its
// panel.
watch(current, (doc) => {
    if (selected.value !== null && workflowFind(doc, selected.value) === undefined) {
        selected.value = null;
    }
});

function undo(): void {
    if (locked.value) return;
    settle();
    const result = workflowUndo(historyState.value, current.value);
    if (result === null) return;
    historyState.value = result.history;
    commit(result.doc, result.change);
}
function redo(): void {
    if (locked.value) return;
    const result = workflowRedo(historyState.value, current.value);
    if (result === null) return;
    historyState.value = result.history;
    commit(result.doc, result.change);
}
const canUndo = computed(() => historyState.value.past.length > 0);
const canRedo = computed(() => historyState.value.future.length > 0);

// ---- The view ----------------------------------------------------------------------------------

const DEFAULT_VIEW: WorkflowView = { presentation: 'outline', zoom: 1, x: 0, y: 0 };
const storedView = computed<WorkflowView>(
    () => (props.storeView ? current.value.view : viewModel.value) ?? DEFAULT_VIEW,
);
/** Under `md` the outline is drawn whatever the stored view says, and the panel is a sheet. */
const wide = useBreakpoint('md', { initial: true });
const drawnView = computed<WorkflowView>(() =>
    wide.value ? storedView.value : { ...storedView.value, presentation: 'outline' },
);
const collapsed = computed<string[]>(
    () => (props.storeView ? current.value.collapsed : collapsedModel.value) ?? [],
);
function setPresentation(presentation: 'outline' | 'canvas'): void {
    if (presentation === storedView.value.presentation) return;
    edit({ kind: 'view', view: { ...storedView.value, presentation } });
}
function setZoom(zoom: number): void {
    edit({ kind: 'view', view: { ...storedView.value, zoom } });
}
function setCollapsed(next: string[]): void {
    edit({ kind: 'collapse', collapsed: next });
}

const presentations = computed(() => [
    { value: 'outline' as const, label: labels.value.workflowBuilderOutline },
    { value: 'canvas' as const, label: labels.value.workflowBuilderCanvas },
]);

// ---- Selection ---------------------------------------------------------------------------------

const selected = ref<string | null>(null);
const outline = shallowRef<{ focus: (key: string) => void } | null>(null);
const canvas = shallowRef<{ focus: (key: string) => void } | null>(null);
const panel = shallowRef<{ focusFirst: () => void } | null>(null);

/** Opens a step's or a branch's panel and moves the focus to its first field. */
function select(key: string): void {
    selected.value = key;
    emit('step-open', key);
    void nextTick(() => panel.value?.focusFirst());
}
function closePanel(): void {
    const key = selected.value;
    selected.value = null;
    if (key === null) return;
    if (drawnView.value.presentation === 'canvas') canvas.value?.focus(key);
    else outline.value?.focus(key);
}
function showProblem(problem: WorkflowProblem): void {
    select(problem.key);
}

/** The sheet's title on a phone: the panel's own heading is not drawn there. */
const panelTitle = computed(() => {
    const key = selected.value;
    if (key === null) return '';
    const found = workflowFind(current.value, key);
    if (found?.type === 'branch') {
        return workflowBranchBadge(
            found.node as WorkflowBranch,
            found.owner ?? undefined,
            props.catalogue,
            labels.value,
        );
    }
    return workflowStepTitle(
        current.value,
        found?.node as WorkflowStep,
        props.catalogue,
        labels.value,
    );
});
function onSheetOpen(open: boolean): void {
    if (!open) closePanel();
}

// ---- "Add a step" ------------------------------------------------------------------------------

const addOpen = ref(false);
const addPoint = ref<{ x: number; y: number } | null>(null);
const addRequest = shallowRef<WorkflowAddRequest | null>(null);

function requestAdd(request: WorkflowAddRequest): void {
    if (locked.value) return;
    addRequest.value = request;
    addPoint.value = request.at;
    addOpen.value = true;
}

function place(kind: string, type: string | undefined): void {
    const request = addRequest.value;
    if (request === null) return;
    const step = workflowNewStep(current.value, kind, type, props.catalogue);
    if (request.parentKey === '$trigger') edit({ kind: 'trigger', step });
    else edit({ kind: 'add', step, parentKey: request.parentKey, index: request.index });
    select(step.key);
}

/** A built-in kind's name, read from the builder's own words for a step of it. */
function kindName(kind: string): string {
    return workflowStepTitle(current.value, { key: '', kind }, props.catalogue, labels.value);
}

/**
 * The menu's rows: a trigger slot lists the triggers; a list lists the actions and the caller's
 * kinds, the rows the caller gave no heading first, then each heading in catalogue order, and the
 * builder's own kinds last under "Flow".
 */
const addEntries = computed<WorkflowAddEntry[]>(() => {
    const request = addRequest.value;
    const catalogue = props.catalogue;
    if (request === null) return [];
    const of = (
        entry: WorkflowKindEntry,
        kind: string,
        type: string | undefined,
        testid: string,
    ) => ({
        label: entry.label,
        description: entry.description,
        group: entry.group,
        testid: `workflow-add-${testid}`,
        handler: () => place(kind, type),
    });
    const listed: WorkflowAddEntry[] =
        request.parentKey === '$trigger'
            ? (catalogue?.triggers ?? []).map((entry) =>
                  of(entry, 'trigger', entry.type, entry.type!),
              )
            : [
                  ...(catalogue?.actions ?? []).map((entry) =>
                      of(entry, 'action', entry.type, entry.type!),
                  ),
                  ...(catalogue?.kinds ?? []).map((entry) =>
                      of(entry, entry.kind!, undefined, entry.kind!),
                  ),
              ];
    // The caller's headings in the order they first come, the rows with none before them.
    const headings: (string | undefined)[] = [undefined];
    for (const entry of listed) if (!headings.includes(entry.group)) headings.push(entry.group);
    const out = headings.flatMap((heading) => listed.filter((entry) => entry.group === heading));
    if (request.parentKey === '$trigger') return out;
    const offered = props.kinds ?? WORKFLOW_BUILT_IN_KINDS;
    for (const kind of WORKFLOW_BUILT_IN_KINDS) {
        if (kind === 'trigger' || kind === 'action' || !offered.includes(kind)) continue;
        out.push({
            label: kindName(kind),
            group: labels.value.workflowBuilderFlow,
            testid: `workflow-add-${kind}`,
            handler: () => place(kind, undefined),
        });
    }
    return out;
});

// ---- Keys --------------------------------------------------------------------------------------

function inTextField(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    const tag = target.tagName;
    if (tag === 'TEXTAREA') return true;
    if (tag !== 'INPUT') return false;
    const type = (target as HTMLInputElement).type;
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range'].includes(type);
}

function onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || !props.history || locked.value) return;
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    if (event.key.toLowerCase() !== 'z' || inTextField(event.target)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.shiftKey) redo();
    else undo();
}

const rootAttrs = computed(() =>
    consumerFirst(attrs, { onKeydown: (event: Event) => onKeydown(event as KeyboardEvent) }),
);

const hasSteps = computed(() => current.value.steps.length > 0);
const problemWords = (problem: WorkflowProblem) =>
    workflowProblemWords(current.value, problem, props.catalogue, labels.value);
const stepText = computed(() => slots.step);
</script>

<template>
    <div
        v-bind="rootAttrs"
        data-slot="workflow-builder"
        :data-presentation="drawnView.presentation"
        :class="cn(WORKFLOW_BUILDER, WORKFLOW_SURFACE[props.surface], props.class)"
    >
        <div data-slot="workflow-head" :class="WORKFLOW_HEAD">
            <h2 v-if="props.label" data-slot="workflow-title" :class="WORKFLOW_TITLE">
                {{ props.label }}
            </h2>
            <SegmentedChoice
                :model-value="drawnView.presentation"
                :options="presentations"
                :group-label="labels.workflowBuilderPresentation"
                :class="WORKFLOW_SWITCH_COMPACT"
                testid-prefix="workflow-presentation"
                @update:model-value="setPresentation"
            />
            <template v-if="props.history && !locked">
                <Button
                    variant="outline"
                    size="icon-sm"
                    data-testid="workflow-undo"
                    :aria-label="labels.workflowBuilderUndo"
                    :disabled="!canUndo"
                    @click="undo"
                >
                    <Undo2Icon />
                </Button>
                <Button
                    variant="outline"
                    size="icon-sm"
                    data-testid="workflow-redo"
                    :aria-label="labels.workflowBuilderRedo"
                    :disabled="!canRedo"
                    @click="redo"
                >
                    <Undo2Icon class="-scale-x-100" />
                </Button>
            </template>
            <Button
                v-if="drawnView.presentation === 'canvas' && !locked"
                variant="outline"
                size="sm"
                data-testid="workflow-tidy"
                @click="edit({ kind: 'tidy' })"
            >
                {{ labels.workflowBuilderTidy }}
            </Button>
            <Badge v-if="problems.length > 0" tone="danger" data-testid="workflow-problems">
                {{ formatLabel(labels.workflowBuilderProblems, { count: problems.length }) }}
            </Badge>
        </div>

        <Callout v-if="newer" tone="neutral" data-testid="workflow-newer">
            {{ labels.workflowBuilderNewerVersion }}
        </Callout>
        <Callout
            v-else-if="problems.length > 0 && !props.readonly"
            tone="danger"
            data-testid="workflow-summary"
            :title="labels.workflowBuilderCannotRun"
        >
            <ul :class="WORKFLOW_PROBLEM_LIST">
                <li v-for="(problem, index) in problems" :key="`${problem.key}-${index}`">
                    <button
                        type="button"
                        data-slot="workflow-problem-link"
                        :class="WORKFLOW_PROBLEM_LINK"
                        @click="showProblem(problem)"
                    >
                        {{ problemWords(problem) }}
                    </button>
                </li>
            </ul>
        </Callout>

        <div v-if="!hasSteps && !locked" data-slot="workflow-empty" :class="WORKFLOW_EMPTY">
            <slot name="empty">{{ labels.workflowBuilderEmpty }}</slot>
        </div>

        <div :class="cn(WORKFLOW_BODY, selected === null && WORKFLOW_BODY_ALONE)">
            <div class="grid min-w-0 gap-2">
                <WorkflowOutline
                    v-if="drawnView.presentation === 'outline'"
                    ref="outline"
                    :doc="current"
                    :catalogue="props.catalogue"
                    :labels="labels"
                    :label="props.label ?? labels.workflowBuilderOutline"
                    :readonly="locked"
                    :run="props.run"
                    :problems="problemsByKey"
                    :selected="selected"
                    :collapsed="collapsed"
                    :accepts="props.accepts"
                    :surface="props.surface"
                    :step-text="stepText"
                    @select="select"
                    @edit="edit"
                    @collapse="setCollapsed"
                    @add="requestAdd"
                />
                <WorkflowCanvas
                    v-else
                    ref="canvas"
                    :doc="current"
                    :catalogue="props.catalogue"
                    :labels="labels"
                    :label="props.label ?? labels.workflowBuilderCanvas"
                    :readonly="locked"
                    :run="props.run"
                    :problems="problemsByKey"
                    :selected="selected"
                    :zoom="drawnView.zoom"
                    :accepts="props.accepts"
                    @select="select"
                    @edit="edit"
                    @zoom="setZoom"
                    @add="requestAdd"
                />
            </div>
            <WorkflowPanel
                v-if="selected !== null && wide"
                ref="panel"
                :key="selected"
                :doc="current"
                :catalogue="props.catalogue"
                :labels="labels"
                :selected="selected"
                :readonly="locked"
                :problems="problemsByKey.get(selected) ?? []"
                :settings-slot="slots.settings"
                @edit="edit"
                @settle="settle"
                @close="closePanel"
            />
        </div>

        <Dialog
            v-if="!wide"
            sheet
            initial-focus="first-field"
            :open="selected !== null"
            :title="panelTitle"
            @update:open="onSheetOpen"
        >
            <WorkflowPanel
                v-if="selected !== null"
                ref="panel"
                :key="selected"
                bare
                :doc="current"
                :catalogue="props.catalogue"
                :labels="labels"
                :selected="selected"
                :readonly="locked"
                :problems="problemsByKey.get(selected) ?? []"
                :settings-slot="slots.settings"
                @edit="edit"
                @settle="settle"
                @close="closePanel"
            />
        </Dialog>

        <WorkflowAddMenu
            v-if="!locked"
            v-model:open="addOpen"
            v-model:point="addPoint"
            :entries="addEntries"
            :label="labels.workflowBuilderAddStep"
            :search-label="labels.workflowBuilderSearchSteps"
            :no-match="labels.workflowBuilderNoMatch"
            :return-focus="() => addRequest?.returnTo() ?? null"
        />
    </div>
</template>
