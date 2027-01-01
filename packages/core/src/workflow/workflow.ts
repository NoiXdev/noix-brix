// The workflow builder's model (stage 24, W): one plain JSON object that the application saves and
// loads again, the steps and their settings, the conditions, the positions on the canvas and the
// hand bends of connectors. Framework-free, so both component packages edit it one way. Every edit
// copies only the containers on the path it changes and keeps every other reference, so a key the
// builder does not know stays where it was, at any depth, and an object loaded and not changed is
// the same object.
import { ruleProblems, type RuleField, type RuleGroup } from './ruleBuilder';
import type {
    WorkflowPlace,
    WorkflowCatalogue,
    WorkflowDataField,
    WorkflowKindEntry,
    WorkflowLayoutKind,
    WorkflowSlotSpec,
} from './workflowCatalogue';

/** Whether an object holds a key of its own (`Object.hasOwn`, for a consumer's older lib). */
function has(record: object, key: string): boolean {
    return Object.prototype.hasOwnProperty.call(record, key);
}

/** The version of the saved object this builder writes. */
export const WORKFLOW_VERSION = 1;

/** A duration a wait, a timeout or a retry waits. */
export interface WorkflowDuration {
    amount: number;
    unit: 'minutes' | 'hours' | 'days';
}

/** One step: a trigger, an action, a built-in control-flow kind or a kind of the caller's. */
export interface WorkflowStep {
    /** Unique in the whole workflow: how every position, bend and change finds the step. */
    key: string;
    /** `trigger`, `action`, a built-in kind or a caller's own. */
    kind: string;
    /** A trigger's, an action's or an event's catalogue type. */
    type?: string;
    /** The kind's or the type's settings; a reference is `{ "$data": "steps.parts.item" }`. */
    settings?: Record<string, unknown>;
    /** Its branches, each in one of its kind's slots. */
    branches?: WorkflowBranch[];
    /** Run again on an error. */
    retry?: { attempts: number; wait: WorkflowDuration; backoff?: 'fixed' | 'double' };
    /** What an error does after the retries: stop, go on, or run the step's `error` branch. */
    onError?: 'stop' | 'continue' | 'branch';
    /** The person's own note. */
    note?: string;
    /** A step turned off. */
    disabled?: boolean;
}

/** One branch of a step, in one of the step's slots. */
export interface WorkflowBranch {
    key: string;
    slot: string;
    /** An `if` and an `elseIf` branch's rules. */
    when?: RuleGroup;
    /** A `case` branch's value. */
    value?: unknown;
    /** The branch's own name. */
    label?: string;
    steps: WorkflowStep[];
}

/** A point on the canvas, in canvas pixels at 100%, `x` from the inline start. */
export interface WorkflowPoint {
    x: number;
    y: number;
}

/** What the canvas adds to the structure: positions, and the bends a person drew by hand. */
export interface WorkflowCanvas {
    positions: Record<string, WorkflowPoint>;
    connectors?: Record<string, { points: WorkflowPoint[] }>;
}

/** The view, written only with `storeView`. */
export interface WorkflowView {
    presentation: 'outline' | 'canvas';
    zoom: number;
    x: number;
    y: number;
}

/** The saved object. */
export interface WorkflowDocument {
    version: number;
    trigger: WorkflowStep | null;
    steps: WorkflowStep[];
    canvas?: WorkflowCanvas;
    view?: WorkflowView;
    collapsed?: string[];
}

/** What a change did, which every update carries and undo reads. */
export interface WorkflowChange {
    kind:
        | 'add'
        | 'remove'
        | 'move'
        | 'duplicate'
        | 'settings'
        | 'rules'
        | 'note'
        | 'toggle'
        | 'place'
        | 'bend'
        | 'tidy'
        | 'undo'
        | 'redo'
        | 'view'
        | 'collapse';
    /** The steps (or branches) it touched. */
    keys: string[];
    /** `false` for `view` and `collapse`, which undo skips. */
    undoable: boolean;
}

/** What a step's id is in the outline's tree for the trigger. */
export const WORKFLOW_TRIGGER_KEY = 'trigger';

// ---- Kinds -------------------------------------------------------------------------------------

/** A kind's shape: how its branches are drawn and which slots it takes. */
export interface WorkflowKindSpec {
    layout?: WorkflowLayoutKind;
    branches?: readonly WorkflowSlotSpec[];
}

const BODY: readonly WorkflowSlotSpec[] = [{ slot: 'body', min: 1, max: 1 }];

/** The built-in kinds and their slots (section K of the approved page). */
export const WORKFLOW_KINDS: Readonly<Record<string, WorkflowKindSpec>> = Object.freeze({
    trigger: {},
    action: {},
    condition: {
        layout: 'fork',
        branches: [
            { slot: 'if', min: 1, max: 1, when: 'rules' },
            { slot: 'elseIf', min: 0, when: 'rules' },
            { slot: 'else', min: 0, max: 1, last: true },
        ],
    },
    switch: {
        layout: 'fork',
        branches: [
            { slot: 'case', min: 1, when: 'value' },
            { slot: 'default', min: 0, max: 1, last: true },
        ],
    },
    forEach: { layout: 'body', branches: BODY },
    repeatUntil: { layout: 'body', branches: BODY },
    repeatTimes: { layout: 'body', branches: BODY },
    wait: {},
    waitUntil: {},
    waitForEvent: { layout: 'aside', branches: [{ slot: 'timeout', min: 0, max: 1 }] },
    parallel: { layout: 'fork', branches: [{ slot: 'lane', min: 2 }] },
    try: {
        layout: 'fork',
        branches: [
            { slot: 'try', min: 1, max: 1 },
            { slot: 'error', min: 1, max: 1, last: true },
        ],
    },
    callWorkflow: {},
    end: {},
});

/** The built-in kinds a person can add, in the order the "Add a step" menu lists them. */
export const WORKFLOW_BUILT_IN_KINDS: readonly string[] = Object.freeze([
    'condition',
    'switch',
    'forEach',
    'repeatUntil',
    'repeatTimes',
    'wait',
    'waitUntil',
    'waitForEvent',
    'parallel',
    'try',
    'callWorkflow',
    'end',
]);

const ERROR_SLOT: WorkflowSlotSpec = { slot: 'error', min: 0, max: 1 };

/** The catalogue entry a step is drawn from: its trigger, action, event or kind. */
export function workflowEntry<Form>(
    step: WorkflowStep,
    catalogue: WorkflowCatalogue<Form> | undefined,
): WorkflowKindEntry<Form> | undefined {
    if (catalogue === undefined) return undefined;
    if (step.kind === 'trigger') return catalogue.triggers.find((e) => e.type === step.type);
    if (step.kind === 'action') return catalogue.actions.find((e) => e.type === step.type);
    if (step.kind === 'waitForEvent') return catalogue.events.find((e) => e.type === step.type);
    return catalogue.kinds.find((e) => e.kind === step.kind);
}

/**
 * Whether the builder knows a step: a built-in kind (a trigger and an action whose type the
 * catalogue lists, when one is given), or a kind of the catalogue's.
 */
export function workflowKnows(step: WorkflowStep, catalogue?: WorkflowCatalogue<unknown>): boolean {
    if (step.kind === 'trigger' || step.kind === 'action') {
        return catalogue === undefined || workflowEntry(step, catalogue) !== undefined;
    }
    if (has(WORKFLOW_KINDS, step.kind)) return true;
    return catalogue?.kinds.some((e) => e.kind === step.kind) ?? false;
}

/** How a step's branches are drawn: its kind's layout, `aside` for a lone error branch. */
export function workflowLayoutOf(
    step: WorkflowStep,
    catalogue?: WorkflowCatalogue<unknown>,
): WorkflowLayoutKind | undefined {
    const own = has(WORKFLOW_KINDS, step.kind)
        ? WORKFLOW_KINDS[step.kind]!.layout
        : workflowEntry(step, catalogue)?.layout;
    if (own !== undefined) return own;
    const branches = step.branches ?? [];
    if (branches.length === 0) return undefined;
    return branches.every((b) => b.slot === 'error') ? 'aside' : 'fork';
}

/**
 * The slots a step takes: its kind's, and an `error` slot on any step whose `onError` is `branch`
 * or that holds an error branch already. An unknown kind takes the slots its branches name, so
 * nothing under it is hidden.
 */
export function workflowSlots(
    step: WorkflowStep,
    catalogue?: WorkflowCatalogue<unknown>,
): readonly WorkflowSlotSpec[] {
    let own: readonly WorkflowSlotSpec[] | undefined;
    if (has(WORKFLOW_KINDS, step.kind)) own = WORKFLOW_KINDS[step.kind]!.branches;
    else own = workflowEntry(step, catalogue)?.branches;
    const slots = [...(own ?? [])];
    if (!workflowKnows(step, catalogue) && own === undefined) {
        for (const branch of step.branches ?? []) {
            if (!slots.some((s) => s.slot === branch.slot))
                slots.push({ slot: branch.slot, min: 0 });
        }
    }
    const errorBranch = step.branches?.some((b) => b.slot === 'error') ?? false;
    if (!slots.some((s) => s.slot === 'error') && (step.onError === 'branch' || errorBranch)) {
        slots.push(ERROR_SLOT);
    }
    return slots;
}

/** The slots that could take one more branch of a step. */
export function workflowSlotsWithRoom(
    step: WorkflowStep,
    catalogue?: WorkflowCatalogue<unknown>,
): WorkflowSlotSpec[] {
    return workflowSlots(step, catalogue).filter(
        (slot) =>
            slot.max === undefined ||
            (step.branches ?? []).filter((b) => b.slot === slot.slot).length < slot.max,
    );
}

