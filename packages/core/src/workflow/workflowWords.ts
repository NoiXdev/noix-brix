// The workflow builder's words, framework-free: a step's title and summary line, a branch's badge
// and rule, a problem's sentence, a run's status and the settings the builder draws for its own
// kinds. Both component packages draw these, so they read the same in Vue and React.
import { formatLabel } from '../labels/format';
import type { WorkflowBuilderLabels } from '../labels/workflow-builder';
import { ruleWords, type RuleField, type RuleGroup, type RuleWordsLabels } from './ruleBuilder';
import {
    isWorkflowData,
    workflowEntry,
    workflowFind,
    workflowScope,
    workflowSlots,
    type WorkflowBranch,
    type WorkflowDocument,
    type WorkflowDuration,
    type WorkflowProblem,
    type WorkflowRunStatus,
    type WorkflowStep,
} from './workflow';
import type { WorkflowCatalogue, WorkflowSettingField } from './workflowCatalogue';

/** The labels the words read: the workflow builder's and, for a rule in words, the rule builder's. */
export type WorkflowWordsLabels = WorkflowBuilderLabels & Partial<RuleWordsLabels>;

/** A duration in words: "Days: 3". */
export function workflowDurationWords(duration: unknown, labels: WorkflowBuilderLabels): string {
    if (duration === null || typeof duration !== 'object') return '';
    const { amount, unit } = duration as Partial<WorkflowDuration>;
    if (typeof amount !== 'number') return '';
    const template =
        unit === 'minutes'
            ? labels.workflowBuilderMinutes
            : unit === 'hours'
              ? labels.workflowBuilderHours
              : labels.workflowBuilderDays;
    return formatLabel(template, { count: amount });
}

/** A reference's words: the picked field's name in the step's scope, else its path's last part. */
export function workflowDataWords<Form>(
    doc: WorkflowDocument,
    key: string,
    value: unknown,
    catalogue?: WorkflowCatalogue<Form>,
): string {
    if (!isWorkflowData(value)) return value === undefined || value === null ? '' : String(value);
    for (const group of workflowScope(doc, key, catalogue)) {
        const field = group.fields.find((f) => f.path === value.$data);
        if (field !== undefined) return field.label;
    }
    return value.$data.split('.').pop() ?? value.$data;
}

/** A step's title: its entry's name, or the builder's words for its own kinds. */
export function workflowStepTitle<Form>(
    doc: WorkflowDocument,
    step: WorkflowStep | null | undefined,
    catalogue: WorkflowCatalogue<Form> | undefined,
    labels: WorkflowBuilderLabels,
): string {
    if (step === null || step === undefined) return labels.workflowBuilderChooseTrigger;
    const entry = workflowEntry(step, catalogue);
    const settings = step.settings ?? {};
    switch (step.kind) {
        case 'trigger':
        case 'action':
            return (
                entry?.label ??
                formatLabel(labels.workflowBuilderUnknownStep, { kind: step.type ?? step.kind })
            );
        case 'condition':
            return labels.workflowBuilderCondition;
        case 'switch':
            return formatLabel(labels.workflowBuilderSwitch, {
                value: workflowDataWords(doc, step.key, settings.value, catalogue) || '…',
            });
        case 'forEach':
            return formatLabel(labels.workflowBuilderForEach, {
                list: workflowDataWords(doc, step.key, settings.list, catalogue) || '…',
            });
        case 'repeatUntil':
            return labels.workflowBuilderRepeatUntil;
        case 'repeatTimes':
            return formatLabel(labels.workflowBuilderRepeatTimes, {
                count: typeof settings.times === 'number' ? settings.times : '…',
            });
        case 'wait':
            return labels.workflowBuilderWait;
        case 'waitUntil':
            return labels.workflowBuilderWaitUntil;
        case 'waitForEvent':
            return formatLabel(labels.workflowBuilderWaitForEvent, {
                event: entry?.label ?? step.type ?? '…',
            });
        case 'parallel':
            return labels.workflowBuilderParallel;
        case 'try':
            return labels.workflowBuilderTry;
        case 'callWorkflow': {
            const found = catalogue?.workflows.find((w) => w.id === settings.workflow);
            return formatLabel(labels.workflowBuilderRunWorkflow, {
                workflow:
                    found?.label ??
                    (typeof settings.workflow === 'string' ? settings.workflow : '…'),
            });
        }
        case 'end':
            return labels.workflowBuilderEnd;
        default:
            return (
                entry?.label ?? formatLabel(labels.workflowBuilderUnknownStep, { kind: step.kind })
            );
    }
}

