<script setup lang="ts">
import {
    formatLabel,
    isWorkflowData,
    workflowBranchBadge,
    workflowCanRemoveBranch,
    workflowEntry,
    workflowFind,
    workflowLayoutOf,
    workflowProblemWords,
    workflowRefStep,
    workflowScope,
    workflowSettingFields,
    workflowSlots,
    workflowStepTitle,
    workflowTemplateRefs,
    type RuleGroup,
    type WorkflowBranch,
    type WorkflowBuilderLabels,
    type WorkflowCatalogue,
    type WorkflowDocument,
    type WorkflowDuration,
    type WorkflowEdit,
    type WorkflowProblem,
    type WorkflowSettingField,
    type WorkflowStep,
    type WorkflowWordsLabels,
} from '@noix-dev/brix-core';
import type { Component, VNodeChild } from 'vue';
import { computed, h, nextTick, shallowRef, useId } from 'vue';
import Button from '../button/Button.vue';
import { Trash2Icon, XIcon } from '../icon';
import Input from '../input/Input.vue';
import RuleBuilder from '../rule-builder/RuleBuilder.vue';
import SearchSelect from '../search-select/SearchSelect.vue';
import SelectField from '../select/SelectField.vue';
import Switch from '../switch/Switch.vue';
import Textarea from '../textarea/Textarea.vue';
import type { WorkflowSettingsSlotProps } from './types';
import {
    WORKFLOW_DATA_STALE,
    WORKFLOW_DATA_STALE_SHEET,
    WORKFLOW_DURATION,
    WORKFLOW_TOKEN,
    WORKFLOW_TOKENS,
    WORKFLOW_FIELD,
    WORKFLOW_FIELD_ERROR,
    WORKFLOW_FIELD_LABEL,
    WORKFLOW_PANEL,
    WORKFLOW_PANEL_BARE,
    WORKFLOW_PANEL_FOOT,
    WORKFLOW_PANEL_HEAD,
    WORKFLOW_PANEL_TITLE,
} from './workflowBuilderClasses';

/**
 * Private: the side panel of the selected step or branch (stage 24, section D). It draws the
 * builder's fields for a built-in kind, the entry's `settings` for a caller's, the caller's own
 * form (the entry's `form`, or the builder's `settings` slot) in their place, then the note, Off,
 * the retries and what an error does. A branch draws its rules or its value. Every field writes
 * one edit; Escape closes the panel and puts the focus back on the row.
 */
const props = defineProps<{
    doc: WorkflowDocument;
    catalogue?: WorkflowCatalogue<unknown>;
    labels: WorkflowWordsLabels & WorkflowBuilderLabels;
    selected: string;
    readonly: boolean;
    problems: readonly WorkflowProblem[];
    settingsSlot?: (props: WorkflowSettingsSlotProps) => VNodeChild;
    /** Drawn inside the phone's sheet, which carries the title and the close button. */
    bare?: boolean;
}>();

const emit = defineEmits<{
    /** An edit; a text field names its `session`, so the builder records one undo step for it. */
    (e: 'edit', edit: WorkflowEdit, session?: string): void;
    /** A text field's edit session ended (it lost the focus). */
    (e: 'settle'): void;
    (e: 'close'): void;
}>();

const root = shallowRef<HTMLElement | null>(null);
/** The focus moves to the panel's first field as it opens. */
defineExpose({
    focusFirst: () => {
        const el = root.value?.querySelector<HTMLElement>(
            '[data-field] :is(input, textarea, button, [contenteditable="true"], [tabindex="0"]):not([disabled])',
        );
        el?.focus();
    },
});

const uid = useId();
const found = computed(() => workflowFind(props.doc, props.selected));
const step = computed(() =>
    found.value?.type === 'step' ? (found.value.node as WorkflowStep) : null,
);
const branch = computed(() =>
    found.value?.type === 'branch' ? (found.value.node as WorkflowBranch) : null,
);
const owner = computed(() => found.value?.owner ?? undefined);