// ---- Finding -----------------------------------------------------------------------------------

/** Where a step or a branch is. */
export interface WorkflowFound {
    /** The step, or the branch. */
    node: WorkflowStep | WorkflowBranch;
    type: 'trigger' | 'step' | 'branch';
    /** The branch the step's list belongs to; `null` for the top list and the trigger. */
    parentKey: string | null;
    /** The step that holds the branch, or the step that holds the step's branch. */
    owner: WorkflowStep | null;
    /** Its index in its list. */
    index: number;
    /** The keys of the branches and steps above it, outermost first. */
    path: string[];
}

/** Finds a step or a branch by its key (the first, if two hold it). */
export function workflowFind(doc: WorkflowDocument, key: string): WorkflowFound | undefined {
    if (doc.trigger !== null && doc.trigger?.key === key) {
        return {
            node: doc.trigger,
            type: 'trigger',
            parentKey: null,
            owner: null,
            index: 0,
            path: [],
        };
    }
    let found: WorkflowFound | undefined;
    const walk = (
        steps: readonly WorkflowStep[],
        parentKey: string | null,
        owner: WorkflowStep | null,
        path: string[],
    ): void => {
        steps.forEach((step, index) => {
            if (found !== undefined) return;
            if (step.key === key) {
                found = { node: step, type: 'step', parentKey, owner, index, path };
                return;
            }
            (step.branches ?? []).forEach((branch, at) => {
                if (found !== undefined) return;
                if (branch.key === key) {
                    found = {
                        node: branch,
                        type: 'branch',
                        parentKey: step.key,
                        owner: step,
                        index: at,
                        path: [...path, step.key],
                    };
                    return;
                }
                walk(branch.steps ?? [], branch.key, step, [...path, step.key, branch.key]);
            });
        });
    };
    walk(doc.steps ?? [], null, null, []);
    return found;
}

/** Every step of the workflow in flow order, the trigger first. */
export function workflowSteps(doc: WorkflowDocument): WorkflowStep[] {
    const out: WorkflowStep[] = [];
    if (doc.trigger) out.push(doc.trigger);
    const walk = (steps: readonly WorkflowStep[]): void => {
        for (const step of steps) {
            out.push(step);
            for (const branch of step.branches ?? []) walk(branch.steps ?? []);
        }
    };
    walk(doc.steps ?? []);
    return out;
}

/** Every key a step or a branch holds, the trigger's included. */
export function workflowKeys(doc: WorkflowDocument): Set<string> {
    const out = new Set<string>();
    for (const step of workflowSteps(doc)) {
        out.add(step.key);
        for (const branch of step.branches ?? []) out.add(branch.key);
    }
    return out;
}

/**
 * A key's base as a slug: every run of characters other than a letter, a combining mark, a digit
 * or a hyphen made one hyphen. The case is kept, and so is a letter, a mark or a digit of any
 * script, so an accent written as a combining mark, or a vowel a script writes as one, stays on its
 * letter. A new key therefore never holds a dot (a reference reads `steps.<key>.<field>` by its
 * dots). A base with nothing left is `step`.
 */
function keySlug(base: string): string {
    const slug = base.replace(/[^\p{L}\p{M}\p{N}-]+/gu, '-').replace(/^-+|-+$/g, '');
    return slug === '' ? 'step' : slug;
}

/** Every key taken, with `trigger` reserved: it names the trigger in a reference and the outline. */
function takenKeys(doc: WorkflowDocument): Set<string> {
    const taken = workflowKeys(doc);
    taken.add(WORKFLOW_TRIGGER_KEY);
    return taken;
}

/**
 * A key no step or branch holds yet, from `base` made a slug (no dots): `base`, else `base-2`,
 * `base-3`, … `trigger` is never given. A key loaded with a dot keeps working; only new ones are
 * dot-free.
 */
export function workflowNewKey(doc: WorkflowDocument, base: string): string {
    const taken = takenKeys(doc);
    const slug = keySlug(base);
    if (!taken.has(slug)) return slug;
    for (let n = 2; ; n += 1) if (!taken.has(`${slug}-${n}`)) return `${slug}-${n}`;
}

/**
 * A new step of a kind, with the branches its slots need (a condition its if and its else, a loop
 * its body, a parallel block two lanes, a try its error), its keys new in `doc`.
 */
export function workflowNewStep(
    doc: WorkflowDocument,
    kind: string,
    type?: string,
    catalogue?: WorkflowCatalogue<unknown>,
): WorkflowStep {
    const key = workflowNewKey(doc, type ?? kind);
    const step: WorkflowStep = { key, kind };
    if (type !== undefined) step.type = type;
    step.settings = {};
    if (kind === 'repeatUntil') step.settings = { max: 10 };
    if (kind === 'repeatTimes') step.settings = { times: 3 };
    if (kind === 'wait') step.settings = { for: { amount: 1, unit: 'days' } };
    if (kind === 'parallel') step.settings = { join: 'all' };
    if (kind === 'end') step.settings = { outcome: 'done' };
    const taken = takenKeys(doc);
    taken.add(key);
    const branchKey = (slot: string) => {
        const base = `${key}-${keySlug(slot)}`;
        let at = base;
        for (let n = 2; taken.has(at); n += 1) at = `${base}-${n}`;
        taken.add(at);
        return at;
    };
    const branches: WorkflowBranch[] = [];
    for (const slot of workflowSlots(step, catalogue)) {
        const count = kind === 'condition' && slot.slot === 'else' ? 1 : slot.min;
        for (let n = 0; n < count; n += 1) {
            const branch: WorkflowBranch = {
                key: branchKey(slot.slot),
                slot: slot.slot,
                steps: [],
            };
            if (slot.when === 'rules')
                branch.when = { key: `${branch.key}-g`, match: 'all', rules: [] };
            branches.push(branch);
        }
    }
    if (branches.length > 0) step.branches = branches;
    return step;
}

// ---- Loading -----------------------------------------------------------------------------------

/** An empty workflow: no trigger, no steps. */
export function emptyWorkflow(): WorkflowDocument {
    return { version: WORKFLOW_VERSION, trigger: null, steps: [] };
}

/**
 * Reads a saved object as this version's shape: version 1 is returned as it is (the same object),
 * a missing version is read as 1, and anything that is not an object is an empty workflow. A newer
 * version is returned as it is too, and the builder draws it read-only (`workflowIsNewer`).
 */
export function migrateWorkflow(input: unknown): WorkflowDocument {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) return emptyWorkflow();
    const doc = input as Partial<WorkflowDocument>;
    if (typeof doc.version === 'number' && Array.isArray(doc.steps) && doc.trigger !== undefined) {
        return doc as WorkflowDocument;
    }
    return {
        ...doc,
        version: typeof doc.version === 'number' ? doc.version : WORKFLOW_VERSION,
        trigger: doc.trigger ?? null,
        steps: Array.isArray(doc.steps) ? doc.steps : [],
    } as WorkflowDocument;
}

/** Whether a newer builder wrote the object, which this one draws read-only. */
export function workflowIsNewer(doc: WorkflowDocument): boolean {
    return typeof doc.version === 'number' && doc.version > WORKFLOW_VERSION;
}

/** What a load found, which the builder reports and does not write. */
export interface WorkflowLoadReport {
    /** Steps with no stored position, placed beside their predecessor. */
    placed: string[];
    /** Steps of a kind or a type the builder does not know. */
    unknown: string[];
    /** Hand bends whose connector the structure does not have. */
    strayConnectors: string[];
    /** Keys two steps or branches hold. */
    duplicateKeys: string[];
}

/** What a load finds in an object, without changing it. */
export function workflowLoadReport(
    doc: WorkflowDocument,
    catalogue?: WorkflowCatalogue<unknown>,
): WorkflowLoadReport {
    const positions = doc.canvas?.positions ?? {};
    const steps = workflowSteps(doc);
    const placed = steps.filter((s) => !has(positions, s.key)).map((s) => s.key);
    const unknown = steps.filter((s) => !workflowKnows(s, catalogue)).map((s) => s.key);
    const ids = new Set(
        workflowConnectors(doc, workflowPositions(doc, catalogue), catalogue).map((c) => c.id),
    );
    const strayConnectors = Object.keys(doc.canvas?.connectors ?? {}).filter((id) => !ids.has(id));
    return { placed, unknown, strayConnectors, duplicateKeys: workflowDuplicateKeys(doc) };
}

/** The keys two or more steps or branches hold, each once. */
export function workflowDuplicateKeys(doc: WorkflowDocument): string[] {
    const seen = new Set<string>();
    const twice = new Set<string>();
    const see = (key: string) => (seen.has(key) ? twice.add(key) : seen.add(key));
    for (const step of workflowSteps(doc)) {
        see(step.key);
        for (const branch of step.branches ?? []) see(branch.key);
    }
    return [...twice];
}

// ---- Rows --------------------------------------------------------------------------------------

/** One row of the outline: a step, a branch, the trigger, or an "Add a step" row. */
export interface WorkflowRow {
    /** The row's key: the step's or the branch's; `trigger` for an empty trigger slot; an "Add a
     * step" row's is `add:` and its list's key (`add:` alone for the top list). */
    key: string;
    /** The row it is drawn under: a branch for a step, a step for a branch, `null` at the top. */
    parentKey: string | null;
    /** The words a carry and type-ahead read. */
    label: string;
    type: 'trigger' | 'step' | 'branch' | 'add';
    step?: WorkflowStep;
    branch?: WorkflowBranch;
    /** A branch's step, or an "Add a step" row's list owner. */
    owner?: WorkflowStep;
    /** The list's key an "Add a step" row adds to, and where (`null` for the top). */
    list?: string | null;
    /** A second row of a key another row holds: drawn, never moved. */
    duplicate?: boolean;
}