/** A rule group in words, or nothing without the rule builder's labels or fields. */
function rulesWords(
    group: unknown,
    fields: readonly RuleField[],
    labels: WorkflowWordsLabels,
): string {
    if (group === null || typeof group !== 'object' || labels.ruleBuilderAnd === undefined)
        return '';
    return ruleWords(group as RuleGroup, fields, labels as RuleWordsLabels);
}

/**
 * A step's summary line: the caller's `summary` for its entry, or the builder's words. The document
 * is taken in the same place as `workflowStepTitle` takes it, and is not read.
 */
export function workflowStepSummary<Form>(
    _doc: WorkflowDocument,
    step: WorkflowStep | null | undefined,
    catalogue: WorkflowCatalogue<Form> | undefined,
    labels: WorkflowWordsLabels,
): string {
    if (step === null || step === undefined) return '';
    const entry = workflowEntry(step, catalogue);
    const settings = step.settings ?? {};
    if (entry?.summary !== undefined) return entry.summary(settings);
    const branches = (step.branches ?? []).length;
    switch (step.kind) {
        case 'condition':
            return formatLabel(labels.workflowBuilderBranches, { count: branches });
        case 'switch':
            return formatLabel(labels.workflowBuilderCases, {
                count: (step.branches ?? []).filter((b) => b.slot === 'case').length,
            });
        case 'repeatUntil':
            return rulesWords(settings.until, catalogue?.fields ?? [], labels);
        case 'wait':
            return workflowDurationWords(settings.for, labels);
        case 'waitUntil':
            return typeof settings.at === 'string' ? settings.at : '';
        case 'waitForEvent':
            return settings.timeout === undefined
                ? ''
                : formatLabel(labels.workflowBuilderTimeoutSummary, {
                      duration: workflowDurationWords(settings.timeout, labels),
                  });
        case 'parallel':
            return settings.join === 'first'
                ? labels.workflowBuilderJoinFirst
                : labels.workflowBuilderJoinAll;
        case 'try':
            return formatLabel(labels.workflowBuilderBranches, { count: branches });
        case 'callWorkflow':
            return settings.wait === true ? labels.workflowBuilderWaitsForIt : '';
        case 'end':
            return settings.outcome === 'failed'
                ? formatLabel(labels.workflowBuilderOutcomeFailed, {
                      message: typeof settings.message === 'string' ? settings.message : '',
                  })
                : settings.outcome === 'cancelled'
                  ? labels.workflowBuilderOutcomeCancelled
                  : labels.workflowBuilderOutcomeDone;
        default:
            return entry?.description ?? '';
    }
}

const SLOT_WORDS: Record<string, keyof WorkflowBuilderLabels> = {
    if: 'workflowBuilderIf',
    elseIf: 'workflowBuilderElseIf',
    else: 'workflowBuilderElse',
    case: 'workflowBuilderCase',
    default: 'workflowBuilderDefault',
    lane: 'workflowBuilderLane',
    timeout: 'workflowBuilderTimeout',
    try: 'workflowBuilderTry',
    error: 'workflowBuilderOnError',
    body: 'workflowBuilderNextItem',
};

