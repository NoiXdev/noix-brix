// The workflow builder's catalogue: the caller's triggers, actions, events, kinds, rule fields and
// workflows, declared once in core's terms and handed to either component package (stage 24, W-9
// A). `Form` is the caller's own settings form: a component in Vue, a render function in React.
import type { RuleField } from './ruleBuilder';

/** How a kind with branches is drawn: side by side and joined (`fork`), under it (`body`), aside. */
export type WorkflowLayoutKind = 'fork' | 'body' | 'aside';

/** One branch slot a kind declares: how many branches it takes and what each carries. */
export interface WorkflowSlotSpec {
    /** The slot's name, written on each of its branches (`slot`). */
    slot: string;
    /** The slot's words on its branches ("Passes"); a built-in slot's are the builder's labels. */
    label?: string;
    /** The fewest branches the slot needs; fewer is a problem. */
    min: number;
    /** The most branches the slot takes; none for no limit. */
    max?: number;
    /** The slot's branches stay after every other slot's (the else). */
    last?: boolean;
    /** What each branch carries: a rule group (`when`) or a value (`value`). */
    when?: 'rules' | 'value';
}

/** A setting the builder draws in a step's side panel. */
export interface WorkflowSettingField {
    /** The key in the step's `settings`. */
    key: string;
    /** The field's name. */
    label: string;
    /** The control: a text, a number, a choice, a switch, a duration, a date and time, rules, a
     * reference to an earlier step's output (`data`) or a text that may hold references. */
    type:
        | 'text'
        | 'number'
        | 'choice'
        | 'toggle'
        | 'duration'
        | 'dateTime'
        | 'rules'
        | 'data'
        | 'template';
    /** A missing value is a problem. */
    required?: boolean;
    /** A choice's options. */
    options?: readonly { value: string; label: string }[];
    /** The data type a `data` field takes; every type when not given. */
    accepts?: string;
    /** A line under the field. */
    hint?: string;
}

/** An output a step offers to the steps after it, which a `data` field picks. */
export interface WorkflowDataField {
    /** The key in the reference's path. */
    key: string;
    /** Its name in the picker. */
    label: string;
    /** Its type: `text`, `number`, `money`, `date`, `boolean`, `phone`, `email`, `list`, `object`
     * or the caller's own. */
    type: string;
    /** An object's fields. */
    fields?: readonly WorkflowDataField[];
    /** A list's item, which a loop over it offers as its item. */
    item?: WorkflowDataField;
}

/** One entry of the catalogue: a trigger, an action, an event or a kind of the caller's. */
export interface WorkflowKindEntry<Form = unknown> {
    /** A kind of the caller's own (`kinds`). */
    kind?: string;
    /** A trigger's, an action's or an event's type. */
    type?: string;
    /** Its name in the "Add a step" menu and on the step. */
    label: string;
    /** Its glyph: a component in Vue, a node or component in React. */
    icon?: unknown;
    /** The heading it is listed under. */
    group?: string;
    /** A line under its name in the menu. */
    description?: string;
    /** How its branches are drawn (a kind with `branches`). */
    layout?: WorkflowLayoutKind;
    /** Its branch slots. */
    branches?: readonly WorkflowSlotSpec[];
    /** The settings the builder draws. */
    settings?: readonly WorkflowSettingField[];
    /** The caller's own settings form, given `{ step, update, scope }`. */
    form?: Form;
    /** What the steps after it can pick. */
    outputs?: readonly WorkflowDataField[];
    /** The step's second line, from its settings. */
    summary?(settings: Record<string, unknown>): string;
    /** The step's own problems, as words. */
    validate?(
        settings: Record<string, unknown>,
        scope: readonly WorkflowScopeGroupLike[],
    ): string[];
    /**
     * Whether a step of this entry may go to a place: `true`, `false`, or the reason it may not
     * ("A text cannot be sent inside For each"). A refused place is never offered by the carry.
     */
    accepts?(place: WorkflowPlace): boolean | string;
}