/**
 * The object flattened to the outline's rows, each naming its parent (`parentKey`), in flow order:
 * the trigger first, then each step, its branches under it and their steps under those, and an
 * "Add a step" row at the end of every list when `adds` is set. `label` gives a row's words.
 */
export function workflowRows(
    doc: WorkflowDocument,
    options: {
        label?: (row: Omit<WorkflowRow, 'label'>) => string;
        adds?: boolean;
    } = {},
): WorkflowRow[] {
    const out: WorkflowRow[] = [];
    const seen = new Set<string>();
    const label =
        options.label ?? ((row) => row.step?.type ?? row.step?.kind ?? row.branch?.slot ?? '');
    const push = (row: Omit<WorkflowRow, 'label'>) => {
        let key = row.key;
        let duplicate = false;
        if (seen.has(key)) {
            duplicate = true;
            for (let n = 2; seen.has(key); n += 1) key = `${row.key}#${n}`;
        }
        seen.add(key);
        const full: WorkflowRow = { ...row, key, label: label(row) };
        if (duplicate) full.duplicate = true;
        out.push(full);
        return key;
    };
    if (doc.trigger)
        push({ key: doc.trigger.key, parentKey: null, type: 'trigger', step: doc.trigger });
    else push({ key: WORKFLOW_TRIGGER_KEY, parentKey: null, type: 'trigger' });
    const walk = (
        steps: readonly WorkflowStep[],
        parentKey: string | null,
        owner?: WorkflowStep,
    ) => {
        for (const step of steps) {
            const rowKey = push({ key: step.key, parentKey, type: 'step', step });
            for (const branch of step.branches ?? []) {
                const branchKey = push({
                    key: branch.key,
                    parentKey: rowKey,
                    type: 'branch',
                    branch,
                    owner: step,
                });
                walk(branch.steps ?? [], branchKey, step);
            }
        }
        if (options.adds) {
            push({ key: `add:${parentKey ?? ''}`, parentKey, type: 'add', list: parentKey, owner });
        }
    };
    walk(doc.steps ?? [], null);
    return out;
}

// ---- Editing -----------------------------------------------------------------------------------

/** An edit the builder makes; `applyWorkflowChange` turns it into the next object and a change. */
export type WorkflowEdit =
    | { kind: 'add'; step: WorkflowStep; parentKey: string | null; index: number }
    | { kind: 'trigger'; step: WorkflowStep | null }
    | { kind: 'addBranch'; key: string; slot: string; label?: string }
    | { kind: 'remove'; key: string }
    | { kind: 'move'; key: string; parentKey: string | null; index: number }
    | { kind: 'moveBranch'; key: string; index: number }
    | { kind: 'duplicate'; key: string }
    | { kind: 'settings'; key: string; settings: Record<string, unknown> }
    | {
          kind: 'step';
          key: string;
          patch: Partial<Pick<WorkflowStep, 'type' | 'retry' | 'onError'>>;
      }
    | { kind: 'rules'; key: string; when: RuleGroup }
    | { kind: 'value'; key: string; value: unknown }
    | { kind: 'note'; key: string; note: string }
    | { kind: 'toggle'; key: string }
    | { kind: 'place'; key: string; x: number; y: number }
    | { kind: 'bend'; id: string; points: WorkflowPoint[] | null }
    | { kind: 'tidy'; clearStray?: boolean }
    | { kind: 'view'; view: WorkflowView }
    | { kind: 'collapse'; collapsed: string[] };

/** Copies one step with `fn`'s change, wherever it is; every other reference is kept. */
function mapStep(
    doc: WorkflowDocument,
    key: string,
    fn: (step: WorkflowStep) => WorkflowStep,
): WorkflowDocument {
    if (doc.trigger !== null && doc.trigger?.key === key)
        return { ...doc, trigger: fn(doc.trigger) };
    let done = false;
    const list = (steps: WorkflowStep[]): WorkflowStep[] => {
        let changed = false;
        const next = steps.map((step) => {
            if (done) return step;
            if (step.key === key) {
                done = true;
                changed = true;
                return fn(step);
            }
            if (!step.branches) return step;
            let inner = false;
            const branches = step.branches.map((branch) => {
                if (done) return branch;
                const stepsNext = list(branch.steps ?? []);
                if (stepsNext === branch.steps) return branch;
                inner = true;
                return { ...branch, steps: stepsNext };
            });
            if (!inner) return step;
            changed = true;
            return { ...step, branches };
        });
        return changed ? next : steps;
    };
    const steps = list(doc.steps ?? []);
    return steps === doc.steps ? doc : { ...doc, steps };
}

/** Copies one branch with `fn`'s change. */
function mapBranch(
    doc: WorkflowDocument,
    key: string,
    fn: (branch: WorkflowBranch) => WorkflowBranch,
): WorkflowDocument {
    const found = workflowFind(doc, key);
    if (found?.type !== 'branch' || found.owner === null) return doc;
    return mapStep(doc, found.owner.key, (step) => ({
        ...step,
        branches: (step.branches ?? []).map((b) => (b.key === key ? fn(b) : b)),
    }));
}

/** Copies the list of `parentKey` (a branch, or `null` for the top) with `fn`'s change. */
function mapList(
    doc: WorkflowDocument,
    parentKey: string | null,
    fn: (steps: WorkflowStep[]) => WorkflowStep[],
): WorkflowDocument {
    if (parentKey === null) return { ...doc, steps: fn([...(doc.steps ?? [])]) };
    return mapBranch(doc, parentKey, (branch) => ({
        ...branch,
        steps: fn([...(branch.steps ?? [])]),
    }));
}

/** The document with a step (and everything under it) taken out, and the step. */
function takeOut(doc: WorkflowDocument, key: string): [WorkflowDocument, WorkflowStep | undefined] {
    const found = workflowFind(doc, key);
    if (found?.type !== 'step') return [doc, undefined];
    const next = mapList(doc, found.parentKey, (steps) => {
        steps.splice(found.index, 1);
        return steps;
    });
    return [next, found.node as WorkflowStep];
}

/** Every key under a step: its branches, their steps and theirs, the step's own included. */
function keysUnder(step: WorkflowStep): string[] {
    const out = [step.key];
    for (const branch of step.branches ?? []) {
        out.push(branch.key);
        for (const inner of branch.steps ?? []) out.push(...keysUnder(inner));
    }
    return out;
}

/**
 * A deep copy of a step with every key new in `doc` (dot-free), a branch's rule group and every rule
 * group a setting holds keyed anew, and every reference inside the copy to a step of the copy
 * pointed at that step's copy.
 */
function copyWithNewKeys(doc: WorkflowDocument, step: WorkflowStep): WorkflowStep {
    const taken = takenKeys(doc);
    const fresh = (key: string) => {
        const base = `${keySlug(key)}-copy`;
        let at = base;
        for (let n = 2; taken.has(at); n += 1) at = `${base}-${n}`;
        taken.add(at);
        return at;
    };
    const renamed = new Map<string, string>();
    const copy = (s: WorkflowStep): WorkflowStep => {
        const out: WorkflowStep = { ...structuredCloneJson(s), key: fresh(s.key) };
        renamed.set(s.key, out.key);
        if (out.settings !== undefined) {
            for (const [name, value] of Object.entries(out.settings)) {
                if (isRuleGroup(value))
                    out.settings[name] = rekeyGroup(value, `${out.key}-${keySlug(name)}-g`);
            }
        }
        if (s.branches) {
            out.branches = s.branches.map((b) => {
                const key = fresh(b.key);
                const branch: WorkflowBranch = {
                    ...structuredCloneJson(b),
                    key,
                    steps: (b.steps ?? []).map(copy),
                };
                if (branch.when !== undefined) branch.when = rekeyGroup(branch.when, `${key}-g`);
                return branch;
            });
        }
        return out;
    };
    const made = copy(step);
    // Longest key first, so a loaded dotted key is matched before a shorter key it starts with.
    const olds = [...renamed.keys()].sort((a, b) => b.length - a.length);
    const remap = (path: string): string => {
        for (const old of olds) {
            const head = `steps.${old}`;
            if (path === head || path.startsWith(`${head}.`))
                return `steps.${renamed.get(old)}${path.slice(head.length)}`;
        }
        return path;
    };
    const point = (s: WorkflowStep): void => {
        if (s.settings !== undefined) s.settings = remapRefs(s.settings, remap);
        for (const b of s.branches ?? []) {
            if (b.when !== undefined) b.when = remapRefs(b.when, remap);
            if (b.value !== undefined) b.value = remapRefs(b.value, remap);
            b.steps.forEach(point);
        }
    };
    point(made);
    return made;
}

/** Whether a value is shaped as a rule group (`{ key, match, rules }`), as a rules setting stores. */
function isRuleGroup(value: unknown): value is RuleGroup {
    return (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        typeof (value as { key?: unknown }).key === 'string' &&
        typeof (value as { match?: unknown }).match === 'string' &&
        Array.isArray((value as { rules?: unknown }).rules)
    );
}

/** A rule group with its own key and every nested group's made new from `key`. */
function rekeyGroup(group: RuleGroup, key: string): RuleGroup {
    let n = 0;
    const walk = (g: RuleGroup, at: string): RuleGroup => ({
        ...g,
        key: at,
        rules: g.rules.map((rule) =>
            'rules' in rule ? walk(rule as RuleGroup, `${key}-${(n += 1)}`) : rule,
        ),
    });
    return walk(group, key);
}

