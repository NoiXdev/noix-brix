import {
    WORKFLOW_BUILDER_LABELS,
    WORKFLOW_BUILT_IN_KINDS,
    applyWorkflowChange,
    emptyWorkflowHistory,
    formatLabel,
    migrateWorkflow,
    workflowFind,
    workflowHistoryRecord,
    workflowIsNewer,
    workflowLoadReport,
    workflowNewStep,
    workflowProblemWords,
    workflowProblems,
    workflowRedo,
    workflowBranchBadge,
    workflowStepTitle,
    workflowUndo,
    type WorkflowCatalogue,
    type WorkflowKindEntry,
    type WorkflowChange,
    type WorkflowDocument,
    type WorkflowEdit,
    type WorkflowHistory,
    type WorkflowLoadReport,
    type WorkflowProblem,
    type WorkflowRun,
    type WorkflowBranch,
    type WorkflowStep,
    type WorkflowView,
} from '@noix-dev/brix-core';
import {
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type HTMLAttributes,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { hasContent } from '../../lib/slotContent';
import { Badge } from '../badge/Badge';
import { Button } from '../button/Button';
import { Callout } from '../callout/Callout';
import { Dialog } from '../dialog/Dialog';
import { Undo2Icon } from '../icon';
import type { RowMenuPoint } from '../row-actions/RowActionsMenu';
import { SegmentedChoice } from '../segmented-choice/SegmentedChoice';
import type {
    WorkflowAddEntry,
    WorkflowAddRequest,
    WorkflowBuilderAccepts,
    WorkflowSettingsSlotProps,
    WorkflowStepSlotProps,
} from './types';
import { WorkflowAddMenu } from './WorkflowAddMenu';
import { WorkflowCanvas, type WorkflowCanvasHandle } from './WorkflowCanvas';
import { WorkflowOutline, type WorkflowOutlineHandle } from './WorkflowOutline';
import { WorkflowPanel, type WorkflowPanelHandle } from './WorkflowPanel';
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

export type WorkflowBuilderProps = Omit<
    HTMLAttributes<HTMLDivElement>,
    'onChange' | 'defaultValue'
> & {
    /** The workflow: the saved object, positions included. Give it and the caller owns it. */
    value?: WorkflowDocument;
    /** The workflow the builder starts on while it keeps its own. */
    defaultValue?: WorkflowDocument;
    /** The next object and what changed. */
    onValueChange?: (value: WorkflowDocument, change: WorkflowChange) => void;
    /** What changed, after every update. */
    onChange?: (change: WorkflowChange) => void;
    /** The workflow's problems, on load and whenever they change. */
    onProblems?: (problems: WorkflowProblem[]) => void;
    /** What a load found (steps placed, unknown steps, stray bends, duplicate keys). */
    onLoadReport?: (report: WorkflowLoadReport) => void;
    /** A step's or a branch's panel was opened. */
    onStepOpen?: (key: string) => void;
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
    /**
     * Writes the view and the shut branches into the object; with `false` they are the `view`
     * and `collapsed` props.
     */
    storeView?: boolean;
    /** The view, while `storeView` is `false`. */
    view?: WorkflowView;
    /** The view the builder starts on while it keeps its own, with `storeView` off. */
    defaultView?: WorkflowView;
    /** Called with the next view, with `storeView` off. */
    onViewChange?: (view: WorkflowView) => void;
    /** The shut steps and branches, while `storeView` is `false`. */
    collapsed?: string[];
    /** The shut steps and branches the builder starts on, with `storeView` off. */
    defaultCollapsed?: string[];
    /** Called with the next shut steps and branches, with `storeView` off. */
    onCollapsedChange?: (collapsed: string[]) => void;
    /** Undo and redo, 50 changes back. */
    history?: boolean;
    /** The ground the builder sits on: a card of its own, or the page. */
    surface?: 'card' | 'page';
    /** The caller's refusal of a place, on top of the structure's. */
    accepts?: WorkflowBuilderAccepts;
    /** The settings of a step whose entry has no `settings` and no `form`. */
    settings?: (props: WorkflowSettingsSlotProps) => ReactNode;
    /** A row's and a block's text. */
    step?: (props: WorkflowStepSlotProps) => ReactNode;
    /** Drawn while the workflow has no steps. */
    empty?: ReactNode;
};

const DEFAULT_VIEW: WorkflowView = { presentation: 'outline', zoom: 1, x: 0, y: 0 };
const SESSION_MS = 1000;
const EMPTY_DOC: WorkflowDocument = { version: 1, trigger: null, steps: [] };

function inTextField(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    const tag = target.tagName;
    if (tag === 'TEXTAREA') return true;
    if (tag !== 'INPUT') return false;
    const type = (target as HTMLInputElement).type;
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range'].includes(type);
}

/**
 * A workflow builder (stage 24, part W): a trigger and its steps, with conditions, loops, waits,
 * parallel paths and an end, edited in an outline and on a canvas over **one serialisable
 * object** that holds the canvas positions too. A load calls nothing: the object comes back
 * exactly as it was given, unknown keys and positions kept, until a person changes something;
 * every change is one `onValueChange` with the change as its second argument. The caller's
 * catalogue (`defineWorkflowCatalogue`) supplies the triggers, actions, events, kinds of its own
 * and the rule fields; the conditions are edited with `RuleBuilder`. It never runs a workflow:
 * `run` draws one the application read from its own engine.
 *
 * The outline is a `role="tree"`: the tree view's keys, type-ahead, Shift+F10 for a row's menu,
 * Space to lift a step (the arrows walk only the places its structure allows, Space or Enter
 * drops, Escape puts it back) and a pointer drag by the handle. Ctrl+Z and Ctrl+Shift+Z (Cmd on a
 * Mac) undo and redo outside a text field; a run of typing in one field is one undo step. Opening a
 * step moves the focus to its panel's first field. Under `md` the outline is drawn whatever the
 * stored view says, and the panel is a bottom sheet. Every other prop lands on the root.
 */
export function WorkflowBuilder({
    value,
    defaultValue,
    onValueChange,
    onChange,
    onProblems,
    onLoadReport,
    onStepOpen,
    label,
    catalogue,
    kinds,
    readonly = false,
    run,
    storeView = true,
    view: viewProp,
    defaultView,
    onViewChange,
    collapsed: collapsedProp,
    defaultCollapsed,
    onCollapsedChange,
    history = true,
    surface = 'card',
    accepts,
    settings,
    step: stepText,
    empty,
    className,
    onKeyDown,
    ...rest
}: WorkflowBuilderProps) {
    const labels = useFamilyLabels(WORKFLOW_BUILDER_LABELS);

    // ---- The object ----------------------------------------------------------------------------

    /** The object drawn: the one given, or the last one called back while the caller keeps none. */
    const [current, setCurrent] = useState<WorkflowDocument>(() =>
        migrateWorkflow(value ?? defaultValue ?? EMPTY_DOC),
    );
    const currentRef = useRef(current);
    const emitted = useRef<WorkflowDocument | null>(null);
    const given = useRef(value);
    const [historyState, setHistoryState] = useState<WorkflowHistory>(emptyWorkflowHistory);
    const historyRef = useRef(historyState);
    const setDoc = (doc: WorkflowDocument) => {
        currentRef.current = doc;
        setCurrent(doc);
    };
    const setHistory = (next: WorkflowHistory) => {
        historyRef.current = next;
        setHistoryState(next);
    };

    const live = useRef({ onLoadReport, onProblems, catalogue });
    useLayoutEffect(() => {
        live.current = { onLoadReport, onProblems, catalogue };
    });
    const report = (doc: WorkflowDocument) =>
        live.current.onLoadReport?.(workflowLoadReport(doc, live.current.catalogue));

    /** The text field being typed in: its writes are one undo step until it settles. */
    const session = useRef<string | null>(null);
    const sessionTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    function settle(): void {
        session.current = null;
        clearTimeout(sessionTimer.current);
    }

    const [selected, setSelected] = useState<string | null>(null);
    const selectedRef = useRef<string | null>(null);
    const setSelectedKey = (key: string | null) => {
        selectedRef.current = key;
        setSelected(key);
    };

    // An object the builder did not call back with: a load. History is cleared, nothing written.
    useLayoutEffect(() => {
        if (value === given.current) return;
        given.current = value;
        if (value === undefined || value === emitted.current || value === currentRef.current)
            return;
        const next = migrateWorkflow(value);
        setDoc(next);
        setHistory(emptyWorkflowHistory());
        emitted.current = null;
        // A run of typing does not go on into the new object, and a step it no longer holds
        // closes its panel, as the Vue builder's watch does.
        settle();
        if (selectedRef.current !== null && workflowFind(next, selectedRef.current) === undefined) {
            setSelectedKey(null);
        }
        report(next);
    }, [value]);
    useEffect(() => {
        report(currentRef.current);
    }, []);

    const newer = workflowIsNewer(current);
    const locked = readonly || newer;

    const problems = useMemo(
        () => (newer ? [] : workflowProblems(current, catalogue)),
        [current, catalogue, newer],
    );
    const problemsByKey = useMemo(() => {
        const out = new Map<string, WorkflowProblem[]>();
        for (const problem of problems) {
            const list = out.get(problem.key) ?? [];
            list.push(problem);
            out.set(problem.key, list);
        }
        return out;
    }, [problems]);

    const lastProblems = useRef<string | null>(null);
    useEffect(() => {
        const text = JSON.stringify(problems);
        if (text === lastProblems.current) return;
        lastProblems.current = text;
        live.current.onProblems?.(problems);
    }, [problems]);

    function commit(doc: WorkflowDocument, change: WorkflowChange): void {
        setDoc(doc);
        emitted.current = doc;
        // A selected step that leaves the object (a remove, an undo of its add) closes its panel.
        if (selectedRef.current !== null && workflowFind(doc, selectedRef.current) === undefined) {
            setSelectedKey(null);
        }
        onValueChange?.(doc, change);
        onChange?.(change);
    }

    // ---- The view ------------------------------------------------------------------------------

    const [ownView, setOwnView] = useState<WorkflowView | undefined>(defaultView);
    const [ownCollapsed, setOwnCollapsed] = useState<string[] | undefined>(defaultCollapsed);
    const storedView: WorkflowView =
        (storeView ? current.view : (viewProp ?? ownView)) ?? DEFAULT_VIEW;
    /** Under `md` the outline is drawn whatever the stored view says, and the panel is a sheet. */
    const wide = useBreakpoint('md', { initial: true });
    const view: WorkflowView = wide ? storedView : { ...storedView, presentation: 'outline' };
    const collapsed: string[] =
        (storeView ? current.collapsed : (collapsedProp ?? ownCollapsed)) ?? [];

    function edit(next: WorkflowEdit, typing?: string): void {
        if (!storeView && next.kind === 'view') {
            setOwnView(next.view);
            onViewChange?.(next.view);
            return;
        }
        if (!storeView && next.kind === 'collapse') {
            setOwnCollapsed([...next.collapsed]);
            onCollapsedChange?.([...next.collapsed]);
            return;
        }
        if (locked) return;
        const before = currentRef.current;
        const result = applyWorkflowChange(before, next, catalogue);
        if (result === null) return;
        if (history) {
            if (typing !== undefined && typing === session.current && result.change.undoable) {
                // The same edit session: the step recorded at its start stands for all of it.
                setHistory({ past: historyRef.current.past, future: [] });
            } else {
                setHistory(workflowHistoryRecord(historyRef.current, before, result.change));
            }
        }
        session.current = typing ?? null;
        clearTimeout(sessionTimer.current);
        if (typing !== undefined) sessionTimer.current = setTimeout(settle, SESSION_MS);
        commit(result.doc, result.change);
    }

    function undo(): void {
        if (locked) return;
        settle();
        const result = workflowUndo(historyRef.current, currentRef.current);
        if (result === null) return;
        setHistory(result.history);
        commit(result.doc, result.change);
    }
    function redo(): void {
        if (locked) return;
        const result = workflowRedo(historyRef.current, currentRef.current);
        if (result === null) return;
        setHistory(result.history);
        commit(result.doc, result.change);
    }
    const canUndo = historyState.past.length > 0;
    const canRedo = historyState.future.length > 0;

    function setPresentation(presentation: 'outline' | 'canvas'): void {
        if (presentation === storedView.presentation) return;
        edit({ kind: 'view', view: { ...storedView, presentation } });
    }

    const presentations = [
        { value: 'outline' as const, label: labels.workflowBuilderOutline },
        { value: 'canvas' as const, label: labels.workflowBuilderCanvas },
    ];

    // ---- Selection -----------------------------------------------------------------------------

    const outline = useRef<WorkflowOutlineHandle>(null);
    const canvas = useRef<WorkflowCanvasHandle>(null);
    const panel = useRef<WorkflowPanelHandle>(null);

    // A step a new object no longer holds is drawn with no panel (`commit` closes it on a change).
    const shown =
        selected !== null && workflowFind(current, selected) !== undefined ? selected : null;

    /** The panel takes the focus to its first field once it is drawn. */
    const focusPanel = useRef(false);
    useEffect(() => {
        if (!focusPanel.current || shown === null) return;
        focusPanel.current = false;
        panel.current?.focusFirst();
    }, [shown]);

    /** Opens a step's or a branch's panel and moves the focus to its first field. */
    function select(key: string): void {
        focusPanel.current = true;
        setSelectedKey(key);
        onStepOpen?.(key);
        // The same step again: the panel is drawn already, so the focus moves now.
        if (key === selectedRef.current && shown === key) panel.current?.focusFirst();
    }
    function focusOn(key: string): void {
        if (view.presentation === 'canvas') canvas.current?.focus(key);
        else outline.current?.focus(key);
    }
    function closePanel(): void {
        const key = selected;
        setSelectedKey(null);
        if (key !== null) focusOn(key);
    }
    function showProblem(problem: WorkflowProblem): void {
        select(problem.key);
    }

    /** The sheet's title on a phone: the panel's own heading is not drawn there. */
    const found = shown === null ? undefined : workflowFind(current, shown);
    const panelTitle =
        found?.type === 'branch'
            ? workflowBranchBadge(
                  found.node as WorkflowBranch,
                  found.owner ?? undefined,
                  catalogue,
                  labels,
              )
            : found === undefined
              ? ''
              : workflowStepTitle(current, found.node as WorkflowStep, catalogue, labels);

    // ---- "Add a step" --------------------------------------------------------------------------

    const [addOpen, setAddOpen] = useState(false);
    const [addPoint, setAddPoint] = useState<RowMenuPoint | null>(null);
    const [addRequest, setAddRequest] = useState<WorkflowAddRequest | null>(null);

    function requestAdd(request: WorkflowAddRequest): void {
        if (locked) return;
        setAddRequest(request);
        setAddPoint(request.at);
        setAddOpen(true);
    }

    function place(kind: string, type: string | undefined): void {
        const request = addRequest;
        if (request === null) return;
        const made = workflowNewStep(currentRef.current, kind, type, catalogue);
        if (request.parentKey === '$trigger') edit({ kind: 'trigger', step: made });
        else edit({ kind: 'add', step: made, parentKey: request.parentKey, index: request.index });
        select(made.key);
    }

    /** A built-in kind's name, read from the builder's own words for a step of it. */
    const kindName = (kind: string) =>
        workflowStepTitle(current, { key: '', kind }, catalogue, labels);

    /**
     * The menu's rows: a trigger slot lists the triggers; a list lists the actions and the
     * caller's kinds, the rows the caller gave no heading first, then each heading in catalogue
     * order, and the builder's own kinds last under "Flow".
     */
    const addEntries: WorkflowAddEntry[] = [];
    if (addRequest !== null) {
        const trigger = addRequest.parentKey === '$trigger';
        const of = (
            entry: WorkflowKindEntry,
            kind: string,
            type: string | undefined,
            testid: string,
        ): WorkflowAddEntry => ({
            label: entry.label,
            description: entry.description,
            group: entry.group,
            testid: 'workflow-add-' + testid,
            handler: () => place(kind, type),
        });
        const listed: WorkflowAddEntry[] = trigger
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
        for (const heading of headings)
            addEntries.push(...listed.filter((entry) => entry.group === heading));
        if (!trigger) {
            const offered = kinds ?? WORKFLOW_BUILT_IN_KINDS;
            for (const kind of WORKFLOW_BUILT_IN_KINDS) {
                if (kind === 'trigger' || kind === 'action' || !offered.includes(kind)) continue;
                // eslint-disable-next-line react-hooks/refs -- the handler reads the latest object when a person chooses the row, in an event; nothing reads it in render
                addEntries.push({
                    label: kindName(kind),
                    group: labels.workflowBuilderFlow,
                    testid: 'workflow-add-' + kind,
                    handler: () => place(kind, undefined),
                });
            }
        }
    }

    // ---- Keys ----------------------------------------------------------------------------------

    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        onKeyDown?.(event);
        if (event.defaultPrevented || !history || locked) return;
        if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
        if (event.key.toLowerCase() !== 'z' || inTextField(event.target)) return;
        event.preventDefault();
        if (event.repeat) return;
        if (event.shiftKey) redo();
        else undo();
    }

    const hasSteps = current.steps.length > 0;
    const problemWords = (problem: WorkflowProblem) =>
        workflowProblemWords(current, problem, catalogue, labels);

    return (
        <div
            {...rest}
            data-slot="workflow-builder"
            data-presentation={view.presentation}
            className={cn(WORKFLOW_BUILDER, WORKFLOW_SURFACE[surface], className)}
            onKeyDown={handleKeyDown}
        >
            <div data-slot="workflow-head" className={WORKFLOW_HEAD}>
                {label ? (
                    <h2 data-slot="workflow-title" className={WORKFLOW_TITLE}>
                        {label}
                    </h2>
                ) : null}
                <SegmentedChoice
                    value={view.presentation}
                    options={presentations}
                    groupLabel={labels.workflowBuilderPresentation}
                    className={WORKFLOW_SWITCH_COMPACT}
                    testidPrefix="workflow-presentation"
                    onValueChange={setPresentation}
                />
                {history && !locked ? (
                    <>
                        <Button
                            variant="outline"
                            size="icon-sm"
                            data-testid="workflow-undo"
                            aria-label={labels.workflowBuilderUndo}
                            disabled={!canUndo}
                            onClick={undo}
                        >
                            <Undo2Icon />
                        </Button>
                        <Button
                            variant="outline"
                            size="icon-sm"
                            data-testid="workflow-redo"
                            aria-label={labels.workflowBuilderRedo}
                            disabled={!canRedo}
                            onClick={redo}
                        >
                            <Undo2Icon className="-scale-x-100" />
                        </Button>
                    </>
                ) : null}
                {view.presentation === 'canvas' && !locked ? (
                    <Button
                        variant="outline"
                        size="sm"
                        data-testid="workflow-tidy"
                        onClick={() => edit({ kind: 'tidy' })}
                    >
                        {labels.workflowBuilderTidy}
                    </Button>
                ) : null}
                {problems.length > 0 ? (
                    <Badge tone="danger" data-testid="workflow-problems">
                        {formatLabel(labels.workflowBuilderProblems, { count: problems.length })}
                    </Badge>
                ) : null}
            </div>

            {newer ? (
                <Callout tone="neutral" data-testid="workflow-newer">
                    {labels.workflowBuilderNewerVersion}
                </Callout>
            ) : problems.length > 0 && !readonly ? (
                <Callout
                    tone="danger"
                    data-testid="workflow-summary"
                    title={labels.workflowBuilderCannotRun}
                >
                    <ul className={WORKFLOW_PROBLEM_LIST}>
                        {problems.map((problem, index) => (
                            <li key={`${problem.key}-${index}`}>
                                <button
                                    type="button"
                                    data-slot="workflow-problem-link"
                                    className={WORKFLOW_PROBLEM_LINK}
                                    onClick={() => showProblem(problem)}
                                >
                                    {problemWords(problem)}
                                </button>
                            </li>
                        ))}
                    </ul>
                </Callout>
            ) : null}

            {!hasSteps && !locked ? (
                <div data-slot="workflow-empty" className={WORKFLOW_EMPTY}>
                    {hasContent(empty) ? empty : labels.workflowBuilderEmpty}
                </div>
            ) : null}

            <div className={cn(WORKFLOW_BODY, shown === null && WORKFLOW_BODY_ALONE)}>
                <div className="grid min-w-0 gap-2">
                    {view.presentation === 'outline' ? (
                        <WorkflowOutline
                            handle={outline}
                            doc={current}
                            catalogue={catalogue}
                            labels={labels}
                            label={label ?? labels.workflowBuilderOutline}
                            readonly={locked}
                            run={run}
                            problems={problemsByKey}
                            selected={shown}
                            collapsed={collapsed}
                            accepts={accepts}
                            surface={surface}
                            stepText={stepText}
                            onSelect={select}
                            onEdit={edit}
                            onCollapse={(next) => edit({ kind: 'collapse', collapsed: next })}
                            onAdd={requestAdd}
                        />
                    ) : (
                        <WorkflowCanvas
                            handle={canvas}
                            accepts={accepts}
                            doc={current}
                            catalogue={catalogue}
                            labels={labels}
                            label={label ?? labels.workflowBuilderCanvas}
                            readonly={locked}
                            run={run}
                            problems={problemsByKey}
                            selected={shown}
                            zoom={view.zoom}
                            onSelect={select}
                            onEdit={edit}
                            onZoom={(zoom) => edit({ kind: 'view', view: { ...storedView, zoom } })}
                            onAdd={requestAdd}
                        />
                    )}
                </div>
                {shown !== null && wide ? (
                    <WorkflowPanel
                        handle={panel}
                        key={shown}
                        doc={current}
                        catalogue={catalogue}
                        labels={labels}
                        selected={shown}
                        readonly={locked}
                        problems={problemsByKey.get(shown) ?? []}
                        settingsSlot={settings}
                        onEdit={edit}
                        onSettle={settle}
                        onClose={closePanel}
                    />
                ) : null}
            </div>

            {!wide ? (
                <Dialog
                    sheet
                    initialFocus="first-field"
                    open={shown !== null}
                    title={panelTitle}
                    onOpenChange={(open) => {
                        if (!open) closePanel();
                    }}
                >
                    {shown !== null ? (
                        <WorkflowPanel
                            handle={panel}
                            key={shown}
                            bare
                            doc={current}
                            catalogue={catalogue}
                            labels={labels}
                            selected={shown}
                            readonly={locked}
                            problems={problemsByKey.get(shown) ?? []}
                            settingsSlot={settings}
                            onEdit={edit}
                            onSettle={settle}
                            onClose={closePanel}
                        />
                    ) : null}
                </Dialog>
            ) : null}

            {!locked ? (
                <WorkflowAddMenu
                    open={addOpen}
                    onOpenChange={setAddOpen}
                    point={addPoint}
                    entries={addEntries}
                    label={labels.workflowBuilderAddStep}
                    searchLabel={labels.workflowBuilderSearchSteps}
                    noMatch={labels.workflowBuilderNoMatch}
                    returnFocus={() => addRequest?.returnTo() ?? null}
                />
            ) : null}
        </div>
    );
}