/** A branch's badge: its slot's words ("If", "Else"), the caller's slot label, or its own label. */
export function workflowBranchBadge<Form>(
    branch: WorkflowBranch,
    owner: WorkflowStep | undefined,
    catalogue: WorkflowCatalogue<Form> | undefined,
    labels: WorkflowBuilderLabels,
): string {
    const spec =
        owner === undefined
            ? undefined
            : workflowSlots(owner, catalogue as WorkflowCatalogue<unknown> | undefined).find(
                  (s) => s.slot === branch.slot,
              );
    if (spec?.label !== undefined) return spec.label;
    const word = SLOT_WORDS[branch.slot];
    return word === undefined ? branch.slot : labels[word];
}

/** A branch's text after its badge: its rules in words, its case value, or its own label. */
export function workflowBranchText<Form>(
    doc: WorkflowDocument,
    branch: WorkflowBranch,
    catalogue: WorkflowCatalogue<Form> | undefined,
    labels: WorkflowWordsLabels,
): string {
    if (branch.when !== undefined) return rulesWords(branch.when, catalogue?.fields ?? [], labels);
    if (branch.value !== undefined) {
        const owner = workflowFind(doc, branch.key)?.owner;
        return workflowDataWords(doc, owner?.key ?? branch.key, branch.value, catalogue);
    }
    return branch.label ?? '';
}

/** A problem's sentence, which the row's second line and the callout draw. */
export function workflowProblemWords<Form>(
    doc: WorkflowDocument,
    problem: WorkflowProblem,
    catalogue: WorkflowCatalogue<Form> | undefined,
    labels: WorkflowBuilderLabels,
): string {
    const found = workflowFind(doc, problem.key);
    const step = found?.type === 'step' ? (found.node as WorkflowStep) : undefined;
    switch (problem.code) {
        case 'unknown':
            return formatLabel(labels.workflowBuilderUnknownStep, { kind: problem.detail ?? '' });
        case 'duplicate':
            return labels.workflowBuilderDuplicateKey;
        case 'slotMin': {
            const slot =
                step === undefined
                    ? (problem.detail ?? '')
                    : workflowBranchBadge(
                          { key: '', slot: problem.detail ?? '', steps: [] },
                          step,
                          catalogue,
                          labels,
                      );
            return formatLabel(labels.workflowBuilderSlotNeedsOne, {
                kind: workflowStepTitle(doc, step, catalogue, labels),
                slot,
            });
        }
        case 'needsMax':
            return labels.workflowBuilderNeedsMax;
        case 'eventGone':
            return labels.workflowBuilderEventGone;
        case 'workflowGone':
            return labels.workflowBuilderWorkflowGone;
        case 'outOfScope':
            return labels.workflowBuilderOutOfScope;
        case 'notOutput':
            return labels.workflowBuilderNotOutput;
        case 'neverRuns':
            return labels.workflowBuilderNeverRuns;
        case 'rules':
            return labels.workflowBuilderRulesProblem;
        case 'required': {
            const field =
                step === undefined
                    ? undefined
                    : workflowSettingFields(doc, step, catalogue, labels).find(
                          (f) => f.key === problem.detail,
                      );
            return formatLabel(labels.workflowBuilderRequired, {
                field: field?.label ?? problem.detail ?? '',
            });
        }
        case 'caller':
            return problem.message ?? '';
    }
}

/** A run's word for a step's status: "Done 10:42", "Waiting until 13 Dec", "Failed: …". */
export function workflowRunWords(
    status: { status: WorkflowRunStatus; at?: string; message?: string },
    labels: WorkflowBuilderLabels,
): string {
    switch (status.status) {
        case 'done':
            return formatLabel(labels.workflowBuilderStatusDone, { time: status.at ?? '' }).trim();
        case 'running':
            return labels.workflowBuilderStatusRunning;
        case 'waiting':
            return formatLabel(labels.workflowBuilderStatusWaiting, { time: status.at ?? '' });
        case 'failed':
            return formatLabel(labels.workflowBuilderStatusFailed, {
                message: status.message ?? '',
            });
        case 'skipped':
            return labels.workflowBuilderStatusSkipped;
    }
}