const title = computed(() => {
    if (branch.value !== null) {
        return workflowBranchBadge(branch.value, owner.value, props.catalogue, props.labels);
    }
    return workflowStepTitle(props.doc, step.value, props.catalogue, props.labels);
});

const fields = computed(() =>
    step.value === null
        ? []
        : workflowSettingFields(props.doc, step.value, props.catalogue, props.labels),
);
/**
 * The data the step can pick, grouped by step. A step no catalogue entry names (a built-in kind: a
 * loop, a delay, a call) is headed by its title in the builder's words, never by its kind's key.
 */
const scope = computed(() =>
    workflowScope(props.doc, props.selected, props.catalogue, {
        item: props.labels.workflowBuilderNextItem,
    }).map((group) => {
        const at =
            group.key === 'trigger' ? props.doc.trigger : workflowFind(props.doc, group.key)?.node;
        const owner = at as WorkflowStep | null | undefined;
        if (
            owner === null ||
            owner === undefined ||
            workflowEntry(owner, props.catalogue) !== undefined
        )
            return group;
        return {
            ...group,
            label: workflowStepTitle(props.doc, owner, props.catalogue, props.labels),
        };
    }),
);
const form = computed(() => {
    if (step.value === null) return undefined;
    return workflowEntry(step.value, props.catalogue)?.form as Component | undefined;
});

const settings = computed(() => step.value?.settings ?? {});

function writeSettings(next: Record<string, unknown>, session?: string): void {
    if (step.value === null || props.readonly) return;
    emit('edit', { kind: 'settings', key: step.value.key, settings: next }, session);
}
/** A typed field's writes are one session until it loses the focus. */
function typed(key: string, value: unknown): void {
    if (step.value === null) return;
    writeSettings({ ...settings.value, [key]: value }, `${step.value.key}:${key}`);
}
function write(key: string, value: unknown): void {
    if (step.value === null) return;
    if (key === '$type') {
        if (typeof value === 'string' && value !== step.value.type) {
            emit('edit', { kind: 'step', key: step.value.key, patch: { type: value } });
        }
        return;
    }
    writeSettings({ ...settings.value, [key]: value });
}
function valueOf(field: WorkflowSettingField): unknown {
    if (field.key === '$type') return step.value?.type ?? null;
    return settings.value[field.key];
}

function errorOf(field: WorkflowSettingField): string | null {
    const value = settings.value[field.key];
    const problem =
        props.problems.find((p) => p.code === 'required' && p.detail === field.key) ??
        (field.type === 'data' && isWorkflowData(value) ? refProblem(value.$data) : undefined);
    if (problem === undefined) return null;
    return workflowProblemWords(props.doc, problem, props.catalogue, props.labels);
}

const UNITS = ['minutes', 'hours', 'days'] as const;
const unitOptions = computed(() => [
    { value: 'minutes', label: props.labels.workflowBuilderUnitMinutes },
    { value: 'hours', label: props.labels.workflowBuilderUnitHours },
    { value: 'days', label: props.labels.workflowBuilderUnitDays },
]);
function durationOf(value: unknown): WorkflowDuration {
    const at = value as Partial<WorkflowDuration> | undefined;
    const unit = UNITS.includes(at?.unit as never)
        ? (at!.unit as WorkflowDuration['unit'])
        : 'days';
    return { amount: typeof at?.amount === 'number' ? at.amount : 1, unit };
}

/**
 * The data field's options, grouped by step and filtered by `accepts`. The chosen one reads
 * "Step: Field" in the closed trigger, which shows the chosen option's label.
 */
function dataOptions(field: WorkflowSettingField, chosen: string | null) {
    return scope.value.flatMap((group) =>
        group.fields
            .filter((f) => field.accepts === undefined || f.type === field.accepts)
            .map((f) => ({
                value: f.path,
                label: f.path === chosen ? `${group.label}: ${f.label}` : f.label,
                group: group.label,
            })),
    );
}

/** A reference's problem (out of scope, or a field the step does not give), if it has one. */
function refProblem(path: string): WorkflowProblem | undefined {
    return props.problems.find(
        (p) => (p.code === 'outOfScope' || p.code === 'notOutput') && p.detail === path,
    );
}