/** A place a step could go: under a branch (`null` for the top list), in a step's slot. */
export interface WorkflowPlace {
    /** The branch's key; `null` for the top list. */
    parentKey: string | null;
    /** The key of the step that holds the branch; `null` for the top list. */
    ownerKey: string | null;
    /** The kind of that step. */
    ownerKind: string | null;
    /** The branch's slot. */
    slot: string | null;
}

/** The part of a scope group a caller's `validate` reads (core's `WorkflowScopeGroup`). */
export interface WorkflowScopeGroupLike {
    key: string;
    label: string;
}

/** A workflow a `callWorkflow` step runs. */
export interface WorkflowReference {
    id: string;
    label: string;
}

/** What a caller hands `defineWorkflowCatalogue`. */
export interface WorkflowCatalogueEntries<Form = unknown> {
    triggers?: readonly WorkflowKindEntry<Form>[];
    actions?: readonly WorkflowKindEntry<Form>[];
    events?: readonly WorkflowKindEntry<Form>[];
    kinds?: readonly WorkflowKindEntry<Form>[];
    /** The fields the rules test. */
    fields?: readonly RuleField[];
    workflows?: readonly WorkflowReference[];
}

/** A checked, frozen catalogue. */
export interface WorkflowCatalogue<Form = unknown> {
    readonly triggers: readonly WorkflowKindEntry<Form>[];
    readonly actions: readonly WorkflowKindEntry<Form>[];
    readonly events: readonly WorkflowKindEntry<Form>[];
    readonly kinds: readonly WorkflowKindEntry<Form>[];
    readonly fields: readonly RuleField[];
    readonly workflows: readonly WorkflowReference[];
}

function unique(list: readonly WorkflowKindEntry[], by: 'type' | 'kind', name: string): void {
    const seen = new Set<string>();
    for (const entry of list) {
        const id = entry[by];
        if (typeof id !== 'string' || id === '') {
            throw new TypeError(`A workflow catalogue's ${name} entry needs a ${by}.`);
        }
        if (seen.has(id)) throw new TypeError(`The workflow catalogue lists ${by} "${id}" twice.`);
        seen.add(id);
    }
}

function slotsOf(entry: WorkflowKindEntry): void {
    const seen = new Set<string>();
    let last = 0;
    for (const slot of entry.branches ?? []) {
        if (seen.has(slot.slot)) {
            throw new TypeError(`The kind "${entry.kind}" declares the slot "${slot.slot}" twice.`);
        }
        seen.add(slot.slot);
        if (slot.last) last += 1;
    }
    if (last > 1) throw new TypeError(`The kind "${entry.kind}" declares more than one last slot.`);
}

/**
 * Checks a catalogue (a type listed once per list, a kind once, a kind's slots once each, one
 * `last` slot at most) and returns it frozen, every list present. Throws a `TypeError` naming the
 * entry that is wrong.
 */
export function defineWorkflowCatalogue<Form = unknown>(
    entries: WorkflowCatalogueEntries<Form>,
): WorkflowCatalogue<Form> {
    const triggers = entries.triggers ?? [];
    const actions = entries.actions ?? [];
    const events = entries.events ?? [];
    const kinds = entries.kinds ?? [];
    unique(triggers, 'type', 'trigger');
    unique(actions, 'type', 'action');
    unique(events, 'type', 'event');
    unique(kinds, 'kind', 'kind');
    for (const kind of kinds) slotsOf(kind);
    return Object.freeze({
        triggers: Object.freeze([...triggers]),
        actions: Object.freeze([...actions]),
        events: Object.freeze([...events]),
        kinds: Object.freeze([...kinds]),
        fields: Object.freeze([...(entries.fields ?? [])]),
        workflows: Object.freeze([...(entries.workflows ?? [])]),
    });
}