/**
 * The settings the side panel draws for a step: its entry's `settings`, or the builder's own for
 * a built-in kind. A field keyed `$type` is the step's catalogue type (a trigger's, an event's),
 * written with the step and never into `settings`.
 */
export function workflowSettingFields<Form>(
    doc: WorkflowDocument,
    step: WorkflowStep,
    catalogue: WorkflowCatalogue<Form> | undefined,
    labels: WorkflowBuilderLabels,
): WorkflowSettingField[] {
    const entry = workflowEntry(step, catalogue);
    const own = [...(entry?.settings ?? [])];
    const cat = catalogue;
    void doc;
    switch (step.kind) {
        case 'trigger':
            return [
                {
                    key: '$type',
                    label: labels.workflowBuilderTrigger,
                    type: 'choice',
                    required: true,
                    options: (cat?.triggers ?? []).map((t) => ({
                        value: t.type ?? '',
                        label: t.label,
                    })),
                },
                ...own,
            ];
        case 'switch':
            return [
                { key: 'value', label: labels.workflowBuilderValue, type: 'data', required: true },
            ];
        case 'forEach':
            return [
                {
                    key: 'list',
                    label: labels.workflowBuilderList,
                    type: 'data',
                    accepts: 'list',
                    required: true,
                },
            ];
        case 'repeatUntil':
            return [
                { key: 'until', label: labels.workflowBuilderRepeatUntil, type: 'rules' },
                { key: 'max', label: labels.workflowBuilderMax, type: 'number', required: true },
            ];
        case 'repeatTimes':
            return [
                {
                    key: 'times',
                    label: labels.workflowBuilderTimes,
                    type: 'number',
                    required: true,
                },
            ];
        case 'wait':
            return [
                { key: 'for', label: labels.workflowBuilderFor, type: 'duration', required: true },
            ];
        case 'waitUntil':
            return [
                { key: 'at', label: labels.workflowBuilderAt, type: 'dateTime', required: true },
            ];
        case 'waitForEvent':
            return [
                {
                    key: '$type',
                    label: labels.workflowBuilderEvent,
                    type: 'choice',
                    required: true,
                    options: (cat?.events ?? []).map((e) => ({
                        value: e.type ?? '',
                        label: e.label,
                    })),
                },
                ...own,
                { key: 'timeout', label: labels.workflowBuilderTimeoutAfter, type: 'duration' },
            ];
        case 'parallel':
            return [
                {
                    key: 'join',
                    label: labels.workflowBuilderJoin,
                    type: 'choice',
                    options: [
                        { value: 'all', label: labels.workflowBuilderJoinAll },
                        { value: 'first', label: labels.workflowBuilderJoinFirst },
                    ],
                },
            ];
        case 'callWorkflow':
            return [
                {
                    key: 'workflow',
                    label: labels.workflowBuilderWorkflow,
                    type: 'choice',
                    required: true,
                    options: (cat?.workflows ?? []).map((w) => ({ value: w.id, label: w.label })),
                },
                { key: 'wait', label: labels.workflowBuilderWaitsForIt, type: 'toggle' },
            ];
        case 'end':
            return [
                {
                    key: 'outcome',
                    label: labels.workflowBuilderOutcome,
                    type: 'choice',
                    options: [
                        { value: 'done', label: labels.workflowBuilderOutcomeDone },
                        {
                            value: 'failed',
                            label: labels.workflowBuilderFailed,
                        },
                        { value: 'cancelled', label: labels.workflowBuilderOutcomeCancelled },
                    ],
                },
                { key: 'message', label: labels.workflowBuilderMessage, type: 'text' },
            ];
        default:
            return own;
    }
}