/** The `$data` paths the fields below draw, so their problems are drawn under them. */
const fieldPaths = computed(() => {
    const out = new Set<string>();
    if (form.value !== undefined || props.settingsSlot !== undefined) return out;
    for (const field of fields.value) {
        const value = settings.value[field.key];
        if (field.type === 'data' && isWorkflowData(value)) out.add(value.$data);
    }
    return out;
});

/**
 * Puts `{{path}}` into a template field's text at the caret (at the end without one), as one
 * undo step of its own, and puts the caret after it.
 */
function insertToken(field: WorkflowSettingField, path: string): void {
    const box = root.value?.querySelector<HTMLTextAreaElement>(`[id="${fieldId(field.key)}"]`);
    const text =
        typeof settings.value[field.key] === 'string' ? (settings.value[field.key] as string) : '';
    const start = box?.selectionStart ?? text.length;
    const end = box?.selectionEnd ?? text.length;
    const token = `{{${path}}}`;
    emit('settle');
    write(field.key, text.slice(0, start) + token + text.slice(end));
    void nextTick(() => {
        if (box === null || box === undefined) return;
        box.focus();
        box.setSelectionRange(start + token.length, start + token.length);
    });
}

const emptyRules = (key: string): RuleGroup => ({ key, match: 'all', rules: [] });

/** A rule's `$data` value, read as the scope names it. */
function dataWords(value: unknown): string | undefined {
    if (!isWorkflowData(value)) return undefined;
    for (const group of scope.value) {
        const found = group.fields.find((f) => f.path === value.$data);
        if (found !== undefined) return `${group.label}: ${found.label}`;
    }
    // A field the step does not give, or an open step's: the step's name and the rest of the path.
    const step = workflowRefStep(scope.value, value.$data);
    if (step !== undefined && value.$data.length > step.path.length) {
        return `${step.label}: ${value.$data.slice(step.path.length + 1)}`;
    }
    return value.$data;
}

/** The step's problems no field below shows: a reference in a rule or a form, a missing event. */
const looseProblems = computed(() =>
    props.problems.filter(
        (problem) =>
            !(problem.code === 'required' && fields.value.some((f) => f.key === problem.detail)) &&
            !(
                (problem.code === 'outOfScope' || problem.code === 'notOutput') &&
                fieldPaths.value.has(problem.detail ?? '')
            ),
    ),
);

const fieldId = (key: string) => `${uid}-${key}`;

