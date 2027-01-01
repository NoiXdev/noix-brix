import { describe, expect, it } from 'vitest';
import {
    WORKFLOW_BUILT_IN_KINDS,
    WORKFLOW_HISTORY_LIMIT,
    applyWorkflowChange,
    emptyWorkflow,
    emptyWorkflowHistory,
    isWorkflowData,
    migrateWorkflow,
    workflowAccepts,
    workflowCanRemoveBranch,
    workflowCarryRows,
    workflowConnectors,
    workflowFind,
    workflowHistoryRecord,
    workflowIsNewer,
    workflowLayout,
    workflowLoadReport,
    workflowNewKey,
    workflowNewStep,
    workflowNudge,
    workflowPositions,
    workflowProblems,
    workflowRedo,
    workflowRefInScope,
    workflowRows,
    workflowScope,
    workflowSlots,
    workflowSlotsWithRoom,
    workflowTemplateRefs,
    workflowUndo,
    type WorkflowDocument,
    type WorkflowEdit,
    type WorkflowStep,
} from './workflow';
import { defineWorkflowCatalogue } from './workflowCatalogue';
import { treeCarryHome, treeCarryKey, treeCarryResolve } from '../trees/treeMove';

const catalogue = defineWorkflowCatalogue({
    triggers: [
        {
            type: 'job.done',
            label: 'A repair job is marked done',
            outputs: [
                {
                    key: 'job',
                    label: 'Repair job',
                    type: 'object',
                    fields: [
                        { key: 'partsOrdered', label: 'Parts ordered', type: 'list' },
                        { key: 'customer', label: 'Customer', type: 'object' },
                    ],
                },
            ],
        },
    ],
    events: [
        {
            type: 'part.delivered',
            label: 'A part is delivered',
            outputs: [{ key: 'delivery', label: 'Delivery', type: 'object' }],
        },
    ],
    actions: [
        { type: 'supplier.remind', label: 'Remind the supplier' },
        {
            type: 'text.send',
            label: 'Send a text',
            validate: (s) => (s.to ? [] : ['Choose who gets the text']),
        },
        { type: 'mail.send', label: 'Send an email' },
    ],
    kinds: [
        {
            kind: 'qualityCheck',
            label: 'Quality check',
            layout: 'fork',
            branches: [
                { slot: 'pass', label: 'Passes', min: 1, max: 1 },
                { slot: 'rework', label: 'Needs work', min: 1, max: 1 },
                { slot: 'scrap', label: 'Scrap', min: 0, max: 1, last: true },
            ],
        },
    ],
    fields: [{ key: 'customer.wantsText', label: 'Wants a text', type: 'boolean' }],
    workflows: [{ id: 'rework', label: 'Rework a bike' }],
});