/**
 * A value with every `{ "$data": path }` in it, and every template token in its text, given
 * `fn(path)`, at any depth.
 */
function remapRefs<T>(value: T, fn: (path: string) => string): T {
    if (isWorkflowData(value)) return { ...value, $data: fn(value.$data) } as T;
    if (typeof value === 'string') return remapTokens(value, fn) as T;
    if (Array.isArray(value)) return value.map((v) => remapRefs(v, fn)) as T;
    if (value !== null && typeof value === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value)) out[k] = remapRefs(v, fn);
        return out as T;
    }
    return value;
}

function structuredCloneJson<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
}

/** The position each step has: the stored one, else placed beside its predecessor. */
export function workflowPositions(
    doc: WorkflowDocument,
    catalogue?: WorkflowCatalogue<unknown>,
): Record<string, WorkflowPoint> {
    const stored = doc.canvas?.positions ?? {};
    const layout = workflowLayout(doc, catalogue).positions;
    const out: Record<string, WorkflowPoint> = {};
    let previous: string | null = null;
    for (const [key, at] of Object.entries(layout)) {
        if (has(stored, key)) {
            out[key] = stored[key]!;
        } else {
            const before = predecessorOf(doc, key) ?? previous;
            if (before !== null && out[before] !== undefined && layout[before] !== undefined) {
                out[key] = {
                    x: Math.max(0, out[before]!.x + at.x - layout[before]!.x),
                    y: Math.max(0, out[before]!.y + at.y - layout[before]!.y),
                };
            } else {
                out[key] = { ...at };
            }
        }
        previous = key;
    }
    return out;
}

/** The step a step is drawn under: the one before it in its list, else its branch's step. */
function predecessorOf(doc: WorkflowDocument, key: string): string | null {
    const found = workflowFind(doc, key);
    if (found?.type !== 'step') return null;
    if (found.index > 0) {
        const list =
            found.parentKey === null
                ? doc.steps
                : (workflowFind(doc, found.parentKey)!.node as WorkflowBranch).steps;
        return list[found.index - 1]!.key;
    }
    if (found.owner !== null) return found.owner.key;
    return doc.trigger?.key ?? null;
}

/**
 * The document with the positions written: every stored key keeps its place in the object (a
 * position the structure has no step for is kept too, unless `drop` names it), and a new key goes
 * after them. With nothing to write, the same object.
 */
function withPositions(
    doc: WorkflowDocument,
    positions: Record<string, WorkflowPoint>,
    drop: readonly string[] = [],
): WorkflowDocument {
    const stored = doc.canvas?.positions ?? {};
    const gone = new Set(drop);
    const same =
        Object.keys(positions).every((k) => stored[k] === positions[k]) &&
        !Object.keys(stored).some((k) => gone.has(k));
    if (same) return doc;
    const next: Record<string, WorkflowPoint> = {};
    for (const key of Object.keys(stored)) {
        if (!gone.has(key)) next[key] = positions[key] ?? stored[key]!;
    }
    for (const key of Object.keys(positions)) {
        if (!has(next, key) && !gone.has(key)) next[key] = positions[key]!;
    }
    return { ...doc, canvas: { ...(doc.canvas ?? { positions: {} }), positions: next } };
}

/** The height a new block makes room by: one block and its gap. */
export const WORKFLOW_PITCH = 104;
/** A block's size on the canvas at 100%. */
export const WORKFLOW_BLOCK = Object.freeze({ width: 232, height: 60 });

/**
 * Makes room for the blocks a change put in: every block below an added block, in its column,
 * moves down by the pitch for each, in the same change.
 */
function makeRoom(
    positions: Record<string, WorkflowPoint>,
    added: readonly string[],
): { positions: Record<string, WorkflowPoint>; moved: string[] } {
    const out = { ...positions };
    const moved = new Set<string>();
    const fresh = new Set(added);
    for (const key of added) {
        const at = out[key];
        if (at === undefined) continue;
        for (const [other, point] of Object.entries(out)) {
            if (fresh.has(other)) continue;
            const column = Math.abs(point.x - at.x) < WORKFLOW_BLOCK.width;
            if (column && point.y >= at.y) {
                out[other] = { x: point.x, y: point.y + WORKFLOW_PITCH };
                moved.add(other);
            }
        }
    }
    return { positions: out, moved: [...moved] };
}

/** The result of an edit: the next object and the change it carries. */
export interface WorkflowEditResult {
    doc: WorkflowDocument;
    change: WorkflowChange;
}

/**
 * Applies an edit and returns the next object and its change, or `null` when the edit changes
 * nothing (a key no step holds, a branch its slot has no room for). The object given is never
 * changed, and the next object is a copy that changes only the paths the edit touches: an add
 * writes the new steps' positions and those of the blocks that made room, a move the moved
 * steps', a place the one block's, a remove drops the removed steps', and "Tidy up" writes every
 * position. Every other edit leaves `canvas` as it was, so a step placed on load stays placed (and
 * badged) until it is moved or placed. A `view` or `collapse` edit touches only `view` and
 * `collapsed`.
 */