/** One field, by its type. */
function fieldOf(field: WorkflowSettingField): VNodeChild {
    const id = fieldId(field.key);
    const value = valueOf(field);
    const error = errorOf(field);
    const errorId = error === null ? undefined : `${id}-error`;
    const common = {
        id,
        disabled: props.readonly,
        'aria-invalid': error === null ? undefined : 'true',
        'aria-describedby': errorId,
        onBlur: () => emit('settle'),
    };
    let control: VNodeChild;
    switch (field.type) {
        case 'number':
            control = h(Input, {
                ...common,
                type: 'number',
                modelValue: typeof value === 'number' ? value : '',
                'onUpdate:modelValue': (next: string | number) =>
                    typed(field.key, next === '' ? undefined : Number(next)),
            });
            break;
        case 'choice':
            control = h(SelectField, {
                ...common,
                modelValue: typeof value === 'string' ? value : null,
                options: field.options ?? [],
                'onUpdate:modelValue': (next: string | null) => write(field.key, next ?? undefined),
            });
            break;
        case 'toggle':
            control = h(Switch, {
                id,
                disabled: props.readonly,
                modelValue: value === true,
                'onUpdate:modelValue': (next: boolean) => write(field.key, next),
            });
            break;
        case 'duration': {
            const at = durationOf(value);
            control = h('div', { class: WORKFLOW_DURATION }, [
                h(Input, {
                    ...common,
                    type: 'number',
                    min: 0,
                    modelValue: at.amount,
                    'onUpdate:modelValue': (next: string | number) =>
                        write(field.key, { ...at, amount: next === '' ? 0 : Number(next) }),
                }),
                h(SelectField, {
                    disabled: props.readonly,
                    'aria-label': props.labels.workflowBuilderUnit,
                    modelValue: at.unit,
                    options: unitOptions.value,
                    'onUpdate:modelValue': (next: string | null) =>
                        write(field.key, { ...at, unit: next ?? at.unit }),
                }),
            ]);
            break;
        }
        case 'dateTime':
            control = h(Input, {
                ...common,
                type: 'datetime-local',
                modelValue: typeof value === 'string' ? value : '',
                'onUpdate:modelValue': (next: string | number) =>
                    write(field.key, next === '' ? undefined : String(next)),
            });
            break;
        case 'rules': {
            const group =
                (value as RuleGroup | undefined) ?? emptyRules(`${props.selected}-${field.key}`);
            return h('div', { class: WORKFLOW_FIELD, 'data-field': field.key }, [
                h(RuleBuilder, {
                    modelValue: group,
                    fields: props.catalogue?.fields ?? [],
                    label: field.label,
                    readonly: props.readonly,
                    formatValue: dataWords,
                    'onUpdate:modelValue': (next: RuleGroup) => write(field.key, next),
                }),
                error === null ? null : h('p', { class: WORKFLOW_FIELD_ERROR }, error),
            ]);
        }
        case 'data': {
            // A search select grouped by step, filtered by `accepts`. A reference with a problem
            // (out of scope, a step that is gone, a field the step does not give) is kept, drawn
            // as a chip in the danger tone above the select, which offers a new pick; a reference
            // to a step whose outputs are not known has no option and no problem, and is kept too.
            const path = isWorkflowData(value) ? value.$data : null;
            const stale = path !== null && refProblem(path) !== undefined;
            const options = dataOptions(field, stale ? null : path);
            const held = path === null || options.some((option) => option.value === path);
            const select = h(SearchSelect, {
                ...common,
                placeholder: props.labels.workflowBuilderPickData,
                searchPlaceholder: props.labels.workflowBuilderSearchData,
                modelValue: stale ? null : path,
                options,
                selectedLabel: held ? undefined : (dataWords(value) ?? undefined),
                'onUpdate:modelValue': (next: string | number | null) =>
                    write(field.key, next === null ? undefined : { $data: String(next) }),
            });
            control = stale
                ? [
                      h(
                          'span',
                          {
                              'data-slot': 'workflow-data-stale',
                              class: props.bare ? WORKFLOW_DATA_STALE_SHEET : WORKFLOW_DATA_STALE,
                          },
                          [h(XIcon, { 'aria-hidden': 'true' }), dataWords(value)],
                      ),
                      select,
                  ]
                : select;
            break;
        }
        case 'template': {
            // Plain text holding `{{path}}` tokens (the owner's option A): the tokens are drawn as
            // chips below the text, a token with a problem in the danger tone, and "Insert field"
            // is the data field's search select, which puts a token in at the caret.
            const text = typeof value === 'string' ? value : '';
            const tokens = workflowTemplateRefs(text);
            control = [
                h(Textarea, {
                    ...common,
                    rows: 3,
                    modelValue: text,
                    'onUpdate:modelValue': (next: string) => typed(field.key, next),
                }),
                tokens.length === 0
                    ? null
                    : h(
                          'span',
                          {
                              'data-slot': 'workflow-tokens',
                              class: WORKFLOW_TOKENS,
                              'aria-hidden': 'true',
                          },
                          tokens.map((path, index) =>
                              h(
                                  'span',
                                  {
                                      key: `${path}-${index}`,
                                      'data-slot': 'workflow-token',
                                      'data-stale': refProblem(path) === undefined ? undefined : '',
                                      class:
                                          refProblem(path) === undefined
                                              ? WORKFLOW_TOKEN
                                              : props.bare
                                                ? WORKFLOW_DATA_STALE_SHEET
                                                : WORKFLOW_DATA_STALE,
                                  },
                                  dataWords({ $data: path }),
                              ),
                          ),
                      ),
                props.readonly
                    ? null
                    : h(SearchSelect, {
                          disabled: props.readonly,
                          'aria-label': props.labels.workflowBuilderInsertField,
                          'data-testid': `workflow-insert-${field.key}`,
                          placeholder: props.labels.workflowBuilderInsertField,
                          searchPlaceholder: props.labels.workflowBuilderSearchData,
                          modelValue: null,
                          options: dataOptions(field, null),
                          'onUpdate:modelValue': (next: string | number | null) => {
                              if (next !== null) insertToken(field, String(next));
                          },
                      }),
            ];
            break;
        }
        default:
            control = h(Input, {
                ...common,
                modelValue: typeof value === 'string' ? value : '',
                'onUpdate:modelValue': (next: string | number) => typed(field.key, String(next)),
            });
    }
    return h('div', { class: WORKFLOW_FIELD, 'data-field': field.key }, [
        h('label', { for: id, class: WORKFLOW_FIELD_LABEL }, field.label),
        control,
        field.hint === undefined
            ? null
            : h('p', { class: 'text-xs text-muted-foreground' }, field.hint),
        error === null ? null : h('p', { id: errorId, class: WORKFLOW_FIELD_ERROR }, error),
    ]);
}