/** The approved page's sample, in the workshop. */
function sample(): WorkflowDocument {
    return JSON.parse(
        JSON.stringify({
            version: 1,
            trigger: { key: 't', kind: 'trigger', type: 'job.done', settings: {} },
            steps: [
                {
                    key: 'parts',
                    kind: 'forEach',
                    settings: { list: { $data: 'trigger.job.partsOrdered' } },
                    branches: [
                        {
                            key: 'parts-body',
                            slot: 'body',
                            steps: [
                                {
                                    key: 'delivery',
                                    kind: 'waitForEvent',
                                    type: 'part.delivered',
                                    settings: {
                                        part: { $data: 'steps.parts.item' },
                                        timeout: { amount: 3, unit: 'days' },
                                    },
                                    branches: [
                                        {
                                            key: 'late',
                                            slot: 'timeout',
                                            steps: [
                                                {
                                                    key: 'remind',
                                                    kind: 'action',
                                                    type: 'supplier.remind',
                                                    settings: {
                                                        part: { $data: 'steps.parts.item' },
                                                    },
                                                    retry: {
                                                        attempts: 3,
                                                        wait: { amount: 10, unit: 'minutes' },
                                                    },
                                                },
                                            ],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
                {
                    key: 'msg',
                    kind: 'condition',
                    branches: [
                        {
                            key: 'b-text',
                            slot: 'if',
                            when: {
                                key: 'g1',
                                match: 'all',
                                rules: [
                                    {
                                        key: 'r1',
                                        field: 'customer.wantsText',
                                        operator: 'is',
                                        value: true,
                                    },
                                ],
                            },
                            steps: [
                                {
                                    key: 's1',
                                    kind: 'action',
                                    type: 'text.send',
                                    settings: {
                                        to: { $data: 'trigger.job.customer.mobile' },
                                        message: 'pick-up',
                                    },
                                },
                            ],
                        },
                        {
                            key: 'b-else',
                            slot: 'else',
                            steps: [
                                {
                                    key: 's2',
                                    kind: 'action',
                                    type: 'mail.send',
                                    settings: {
                                        to: { $data: 'trigger.job.customer.email' },
                                        message: 'pick-up',
                                    },
                                },
                            ],
                        },
                    ],
                },
                { key: 'end', kind: 'end', settings: { outcome: 'done' } },
            ],
            canvas: {
                positions: {
                    t: { x: 248, y: 0 },
                    parts: { x: 248, y: 104 },
                    delivery: { x: 248, y: 208 },
                    remind: { x: 512, y: 342 },
                    msg: { x: 248, y: 528 },
                    s1: { x: 116, y: 662 },
                    s2: { x: 380, y: 662 },
                    end: { x: 248, y: 788 },
                },
                connectors: { 'remind>join:delivery': { points: [{ x: 628, y: 430 }] } },
            },
            view: { presentation: 'outline', zoom: 1, x: 0, y: 0 },
            collapsed: [],
        }),
    ) as WorkflowDocument;
}

const apply = (doc: WorkflowDocument, edit: Parameters<typeof applyWorkflowChange>[1]) => {
    const result = applyWorkflowChange(doc, edit, catalogue);
    if (result === null) throw new Error('the edit changed nothing');
    return result;
};

describe('loading a workflow', () => {
    it('reads version 1 as it is, the same object, and an old or broken one as version 1', () => {
        const doc = sample();
        expect(migrateWorkflow(doc)).toBe(doc);
        expect(migrateWorkflow(null)).toEqual(emptyWorkflow());
        expect(migrateWorkflow({ steps: [] })).toEqual({ version: 1, trigger: null, steps: [] });
        expect(workflowIsNewer({ ...doc, version: 2 })).toBe(true);
        expect(workflowIsNewer(doc)).toBe(false);
    });

    it('comes back exactly as it went in when only looked at', () => {
        const doc = sample();
        const text = JSON.stringify(doc);
        workflowRows(doc, { adds: true });
        workflowLayout(doc, catalogue);
        workflowConnectors(doc, workflowPositions(doc, catalogue), catalogue);
        workflowProblems(doc, catalogue);
        workflowLoadReport(doc, catalogue);
        workflowScope(doc, 's1', catalogue);
        expect(JSON.stringify(doc)).toBe(text);
    });

    it('reports a step with no position, an unknown step, a stray bend and a twice-held key', () => {
        const doc = sample();
        delete doc.canvas!.positions.s2;
        doc.steps.push({ key: 'calibrate', kind: 'bench.calibrate' });
        doc.steps.push({ key: 'end', kind: 'end' });
        doc.canvas!.connectors!['gone>x'] = { points: [] };
        const report = workflowLoadReport(doc, catalogue);
        expect(report.placed).toEqual(['s2', 'calibrate']);
        expect(report.unknown).toEqual(['calibrate']);
        expect(report.strayConnectors).toEqual(['gone>x']);
        expect(report.duplicateKeys).toEqual(['end']);
    });

    it('places a step with no position beside its predecessor', () => {
        const doc = sample();
        delete doc.canvas!.positions.s2;
        const at = workflowPositions(doc, catalogue);
        const layout = workflowLayout(doc, catalogue).positions;
        // Beside the condition, by the layout's offset from it.
        expect(at.s2).toEqual({
            x: at.msg!.x + layout.s2!.x - layout.msg!.x,
            y: at.msg!.y + layout.s2!.y - layout.msg!.y,
        });
        // The stored ones are the stored objects themselves.
        expect(at.msg).toBe(doc.canvas!.positions.msg);
    });
});

describe('editing a workflow', () => {
    it('keeps every key it does not know, at any depth, and every untouched reference', () => {
        const doc = sample() as WorkflowDocument & { owner?: string };
        doc.owner = 'bench 3';
        (doc.steps[1]!.branches![0]!.steps[0] as WorkflowStep & { colour?: string }).colour =
            'teal';
        const { doc: next, change } = apply(doc, { kind: 'note', key: 's2', note: 'Ask first' });
        expect(change).toEqual({ kind: 'note', keys: ['s2'], undoable: true });
        expect((next as typeof doc).owner).toBe('bench 3');
        expect(next.steps[1]!.branches![0]!.steps[0]).toBe(doc.steps[1]!.branches![0]!.steps[0]);
        expect(next.steps[0]).toBe(doc.steps[0]);
        expect(next.steps[2]).toBe(doc.steps[2]);
        expect(next.steps[1]!.branches![1]!.steps[0]!.note).toBe('Ask first');
        // Every position was stored, so the canvas is the same object.
        expect(next.canvas).toBe(doc.canvas);
        // The input is never changed.
        expect(doc.steps[1]!.branches![1]!.steps[0]!.note).toBeUndefined();
        expect(Object.keys(next)).toEqual(Object.keys(doc));
    });

    it('leaves a placed step placed through every change that does not move it', () => {
        const doc = sample();
        delete doc.canvas!.positions.s2;
        const viewed = apply(doc, {
            kind: 'view',
            view: { presentation: 'canvas', zoom: 1, x: 0, y: 0 },
        });
        expect(viewed.change.undoable).toBe(false);
        expect(viewed.doc.canvas).toBe(doc.canvas);
        const toggled = apply(doc, { kind: 'toggle', key: 's1' });
        expect(toggled.doc.canvas).toBe(doc.canvas);
        expect(toggled.doc.steps[1]!.branches![0]!.steps[0]!.disabled).toBe(true);
        const again = apply(toggled.doc, { kind: 'toggle', key: 's1' });
        expect('disabled' in again.doc.steps[1]!.branches![0]!.steps[0]!).toBe(false);
        for (const edit of [
            { kind: 'settings', key: 's1', settings: { message: 'Ready' } },
            { kind: 'note', key: 's1', note: 'Ask about the brakes' },
            { kind: 'step', key: 's1', patch: { onError: 'continue' } },
            { kind: 'rules', key: 'b-text', when: { key: 'g1', match: 'any', rules: [] } },
            { kind: 'addBranch', key: 'msg', slot: 'elseIf' },
        ] as const) {
            expect(apply(doc, edit as WorkflowEdit).doc.canvas, edit.kind).toBe(doc.canvas);
        }
    });

    it('writes only the positions a place, a move or a remove touches', () => {
        const doc = sample();
        delete doc.canvas!.positions.s2;
        delete doc.canvas!.positions.s1;
        const stored = doc.canvas!.positions;
        const placed = apply(doc, { kind: 'place', key: 'msg', x: 40, y: 400 });
        expect(placed.doc.canvas!.positions).toEqual({ ...stored, msg: { x: 40, y: 400 } });
        const moved = apply(doc, { kind: 'move', key: 'msg', parentKey: null, index: 0 });
        // The moved step and every step under it are written, and nothing else.
        const keys = Object.keys(moved.doc.canvas!.positions).sort();
        expect(keys).toEqual([...Object.keys(stored), 's1', 's2'].sort());
        const removed = apply(doc, { kind: 'remove', key: 'parts' });
        expect(Object.keys(removed.doc.canvas!.positions)).not.toContain('parts');
        expect(Object.keys(removed.doc.canvas!.positions)).not.toContain('s2');
    });

    it('adds a step and makes room under it in its column, as one change', () => {
        const doc = sample();
        const step = workflowNewStep(doc, 'wait');
        expect(step).toEqual({
            key: 'wait',
            kind: 'wait',
            settings: { for: { amount: 1, unit: 'days' } },
        });
        const { doc: next, change } = apply(doc, { kind: 'add', step, parentKey: null, index: 1 });
        expect(next.steps.map((s) => s.key)).toEqual(['parts', 'wait', 'msg', 'end']);
        expect(change.kind).toBe('add');
        expect(change.keys[0]).toBe('wait');
        const at = next.canvas!.positions;
        expect(at.wait).toBeDefined();
        // The condition and the end below it moved down by one block; the branches beside the
        // column did too, because they overlap it.
        expect(at.msg!.y).toBe(528 + 104);
        expect(at.end!.y).toBe(788 + 104);
        expect(change.keys).toContain('msg');
        // What is above it stays.
        expect(at.parts).toBe(doc.canvas!.positions.parts);
    });

    it('adds a branch in its slot, before a last slot, and refuses a full slot', () => {
        const doc = sample();
        const { doc: next } = apply(doc, { kind: 'addBranch', key: 'msg', slot: 'elseIf' });
        expect(next.steps[1]!.branches!.map((b) => b.slot)).toEqual(['if', 'elseIf', 'else']);
        expect(next.steps[1]!.branches![1]!.when).toEqual({
            key: 'msg-elseIf-g',
            match: 'all',
            rules: [],
        });
        expect(
            applyWorkflowChange(doc, { kind: 'addBranch', key: 'msg', slot: 'else' }, catalogue),
        ).toBeNull();
        expect(workflowSlotsWithRoom(doc.steps[1]!, catalogue).map((s) => s.slot)).toEqual([
            'elseIf',
        ]);
    });

    it('removes a step with everything under it, and their positions', () => {
        const { doc, change } = apply(sample(), { kind: 'remove', key: 'parts' });
        expect(doc.steps.map((s) => s.key)).toEqual(['msg', 'end']);
        expect(change.keys.sort()).toEqual(['delivery', 'late', 'parts', 'parts-body', 'remind']);
        expect(doc.canvas!.positions.remind).toBeUndefined();
        // The bend whose connector is gone is kept, and reported as stray.
        expect(doc.canvas!.connectors!['remind>join:delivery']).toBeDefined();
        expect(workflowLoadReport(doc, catalogue).strayConnectors).toEqual([
            'remind>join:delivery',
        ]);
    });

    it('moves a step into a branch, and its position goes with it', () => {
        const doc = sample();
        const { doc: next, change } = apply(doc, {
            kind: 'move',
            key: 'end',
            parentKey: 'b-else',
            index: 1,
        });
        expect(change).toEqual({ kind: 'move', keys: ['end'], undoable: true });
        expect(next.steps.map((s) => s.key)).toEqual(['parts', 'msg']);
        expect(next.steps[1]!.branches![1]!.steps.map((s) => s.key)).toEqual(['s2', 'end']);
        // Placed under its new predecessor.
        expect(next.canvas!.positions.end!.x).toBe(380);
        expect(next.canvas!.positions.end!.y).toBeGreaterThan(662);
        // A move into a step, into its own branch, or to where it is changes nothing.
        expect(
            applyWorkflowChange(
                doc,
                { kind: 'move', key: 'msg', parentKey: 'b-text', index: 0 },
                catalogue,
            ),
        ).toBeNull();
        expect(
            applyWorkflowChange(
                doc,
                { kind: 'move', key: 'end', parentKey: 'msg', index: 0 },
                catalogue,
            ),
        ).toBeNull();
        expect(
            applyWorkflowChange(
                doc,
                { kind: 'move', key: 'end', parentKey: null, index: 2 },
                catalogue,
            ),
        ).toBeNull();
    });

    it('duplicates a step with new keys after it', () => {
        const { doc, change } = apply(sample(), { kind: 'duplicate', key: 'msg' });
        expect(change.kind).toBe('duplicate');
        expect(doc.steps.map((s) => s.key)).toEqual(['parts', 'msg', 'msg-copy', 'end']);
        expect(doc.steps[2]!.branches!.map((b) => b.key)).toEqual(['b-text-copy', 'b-else-copy']);
        expect(doc.steps[2]!.branches![0]!.steps[0]!.key).toBe('s1-copy');
    });

    it('points the references inside a copy at the copy, and keys its rule groups anew', () => {
        const { doc } = apply(sample(), { kind: 'duplicate', key: 'parts' });
        const copy = doc.steps[1]!;
        expect(copy.key).toBe('parts-copy');
        const inner = copy.branches![0]!.steps[0]!;
        // A reference to the loop's own item follows the copy; one to the trigger stays.
        expect(inner.settings!.part).toEqual({ $data: 'steps.parts-copy.item' });
        expect(copy.settings!.list).toEqual({ $data: 'trigger.job.partsOrdered' });
        expect(workflowProblems(doc, catalogue).filter((p) => p.code === 'outOfScope')).toEqual([]);
        const msg = apply(sample(), { kind: 'duplicate', key: 'msg' }).doc.steps[2]!;
        expect(msg.branches![0]!.when!.key).toBe('b-text-copy-g');
        // A rule group a setting holds is keyed anew too, its nested groups with it.
        const withRules = sample();
        withRules.steps[2]!.settings = {
            only: {
                key: 'g1',
                match: 'all',
                rules: [{ key: 'g2', match: 'any', rules: [] }],
            },
        };
        const copied = apply(withRules, { kind: 'duplicate', key: withRules.steps[2]!.key }).doc
            .steps[3]!;
        expect(copied.settings!.only).toMatchObject({
            key: `${copied.key}-only-g`,
            rules: [{ key: `${copied.key}-only-g-1` }],
        });
        expect(withRules.steps[2]!.settings!.only).toMatchObject({ key: 'g1' });
    });

    it('refuses to remove a branch its slot needs, and offers the others', () => {
        const doc = sample();
        expect(workflowCanRemoveBranch(doc, 'b-text', catalogue)).toBe(false);
        expect(workflowCanRemoveBranch(doc, 'parts-body', catalogue)).toBe(false);
        expect(workflowCanRemoveBranch(doc, 'b-else', catalogue)).toBe(true);
        expect(applyWorkflowChange(doc, { kind: 'remove', key: 'b-text' }, catalogue)).toBeNull();
        expect(apply(doc, { kind: 'remove', key: 'b-else' }).change.keys).toEqual(['b-else', 's2']);
    });

    it('drops the position of the trigger it replaces', () => {
        const step: WorkflowStep = { key: 'booked', kind: 'trigger', type: 'job.done' };
        const { doc, change } = apply(sample(), { kind: 'trigger', step });
        expect(doc.canvas!.positions.t).toBeUndefined();
        expect(doc.canvas!.positions.booked).toBeDefined();
        expect(change.keys).toEqual(['booked', 't']);
    });

    it('writes settings, rules, a case value, retries and an error branch', () => {
        let doc = sample();
        doc = apply(doc, { kind: 'settings', key: 's1', settings: { message: 'reminder' } }).doc;
        expect(workflowFind(doc, 's1')!.node).toMatchObject({ settings: { message: 'reminder' } });
        const when = { key: 'g1', match: 'any' as const, rules: [] };
        const rules = apply(doc, { kind: 'rules', key: 'b-text', when });
        expect(rules.change.kind).toBe('rules');
        expect(rules.doc.steps[1]!.branches![0]!.when).toBe(when);
        const branched = apply(doc, { kind: 'step', key: 's2', patch: { onError: 'branch' } });
        expect(branched.change.kind).toBe('settings');
        const s2 = workflowFind(branched.doc, 's2')!.node as WorkflowStep;
        expect(s2.branches).toEqual([{ key: 's2-error', slot: 'error', steps: [] }]);
        expect(workflowSlots(s2, catalogue).map((s) => s.slot)).toEqual(['error']);
        const back = apply(branched.doc, {
            kind: 'step',
            key: 's2',
            patch: { onError: undefined },
        });
        expect(workflowFind(back.doc, 's2')!.node).not.toHaveProperty('branches');
    });

    it('places a block and bends a connector, and tidy lays everything out again', () => {
        const doc = sample();
        const placed = apply(doc, { kind: 'place', key: 'end', x: 300.4, y: -5 });
        expect(placed.doc.canvas!.positions.end).toEqual({ x: 300, y: 0 });
        expect(placed.change).toEqual({ kind: 'place', keys: ['end'], undoable: true });
        const bent = apply(doc, { kind: 'bend', id: 'msg>end', points: [{ x: 10, y: 20 }] });
        expect(bent.doc.canvas!.connectors!['msg>end']).toEqual({ points: [{ x: 10, y: 20 }] });
        const straight = apply(bent.doc, { kind: 'bend', id: 'msg>end', points: null });
        expect(straight.doc.canvas!.connectors!['msg>end']).toBeUndefined();
        const tidy = apply(doc, { kind: 'tidy' });
        expect(tidy.change.kind).toBe('tidy');
        expect(tidy.doc.canvas!.positions).toEqual(workflowLayout(doc, catalogue).positions);
        // The hand bend is kept unless asked.
        expect(tidy.doc.canvas!.connectors).toEqual(doc.canvas!.connectors);
    });

    it('writes the view and the shut branches only, and undo skips them', () => {
        const doc = sample();
        const shut = apply(doc, { kind: 'collapse', collapsed: ['msg'] });
        expect(shut.change).toEqual({ kind: 'collapse', keys: ['msg'], undoable: false });
        expect(shut.doc.steps).toBe(doc.steps);
        expect(shut.doc.canvas).toBe(doc.canvas);
    });
});

describe('the history', () => {
    it('undoes and redoes undoable changes only, keeping the current view, at most 50', () => {
        let history = emptyWorkflowHistory();
        const first = sample();
        const added = apply(first, { kind: 'toggle', key: 's1' });
        history = workflowHistoryRecord(history, first, added.change);
        const viewed = apply(added.doc, {
            kind: 'view',
            view: { presentation: 'canvas', zoom: 1.25, x: 0, y: 0 },
        });
        history = workflowHistoryRecord(history, added.doc, viewed.change);
        expect(history.past).toHaveLength(1);
        const undone = workflowUndo(history, viewed.doc)!;
        expect(undone.change).toEqual({ kind: 'undo', keys: [], undoable: false });
        expect(undone.doc.steps).toBe(first.steps);
        expect(undone.doc.view).toEqual({ presentation: 'canvas', zoom: 1.25, x: 0, y: 0 });
        const redone = workflowRedo(undone.history, undone.doc)!;
        expect(redone.doc.steps).toBe(added.doc.steps);
        expect(workflowUndo(emptyWorkflowHistory(), first)).toBeNull();
        let long = emptyWorkflowHistory();
        for (let n = 0; n < 60; n += 1) long = workflowHistoryRecord(long, first, added.change);
        expect(long.past).toHaveLength(WORKFLOW_HISTORY_LIMIT);
    });
});

describe('the outline and the carry', () => {
    it('flattens the object to rows in flow order, an "Add a step" row closing every list', () => {
        const rows = workflowRows(sample(), { adds: true });
        expect(rows.map((r) => `${r.parentKey ?? '-'}/${r.key}`)).toEqual([
            '-/t',
            '-/parts',
            'parts/parts-body',
            'parts-body/delivery',
            'delivery/late',
            'late/remind',
            'late/add:late',
            'parts-body/add:parts-body',
            '-/msg',
            'msg/b-text',
            'b-text/s1',
            'b-text/add:b-text',
            'msg/b-else',
            'b-else/s2',
            'b-else/add:b-else',
            '-/end',
            '-/add:',
        ]);
        const empty = workflowRows(emptyWorkflow(), { adds: true });
        expect(empty.map((r) => r.key)).toEqual(['trigger', 'add:']);
    });

    it('draws a twice-held key twice, the second as a duplicate', () => {
        const doc = sample();
        doc.steps.push({ key: 'end', kind: 'end' });
        const rows = workflowRows(doc);
        expect(rows.filter((r) => r.duplicate).map((r) => r.key)).toEqual(['end#2']);
    });

    it('carries a step only into the top list or a branch, never into a step', () => {
        const doc = sample();
        const rows = workflowCarryRows(workflowRows(doc, { adds: true }));
        expect(rows.some((r) => r.type === 'trigger' || r.type === 'add')).toBe(false);
        const accepts = (parentKey: string | null) =>
            workflowAccepts(doc, parentKey, 'end') === true;
        const open = rows.map((r) => r.key);
        let place = treeCarryHome(rows, 'end');
        const seen: (string | null)[] = [];
        for (let n = 0; n < 12; n += 1) {
            place = treeCarryKey(rows, open, 'end', place, 'ArrowUp', 'ltr', accepts)!.place;
            seen.push(treeCarryResolve(rows, 'end', place).parentKey);
        }
        expect(
            seen.every(
                (key) => key === null || ['b-else', 'b-text', 'parts-body', 'late'].includes(key),
            ),
        ).toBe(true);
        expect(seen).toContain('b-else');
        expect(workflowAccepts(doc, 'msg', 'end')).toBe(false);
        expect(workflowAccepts(doc, 'b-text', 'end', { accepts: () => 'Not here' })).toBe(
            'Not here',
        );
    });

    it('lands a carried step where the carry said, in the top list and in a branch', () => {
        const doc = sample();
        const rows = workflowCarryRows(workflowRows(doc, { adds: true }));
        const open = rows.map((r) => r.key);
        const accepts = (parentKey: string | null) =>
            workflowAccepts(doc, parentKey, 'end') === true;
        // One place up from its home: into the else branch, after its step.
        const up = treeCarryKey(
            rows,
            open,
            'end',
            treeCarryHome(rows, 'end'),
            'ArrowUp',
            'ltr',
            accepts,
        )!;
        const into = treeCarryResolve(rows, 'end', up.place);
        const moved = apply(doc, { kind: 'move', key: 'end', ...into });
        const found = workflowFind(moved.doc, 'end')!;
        expect([found.parentKey, found.index]).toEqual([into.parentKey, into.index]);
        // Home is the top of the list: before the loop.
        const home = treeCarryKey(rows, open, 'end', up.place, 'Home', 'ltr', accepts)!;
        const top = treeCarryResolve(rows, 'end', home.place);
        expect(top).toEqual({ parentKey: null, index: 0 });
        const first = apply(doc, { kind: 'move', key: 'end', ...top });
        expect(first.doc.steps.map((s) => s.key)).toEqual(['end', 'parts', 'msg']);
    });

    it("asks the step's own entry where it may go", () => {
        const strict = defineWorkflowCatalogue({
            actions: [
                {
                    type: 'text.send',
                    label: 'Send a text',
                    accepts: (place) =>
                        place.ownerKind === 'forEach'
                            ? 'A text cannot be sent inside For each'
                            : true,
                },
            ],
        });
        const doc = sample();
        expect(workflowAccepts(doc, 'parts-body', 's1', { catalogue: strict })).toBe(
            'A text cannot be sent inside For each',
        );
        expect(workflowAccepts(doc, null, 's1', { catalogue: strict })).toBe(true);
    });

    it('moves a branch only among its own slot, so the else stays last', () => {
        let doc = sample();
        doc = apply(doc, { kind: 'addBranch', key: 'msg', slot: 'elseIf' }).doc;
        doc = apply(doc, { kind: 'addBranch', key: 'msg', slot: 'elseIf' }).doc;
        const slots = () => doc.steps[1]!.branches!.map((b) => b.key);
        expect(slots()).toEqual(['b-text', 'msg-elseIf', 'msg-elseIf-2', 'b-else']);
        doc = apply(doc, { kind: 'moveBranch', key: 'msg-elseIf', index: 3 }).doc;
        expect(slots()).toEqual(['b-text', 'msg-elseIf-2', 'msg-elseIf', 'b-else']);
        expect(
            applyWorkflowChange(doc, { kind: 'moveBranch', key: 'b-else', index: 0 }, catalogue),
        ).toBeNull();
    });
});

describe('the layout and the connectors', () => {
    it('lays a list out as a column, a fork side by side and an aside to the inline end', () => {
        const { positions } = workflowLayout(sample(), catalogue);
        expect(positions.t!.x).toBe(positions.parts!.x);
        expect(positions.delivery!.y).toBe(positions.parts!.y + 104);
        // The timeout leaves to the inline end of its wait.
        expect(positions.remind!.x).toBeGreaterThan(positions.delivery!.x);
        expect(positions.remind!.y).toBe(positions.delivery!.y + 134);
        // The branches stand side by side, centred under the condition.
        expect(positions.s1!.y).toBe(positions.s2!.y);
        expect(positions.s1!.x + positions.s2!.x).toBe(2 * positions.msg!.x);
        expect(positions.end!.y).toBeGreaterThan(positions.s1!.y);
        expect(Math.min(...Object.values(positions).map((p) => p.x))).toBe(0);
    });

    it('joins every branch again, with a "+" place at each connector, and keeps a hand bend', () => {
        const doc = sample();
        const lines = workflowConnectors(doc, workflowPositions(doc, catalogue), catalogue);
        const ids = lines.map((c) => c.id);
        expect(ids).toEqual(
            [
                't>parts',
                'parts>parts-body',
                'parts>late',
                'remind>join:delivery',
                'delivery>join:parts',
                'parts>msg',
                'msg>b-text',
                's1>join:msg',
                'msg>b-else',
                's2>join:msg',
                'msg>end',
            ].map((id) => (id === 'parts>late' ? 'delivery>late' : id)),
        );
        const bent = lines.find((c) => c.id === 'remind>join:delivery')!;
        expect(bent.bent).toBe(true);
        expect(bent.points[1]).toEqual({ x: 628, y: 430 });
        expect(lines.find((c) => c.id === 'parts>msg')!.insert).toEqual({
            parentKey: null,
            index: 1,
        });
        expect(lines.find((c) => c.id === 's1>join:msg')!.insert).toEqual({
            parentKey: 'b-text',
            index: 1,
        });
    });
});

describe('the scope and the problems', () => {
    it("offers the trigger, a loop's item inside its body and the steps before on the path", () => {
        const doc = sample();
        const inLoop = workflowScope(doc, 'remind', catalogue);
        expect(inLoop.map((g) => g.key)).toEqual(['trigger', 'parts']);
        expect(inLoop[1]!.fields.map((f) => f.path)).toEqual([
            'steps.parts.item',
            'steps.parts.index',
        ]);
        expect(inLoop[0]!.fields.map((f) => f.path)).toEqual([
            'trigger.job',
            'trigger.job.partsOrdered',
            'trigger.job.customer',
        ]);
        // After the loop its item is gone, and the loop's group has no fields, so a reference to
        // its item reads as a field it does not give; a branch never sees its sibling's steps.
        const after = workflowScope(doc, 's2', catalogue);
        expect(after.map((g) => g.key)).toEqual(['trigger', 'parts']);
        expect(after[1]).toEqual({
            key: 'parts',
            path: 'steps.parts',
            label: 'forEach',
            fields: [],
        });
        expect(isWorkflowData({ $data: 'trigger.job' })).toBe(true);
        expect(isWorkflowData({ $data: 3 })).toBe(false);
    });

    it('reads a reference by its path, a dotted step key and a field it does not output included', () => {
        const doc = sample();
        const scope = workflowScope(doc, 's1', catalogue);
        expect(workflowRefInScope(scope, 'trigger.job.customer.mobile')).toBe(true);
        expect(workflowRefInScope(scope, 'trigger.job.frame')).toBe(false);
        const dotted = defineWorkflowCatalogue({
            triggers: [{ type: 'job.done', label: 'Done' }],
            actions: [
                {
                    type: 'parts.check',
                    label: 'Check the parts',
                    outputs: [{ key: 'count', label: 'Count', type: 'number' }],
                },
                { type: 'mail.send', label: 'Send an email' },
            ],
        });
        const loaded: WorkflowDocument = {
            version: 1,
            trigger: { key: 't', kind: 'trigger', type: 'job.done' },
            steps: [
                { key: 'parts.check', kind: 'action', type: 'parts.check' },
                {
                    key: 'mail',
                    kind: 'action',
                    type: 'mail.send',
                    settings: { n: { $data: 'steps.parts.check.count' } },
                },
            ],
        };
        expect(workflowProblems(loaded, dotted)).toEqual([]);
    });

    it('reads every field of a step whose outputs are not known as in scope', () => {
        const doc = sample();
        doc.steps.splice(1, 0, { key: 'rem', kind: 'action', type: 'supplier.remind' });
        // Before the end, so the steps run.
        doc.steps.splice(-1, 0, {
            key: 'mail',
            kind: 'action',
            type: 'mail.send',
            settings: {
                // An entry that lists no outputs, and a trigger with no catalogue below.
                note: { $data: 'steps.rem.answer.text' },
                job: { $data: 'trigger.job.frame' },
            },
        });
        const scope = workflowScope(doc, 'mail', catalogue);
        expect(scope.find((g) => g.key === 'rem')).toMatchObject({ open: true, fields: [] });
        expect(scope.find((g) => g.key === 'parts')).toEqual({
            key: 'parts',
            path: 'steps.parts',
            label: 'forEach',
            fields: [],
        });
        expect(workflowProblems(doc, catalogue).map((p) => `${p.code}:${p.detail}`)).toEqual([
            'notOutput:trigger.job.frame',
        ]);
        // With no catalogue nothing's outputs are known, and a loop's item is still its body's:
        // after the loop it is a field the loop does not give.
        doc.steps.splice(-1, 0, {
            key: 'after',
            kind: 'action',
            type: 'mail.send',
            settings: { part: { $data: 'steps.parts.item' } },
        });
        expect(
            workflowProblems(doc)
                .filter((p) => p.code === 'outOfScope' || p.code === 'notOutput')
                .map((p) => `${p.key}:${p.code}:${p.detail}`),
        ).toEqual(['after:notOutput:steps.parts.item']);
    });

    it('names a field a step that runs before does not give apart from a step that does not', () => {
        const doc = sample();
        doc.steps.splice(-1, 0, {
            key: 'mail',
            kind: 'action',
            type: 'mail.send',
            settings: {
                a: { $data: 'trigger.job.frame' },
                b: { $data: 'steps.gone.value' },
                c: { $data: 'steps.parts.item' },
            },
        });
        expect(
            workflowProblems(doc, catalogue)
                .filter((p) => p.key === 'mail')
                .map((p) => `${p.code}:${p.detail}`),
        ).toEqual([
            'notOutput:trigger.job.frame',
            'outOfScope:steps.gone.value',
            // The loop runs before, and gives nothing after its body.
            'notOutput:steps.parts.item',
        ]);
    });

    it("reads a template's tokens as references, and points a copy's at the copy", () => {
        expect(
            workflowTemplateRefs('Hi {{ trigger.job.customer }}, {{steps.parts.item}} {{x}} {y}'),
        ).toEqual(['trigger.job.customer', 'steps.parts.item']);
        const doc = sample();
        doc.steps.splice(-1, 0, {
            key: 'mail',
            kind: 'action',
            type: 'mail.send',
            settings: { body: 'Your {{steps.parts.item}} for {{trigger.job.customer}}' },
        });
        expect(
            workflowProblems(doc, catalogue)
                .filter((p) => p.key === 'mail')
                .map((p) => `${p.code}:${p.detail}`),
        ).toEqual(['notOutput:steps.parts.item']);
        const copy = applyWorkflowChange(
            {
                ...sample(),
                steps: [{ ...sample().steps[0]!, settings: { note: '{{steps.parts.index}}' } }],
            },
            { kind: 'duplicate', key: 'parts' },
            catalogue,
        )!.doc.steps[1]!;
        expect(copy.settings!.note).toBe('{{steps.parts-copy.index}}');
    });

    it('makes new keys without dots, and never `trigger`', () => {
        const doc = sample();
        expect(workflowNewKey(doc, 'Prüfung.Rad')).toBe('Prüfung-Rad');
        expect(workflowNewKey(doc, '車輪')).toBe('車輪');
        // A combining mark stays on its letter rather than splitting the key.
        expect(workflowNewKey(doc, 'Cafe\u0301 bench')).toBe('Cafe\u0301-bench');
        expect(workflowNewKey(doc, 'हिंदी')).toBe('हिंदी');
        expect(workflowNewKey(doc, 'parts.check')).toBe('parts-check');
        expect(workflowNewStep(doc, 'action', 'text.send', catalogue).key).toBe('text-send');
        expect(workflowNewKey(emptyWorkflow(), 'trigger')).toBe('trigger-2');
        expect(workflowNewStep(emptyWorkflow(), 'trigger').key).toBe('trigger-2');
    });

    it('finds the sample clean, and every kind of problem when it is broken', () => {
        const doc = sample();
        expect(workflowProblems(doc, catalogue)).toEqual([]);
        // A reference to a sibling branch's step, a text with nobody to send it to, an unknown
        // step, a step after the end, a switch with no case, a repeat with no most and a gone
        // workflow.
        doc.steps[1]!.branches![1]!.steps[0]!.settings = { to: { $data: 'steps.s1.sent' } };
        doc.steps[1]!.branches![0]!.steps[0]!.settings = {};
        doc.steps.push(
            { key: 'calibrate', kind: 'bench.calibrate' },
            { key: 'sw', kind: 'switch', branches: [] },
            {
                key: 'rep',
                kind: 'repeatUntil',
                settings: {},
                branches: [{ key: 'rb', slot: 'body', steps: [] }],
            },
            { key: 'sub', kind: 'callWorkflow', settings: { workflow: 'gone' } },
        );
        const problems = workflowProblems(doc, catalogue).map((p) => `${p.key}:${p.code}`);
        expect(problems).toEqual([
            's1:caller',
            's2:outOfScope',
            'calibrate:neverRuns',
            'calibrate:unknown',
            'sw:neverRuns',
            'sw:slotMin',
            'rep:neverRuns',
            'rep:needsMax',
            'sub:neverRuns',
            'sub:workflowGone',
        ]);
    });

    it('counts a rule with no value on its branch, and a caller kind under its fewest', () => {
        const doc = sample();
        doc.steps[1]!.branches![0]!.when!.rules.push({
            key: 'r2',
            field: 'customer.wantsText',
            operator: 'is',
        });
        doc.steps.splice(2, 0, workflowNewStep(doc, 'qualityCheck', undefined, catalogue));
        expect(doc.steps[2]!.branches!.map((b) => b.slot)).toEqual(['pass', 'rework']);
        doc.steps[2]!.branches!.pop();
        expect(
            workflowProblems(doc, catalogue).map((p) => `${p.key}:${p.code}:${p.detail ?? ''}`),
        ).toEqual(['b-text:rules:', 'qualityCheck:slotMin:rework']);
    });
});

describe('new steps, the nudge and the catalogue', () => {
    it('gives each built-in kind the branches its slots need', () => {
        const doc = emptyWorkflow();
        const slots = Object.fromEntries(
            WORKFLOW_BUILT_IN_KINDS.map((kind) => [
                kind,
                (workflowNewStep(doc, kind).branches ?? []).map((b) => b.slot).join(' '),
            ]),
        );
        expect(slots).toEqual({
            condition: 'if else',
            switch: 'case',
            forEach: 'body',
            repeatUntil: 'body',
            repeatTimes: 'body',
            wait: '',
            waitUntil: '',
            waitForEvent: '',
            parallel: 'lane lane',
            try: 'try error',
            callWorkflow: '',
            end: '',
        });
    });

    it('nudges a block by 8px, 40px with Shift, in the reading direction, never past the start', () => {
        expect(workflowNudge({ x: 20, y: 20 }, 'ArrowRight', false)).toEqual({ x: 28, y: 20 });
        expect(workflowNudge({ x: 20, y: 20 }, 'ArrowRight', true, 'rtl')).toEqual({ x: 0, y: 20 });
        expect(workflowNudge({ x: 20, y: 20 }, 'ArrowUp', true)).toEqual({ x: 20, y: 0 });
        expect(workflowNudge({ x: 20, y: 20 }, 'Home', false)).toBeNull();
    });

    it('checks the catalogue and returns it frozen', () => {
        expect(Object.isFrozen(catalogue)).toBe(true);
        expect(catalogue.events).toHaveLength(1);
        expect(() =>
            defineWorkflowCatalogue({
                actions: [
                    { type: 'a', label: 'A' },
                    { type: 'a', label: 'B' },
                ],
            }),
        ).toThrow(/twice/);
        expect(() =>
            defineWorkflowCatalogue({
                kinds: [
                    {
                        kind: 'k',
                        label: 'K',
                        branches: [
                            { slot: 'a', min: 0, last: true },
                            { slot: 'b', min: 0, last: true },
                        ],
                    },
                ],
            }),
        ).toThrow(/last slot/);
        expect(defineWorkflowCatalogue({}).workflows).toEqual([]);
    });
});