export function applyWorkflowChange(
    doc: WorkflowDocument,
    edit: WorkflowEdit,
    catalogue?: WorkflowCatalogue<unknown>,
): WorkflowEditResult | null {
    const undoable = (kind: WorkflowChange['kind'], keys: string[]): WorkflowChange => ({
        kind,
        keys,
        undoable: true,
    });
    const positionsOf = (next: WorkflowDocument, keys: readonly string[]) =>
        pick(workflowPositions(next, catalogue), keys);
    switch (edit.kind) {
        case 'view':
            return {
                doc: { ...doc, view: edit.view },
                change: { kind: 'view', keys: [], undoable: false },
            };
        case 'collapse':
            return {
                doc: { ...doc, collapsed: [...edit.collapsed] },
                change: { kind: 'collapse', keys: [...edit.collapsed], undoable: false },
            };
        case 'add': {
            if (edit.parentKey !== null && workflowFind(doc, edit.parentKey)?.type !== 'branch')
                return null;
            const step = edit.step;
            let next = mapList(doc, edit.parentKey, (steps) => {
                steps.splice(Math.max(0, Math.min(edit.index, steps.length)), 0, step);
                return steps;
            });
            const before = workflowPositions(doc, catalogue);
            const after = workflowPositions(next, catalogue);
            const addedKeys = keysUnder(step);
            const room = makeRoom({ ...after, ...pick(before, Object.keys(after)) }, addedKeys);
            const written = [...addedKeys, ...room.moved];
            next = withPositions(next, pick(room.positions, written));
            return { doc: next, change: undoable('add', written) };
        }
        case 'trigger': {
            const next = { ...doc, trigger: edit.step };
            // The trigger it replaces leaves its position behind, unless the new one has its key.
            const old = doc.trigger?.key;
            const gone = old !== undefined && old !== edit.step?.key ? [old] : [];
            return {
                doc: withPositions(next, edit.step ? positionsOf(next, [edit.step.key]) : {}, gone),
                change: undoable('add', edit.step ? [edit.step.key, ...gone] : gone),
            };
        }
        case 'addBranch': {
            const found = workflowFind(doc, edit.key);
            if (found?.type !== 'step') return null;
            const step = found.node as WorkflowStep;
            const slot = workflowSlotsWithRoom(step, catalogue).find((s) => s.slot === edit.slot);
            if (slot === undefined) return null;
            const key = workflowNewKey(doc, `${step.key}-${edit.slot}`);
            const branch: WorkflowBranch = { key, slot: edit.slot, steps: [] };
            if (slot.when === 'rules') branch.when = { key: `${key}-g`, match: 'all', rules: [] };
            if (edit.label !== undefined) branch.label = edit.label;
            const order = workflowSlots(step, catalogue).map((s) => s.slot);
            const next = mapStep(doc, step.key, (s) => {
                const branches = [...(s.branches ?? [])];
                const rank = order.indexOf(edit.slot);
                let at = branches.length;
                for (let i = 0; i < branches.length; i += 1) {
                    const other = order.indexOf(branches[i]!.slot);
                    if (other > rank) {
                        at = i;
                        break;
                    }
                }
                branches.splice(at, 0, branch);
                return { ...s, branches };
            });
            return { doc: next, change: undoable('add', [key]) };
        }
        case 'remove': {
            const found = workflowFind(doc, edit.key);
            if (found === undefined) return null;
            if (found.type === 'trigger') {
                const next = { ...doc, trigger: null };
                return {
                    doc: withPositions(next, {}, [edit.key]),
                    change: undoable('remove', [edit.key]),
                };
            }
            let next: WorkflowDocument;
            let gone: string[];
            if (found.type === 'branch') {
                const branch = found.node as WorkflowBranch;
                if (!workflowCanRemoveBranch(doc, edit.key, catalogue)) return null;
                gone = [branch.key, ...(branch.steps ?? []).flatMap(keysUnder)];
                next = mapStep(doc, found.owner!.key, (s) => ({
                    ...s,
                    branches: (s.branches ?? []).filter((b) => b !== branch),
                }));
            } else {
                const [taken, step] = takeOut(doc, edit.key);
                next = taken;
                gone = keysUnder(step!);
            }
            next = withPositions(next, {}, gone);
            return { doc: next, change: undoable('remove', gone) };
        }
        case 'move': {
            const found = workflowFind(doc, edit.key);
            if (found?.type !== 'step') return null;
            if (edit.parentKey !== null && workflowFind(doc, edit.parentKey)?.type !== 'branch')
                return null;
            const step = found.node as WorkflowStep;
            const below = new Set(keysUnder(step));
            if (edit.parentKey !== null && below.has(edit.parentKey)) return null;
            if (found.parentKey === edit.parentKey && found.index === edit.index) return null;
            const before = workflowPositions(doc, catalogue);
            const [taken] = takeOut(doc, edit.key);
            let next = mapList(taken, edit.parentKey, (steps) => {
                steps.splice(Math.max(0, Math.min(edit.index, steps.length)), 0, step);
                return steps;
            });
            // The moved step is placed again beside its new predecessor, and what is under it
            // keeps its offset from it.
            const kept: Record<string, WorkflowPoint> = {};
            for (const [key, point] of Object.entries(before))
                if (!below.has(key)) kept[key] = point;
            const placedDoc: WorkflowDocument = {
                ...next,
                canvas: { ...(next.canvas ?? { positions: {} }), positions: kept },
            };
            const placed = workflowPositions(placedDoc, catalogue);
            const root = placed[step.key]!;
            const was = before[step.key] ?? root;
            for (const key of below) {
                const point = before[key];
                if (point !== undefined && key !== step.key) {
                    placed[key] = {
                        x: Math.max(0, point.x + root.x - was.x),
                        y: Math.max(0, point.y + root.y - was.y),
                    };
                }
            }
            next = withPositions(next, pick(placed, [...below]));
            return { doc: next, change: undoable('move', [...below]) };
        }
        case 'moveBranch': {
            // A branch moves only among its own slot's branches, so an if stays first and an else
            // stays last; the index counts in the owner's branches and is clamped into that run.
            const found = workflowFind(doc, edit.key);
            if (found?.type !== 'branch') return null;
            const branches = [...(found.owner!.branches ?? [])];
            const branch = found.node as WorkflowBranch;
            const run = branches
                .map((b, at) => (b.slot === branch.slot ? at : -1))
                .filter((at) => at >= 0);
            const to = Math.max(run[0]!, Math.min(run[run.length - 1]!, edit.index));
            if (to === found.index) return null;
            branches.splice(found.index, 1);
            branches.splice(to, 0, branch);
            const next = mapStep(doc, found.owner!.key, (s) => ({ ...s, branches }));
            return { doc: next, change: undoable('move', [branch.key]) };
        }
        case 'duplicate': {
            const found = workflowFind(doc, edit.key);
            if (found?.type !== 'step') return null;
            const copy = copyWithNewKeys(doc, found.node as WorkflowStep);
            const added = applyWorkflowChange(
                doc,
                { kind: 'add', step: copy, parentKey: found.parentKey, index: found.index + 1 },
                catalogue,
            );
            if (added === null) return null;
            return { doc: added.doc, change: { ...added.change, kind: 'duplicate' } };
        }
        case 'settings':
        case 'step':
        case 'note':
        case 'toggle': {
            const found = workflowFind(doc, edit.key);
            if (found === undefined || found.type === 'branch') return null;
            const next = mapStep(doc, edit.key, (step) => {
                if (edit.kind === 'settings') return { ...step, settings: edit.settings };
                if (edit.kind === 'note') {
                    const out: WorkflowStep = { ...step, note: edit.note };
                    if (edit.note === '') delete out.note;
                    return out;
                }
                if (edit.kind === 'toggle') {
                    const out: WorkflowStep = { ...step, disabled: !step.disabled };
                    if (!out.disabled) delete out.disabled;
                    return out;
                }
                const out: WorkflowStep = { ...step };
                for (const [name, value] of Object.entries(edit.patch)) {
                    if (value === undefined)
                        delete (out as unknown as Record<string, unknown>)[name];
                    else (out as unknown as Record<string, unknown>)[name] = value;
                }
                const hasError = (out.branches ?? []).some((b) => b.slot === 'error');
                if (out.onError === 'branch' && !hasError && out.kind !== 'try') {
                    const key = workflowNewKey(doc, `${out.key}-error`);
                    out.branches = [...(out.branches ?? []), { key, slot: 'error', steps: [] }];
                } else if (out.onError !== 'branch' && out.kind !== 'try' && hasError) {
                    out.branches = (out.branches ?? []).filter(
                        (b) => b.slot !== 'error' || (b.steps ?? []).length > 0,
                    );
                    if (out.branches.length === 0) delete out.branches;
                }
                return out;
            });
            const kind = edit.kind === 'step' ? 'settings' : edit.kind;
            return { doc: next, change: undoable(kind, [edit.key]) };
        }
        case 'rules':
        case 'value': {
            if (workflowFind(doc, edit.key)?.type !== 'branch') return null;
            const next = mapBranch(doc, edit.key, (branch) =>
                edit.kind === 'rules'
                    ? { ...branch, when: edit.when }
                    : { ...branch, value: edit.value },
            );
            return {
                doc: next,
                change: undoable(edit.kind === 'rules' ? 'rules' : 'settings', [edit.key]),
            };
        }
        case 'place': {
            if (workflowFind(doc, edit.key) === undefined) return null;
            const point = {
                x: Math.max(0, Math.round(edit.x)),
                y: Math.max(0, Math.round(edit.y)),
            };
            return {
                doc: withPositions(doc, { [edit.key]: point }),
                change: undoable('place', [edit.key]),
            };
        }
        case 'bend': {
            const connectors = { ...(doc.canvas?.connectors ?? {}) };
            if (edit.points === null) delete connectors[edit.id];
            else connectors[edit.id] = { points: edit.points.map((p) => ({ x: p.x, y: p.y })) };
            return {
                doc: { ...doc, canvas: { ...(doc.canvas ?? { positions: {} }), connectors } },
                change: undoable('bend', []),
            };
        }
        case 'tidy': {
            const layout = workflowLayout(doc, catalogue).positions;
            let next = withPositions(doc, layout);
            if (edit.clearStray && next.canvas?.connectors) {
                const stray = new Set(workflowLoadReport(doc, catalogue).strayConnectors);
                const connectors = Object.fromEntries(
                    Object.entries(next.canvas.connectors).filter(([id]) => !stray.has(id)),
                );
                next = { ...next, canvas: { ...next.canvas, connectors } };
            }
            return { doc: next, change: undoable('tidy', Object.keys(layout)) };
        }
    }
}

function pick<T>(record: Record<string, T>, keys: readonly string[]): Record<string, T> {
    const out: Record<string, T> = {};
    for (const key of keys) if (has(record, key)) out[key] = record[key]!;
    return out;
}

/**
 * Whether a branch may be removed: its slot keeps at least its fewest (`min`) without it. A
 * condition's only if, a loop's body and a parallel block's second lane are refused.
 */
export function workflowCanRemoveBranch(
    doc: WorkflowDocument,
    key: string,
    catalogue?: WorkflowCatalogue<unknown>,
): boolean {
    const found = workflowFind(doc, key);
    if (found?.type !== 'branch' || found.owner === null) return false;
    const branch = found.node as WorkflowBranch;
    const slot = workflowSlots(found.owner, catalogue).find((s) => s.slot === branch.slot);
    if (slot === undefined) return true;
    const count = (found.owner.branches ?? []).filter((b) => b.slot === branch.slot).length;
    return count > slot.min;
}

/**
 * Whether a carried step may go under `parentKey` in the outline's tree: the top list (`null`) or a
 * branch, never a step (a step holds branches, not steps) and never the trigger. On top of the
 * structure, the step's catalogue entry's `accepts` and the caller's `accepts` are asked; a string
 * is the reason a place is refused. Only `true` is a place the carry offers.
 */
export function workflowAccepts<Form>(
    doc: WorkflowDocument,
    parentKey: string | null,
    key: string,
    options: {
        catalogue?: WorkflowCatalogue<Form>;
        accepts?: (step: WorkflowStep, place: WorkflowPlace) => boolean | string;
    } = {},
): boolean | string {
    const found = workflowFind(doc, key);
    if (found?.type !== 'step') return false;
    let place: WorkflowPlace = { parentKey: null, ownerKey: null, ownerKind: null, slot: null };
    if (parentKey !== null) {
        const branch = workflowFind(doc, parentKey);
        if (branch?.type !== 'branch') return false;
        place = {
            parentKey,
            ownerKey: branch.owner!.key,
            ownerKind: branch.owner!.kind,
            slot: (branch.node as WorkflowBranch).slot,
        };
    }
    const step = found.node as WorkflowStep;
    const entry = workflowEntry(step, options.catalogue as WorkflowCatalogue<unknown> | undefined);
    const own = entry?.accepts?.(place) ?? true;
    if (own !== true) return own;
    return options.accepts?.(step, place) ?? true;
}

/**
 * The outline's rows a carry walks: the steps and the branches only, never the trigger or an "Add
 * a step" row, so a place's index is the step's index in its list.
 */
export function workflowCarryRows(rows: readonly WorkflowRow[]): WorkflowRow[] {
    return rows.filter((row) => (row.type === 'step' || row.type === 'branch') && !row.duplicate);
}

// ---- Layout ------------------------------------------------------------------------------------

const GAP_X = 32;
const FORK_Y = 134;
const JOIN_Y = 22;
const ASIDE_X = WORKFLOW_BLOCK.width + GAP_X;

interface Measure {
    width: number;
    height: number;
}

/** Where every block sits by the series-parallel layout, and the size it all takes. */
export interface WorkflowLayout {
    positions: Record<string, WorkflowPoint>;
    width: number;
    height: number;
}

/**
 * The series-parallel layout (W-6 A): a list is a column; a fork's branches stand side by side
 * under it and join again below; a body stands under its loop; an aside branch leaves to the
 * inline end and the main path goes straight on. Pure, and the same on a server: it places a step
 * that has no position, makes room for an added one, and is all of "Tidy up".
 */