/** The retries and what an error does: an action's and a caller's kind's, never a control's. */
const failing = computed(() => {
    const at = step.value;
    if (at === null) return false;
    return at.kind === 'action' || workflowEntry(at, props.catalogue)?.kind === at.kind;
});
const hasErrorSlot = computed(
    () =>
        step.value !== null &&
        workflowSlots(step.value, props.catalogue).some((slot) => slot.slot === 'error'),
);
const onErrorOptions = computed(() => [
    { value: 'stop', label: props.labels.workflowBuilderStop },
    { value: 'continue', label: props.labels.workflowBuilderGoOn },
    ...(hasErrorSlot.value
        ? [{ value: 'branch', label: props.labels.workflowBuilderErrorBranch }]
        : []),
]);
/** A typed number names its session (one undo step per run of typing); a choice names none. */
function writeRetry(patch: Partial<NonNullable<WorkflowStep['retry']>>, session?: string): void {
    const at = step.value;
    if (at === null) return;
    const was = at.retry ?? { attempts: 0, wait: { amount: 5, unit: 'minutes' as const } };
    const merged = { ...was, ...patch };
    const next = merged.attempts > 0 ? merged : undefined;
    emit(
        'edit',
        { kind: 'step', key: at.key, patch: { retry: next } },
        session === undefined ? undefined : `${at.key}:${session}`,
    );
}
const backoffOptions = computed(() => [
    { value: 'fixed', label: props.labels.workflowBuilderBackoffFixed },
    { value: 'double', label: props.labels.workflowBuilderBackoffDouble },
]);
function writeValue(next: string | number): void {
    const at = branch.value;
    if (at === null) return;
    // A case value keeps its type: a number stays a number while what is typed reads as one.
    const text = String(next);
    const value =
        typeof at.value === 'number' && text.trim() !== '' && Number.isFinite(Number(text))
            ? Number(text)
            : text;
    emit('edit', { kind: 'value', key: at.key, value }, `${at.key}:$value`);
}

const caseValue = computed(() => {
    const value = branch.value?.value;
    return typeof value === 'string' || typeof value === 'number' ? value : '';
});
const slotSpec = computed(() => {
    const at = branch.value;
    const by = owner.value;
    if (at === null || by === undefined) return undefined;
    return workflowSlots(by, props.catalogue).find((slot) => slot.slot === at.slot);
});

// Two components made once, so a change re-renders the fields rather than mounting them anew,
// which would take the focus out of the one being typed in.
const Fields = () => fields.value.map(fieldOf);
const SlotForm = () =>
    step.value === null
        ? null
        : (props.settingsSlot?.({
              step: step.value,
              update: (next: Record<string, unknown>) => writeSettings(next),
              scope: scope.value,
          }) ?? null);

function onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    emit('close');
}

