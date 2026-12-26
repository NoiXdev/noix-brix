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
import {
    useId,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    type ComponentType,
    type KeyboardEvent,
    type ReactNode,
    type Ref,
} from 'react';
import { Button } from '../button/Button';
import { Trash2Icon, XIcon } from '../icon';
import { Input } from '../input/Input';
import { RuleBuilder } from '../rule-builder/RuleBuilder';
import { SearchSelect } from '../search-select/SearchSelect';
import { SelectField } from '../select/SelectField';
import { Switch } from '../switch/Switch';
import { Textarea } from '../textarea/Textarea';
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
 * form (the entry's `form`, or the builder's `settings` render prop) in their place, then the
 * note, Off, the retries and what an error does. A branch draws its rules or its value. Every
 * field writes one edit; Escape closes the panel and puts the focus back on the row.
 */
/** The panel's handle: the builder moves the focus to its first field as it opens. */
export interface WorkflowPanelHandle {
    focusFirst: () => void;
}

export function WorkflowPanel({
    handle,
    bare = false,
    onSettle,
    doc,
    catalogue,
    labels,
    selected,
    readonly,
    problems,
    settingsSlot,
    onEdit,
    onClose,
}: {
    handle?: Ref<WorkflowPanelHandle>;
    /** Drawn inside the phone's sheet, which carries the title and the close button. */
    bare?: boolean;
    /** A text field's edit session ended (it lost the focus). */
    onSettle?: () => void;
    doc: WorkflowDocument;
    catalogue?: WorkflowCatalogue<unknown>;
    labels: WorkflowWordsLabels & WorkflowBuilderLabels;
    selected: string;
    readonly: boolean;
    problems: readonly WorkflowProblem[];
    settingsSlot?: (props: WorkflowSettingsSlotProps) => ReactNode;
    /** An edit; a text field names its `session`, so the builder records one undo step for it. */
    onEdit: (edit: WorkflowEdit, session?: string) => void;
    onClose: () => void;
}) {
    const uid = useId();
    const root = useRef<HTMLElement>(null);
    useImperativeHandle(handle, () => ({
        focusFirst: () => {
            root.current
                ?.querySelector<HTMLElement>(
                    '[data-field] :is(input, textarea, button, [contenteditable="true"], [tabindex="0"]):not([disabled])',
                )
                ?.focus();
        },
    }));
    const settle = () => onSettle?.();
    const found = workflowFind(doc, selected);
    const step = found?.type === 'step' ? (found.node as WorkflowStep) : null;
    const branch = found?.type === 'branch' ? (found.node as WorkflowBranch) : null;
    const owner = found?.owner ?? undefined;

    const title =
        branch !== null
            ? workflowBranchBadge(branch, owner, catalogue, labels)
            : workflowStepTitle(doc, step, catalogue, labels);
    const fields = step === null ? [] : workflowSettingFields(doc, step, catalogue, labels);
    // A step no catalogue entry names (a built-in kind: a loop, a delay, a call) is headed by its
    // title in the builder's words, never by its kind's key.
    const scope = workflowScope(doc, selected, catalogue, {
        item: labels.workflowBuilderNextItem,
    }).map((group) => {
        const at = group.key === 'trigger' ? doc.trigger : workflowFind(doc, group.key)?.node;
        const owner = at as WorkflowStep | null | undefined;
        if (owner === null || owner === undefined || workflowEntry(owner, catalogue) !== undefined)
            return group;
        return { ...group, label: workflowStepTitle(doc, owner, catalogue, labels) };
    });
    const Form =
        step === null
            ? undefined
            : (workflowEntry(step, catalogue)?.form as
                  ComponentType<WorkflowSettingsSlotProps> | undefined);
    const settings = step?.settings ?? {};

    function writeSettings(next: Record<string, unknown>, session?: string): void {
        if (step === null || readonly) return;
        onEdit({ kind: 'settings', key: step.key, settings: next }, session);
    }
    /** A typed field's writes are one session until it loses the focus. */
    function typed(key: string, value: unknown): void {
        if (step === null) return;
        writeSettings({ ...settings, [key]: value }, `${step.key}:${key}`);
    }
    function write(key: string, value: unknown): void {
        if (step === null) return;
        if (key === '$type') {
            if (typeof value === 'string' && value !== step.type) {
                onEdit({ kind: 'step', key: step.key, patch: { type: value } });
            }
            return;
        }
        writeSettings({ ...settings, [key]: value });
    }
    function valueOf(field: WorkflowSettingField): unknown {
        if (field.key === '$type') return step?.type ?? null;
        return settings[field.key];
    }
    /** A reference's problem (out of scope, or a field the step does not give), if it has one. */
    function refProblem(path: string): WorkflowProblem | undefined {
        return problems.find(
            (p) => (p.code === 'outOfScope' || p.code === 'notOutput') && p.detail === path,
        );
    }
    function errorOf(field: WorkflowSettingField): string | null {
        const value = settings[field.key];
        const problem =
            problems.find((p) => p.code === 'required' && p.detail === field.key) ??
            (field.type === 'data' && isWorkflowData(value) ? refProblem(value.$data) : undefined);
        if (problem === undefined) return null;
        return workflowProblemWords(doc, problem, catalogue, labels);
    }

    const unitOptions = [
        { value: 'minutes', label: labels.workflowBuilderUnitMinutes },
        { value: 'hours', label: labels.workflowBuilderUnitHours },
        { value: 'days', label: labels.workflowBuilderUnitDays },
    ];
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
        return scope.flatMap((group) =>
            group.fields
                .filter((f) => field.accepts === undefined || f.type === field.accepts)
                .map((f) => ({
                    value: f.path,
                    label: f.path === chosen ? `${group.label}: ${f.label}` : f.label,
                    group: group.label,
                })),
        );
    }
    /** A rule's `$data` value, read as the scope names it. */
    function dataWords(value: unknown): string | undefined {
        if (!isWorkflowData(value)) return undefined;
        for (const group of scope) {
            const found = group.fields.find((f) => f.path === value.$data);
            if (found !== undefined) return `${group.label}: ${found.label}`;
        }
        // A field the step does not give, or an open step's: the step's name and the rest of the path.
        const at = workflowRefStep(scope, value.$data);
        if (at !== undefined && value.$data.length > at.path.length) {
            return `${at.label}: ${value.$data.slice(at.path.length + 1)}`;
        }
        return value.$data;
    }
    /** The `$data` paths the fields below draw, so their problems are drawn under them. */
    const fieldPaths = new Set<string>();
    if (Form === undefined && settingsSlot === undefined) {
        for (const field of fields) {
            const value = settings[field.key];
            if (field.type === 'data' && isWorkflowData(value)) fieldPaths.add(value.$data);
        }
    }
    /**
     * Puts `{{path}}` into a template field's text at the caret (at the end without one), as one
     * undo step of its own, and puts the caret after it once the text is drawn.
     */
    const caretAfter = useRef<{ id: string; at: number } | null>(null);
    useLayoutEffect(() => {
        const want = caretAfter.current;
        if (want === null) return;
        caretAfter.current = null;
        const box = root.current?.querySelector<HTMLTextAreaElement>(`[id="${want.id}"]`);
        box?.focus();
        box?.setSelectionRange(want.at, want.at);
    });
    function insertToken(field: WorkflowSettingField, path: string): void {
        const id = fieldId(field.key);
        const box = root.current?.querySelector<HTMLTextAreaElement>(`[id="${id}"]`);
        const value = settings[field.key];
        const text = typeof value === 'string' ? value : '';
        const start = box?.selectionStart ?? text.length;
        const end = box?.selectionEnd ?? text.length;
        const token = `{{${path}}}`;
        settle();
        caretAfter.current = { id, at: start + token.length };
        write(field.key, text.slice(0, start) + token + text.slice(end));
    }
    /** The step's problems no field below shows: a reference in a rule or a form, a missing event. */
    const looseProblems = problems.filter(
        (problem) =>
            !(problem.code === 'required' && fields.some((f) => f.key === problem.detail)) &&
            !(
                (problem.code === 'outOfScope' || problem.code === 'notOutput') &&
                fieldPaths.has(problem.detail ?? '')
            ),
    );

    const fieldId = (key: string) => `${uid}-${key}`;

    /** One field, by its type. */
    function fieldOf(field: WorkflowSettingField): ReactNode {
        const id = fieldId(field.key);
        const value = valueOf(field);
        const error = errorOf(field);
        const errorId = error === null ? undefined : `${id}-error`;
        const common = {
            id,
            disabled: readonly,
            'aria-invalid': error === null ? undefined : ('true' as const),
            'aria-describedby': errorId,
            onBlur: settle,
        };
        let control: ReactNode;
        switch (field.type) {
            case 'number':
                control = (
                    <Input
                        {...common}
                        type="number"
                        value={typeof value === 'number' ? value : ''}
                        onValueChange={(next) =>
                            typed(field.key, next === '' ? undefined : Number(next))
                        }
                    />
                );
                break;
            case 'choice':
                control = (
                    <SelectField
                        {...common}
                        value={typeof value === 'string' ? value : ''}
                        options={field.options ?? []}
                        onValueChange={(next) => write(field.key, next === '' ? undefined : next)}
                    />
                );
                break;
            case 'toggle':
                control = (
                    <Switch
                        id={id}
                        disabled={readonly}
                        value={value === true}
                        onValueChange={(next) => write(field.key, next)}
                    />
                );
                break;
            case 'duration': {
                const at = durationOf(value);
                control = (
                    <div className={WORKFLOW_DURATION}>
                        <Input
                            {...common}
                            type="number"
                            min={0}
                            value={at.amount}
                            onValueChange={(next) =>
                                write(field.key, { ...at, amount: next === '' ? 0 : Number(next) })
                            }
                        />
                        <SelectField
                            disabled={readonly}
                            aria-label={labels.workflowBuilderUnit}
                            value={at.unit}
                            options={unitOptions}
                            onValueChange={(next) => write(field.key, { ...at, unit: next })}
                        />
                    </div>
                );
                break;
            }
            case 'dateTime':
                control = (
                    <Input
                        {...common}
                        type="datetime-local"
                        value={typeof value === 'string' ? value : ''}
                        onValueChange={(next) =>
                            write(field.key, next === '' ? undefined : String(next))
                        }
                    />
                );
                break;
            case 'rules': {
                const group =
                    (value as RuleGroup | undefined) ?? emptyRules(`${selected}-${field.key}`);
                return (
                    <div key={field.key} className={WORKFLOW_FIELD} data-field={field.key}>
                        <RuleBuilder
                            value={group}
                            fields={catalogue?.fields ?? []}
                            label={field.label}
                            readonly={readonly}
                            formatValue={dataWords}
                            onValueChange={(next) => write(field.key, next)}
                        />
                        {error === null ? null : <p className={WORKFLOW_FIELD_ERROR}>{error}</p>}
                    </div>
                );
            }
            case 'data': {
                // A search select grouped by step, filtered by `accepts`. A reference with a
                // problem (out of scope, a step that is gone, a field the step does not give) is
                // kept, drawn as a chip in the danger tone above the select, which offers a new
                // pick; a reference to a step whose outputs are not known has no option and no
                // problem, and is kept too.
                const path = isWorkflowData(value) ? value.$data : null;
                const stale = path !== null && refProblem(path) !== undefined;
                const options = dataOptions(field, stale ? null : path);
                const held = path === null || options.some((option) => option.value === path);
                control = (
                    <>
                        {stale ? (
                            <span
                                data-slot="workflow-data-stale"
                                className={bare ? WORKFLOW_DATA_STALE_SHEET : WORKFLOW_DATA_STALE}
                            >
                                <XIcon aria-hidden="true" />
                                {dataWords(value)}
                            </span>
                        ) : null}
                        <SearchSelect
                            {...common}
                            placeholder={labels.workflowBuilderPickData}
                            searchPlaceholder={labels.workflowBuilderSearchData}
                            value={stale ? null : path}
                            options={options}
                            selectedLabel={held ? undefined : dataWords(value)}
                            onValueChange={(next) =>
                                write(
                                    field.key,
                                    next === null ? undefined : { $data: String(next) },
                                )
                            }
                        />
                    </>
                );
                break;
            }
            case 'template': {
                // Plain text holding `{{path}}` tokens (the owner's option A): the tokens are
                // drawn as chips below the text, a token with a problem in the danger tone, and
                // "Insert field" is the data field's search select, which puts a token in at the
                // caret.
                const text = typeof value === 'string' ? value : '';
                const tokens = workflowTemplateRefs(text);
                control = (
                    <>
                        <Textarea
                            {...common}
                            rows={3}
                            value={text}
                            onValueChange={(next) => typed(field.key, next)}
                        />
                        {tokens.length === 0 ? null : (
                            <span
                                data-slot="workflow-tokens"
                                className={WORKFLOW_TOKENS}
                                aria-hidden="true"
                            >
                                {tokens.map((path, index) => {
                                    const bad = refProblem(path) !== undefined;
                                    return (
                                        <span
                                            key={`${path}-${index}`}
                                            data-slot="workflow-token"
                                            data-stale={bad ? '' : undefined}
                                            className={
                                                !bad
                                                    ? WORKFLOW_TOKEN
                                                    : bare
                                                      ? WORKFLOW_DATA_STALE_SHEET
                                                      : WORKFLOW_DATA_STALE
                                            }
                                        >
                                            {dataWords({ $data: path })}
                                        </span>
                                    );
                                })}
                            </span>
                        )}
                        {readonly ? null : (
                            <SearchSelect
                                disabled={readonly}
                                aria-label={labels.workflowBuilderInsertField}
                                data-testid={`workflow-insert-${field.key}`}
                                placeholder={labels.workflowBuilderInsertField}
                                searchPlaceholder={labels.workflowBuilderSearchData}
                                value={null}
                                options={dataOptions(field, null)}
                                onValueChange={(next) => {
                                    if (next !== null) insertToken(field, String(next));
                                }}
                            />
                        )}
                    </>
                );
                break;
            }
            default:
                control = (
                    <Input
                        {...common}
                        value={typeof value === 'string' ? value : ''}
                        onValueChange={(next) => typed(field.key, String(next))}
                    />
                );
        }
        return (
            <div key={field.key} className={WORKFLOW_FIELD} data-field={field.key}>
                <label htmlFor={id} className={WORKFLOW_FIELD_LABEL}>
                    {field.label}
                </label>
                {control}
                {field.hint === undefined ? null : (
                    <p className="text-xs text-muted-foreground">{field.hint}</p>
                )}
                {error === null ? null : (
                    <p id={errorId} className={WORKFLOW_FIELD_ERROR}>
                        {error}
                    </p>
                )}
            </div>
        );
    }

    /** The retries and what an error does: an action's and a caller's kind's, never a control's. */
    const failing =
        step !== null &&
        (step.kind === 'action' || workflowEntry(step, catalogue)?.kind === step.kind);
    const hasErrorSlot =
        step !== null && workflowSlots(step, catalogue).some((slot) => slot.slot === 'error');
    const onErrorOptions = [
        { value: 'stop', label: labels.workflowBuilderStop },
        { value: 'continue', label: labels.workflowBuilderGoOn },
        ...(hasErrorSlot ? [{ value: 'branch', label: labels.workflowBuilderErrorBranch }] : []),
    ];
    /** A typed number names its session (one undo step per run of typing); a choice names none. */
    function writeRetry(
        patch: Partial<NonNullable<WorkflowStep['retry']>>,
        session?: string,
    ): void {
        if (step === null) return;
        const was = step.retry ?? { attempts: 0, wait: { amount: 5, unit: 'minutes' as const } };
        const merged = { ...was, ...patch };
        const next = merged.attempts > 0 ? merged : undefined;
        onEdit(
            { kind: 'step', key: step.key, patch: { retry: next } },
            session === undefined ? undefined : `${step.key}:${session}`,
        );
    }
    const backoffOptions = [
        { value: 'fixed', label: labels.workflowBuilderBackoffFixed },
        { value: 'double', label: labels.workflowBuilderBackoffDouble },
    ];
    function writeValue(next: string | number): void {
        if (branch === null) return;
        // A case value keeps its type: a number stays a number while what is typed reads as one.
        const text = String(next);
        const value =
            typeof branch.value === 'number' && text.trim() !== '' && Number.isFinite(Number(text))
                ? Number(text)
                : text;
        onEdit({ kind: 'value', key: branch.key, value }, `${branch.key}:$value`);
    }

    const branchValue = branch?.value;
    const caseValue =
        typeof branchValue === 'string' || typeof branchValue === 'number' ? branchValue : '';
    const slotSpec =
        branch === null || owner === undefined
            ? undefined
            : workflowSlots(owner, catalogue).find((slot) => slot.slot === branch.slot);
    const isFork = owner !== undefined && workflowLayoutOf(owner, catalogue) === 'fork';

    function onKeyDown(event: KeyboardEvent<HTMLElement>): void {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        onClose();
    }

    let body: ReactNode = null;
    if (step !== null) {
        body = (
            <>
                {looseProblems.length > 0 ? (
                    <ul data-slot="workflow-panel-problems">
                        {looseProblems.map((problem, index) => (
                            <li key={`${problem.code}-${index}`} className={WORKFLOW_FIELD_ERROR}>
                                {workflowProblemWords(doc, problem, catalogue, labels)}
                            </li>
                        ))}
                    </ul>
                ) : null}
                {settingsSlot !== undefined ? (
                    settingsSlot({ step, update: writeSettings, scope })
                ) : Form !== undefined ? (
                    <Form step={step} update={writeSettings} scope={scope} />
                ) : (
                    fields.map(fieldOf)
                )}

                {failing ? (
                    <>
                        <div className={WORKFLOW_FIELD} data-field="$retry">
                            <label htmlFor={fieldId('$retry')} className={WORKFLOW_FIELD_LABEL}>
                                {labels.workflowBuilderAttempts}
                            </label>
                            <Input
                                id={fieldId('$retry')}
                                type="number"
                                min={0}
                                disabled={readonly}
                                value={step.retry?.attempts ?? 0}
                                onValueChange={(next) =>
                                    writeRetry({ attempts: Number(next) || 0 }, '$retry')
                                }
                                onBlur={settle}
                            />
                        </div>
                        {step.retry !== undefined ? (
                            <>
                                <div className={WORKFLOW_FIELD} data-field="$retryWait">
                                    <label
                                        htmlFor={fieldId('$retryWait')}
                                        className={WORKFLOW_FIELD_LABEL}
                                    >
                                        {labels.workflowBuilderRetryWait}
                                    </label>
                                    <div className={WORKFLOW_DURATION}>
                                        <Input
                                            id={fieldId('$retryWait')}
                                            type="number"
                                            min={0}
                                            disabled={readonly}
                                            value={step.retry.wait.amount}
                                            onValueChange={(next) =>
                                                writeRetry(
                                                    {
                                                        wait: {
                                                            ...step.retry!.wait,
                                                            amount: Number(next) || 0,
                                                        },
                                                    },
                                                    '$retryWait',
                                                )
                                            }
                                            onBlur={settle}
                                        />
                                        <SelectField
                                            disabled={readonly}
                                            aria-label={labels.workflowBuilderUnit}
                                            value={step.retry.wait.unit}
                                            options={unitOptions}
                                            onValueChange={(next) =>
                                                writeRetry({
                                                    wait: {
                                                        ...step.retry!.wait,
                                                        unit: next as WorkflowDuration['unit'],
                                                    },
                                                })
                                            }
                                        />
                                    </div>
                                </div>
                                <div className={WORKFLOW_FIELD} data-field="$backoff">
                                    <label
                                        htmlFor={fieldId('$backoff')}
                                        className={WORKFLOW_FIELD_LABEL}
                                    >
                                        {labels.workflowBuilderBackoff}
                                    </label>
                                    <SelectField
                                        id={fieldId('$backoff')}
                                        disabled={readonly}
                                        value={step.retry.backoff ?? 'fixed'}
                                        options={backoffOptions}
                                        onValueChange={(next) =>
                                            writeRetry({ backoff: next as 'fixed' | 'double' })
                                        }
                                    />
                                </div>
                            </>
                        ) : null}
                        <div className={WORKFLOW_FIELD} data-field="$onError">
                            <label htmlFor={fieldId('$onError')} className={WORKFLOW_FIELD_LABEL}>
                                {labels.workflowBuilderIfItFails}
                            </label>
                            <SelectField
                                id={fieldId('$onError')}
                                disabled={readonly}
                                value={step.onError ?? 'stop'}
                                options={onErrorOptions}
                                onValueChange={(next) =>
                                    onEdit({
                                        kind: 'step',
                                        key: step.key,
                                        patch: {
                                            onError: next as WorkflowStep['onError'],
                                        },
                                    })
                                }
                            />
                        </div>
                    </>
                ) : null}

                <div className={WORKFLOW_FIELD} data-field="$note">
                    <label htmlFor={fieldId('$note')} className={WORKFLOW_FIELD_LABEL}>
                        {labels.workflowBuilderNote}
                    </label>
                    <Textarea
                        id={fieldId('$note')}
                        rows={2}
                        disabled={readonly}
                        value={step.note ?? ''}
                        onValueChange={(next) =>
                            onEdit({ kind: 'note', key: step.key, note: next }, `${step.key}:$note`)
                        }
                        onBlur={settle}
                    />
                </div>

                {step.kind !== 'trigger' ? (
                    <div className={WORKFLOW_PANEL_FOOT}>
                        <label className="flex items-center gap-2 text-sm text-foreground">
                            <Switch
                                disabled={readonly}
                                value={step.disabled === true}
                                data-testid="workflow-panel-off"
                                onValueChange={() => onEdit({ kind: 'toggle', key: step.key })}
                            />
                            {labels.workflowBuilderOff}
                        </label>
                        {!readonly ? (
                            <Button
                                variant="destructive"
                                size="sm"
                                data-testid="workflow-panel-delete"
                                onClick={() => onEdit({ kind: 'remove', key: step.key })}
                            >
                                <Trash2Icon />
                                {labels.workflowBuilderDelete}
                            </Button>
                        ) : null}
                    </div>
                ) : null}
            </>
        );
    } else if (branch !== null) {
        body = (
            <>
                {slotSpec?.when === 'rules' ? (
                    <RuleBuilder
                        value={branch.when ?? emptyRules(`${branch.key}-g`)}
                        fields={catalogue?.fields ?? []}
                        label={title}
                        readonly={readonly}
                        formatValue={dataWords}
                        onValueChange={(next) =>
                            onEdit({ kind: 'rules', key: branch.key, when: next })
                        }
                    />
                ) : slotSpec?.when === 'value' ? (
                    <div className={WORKFLOW_FIELD} data-field="$value">
                        <label htmlFor={fieldId('$value')} className={WORKFLOW_FIELD_LABEL}>
                            {labels.workflowBuilderValue}
                        </label>
                        <Input
                            id={fieldId('$value')}
                            disabled={readonly}
                            value={caseValue}
                            onValueChange={writeValue}
                            onBlur={settle}
                        />
                    </div>
                ) : null}
                {problems.map((problem) => (
                    <p key={problem.code} className={WORKFLOW_FIELD_ERROR}>
                        {workflowProblemWords(doc, problem, catalogue, labels)}
                    </p>
                ))}
                {!readonly &&
                (isFork || slotSpec !== undefined) &&
                workflowCanRemoveBranch(doc, branch.key, catalogue) ? (
                    <div className={WORKFLOW_PANEL_FOOT}>
                        <span />
                        <Button
                            variant="destructive"
                            size="sm"
                            data-testid="workflow-panel-delete"
                            onClick={() => onEdit({ kind: 'remove', key: branch.key })}
                        >
                            <Trash2Icon />
                            {labels.workflowBuilderDelete}
                        </Button>
                    </div>
                ) : null}
            </>
        );
    }

    return (
        <section
            ref={root}
            data-slot="workflow-panel"
            aria-label={formatLabel(labels.workflowBuilderSettings + ': {label}', { label: title })}
            className={bare ? WORKFLOW_PANEL_BARE : WORKFLOW_PANEL}
            onKeyDown={onKeyDown}
        >
            {bare ? null : (
                <div className={WORKFLOW_PANEL_HEAD}>
                    <h3 data-slot="workflow-panel-title" className={WORKFLOW_PANEL_TITLE}>
                        {title}
                    </h3>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        data-testid="workflow-panel-close"
                        aria-label={labels.close}
                        onClick={onClose}
                    >
                        <XIcon />
                    </Button>
                </div>
            )}
            {body}
        </section>
    );
}

const UNITS = ['minutes', 'hours', 'days'] as const;

const emptyRules = (key: string): RuleGroup => ({ key, match: 'all', rules: [] });