export function workflowLayout(
    doc: WorkflowDocument,
    catalogue?: WorkflowCatalogue<unknown>,
): WorkflowLayout {
    const measures = new Map<WorkflowStep, Measure>();
    const listMeasure = (steps: readonly WorkflowStep[]): Measure => {
        if (steps.length === 0) return { width: WORKFLOW_BLOCK.width, height: WORKFLOW_PITCH };
        let width: number = WORKFLOW_BLOCK.width;
        let height = 0;
        for (const step of steps) {
            const m = stepMeasure(step);
            width = Math.max(width, m.width);
            height += m.height;
        }
        return { width, height };
    };
    const stepMeasure = (step: WorkflowStep): Measure => {
        const known = measures.get(step);
        if (known) return known;
        const branches = step.branches ?? [];
        const layout = workflowLayoutOf(step, catalogue);
        let m: Measure = { width: WORKFLOW_BLOCK.width, height: WORKFLOW_PITCH };
        if (branches.length > 0 && layout === 'aside') {
            const side = branches.map((b) => listMeasure(b.steps ?? []));
            const width = side.reduce((sum, s) => sum + s.width, 0) + GAP_X * (side.length - 1);
            const height = Math.max(...side.map((s) => s.height));
            // The side branches stand at the inline end; the same room is kept at the start, so
            // the main column stays centred in its list.
            m = {
                width: WORKFLOW_BLOCK.width + 2 * (GAP_X + width),
                height: Math.max(WORKFLOW_PITCH, FORK_Y + height + JOIN_Y),
            };
        } else if (branches.length > 0 && layout === 'body') {
            const inner = listMeasure(branches[0]!.steps ?? []);
            m = { width: inner.width, height: WORKFLOW_PITCH + inner.height + JOIN_Y };
        } else if (branches.length > 0) {
            const inner = branches.map((b) => listMeasure(b.steps ?? []));
            const width = inner.reduce((sum, s) => sum + s.width, 0) + GAP_X * (inner.length - 1);
            const height = Math.max(...inner.map((s) => s.height));
            m = { width: Math.max(WORKFLOW_BLOCK.width, width), height: FORK_Y + height + JOIN_Y };
        }
        measures.set(step, m);
        return m;
    };

    const positions: Record<string, WorkflowPoint> = {};
    const placeList = (steps: readonly WorkflowStep[], center: number, top: number): number => {
        let y = top;
        for (const step of steps) y = placeStep(step, center, y);
        return y;
    };
    const placeStep = (step: WorkflowStep, center: number, top: number): number => {
        if (!has(positions, step.key)) {
            positions[step.key] = { x: center - WORKFLOW_BLOCK.width / 2, y: top };
        }
        const branches = step.branches ?? [];
        const m = stepMeasure(step);
        if (branches.length === 0) return top + WORKFLOW_PITCH;
        const layout = workflowLayoutOf(step, catalogue);
        if (layout === 'body') {
            placeList(branches[0]!.steps ?? [], center, top + WORKFLOW_PITCH);
            return top + m.height;
        }
        if (layout === 'aside') {
            let x = center - WORKFLOW_BLOCK.width / 2 + ASIDE_X;
            for (const branch of branches) {
                const inner = listMeasure(branch.steps ?? []);
                placeList(branch.steps ?? [], x + inner.width / 2, top + FORK_Y);
                x += inner.width + GAP_X;
            }
            return top + m.height;
        }
        const inner = branches.map((b) => listMeasure(b.steps ?? []));
        const width = inner.reduce((sum, s) => sum + s.width, 0) + GAP_X * (inner.length - 1);
        let x = center - width / 2;
        branches.forEach((branch, at) => {
            placeList(branch.steps ?? [], x + inner[at]!.width / 2, top + FORK_Y);
            x += inner[at]!.width + GAP_X;
        });
        return top + m.height;
    };

    const all = listMeasure(doc.steps ?? []);
    const width = Math.max(all.width, WORKFLOW_BLOCK.width);
    const center = width / 2;
    if (doc.trigger) positions[doc.trigger.key] = { x: center - WORKFLOW_BLOCK.width / 2, y: 0 };
    const bottom = placeList(doc.steps ?? [], center, WORKFLOW_PITCH);
    // Normalised so that nothing starts before the inline start.
    let minX = Infinity;
    for (const point of Object.values(positions)) minX = Math.min(minX, point.x);
    const shift = Number.isFinite(minX) ? -minX : 0;
    let maxX = 0;
    for (const key of Object.keys(positions)) {
        const p = positions[key]!;
        positions[key] = { x: Math.round(p.x + shift), y: Math.round(p.y) };
        maxX = Math.max(maxX, positions[key]!.x + WORKFLOW_BLOCK.width);
    }
    return { positions, width: maxX, height: bottom };
}

// ---- Connectors --------------------------------------------------------------------------------

/** One connector of the canvas. */
export interface WorkflowConnector {
    /** `a>b` from a step to the next, `step>branch` into a branch, `last>join:step` back out. */
    id: string;
    from: string;
    to: string;
    kind: 'next' | 'branch' | 'join';
    /** The branch a `branch` or `join` connector belongs to. */
    branchKey?: string;
    /** Where a step added at the connector's "+" goes. */
    insert: { parentKey: string | null; index: number };
    /** The line's points, start to end: the stored bends, else an elbow. */
    points: WorkflowPoint[];
    /** Bent by hand. */
    bent: boolean;
}

/**
 * The connectors the structure draws between the positions: from each step to the next in its
 * list, from a step to the first step of each branch (or the branch's empty place), from the last
 * of each branch back to the join, and from a join on to the next step. A connector with a stored
 * bend runs through its points.
 */
export function workflowConnectors(
    doc: WorkflowDocument,
    positions: Record<string, WorkflowPoint>,
    catalogue?: WorkflowCatalogue<unknown>,
): WorkflowConnector[] {
    const out: WorkflowConnector[] = [];
    const bends = doc.canvas?.connectors ?? {};
    const W = WORKFLOW_BLOCK.width;
    const H = WORKFLOW_BLOCK.height;
    const bottom = (key: string): WorkflowPoint => {
        const p = positions[key] ?? { x: 0, y: 0 };
        return { x: p.x + W / 2, y: p.y + H };
    };
    const top = (key: string): WorkflowPoint => {
        const p = positions[key] ?? { x: 0, y: 0 };
        return { x: p.x + W / 2, y: p.y };
    };
    const elbow = (a: WorkflowPoint, b: WorkflowPoint): WorkflowPoint[] => {
        if (Math.abs(a.x - b.x) < 0.5) return [a, b];
        const mid = Math.round((a.y + b.y) / 2);
        return [a, { x: a.x, y: mid }, { x: b.x, y: mid }, b];
    };
    const push = (
        c: Omit<WorkflowConnector, 'points' | 'bent'>,
        a: WorkflowPoint,
        b: WorkflowPoint,
    ) => {
        const bend = bends[c.id];
        out.push({
            ...c,
            points: bend ? [a, ...bend.points, b] : elbow(a, b),
            bent: bend !== undefined,
        });
    };
    /** The lowest point a step and everything under it reach, for its join. */
    const reach = (step: WorkflowStep): number => {
        let y = bottom(step.key).y;
        for (const branch of step.branches ?? []) {
            for (const inner of branch.steps ?? []) y = Math.max(y, reach(inner));
        }
        return y;
    };
    /** Where a step's path ends: its own bottom, or its join. */
    const exitOf = (step: WorkflowStep): WorkflowPoint => {
        if ((step.branches ?? []).length === 0) return bottom(step.key);
        const layout = workflowLayoutOf(step, catalogue);
        if (layout === 'aside') return bottom(step.key);
        return { x: bottom(step.key).x, y: reach(step) + JOIN_Y };
    };
    interface Entry {
        from: string;
        point: WorkflowPoint;
        id?: string;
        kind: WorkflowConnector['kind'];
        branchKey?: string;
    }
    const list = (
        steps: readonly WorkflowStep[],
        parentKey: string | null,
        entry: Entry | null,
    ) => {
        steps.forEach((step, index) => {
            if (index === 0 && entry !== null) {
                const c = {
                    id: entry.id ?? `${entry.from}>${step.key}`,
                    from: entry.from,
                    to: step.key,
                    kind: entry.kind,
                    insert: { parentKey, index: 0 },
                };
                push(
                    entry.branchKey ? { ...c, branchKey: entry.branchKey } : c,
                    entry.point,
                    top(step.key),
                );
            } else if (index > 0) {
                const before = steps[index - 1]!;
                push(
                    {
                        id: `${before.key}>${step.key}`,
                        from: before.key,
                        to: step.key,
                        kind: 'next',
                        insert: { parentKey, index },
                    },
                    exitOf(before),
                    top(step.key),
                );
            }
            const layout = workflowLayoutOf(step, catalogue);
            const at = positions[step.key] ?? { x: 0, y: 0 };
            const origin = layout === 'aside' ? { x: at.x + W, y: at.y + H / 2 } : bottom(step.key);
            const join = { x: bottom(step.key).x, y: reach(step) + JOIN_Y };
            for (const branch of step.branches ?? []) {
                const inner = branch.steps ?? [];
                const id = `${step.key}>${branch.key}`;
                if (inner.length === 0) {
                    const place = {
                        x: origin.x + (layout === 'aside' ? GAP_X + W / 2 : 0),
                        y: origin.y + FORK_Y / 2,
                    };
                    push(
                        {
                            id,
                            from: step.key,
                            to: branch.key,
                            kind: 'branch',
                            branchKey: branch.key,
                            insert: { parentKey: branch.key, index: 0 },
                        },
                        origin,
                        place,
                    );
                    continue;
                }
                list(inner, branch.key, {
                    from: step.key,
                    point: origin,
                    id,
                    kind: 'branch',
                    branchKey: branch.key,
                });
                const last = inner[inner.length - 1]!;
                push(
                    {
                        id: `${last.key}>join:${step.key}`,
                        from: last.key,
                        to: step.key,
                        kind: 'join',
                        branchKey: branch.key,
                        insert: { parentKey: branch.key, index: inner.length },
                    },
                    exitOf(last),
                    join,
                );
            }
        });
    };
    list(
        doc.steps ?? [],
        null,
        doc.trigger
            ? { from: doc.trigger.key, point: bottom(doc.trigger.key), kind: 'next' }
            : null,
    );
    return out;
}