const isFork = computed(
    () => owner.value !== undefined && workflowLayoutOf(owner.value, props.catalogue) === 'fork',
);
</script>

<template>
    <section
        ref="root"
        data-slot="workflow-panel"
        :aria-label="
            formatLabel(props.labels.workflowBuilderSettings + ': {label}', { label: title })
        "
        :class="props.bare ? WORKFLOW_PANEL_BARE : WORKFLOW_PANEL"
        @keydown="onKeydown"
    >
        <div v-if="!props.bare" :class="WORKFLOW_PANEL_HEAD">
            <h3 data-slot="workflow-panel-title" :class="WORKFLOW_PANEL_TITLE">{{ title }}</h3>
            <Button
                variant="ghost"
                size="icon-sm"
                data-testid="workflow-panel-close"
                :aria-label="props.labels.close"
                @click="emit('close')"
            >
                <XIcon />
            </Button>
        </div>

        <template v-if="step !== null">
            <ul v-if="looseProblems.length > 0" data-slot="workflow-panel-problems">
                <li
                    v-for="(problem, index) in looseProblems"
                    :key="`${problem.code}-${index}`"
                    :class="WORKFLOW_FIELD_ERROR"
                >
                    {{ workflowProblemWords(props.doc, problem, props.catalogue, props.labels) }}
                </li>
            </ul>
            <template v-if="props.settingsSlot !== undefined">
                <SlotForm />
            </template>
            <component
                :is="form"
                v-else-if="form !== undefined"
                :step="step"
                :update="writeSettings"
                :scope="scope"
            />
            <Fields v-else />

            <template v-if="failing">
                <div :class="WORKFLOW_FIELD" data-field="$retry">
                    <label :for="fieldId('$retry')" :class="WORKFLOW_FIELD_LABEL">{{
                        props.labels.workflowBuilderAttempts
                    }}</label>
                    <Input
                        :id="fieldId('$retry')"
                        type="number"
                        :min="0"
                        :disabled="props.readonly"
                        :model-value="step.retry?.attempts ?? 0"
                        @update:model-value="
                            (next) => writeRetry({ attempts: Number(next) || 0 }, '$retry')
                        "
                        @blur="emit('settle')"
                    />
                </div>
                <template v-if="step.retry !== undefined">
                    <div :class="WORKFLOW_FIELD" data-field="$retryWait">
                        <label :for="fieldId('$retryWait')" :class="WORKFLOW_FIELD_LABEL">{{
                            props.labels.workflowBuilderRetryWait
                        }}</label>
                        <div :class="WORKFLOW_DURATION">
                            <Input
                                :id="fieldId('$retryWait')"
                                type="number"
                                :min="0"
                                :disabled="props.readonly"
                                :model-value="step.retry.wait.amount"
                                @update:model-value="
                                    (next) =>
                                        writeRetry(
                                            {
                                                wait: {
                                                    ...step!.retry!.wait,
                                                    amount: Number(next) || 0,
                                                },
                                            },
                                            '$retryWait',
                                        )
                                "
                                @blur="emit('settle')"
                            />
                            <SelectField
                                :disabled="props.readonly"
                                :aria-label="props.labels.workflowBuilderUnit"
                                :model-value="step.retry.wait.unit"
                                :options="unitOptions"
                                @update:model-value="
                                    (next) =>
                                        writeRetry({
                                            wait: {
                                                ...step!.retry!.wait,
                                                unit: (next ??
                                                    'minutes') as WorkflowDuration['unit'],
                                            },
                                        })
                                "
                            />
                        </div>
                    </div>
                    <div :class="WORKFLOW_FIELD" data-field="$backoff">
                        <label :for="fieldId('$backoff')" :class="WORKFLOW_FIELD_LABEL">{{
                            props.labels.workflowBuilderBackoff
                        }}</label>
                        <SelectField
                            :id="fieldId('$backoff')"
                            :disabled="props.readonly"
                            :model-value="step.retry.backoff ?? 'fixed'"
                            :options="backoffOptions"
                            @update:model-value="
                                (next) =>
                                    writeRetry({
                                        backoff: (next ?? 'fixed') as 'fixed' | 'double',
                                    })
                            "
                        />
                    </div>
                </template>
                <div :class="WORKFLOW_FIELD" data-field="$onError">
                    <label :for="fieldId('$onError')" :class="WORKFLOW_FIELD_LABEL">{{
                        props.labels.workflowBuilderIfItFails
                    }}</label>
                    <SelectField
                        :id="fieldId('$onError')"
                        :disabled="props.readonly"
                        :model-value="step.onError ?? 'stop'"
                        :options="onErrorOptions"
                        @update:model-value="
                            (next) =>
                                emit('edit', {
                                    kind: 'step',
                                    key: step!.key,
                                    patch: { onError: (next ?? 'stop') as WorkflowStep['onError'] },
                                })
                        "
                    />
                </div>
            </template>

            <div :class="WORKFLOW_FIELD" data-field="$note">
                <label :for="fieldId('$note')" :class="WORKFLOW_FIELD_LABEL">{{
                    props.labels.workflowBuilderNote
                }}</label>
                <Textarea
                    :id="fieldId('$note')"
                    :rows="2"
                    :disabled="props.readonly"
                    :model-value="step.note ?? ''"
                    @update:model-value="
                        (next) =>
                            emit(
                                'edit',
                                { kind: 'note', key: step!.key, note: next },
                                `${step!.key}:$note`,
                            )
                    "
                    @blur="emit('settle')"
                />
            </div>

            <div v-if="step.kind !== 'trigger'" :class="WORKFLOW_PANEL_FOOT">
                <label class="flex items-center gap-2 text-sm text-foreground">
                    <Switch
                        :disabled="props.readonly"
                        :model-value="step.disabled === true"
                        data-testid="workflow-panel-off"
                        @update:model-value="emit('edit', { kind: 'toggle', key: step!.key })"
                    />
                    {{ props.labels.workflowBuilderOff }}
                </label>
                <Button
                    v-if="!props.readonly"
                    variant="destructive"
                    size="sm"
                    data-testid="workflow-panel-delete"
                    @click="emit('edit', { kind: 'remove', key: step!.key })"
                >
                    <Trash2Icon />
                    {{ props.labels.workflowBuilderDelete }}
                </Button>
            </div>
        </template>

        <template v-else-if="branch !== null">
            <RuleBuilder
                v-if="slotSpec?.when === 'rules'"
                :model-value="branch.when ?? emptyRules(`${branch.key}-g`)"
                :fields="props.catalogue?.fields ?? []"
                :label="title"
                :format-value="dataWords"
                :readonly="props.readonly"
                @update:model-value="
                    (next: RuleGroup) =>
                        emit('edit', { kind: 'rules', key: branch!.key, when: next })
                "
            />
            <div v-else-if="slotSpec?.when === 'value'" :class="WORKFLOW_FIELD" data-field="$value">
                <label :for="fieldId('$value')" :class="WORKFLOW_FIELD_LABEL">{{
                    props.labels.workflowBuilderValue
                }}</label>
                <Input
                    :id="fieldId('$value')"
                    :disabled="props.readonly"
                    :model-value="caseValue"
                    @update:model-value="writeValue"
                    @blur="emit('settle')"
                />
            </div>
            <p v-for="problem in props.problems" :key="problem.code" :class="WORKFLOW_FIELD_ERROR">
                {{ workflowProblemWords(props.doc, problem, props.catalogue, props.labels) }}
            </p>
            <div
                v-if="
                    !props.readonly &&
                    (isFork || slotSpec !== undefined) &&
                    workflowCanRemoveBranch(props.doc, branch.key, props.catalogue)
                "
                :class="WORKFLOW_PANEL_FOOT"
            >
                <span />
                <Button
                    variant="destructive"
                    size="sm"
                    data-testid="workflow-panel-delete"
                    @click="emit('edit', { kind: 'remove', key: branch!.key })"
                >
                    <Trash2Icon />
                    {{ props.labels.workflowBuilderDelete }}
                </Button>
            </div>
        </template>
    </section>
</template>