// ---- Data references ---------------------------------------------------------------------------

/** A reference to an earlier step's output, as a setting or a rule's value stores it. */
export interface WorkflowDataRef {
    $data: string;
}

/** Whether a value is a reference (`{ "$data": "…" }`). */
export function isWorkflowData(value: unknown): value is WorkflowDataRef {
    return (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        typeof (value as { $data?: unknown }).$data === 'string'
    );
}

const LOOPS = new Set(['forEach', 'repeatUntil', 'repeatTimes']);

/**
 * A step's outputs: an entry's `outputs`, none for a built-in control kind (a loop's item and
 * index are its body's alone), and `undefined` where they are not known: a trigger, an action, an
 * event or a caller's kind with no entry, or an entry that lists no `outputs`.
 */
function outputsOf(
    step: WorkflowStep,
    cat: WorkflowCatalogue<unknown> | undefined,
): readonly WorkflowDataField[] | undefined {
    const fed = step.kind === 'trigger' || step.kind === 'action' || step.kind === 'waitForEvent';
    if (!fed && has(WORKFLOW_KINDS, step.kind)) return [];
    return workflowEntry(step, cat)?.outputs;
}

/** One field a step can pick, flattened with its path. */
export interface WorkflowScopeField {
    /** The reference's path: `trigger.job.customer`, `steps.parts.item`. */
    path: string;
    label: string;
    type: string;
    /** 0 for a step's own output, 1 for a field under it. */
    depth: number;
}

/** The fields one earlier step offers. */
export interface WorkflowScopeGroup {
    /** The step's key, `trigger` for the trigger's. */
    key: string;
    /** The head of every reference to the step: `trigger`, `steps.<key>`. */
    path: string;
    label: string;
    fields: WorkflowScopeField[];
    /**
     * `true` when the step's outputs are not known (no catalogue, or an entry that lists no
     * `outputs`): `fields` is empty, and any field under `path` is read as in scope.
     */
    open?: boolean;
}

function flatten(
    fields: readonly WorkflowDataField[],
    prefix: string,
    depth: number,
): WorkflowScopeField[] {
    const out: WorkflowScopeField[] = [];
    for (const field of fields) {
        const path = `${prefix}.${field.key}`;
        out.push({ path, label: field.label, type: field.type, depth });
        if (depth === 0 && field.fields) out.push(...flatten(field.fields, path, 1));
    }
    return out;
}

/**
 * The data a step can pick (W-18 A): the trigger's outputs, every step's before it on its path
 * (the steps before it in its list and in every list above it, never a sibling branch's), a loop's
 * item and index inside its body only, and an event's outputs after it, grouped by step in flow
 * order. A key no step holds reads every step before the end of the top list. A built-in control
 * kind (a delay, a call, a loop after its body), and a step whose entry lists `outputs: []`, offers
 * nothing and has a group with no fields, so a reference to it reads as a field it does not give
 * (`notOutput`) rather than a step that does not run before; a trigger, an action, an event or a
 * caller's kind whose outputs are not known (no catalogue, no entry, or no `outputs`) has an
 * `open` group with no fields.
 */
export function workflowScope<Form>(
    doc: WorkflowDocument,
    key: string,
    catalogue?: WorkflowCatalogue<Form>,
    labels: { item?: string; index?: string } = {},
): WorkflowScopeGroup[] {
    const groups: WorkflowScopeGroup[] = [];
    const cat = catalogue as WorkflowCatalogue<unknown> | undefined;
    const entryLabel = (step: WorkflowStep) =>
        workflowEntry(step, cat)?.label ?? step.type ?? step.kind;
    if (doc.trigger && doc.trigger.key !== key) {
        const outputs = outputsOf(doc.trigger, cat);
        groups.push({
            key: 'trigger',
            path: 'trigger',
            label: entryLabel(doc.trigger),
            fields: flatten(outputs ?? [], 'trigger', 0),
            ...(outputs === undefined ? { open: true } : {}),
        });
    }
    const found = workflowFind(doc, key);
    // The lists on the path, outermost first, with how far down each runs before the step. A
    // branching step's own outputs are not in its branches' scope: its branches run instead of it
    // finishing (a timeout, an error).
    const chain: { steps: readonly WorkflowStep[]; until: number; loop?: WorkflowStep }[] = [];
    if (found?.type === 'step' || found?.type === 'branch') {
        let parent: string | null = found.type === 'branch' ? found.node.key : found.parentKey;
        let index = found.type === 'step' ? found.index : Infinity;
        while (parent !== null) {
            const branch = workflowFind(doc, parent)!;
            const owner = branch.owner!;
            const ownerAt = workflowFind(doc, owner.key)!;
            const loop =
                LOOPS.has(owner.kind) && (branch.node as WorkflowBranch).slot === 'body'
                    ? owner
                    : undefined;
            chain.unshift({
                steps: (branch.node as WorkflowBranch).steps ?? [],
                until: index,
                loop,
            });
            parent = ownerAt.parentKey;
            index = ownerAt.index;
        }
        chain.unshift({ steps: doc.steps ?? [], until: index });
    } else if (found === undefined) {
        chain.push({ steps: doc.steps ?? [], until: Infinity });
    }
    const seen = new Set<string>();
    for (const link of chain) {
        if (link.loop && !seen.has(`loop:${link.loop.key}`)) {
            seen.add(`loop:${link.loop.key}`);
            const prefix = `steps.${link.loop.key}`;
            const fields: WorkflowScopeField[] = [];
            if (link.loop.kind === 'forEach') {
                fields.push({
                    path: `${prefix}.item`,
                    label: labels.item ?? 'Item',
                    type: 'object',
                    depth: 0,
                });
            }
            fields.push({
                path: `${prefix}.index`,
                label: labels.index ?? 'Index',
                type: 'number',
                depth: 0,
            });
            groups.push({ key: link.loop.key, path: prefix, label: entryLabel(link.loop), fields });
        }
        link.steps.slice(0, link.until).forEach((step) => {
            if (seen.has(step.key)) return;
            seen.add(step.key);
            const outputs = outputsOf(step, cat);
            groups.push({
                key: step.key,
                path: `steps.${step.key}`,
                label: entryLabel(step),
                fields: flatten(outputs ?? [], `steps.${step.key}`, 0),
                ...(outputs === undefined ? { open: true } : {}),
            });
        });
    }
    return groups;
}

/** A template's token: `{{ trigger.job.customer }}`, `{{steps.parts.item}}`. */
const TOKEN = /\{\{\s*((?:trigger|steps)(?:\.[^\s{}]+)?)\s*\}\}/g;

/**
 * The references a template field's plain text holds as `{{path}}` tokens, in order: a token
 * names a path as a `$data` reference does (`trigger…` or `steps.<key>…`); anything else between
 * braces is text.
 */
export function workflowTemplateRefs(text: string): string[] {
    return [...text.matchAll(TOKEN)].map((match) => match[1]!);
}

/** A template's text with every token's path given `fn(path)`. */
function remapTokens(text: string, fn: (path: string) => string): string {
    return text.replace(TOKEN, (whole, path: string) => whole.replace(path, fn(path)));
}

/** Every template token in a value's text, at any depth. */
function textRefs(value: unknown): string[] {
    if (typeof value === 'string') return workflowTemplateRefs(value);
    if (isWorkflowData(value)) return [];
    if (Array.isArray(value)) return value.flatMap(textRefs);
    if (value !== null && typeof value === 'object') return Object.values(value).flatMap(textRefs);
    return [];
}

/** Every reference a value holds, at any depth. */
export function workflowDataRefs(value: unknown): string[] {
    if (isWorkflowData(value)) return [value.$data];
    if (Array.isArray(value)) return value.flatMap(workflowDataRefs);
    if (value !== null && typeof value === 'object')
        return Object.values(value).flatMap(workflowDataRefs);
    return [];
}

/**
 * Whether a reference is in a step's scope: it names a field the scope offers (`steps.parts.item`),
 * or a field under one (`steps.parts.item.size`), of a step that runs before the step on its path.
 * It is matched by its path, so a step key with a dot in it is read as written; a reference to a
 * field the step does not output is out of scope, and so is one under a field whose own fields are
 * listed but that names none of them.
 */
export function workflowRefInScope(groups: readonly WorkflowScopeGroup[], path: string): boolean {
    if (workflowRefStep(groups, path)?.open) return true;
    return groups.some((group) =>
        group.fields.some((field) => {
            if (path === field.path) return true;
            if (!path.startsWith(`${field.path}.`)) return false;
            // A field whose own fields are listed is read by them; one with none listed is open.
            return !group.fields.some((other) => other.path.startsWith(`${field.path}.`));
        }),
    );
}

/**
 * The step of the scope a reference names by its head (`trigger`, `steps.<key>`), whether or not
 * the step outputs the field, the longest head first, so a loaded dotted key is read as written.
 */
export function workflowRefStep(
    groups: readonly WorkflowScopeGroup[],
    path: string,
): WorkflowScopeGroup | undefined {
    let best: WorkflowScopeGroup | undefined;
    for (const group of groups) {
        if (path !== group.path && !path.startsWith(`${group.path}.`)) continue;
        if (best === undefined || group.path.length > best.path.length) best = group;
    }
    return best;
}

// ---- Problems ----------------------------------------------------------------------------------

/** One problem of a step or a branch. */
export interface WorkflowProblem {
    /** The step's or the branch's key. */
    key: string;
    /**
     * `unknown`: a kind or a type the builder does not know (`detail` names it); `duplicate`: a
     * key an earlier step holds; `slotMin`: a slot under its fewest (`detail` the slot);
     * `needsMax`: a repeatUntil with no most; `eventGone`: a waitForEvent's type the catalogue
     * does not list; `workflowGone`: a callWorkflow's workflow it does not list; `outOfScope`: a
     * reference to a step that does not run before (`detail` the path); `notOutput`: a reference
     * to a field a step that runs before does not give (`detail` the path); `neverRuns`: a step after
     * an end; `rules`: a branch's rule with a problem; `required`: a required setting with no
     * value (`detail` its key); `caller`: the caller's `validate` (`message`).
     */
    code:
        | 'unknown'
        | 'duplicate'
        | 'slotMin'
        | 'needsMax'
        | 'eventGone'
        | 'workflowGone'
        | 'outOfScope'
        | 'notOutput'
        | 'neverRuns'
        | 'rules'
        | 'required'
        | 'caller';
    detail?: string;
    message?: string;
}

function missing(value: unknown): boolean {
    return (
        value === undefined ||
        value === null ||
        value === '' ||
        (Array.isArray(value) && value.length === 0)
    );
}

/**
 * Every problem of the workflow, in flow order: from the structure (an unknown step, a duplicate
 * key, a slot under its fewest, a step after an end, a reference out of scope, a rule with a
 * problem) and from the catalogue (an event or a workflow that is gone, a required setting, the
 * caller's `validate`). Nothing is changed.
 */
export function workflowProblems<Form>(
    doc: WorkflowDocument,
    catalogue?: WorkflowCatalogue<Form>,
    fields?: readonly RuleField[],
): WorkflowProblem[] {
    const out: WorkflowProblem[] = [];
    const cat = catalogue as WorkflowCatalogue<unknown> | undefined;
    const ruleFields = fields ?? cat?.fields ?? [];
    const seen = new Set<string>();
    const check = (step: WorkflowStep, after: boolean) => {
        if (seen.has(step.key)) out.push({ key: step.key, code: 'duplicate' });
        seen.add(step.key);
        if (after) out.push({ key: step.key, code: 'neverRuns' });
        if (!workflowKnows(step, cat)) {
            out.push({ key: step.key, code: 'unknown', detail: step.type ?? step.kind });
        }
        const settings = step.settings ?? {};
        if (step.kind === 'repeatUntil' && missing(settings.max))
            out.push({ key: step.key, code: 'needsMax' });
        if (
            step.kind === 'waitForEvent' &&
            cat !== undefined &&
            workflowEntry(step, cat) === undefined
        ) {
            out.push({ key: step.key, code: 'eventGone', detail: step.type ?? '' });
        }
        if (
            step.kind === 'callWorkflow' &&
            cat !== undefined &&
            !cat.workflows.some((w) => w.id === settings.workflow)
        ) {
            out.push({
                key: step.key,
                code: 'workflowGone',
                detail: String(settings.workflow ?? ''),
            });
        }
        const scope = workflowScope(doc, step.key, cat);
        // A `$data` value, and a `{{path}}` token in a setting's text (a template field's).
        const refs = [...workflowDataRefs(settings), ...textRefs(settings)];
        for (const branch of step.branches ?? []) refs.push(...workflowDataRefs(branch.when));
        for (const path of refs) {
            if (workflowRefInScope(scope, path)) continue;
            out.push({
                key: step.key,
                code: workflowRefStep(scope, path) === undefined ? 'outOfScope' : 'notOutput',
                detail: path,
            });
        }
        const entry = workflowEntry(step, cat);
        for (const field of entry?.settings ?? []) {
            if (field.required && missing(settings[field.key])) {
                out.push({ key: step.key, code: 'required', detail: field.key });
            }
        }
        for (const message of entry?.validate?.(settings, scope) ?? []) {
            out.push({ key: step.key, code: 'caller', message });
        }
        const counts = new Map<string, number>();
        for (const branch of step.branches ?? [])
            counts.set(branch.slot, (counts.get(branch.slot) ?? 0) + 1);
        for (const slot of workflowSlots(step, cat)) {
            if ((counts.get(slot.slot) ?? 0) < slot.min) {
                out.push({ key: step.key, code: 'slotMin', detail: slot.slot });
            }
        }
        for (const branch of step.branches ?? []) {
            if (seen.has(branch.key)) out.push({ key: branch.key, code: 'duplicate' });
            seen.add(branch.key);
            if (branch.when && ruleProblems(branch.when, ruleFields).length > 0) {
                out.push({ key: branch.key, code: 'rules' });
            }
            list(branch.steps ?? []);
        }
    };
    const list = (steps: readonly WorkflowStep[]) => {
        let ended = false;
        for (const step of steps) {
            check(step, ended);
            if (step.kind === 'end' && !step.disabled) ended = true;
        }
    };
    if (doc.trigger) check(doc.trigger, false);
    list(doc.steps ?? []);
    return out;
}

// ---- History -----------------------------------------------------------------------------------

/** The builder's own undo history (W-14 A). */
export interface WorkflowHistory {
    past: WorkflowDocument[];
    future: WorkflowDocument[];
}

/** The most changes undo goes back. */
export const WORKFLOW_HISTORY_LIMIT = 50;

/** An empty history. */
export function emptyWorkflowHistory(): WorkflowHistory {
    return { past: [], future: [] };
}

/**
 * The history after a change: an undoable change remembers the object before it (at most
 * `limit`) and clears what redo had; a `view` or `collapse` change is skipped.
 */
export function workflowHistoryRecord(
    history: WorkflowHistory,
    before: WorkflowDocument,
    change: WorkflowChange,
    limit = WORKFLOW_HISTORY_LIMIT,
): WorkflowHistory {
    if (!change.undoable) return history;
    return { past: [...history.past, before].slice(-limit), future: [] };
}

/** Carries the current view and shut branches onto an object undo or redo brings back. */
function keepView(doc: WorkflowDocument, current: WorkflowDocument): WorkflowDocument {
    const out = { ...doc };
    if (current.view === undefined) delete out.view;
    else out.view = current.view;
    if (current.collapsed === undefined) delete out.collapsed;
    else out.collapsed = current.collapsed;
    return out;
}

/** Undo: the object before the last undoable change, with the current view; `null` with none. */
export function workflowUndo(
    history: WorkflowHistory,
    current: WorkflowDocument,
): { history: WorkflowHistory; doc: WorkflowDocument; change: WorkflowChange } | null {
    const before = history.past[history.past.length - 1];
    if (before === undefined) return null;
    return {
        history: { past: history.past.slice(0, -1), future: [current, ...history.future] },
        doc: keepView(before, current),
        change: { kind: 'undo', keys: [], undoable: false },
    };
}

/** Redo: the object the last undo took back; `null` with none. */
export function workflowRedo(
    history: WorkflowHistory,
    current: WorkflowDocument,
): { history: WorkflowHistory; doc: WorkflowDocument; change: WorkflowChange } | null {
    const after = history.future[0];
    if (after === undefined) return null;
    return {
        history: { past: [...history.past, current], future: history.future.slice(1) },
        doc: keepView(after, current),
        change: { kind: 'redo', keys: [], undoable: false },
    };
}

// ---- Keyboard ----------------------------------------------------------------------------------

/** How far Alt with an arrow moves a block, and Alt with Shift. */
export const WORKFLOW_NUDGE = Object.freeze({ step: 8, far: 40 });

/**
 * The position Alt with an arrow nudges a block to (W-12 A): 8px, 40px with Shift, ArrowLeft and
 * ArrowRight in the reading direction, clamped to the canvas's start edges; `null` for any other
 * key. The structure never changes.
 */
export function workflowNudge(
    at: WorkflowPoint,
    pressed: string,
    shift: boolean,
    dir: 'ltr' | 'rtl' = 'ltr',
): WorkflowPoint | null {
    const by = shift ? WORKFLOW_NUDGE.far : WORKFLOW_NUDGE.step;
    const flip = dir === 'rtl' ? -1 : 1;
    let { x, y } = at;
    if (pressed === 'ArrowUp') y -= by;
    else if (pressed === 'ArrowDown') y += by;
    else if (pressed === 'ArrowLeft') x -= by * flip;
    else if (pressed === 'ArrowRight') x += by * flip;
    else return null;
    return { x: Math.max(0, x), y: Math.max(0, y) };
}

/** The kind of a run's step status. */
export type WorkflowRunStatus = 'done' | 'running' | 'waiting' | 'failed' | 'skipped';

/** A run read back from the application's own engine, drawn on top and never written. */
export interface WorkflowRun {
    steps: Record<string, { status: WorkflowRunStatus; at?: string; message?: string }>;
    /** The branch each branching step took. */
    branches: Record<string, string>;
}
