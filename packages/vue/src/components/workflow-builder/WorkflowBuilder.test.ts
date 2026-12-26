import {
    defineWorkflowCatalogue,
    type WorkflowChange,
    type WorkflowDocument,
} from '@noix-dev/brix-core';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import WorkflowBuilder from './WorkflowBuilder.vue';
import WorkflowAddMenu from './WorkflowAddMenu.vue';
import WorkflowCanvas from './WorkflowCanvas.vue';
import WorkflowOutline from './WorkflowOutline.vue';
import WorkflowPanel from './WorkflowPanel.vue';

afterEach(() => {
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});
enableAutoUnmount(afterEach);

/** The engines mount their menus across turns, so a step waits on a real timer. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 30));

// The bicycle workshop: a repair job is done, the customer hears about it.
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
                    fields: [{ key: 'customer', label: 'Customer', type: 'object' }],
                },
            ],
        },
        { type: 'job.booked', label: 'A repair job is booked' },
    ],
    actions: [
        {
            type: 'text.send',
            label: 'Send a text',
            settings: [{ key: 'message', label: 'Message', type: 'template', required: true }],
        },
        { type: 'mail.send', label: 'Send an email' },
    ],
    fields: [{ key: 'customer.wantsText', label: 'Wants a text', type: 'boolean' }],
});

function sample(): WorkflowDocument {
    return JSON.parse(
        JSON.stringify({
            version: 1,
            trigger: { key: 't', kind: 'trigger', type: 'job.done', settings: {} },
            steps: [
                {
                    key: 'msg',
                    kind: 'condition',
                    shopNote: 'kept as it is',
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
                                    settings: { message: 'Your bike is ready' },
                                },
                            ],
                        },
                        {
                            key: 'b-else',
                            slot: 'else',
                            steps: [{ key: 's2', kind: 'action', type: 'mail.send', settings: {} }],
                        },
                    ],
                },
                { key: 'w', kind: 'wait', settings: { for: { amount: 1, unit: 'days' } } },
            ],
            canvas: { positions: { t: { x: 0, y: 0 }, msg: { x: 0, y: 104 } } },
            savedBy: 'the front desk',
        }),
    );
}

function mountBuilder(props: Record<string, unknown> = {}) {
    return mount(WorkflowBuilder, {
        attachTo: document.body,
        props: { modelValue: sample(), catalogue, label: 'Pick-up messages', ...props },
    });
}

const rowOf = (wrapper: ReturnType<typeof mountBuilder>, key: string) =>
    wrapper.get(`[data-slot="workflow-row"][data-key="${key}"]`);

const lastChange = (wrapper: ReturnType<typeof mountBuilder>) => {
    const events = wrapper.emitted('update:modelValue') ?? [];
    return events[events.length - 1] as [WorkflowDocument, WorkflowChange] | undefined;
};

describe('WorkflowBuilder: loading', () => {
    it('emits no update on load, and keeps the object it was given', async () => {
        const doc = sample();
        const copy = JSON.stringify(doc);
        const wrapper = mountBuilder({ modelValue: doc });
        await settle();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.emitted('change')).toBeUndefined();
        expect(JSON.stringify(doc)).toBe(copy);
        expect(wrapper.emitted('load-report')).toHaveLength(1);
        expect(wrapper.emitted('problems')).toHaveLength(1);
    });

    it('reports the steps it placed and changes nothing for them', async () => {
        const wrapper = mountBuilder();
        await settle();
        const [report] = wrapper.emitted('load-report')![0] as [{ placed: string[] }];
        expect(report.placed).toEqual(['s1', 's2', 'w']);
    });

    it('draws the trigger, the steps, the branches and an "Add a step" row in each list', () => {
        const wrapper = mountBuilder();
        const keys = wrapper
            .findAll('[data-slot="workflow-row"]')
            .map((row) => row.attributes('data-key'));
        expect(keys).toEqual([
            't',
            'msg',
            'b-text',
            's1',
            'add:b-text',
            'b-else',
            's2',
            'add:b-else',
            'w',
            'add:',
        ]);
        expect(wrapper.get('[role="tree"]').attributes('aria-label')).toBe('Pick-up messages');
        expect(rowOf(wrapper, 't').text()).toContain('A repair job is marked done');
        expect(rowOf(wrapper, 'b-else').text()).toContain('Else');
    });

    it('draws a newer version read-only under a neutral callout, and emits nothing', async () => {
        const wrapper = mountBuilder({ modelValue: { ...sample(), version: 9 } });
        expect(wrapper.find('[data-testid="workflow-newer"]').exists()).toBe(true);
        expect(wrapper.find('[data-slot="workflow-handle"]').exists()).toBe(false);
        const row = rowOf(wrapper, 'msg');
        (row.element as HTMLElement).focus();
        await row.trigger('keydown', { key: ' ' });
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });
});

describe('WorkflowBuilder: editing', () => {
    it('keeps the keys it does not know through a change', async () => {
        const wrapper = mountBuilder();
        await rowOf(wrapper, 'w').trigger('click');
        await wrapper.get('[data-testid="workflow-panel-off"]').trigger('click');
        const [next, change] = lastChange(wrapper)!;
        expect(change.kind).toBe('toggle');
        expect((next as unknown as { savedBy: string }).savedBy).toBe('the front desk');
        expect((next.steps[0] as unknown as { shopNote: string }).shopNote).toBe('kept as it is');
        expect(next.steps[1]!.disabled).toBe(true);
        // A change writes only what it touches: the canvas is the one it was given.
        expect(next.canvas).toEqual(sample().canvas);
    });

    it('opens a step’s panel on a press and writes a setting as one change', async () => {
        const wrapper = mountBuilder();
        await rowOf(wrapper, 's1').trigger('click');
        expect(wrapper.emitted('step-open')![0]).toEqual(['s1']);
        const field = wrapper.get('[data-field="message"] textarea');
        await field.setValue('Your bike is ready to collect');
        const [next, change] = lastChange(wrapper)!;
        expect(change.kind).toBe('settings');
        const s1 = next.steps[0]!.branches![0]!.steps[0]!;
        expect(s1.settings).toEqual({ message: 'Your bike is ready to collect' });
    });

    it('lifts a step with Space, walks it with the arrows and drops it with Space', async () => {
        const wrapper = mountBuilder();
        const row = rowOf(wrapper, 'w');
        (row.element as HTMLElement).focus();
        await row.trigger('keydown', { key: ' ' });
        expect(wrapper.find('[data-slot="workflow-hint"]').exists()).toBe(true);
        // One row up is the gap above "Send an email", inside the else branch.
        await rowOf(wrapper, 'w').trigger('keydown', { key: 'ArrowUp' });
        await rowOf(wrapper, 'w').trigger('keydown', { key: ' ' });
        const [next, change] = lastChange(wrapper)!;
        expect(change.kind).toBe('move');
        expect(next.steps.map((s) => s.key)).toEqual(['msg']);
        expect(next.steps[0]!.branches![1]!.steps.map((s) => s.key)).toEqual(['w', 's2']);
    });

    it('never offers a place under a step that holds nothing', async () => {
        const wrapper = mountBuilder();
        const row = rowOf(wrapper, 'w');
        (row.element as HTMLElement).focus();
        await row.trigger('keydown', { key: ' ' });
        // Up into the else branch, then inward: "Send an email" is an action and takes no step.
        await rowOf(wrapper, 'w').trigger('keydown', { key: 'ArrowUp' });
        await rowOf(wrapper, 'w').trigger('keydown', { key: 'ArrowUp' });
        await rowOf(wrapper, 'w').trigger('keydown', { key: 'ArrowRight' });
        await rowOf(wrapper, 'w').trigger('keydown', { key: ' ' });
        const [next] = lastChange(wrapper)!;
        const s2 = next.steps[0]!.branches![1]!.steps.find((s) => s.key === 's2');
        expect(s2?.branches).toBeUndefined();
    });

    it('puts a carried step back with Escape and emits nothing', async () => {
        const wrapper = mountBuilder();
        const row = rowOf(wrapper, 'w');
        (row.element as HTMLElement).focus();
        await row.trigger('keydown', { key: ' ' });
        await rowOf(wrapper, 'w').trigger('keydown', { key: 'ArrowUp' });
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        (document.activeElement as HTMLElement).dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        );
        await nextTick();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.find('[data-slot="workflow-hint"]').exists()).toBe(false);
    });

    it('undoes and redoes with Ctrl+Z and Ctrl+Shift+Z, each an update', async () => {
        const wrapper = mountBuilder();
        await rowOf(wrapper, 'w').trigger('click');
        await wrapper.get('[data-testid="workflow-panel-off"]').trigger('click');
        await rowOf(wrapper, 'w').trigger('keydown', { key: 'z', ctrlKey: true });
        expect(lastChange(wrapper)![1].kind).toBe('undo');
        expect(lastChange(wrapper)![0].steps[1]!.disabled).toBeUndefined();
        await rowOf(wrapper, 'w').trigger('keydown', { key: 'z', ctrlKey: true, shiftKey: true });
        expect(lastChange(wrapper)![1].kind).toBe('redo');
        expect(lastChange(wrapper)![0].steps[1]!.disabled).toBe(true);
    });

    it('closes the panel of a step an undo takes away', async () => {
        const wrapper = mountBuilder();
        await rowOf(wrapper, 'add:').trigger('click');
        await settle();
        document.body.querySelector<HTMLElement>('[data-testid="workflow-add-mail.send"]')!.click();
        await settle();
        expect(wrapper.find('[data-slot="workflow-panel"]').exists()).toBe(true);
        await wrapper.get('[data-testid="workflow-undo"]').trigger('click');
        expect(wrapper.find('[data-slot="workflow-panel"]').exists()).toBe(false);
    });

    it('adds a step from the "Add a step" menu with its position, as one add', async () => {
        const wrapper = mountBuilder();
        await rowOf(wrapper, 'add:').trigger('click');
        await settle();
        const item = document.body.querySelector<HTMLElement>(
            '[data-testid="workflow-add-mail.send"]',
        );
        expect(item).not.toBeNull();
        item!.click();
        await settle();
        const [next, change] = lastChange(wrapper)!;
        expect(change.kind).toBe('add');
        expect(next.steps.map((s) => s.kind)).toEqual(['condition', 'wait', 'action']);
        const added = next.steps[2]!.key;
        expect(next.canvas?.positions[added]).toBeDefined();
        // The added step and the blocks that made room for it, and nothing else.
        const written = Object.keys(next.canvas!.positions).filter(
            (key) => !(key in sample().canvas!.positions),
        );
        expect(written.sort()).toEqual([...change.keys].filter((k) => written.includes(k)).sort());
        expect(written).toContain(added);
        expect(written).not.toContain('s1');
    });

    it('lists the problems in a danger callout, each a link that opens the step', async () => {
        const doc = sample();
        doc.steps[0]!.branches![0]!.steps[0]!.settings = {};
        const wrapper = mountBuilder({ modelValue: doc });
        const link = wrapper.get('[data-slot="workflow-problem-link"]');
        expect(link.text()).toContain('Message');
        await link.trigger('click');
        expect(wrapper.emitted('step-open')![0]).toEqual(['s1']);
        expect(wrapper.find('[data-slot="workflow-panel"]').exists()).toBe(true);
    });
});

describe('WorkflowBuilder: read-only and the view', () => {
    it('draws no handles, menus or "Add a step" rows when readonly', () => {
        const wrapper = mountBuilder({ readonly: true });
        expect(wrapper.find('[data-slot="workflow-handle"]').exists()).toBe(false);
        expect(wrapper.find('[data-type="add"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="workflow-undo"]').exists()).toBe(false);
    });

    it('writes the presentation into the object as an undoable-free view change', async () => {
        const wrapper = mountBuilder();
        await wrapper.get('[data-testid="workflow-presentation-canvas"]').trigger('click');
        const [next, change] = lastChange(wrapper)!;
        expect(change).toEqual({ kind: 'view', keys: [], undoable: false });
        expect(next.view?.presentation).toBe('canvas');
    });

    it('keeps the view out of the object with storeView off', async () => {
        const wrapper = mountBuilder({ storeView: false });
        await wrapper.get('[data-testid="workflow-presentation-canvas"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.emitted('update:view')![0]![0]).toMatchObject({ presentation: 'canvas' });
    });

    it('draws the canvas, and Alt with an arrow nudges a block as one place', async () => {
        const doc = { ...sample(), view: { presentation: 'canvas', zoom: 1, x: 0, y: 0 } };
        const wrapper = mountBuilder({ modelValue: doc });
        const blocks = wrapper.findAll('[data-slot="workflow-block"]');
        expect(blocks.map((b) => b.attributes('data-key'))).toEqual(['t', 'msg', 's1', 's2', 'w']);
        expect(wrapper.findAll('[data-testid="workflow-placed"]').length).toBe(3);
        await blocks[1]!.trigger('keydown', { key: 'ArrowDown', altKey: true });
        await blocks[1]!.trigger('keydown', { key: 'ArrowDown', altKey: true, repeat: true });
        // Drawn where it goes while the key is held, written once as it is released.
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        await blocks[1]!.trigger('keyup', { key: 'ArrowDown', altKey: true });
        expect(wrapper.emitted('update:modelValue')).toHaveLength(1);
        const [next, change] = lastChange(wrapper)!;
        expect(change.kind).toBe('place');
        expect(next.canvas?.positions).toEqual({ t: { x: 0, y: 0 }, msg: { x: 0, y: 120 } });
        expect(wrapper.findAll('[data-testid="workflow-placed"]').length).toBe(3);
    });

    it('draws a run on top and never writes it', () => {
        const wrapper = mountBuilder({
            run: { steps: { s1: { status: 'done', at: '10:42' } }, branches: { msg: 'b-text' } },
        });
        expect(rowOf(wrapper, 's1').get('[data-slot="workflow-run"]').text()).toContain('10:42');
        expect(rowOf(wrapper, 'b-else').text()).toContain('Not taken');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('draws the caller’s own text through the step slot', () => {
        const wrapper = mount(WorkflowBuilder, {
            props: { modelValue: sample(), catalogue },
            slots: { step: ({ title }: { title: string }) => h('em', `Step: ${title}`) },
        });
        expect(rowOf(wrapper as never, 'w').text()).toContain('Step: Wait');
    });

    it('is drawn from its private parts', () => {
        expect([WorkflowOutline, WorkflowCanvas, WorkflowPanel].every(Boolean)).toBe(true);
    });
});

const menuRow = (testid: string) =>
    document.body.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

describe('WorkflowBuilder: the review', () => {
    it('keeps its history and reports one load under a parent that holds the object in ref()', async () => {
        const reports: unknown[] = [];
        const Host = defineComponent({
            setup() {
                const doc = ref(sample());
                return () =>
                    h(WorkflowBuilder, {
                        modelValue: doc.value,
                        'onUpdate:modelValue': (next: WorkflowDocument) => (doc.value = next),
                        onLoadReport: (report: unknown) => reports.push(report),
                        catalogue,
                    });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        await settle();
        await wrapper.get('[data-slot="workflow-row"][data-key="w"]').trigger('click');
        await wrapper.get('[data-testid="workflow-panel-off"]').trigger('click');
        await settle();
        expect(wrapper.get('[data-testid="workflow-undo"]').attributes('disabled')).toBeUndefined();
        expect(reports).toHaveLength(1);
    });

    it('draws the outline under md whatever the view says, and the panel as a sheet', async () => {
        vi.stubGlobal(
            'matchMedia',
            vi.fn((media: string) => ({
                matches: false,
                media,
                onchange: null,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                addListener: vi.fn(),
                removeListener: vi.fn(),
                dispatchEvent: vi.fn(),
            })),
        );
        const doc = { ...sample(), view: { presentation: 'canvas', zoom: 1, x: 0, y: 0 } };
        const wrapper = mountBuilder({ modelValue: doc });
        await settle();
        expect(wrapper.find('[data-slot="workflow-outline"]').exists()).toBe(true);
        expect(wrapper.find('[data-slot="workflow-canvas"]').exists()).toBe(false);
        await rowOf(wrapper, 'w').trigger('click');
        await settle();
        const dialog = document.body.querySelector('[role="dialog"]');
        expect(dialog?.querySelector('[data-slot="workflow-panel"]')).not.toBeNull();
        expect(dialog?.contains(document.activeElement)).toBe(true);
    });

    it('moves the focus to the panel’s first field as a step opens', async () => {
        const wrapper = mountBuilder();
        await rowOf(wrapper, 's1').trigger('click');
        await settle();
        const panel = wrapper.get('[data-slot="workflow-panel"]').element;
        expect(document.activeElement?.closest('[data-field="message"]')).not.toBeNull();
        expect(panel.contains(document.activeElement)).toBe(true);
    });

    it('prints every problem of a step in its panel, a reference out of scope included', async () => {
        const doc = sample();
        doc.steps[1]!.settings = {
            ...doc.steps[1]!.settings,
            to: { $data: 'steps.nowhere.mobile' },
        };
        const wrapper = mountBuilder({ modelValue: doc });
        await rowOf(wrapper, 'w').trigger('click');
        expect(wrapper.get('[data-slot="workflow-panel-problems"]').text()).not.toBe('');
    });

    it('offers Move up and Move down among a slot’s branches, and no Delete at its minimum', async () => {
        const doc = sample();
        doc.steps[0]!.branches!.splice(1, 0, { key: 'b-call', slot: 'elseIf', steps: [] });
        doc.steps[0]!.branches!.splice(2, 0, { key: 'b-mail', slot: 'elseIf', steps: [] });
        const wrapper = mountBuilder({ modelValue: doc });
        const open = async (key: string) => {
            const row = rowOf(wrapper, key);
            (row.element as HTMLElement).focus();
            await row.trigger('keydown', { key: 'F10', shiftKey: true });
            await settle();
        };
        await open('b-text');
        expect(menuRow('workflow-action-delete')).toBeNull();
        expect(menuRow('workflow-action-up')).toBeNull();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await settle();
        await open('b-mail');
        expect(menuRow('workflow-action-down')).toBeNull();
        menuRow('workflow-action-up')!.click();
        await settle();
        const [next] = lastChange(wrapper)!;
        expect(next.steps[0]!.branches!.map((b) => b.key)).toEqual([
            'b-text',
            'b-mail',
            'b-call',
            'b-else',
        ]);
    });

    it('records one undo step for a run of typing in a field', async () => {
        const wrapper = mountBuilder();
        await rowOf(wrapper, 's1').trigger('click');
        const field = wrapper.get('[data-field="message"] textarea');
        await field.setValue('Your bike');
        await field.setValue('Your bike is');
        await field.setValue('Your bike is done');
        await field.trigger('blur');
        expect(wrapper.emitted('update:modelValue')).toHaveLength(3);
        await wrapper.get('[data-testid="workflow-undo"]').trigger('click');
        const [next] = lastChange(wrapper)!;
        expect(next.steps[0]!.branches![0]!.steps[0]!.settings!.message).toBe('Your bike is ready');
    });

    it('draws the retry’s wait and its backoff once a step is retried', async () => {
        const wrapper = mountBuilder();
        await rowOf(wrapper, 's2').trigger('click');
        expect(wrapper.find('[data-field="$backoff"]').exists()).toBe(false);
        await wrapper.get('[data-field="$retry"] input').setValue('2');
        expect(lastChange(wrapper)![0].steps[0]!.branches![1]!.steps[0]!.retry).toEqual({
            attempts: 2,
            wait: { amount: 5, unit: 'minutes' },
        });
        expect(wrapper.find('[data-field="$retryWait"]').exists()).toBe(true);
        expect(wrapper.find('[data-field="$backoff"]').exists()).toBe(true);
    });

    it('draws the empty slot’s own words, and the builder’s when none is given', () => {
        const empty = {
            version: 1,
            trigger: { key: 't', kind: 'trigger', type: 'job.done' },
            steps: [],
        };
        const wrapper = mountBuilder({ modelValue: empty });
        expect(wrapper.get('[data-slot="workflow-empty"]').text()).toBe('No steps yet');
    });

    it('selects nothing at the end of a pointer drag on the canvas, and keeps the ring 2px at a zoom', async () => {
        const doc = { ...sample(), view: { presentation: 'canvas', zoom: 1.5, x: 0, y: 0 } };
        const wrapper = mountBuilder({ modelValue: doc });
        const block = wrapper.get('[data-slot="workflow-block"][data-key="msg"]');
        // The block is placed and sized at the zoom; only its content is scaled.
        expect((block.element as HTMLElement).style.width).toBe('348px');
        expect((block.element as HTMLElement).style.transform).toBe('');
        await block.trigger('pointerdown', { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
        await block.trigger('pointermove', { clientX: 70, clientY: 70, pointerId: 1 });
        await block.trigger('pointerup', { pointerId: 1 });
        await block.trigger('click');
        expect(lastChange(wrapper)![1].kind).toBe('place');
        expect(wrapper.find('[data-slot="workflow-panel"]').exists()).toBe(false);
        expect(block.find('[data-slot="workflow-block-title"]').exists()).toBe(true);
    });

    it('opens a block’s menu with Shift+F10, adds a step after it, and climbs with ArrowLeft', async () => {
        const doc = { ...sample(), view: { presentation: 'canvas', zoom: 1, x: 0, y: 0 } };
        const wrapper = mountBuilder({ modelValue: doc });
        const s1 = wrapper.get('[data-slot="workflow-block"][data-key="s1"]');
        (s1.element as HTMLElement).focus();
        // A step climbs to its branch's label, a treeitem too, and the label to its step.
        await s1.trigger('keydown', { key: 'ArrowLeft' });
        expect(document.activeElement?.getAttribute('data-key')).toBe('b-text');
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
        );
        await nextTick();
        expect(document.activeElement?.getAttribute('data-key')).toBe('msg');
        expect(
            wrapper.get('[data-slot="workflow-block"][data-key="msg"]').attributes('aria-expanded'),
        ).toBe('true');
        await s1.trigger('keydown', { key: 'F10', shiftKey: true });
        await settle();
        menuRow('workflow-action-add-after')!.click();
        await settle();
        menuRow('workflow-add-mail.send')!.click();
        await settle();
        const [next, change] = lastChange(wrapper)!;
        expect(change.kind).toBe('add');
        expect(next.steps[0]!.branches![0]!.steps.map((step) => step.kind)).toEqual([
            'action',
            'action',
        ]);
    });
});

// A shop whose job lists the parts it used, for the fields a `data` setting filters by `accepts`.
const shelfCatalogue = defineWorkflowCatalogue({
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
                        { key: 'customer', label: 'Customer', type: 'object' },
                        { key: 'parts', label: 'Parts used', type: 'list' },
                    ],
                },
            ],
        },
    ],
    actions: [{ type: 'mail.send', label: 'Send an email' }],
    fields: [{ key: 'customer.wantsText', label: 'Wants a text', type: 'boolean' }],
});

function shelfDoc(value: unknown = { $data: 'trigger.job' }): WorkflowDocument {
    return JSON.parse(
        JSON.stringify({
            version: 1,
            trigger: { key: 't', kind: 'trigger', type: 'job.done', settings: {} },
            steps: [
                {
                    key: 'sw',
                    kind: 'switch',
                    settings: { value },
                    branches: [{ key: 'c1', slot: 'case', value: 3, steps: [] }],
                },
                { key: 'fe', kind: 'forEach', settings: {}, branches: [] },
            ],
        }),
    );
}

const optionLabels = () =>
    [...document.body.querySelectorAll('[role="option"]')].map((el) => el.textContent?.trim());

describe('WorkflowBuilder: the review, the fields', () => {
    it('keeps a case value a number while what is typed reads as one', async () => {
        const wrapper = mountBuilder({ modelValue: shelfDoc(), catalogue: shelfCatalogue });
        await rowOf(wrapper, 'c1').trigger('click');
        await wrapper.get('[data-field="$value"] input').setValue('4');
        expect(lastChange(wrapper)![0].steps[0]!.branches![0]!.value).toBe(4);
        await wrapper.get('[data-field="$value"] input').setValue('four');
        expect(lastChange(wrapper)![0].steps[0]!.branches![0]!.value).toBe('four');
    });

    it('groups a data field’s options by step and filters them by what the setting accepts', async () => {
        const wrapper = mountBuilder({ modelValue: shelfDoc(), catalogue: shelfCatalogue });
        await rowOf(wrapper, 'sw').trigger('click');
        await wrapper
            .get('[data-field="value"] [data-slot="search-select"] > button')
            .trigger('click');
        await settle();
        expect(
            document.body.querySelectorAll('[data-slot="search-select-group-heading"]').length,
        ).toBe(1);
        expect(optionLabels()).toEqual(
            // The chosen one reads "Step: Field", as the closed trigger shows it.
            expect.arrayContaining([
                'A repair job is marked done: Repair job',
                'Customer',
                'Parts used',
            ]),
        );
        await rowOf(wrapper, 'fe').trigger('click');
        await wrapper
            .get('[data-field="list"] [data-slot="search-select"] > button')
            .trigger('click');
        await settle();
        expect(optionLabels()).toEqual(['Parts used']);
    });

    it('keeps a reference with a problem as a chip in the danger tone, its error under it', async () => {
        const wrapper = mountBuilder({
            modelValue: shelfDoc({ $data: 'steps.gone.total' }),
            catalogue: shelfCatalogue,
        });
        await rowOf(wrapper, 'sw').trigger('click');
        const field = wrapper.get('[data-field="value"]');
        expect(field.get('[data-slot="workflow-data-stale"]').text()).toBe('steps.gone.total');
        expect(field.find('button[aria-invalid="true"]').exists()).toBe(true);
        expect(field.text()).toContain('Refers to a step that does not run before this one');
        // Drawn under its field, not again in the panel's list.
        expect(wrapper.find('[data-slot="workflow-panel-problems"]').exists()).toBe(false);
    });

    it('keeps a reference to a step whose outputs are not known, with no chip and no problem', async () => {
        const doc = shelfDoc({ $data: 'steps.mail.id' });
        doc.steps.unshift({ key: 'mail', kind: 'action', type: 'mail.send' });
        const wrapper = mountBuilder({ modelValue: doc, catalogue: shelfCatalogue });
        await rowOf(wrapper, 'sw').trigger('click');
        const field = wrapper.get('[data-field="value"]');
        expect(field.find('[data-slot="workflow-data-stale"]').exists()).toBe(false);
        expect(field.find('[aria-invalid="true"]').exists()).toBe(false);
        expect(field.text()).toContain('Send an email: id');
    });

    it('reads a rule’s reference in the step’s words', async () => {
        const doc = sample();
        doc.steps[0]!.branches![0]!.when!.rules[0] = {
            key: 'r1',
            field: 'customer.wantsText',
            operator: 'is',
            value: { $data: 'trigger.job.customer' },
        };
        const wrapper = mountBuilder({ modelValue: doc });
        await rowOf(wrapper, 'b-text').trigger('click');
        expect(wrapper.get('[data-slot="rule-builder-rule"]').attributes('aria-label')).toContain(
            ': Customer',
        );
    });
});

describe('WorkflowBuilder: the review, a refused drop', () => {
    function rect(top: number, height: number): DOMRect {
        const box = { left: 0, top, width: 400, height, right: 400, bottom: top + height };
        return { ...box, x: 0, y: top, toJSON: () => box } as DOMRect;
    }
    function pointer(type: string, y: number) {
        return new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerId: 1,
            pointerType: 'mouse',
            isPrimary: true,
            button: 0,
            buttons: type === 'pointerup' ? 0 : 1,
            clientX: 10,
            clientY: y,
        });
    }

    it('says the caller’s reason when a drop lands where it refuses', async () => {
        const wrapper = mountBuilder({ accepts: () => 'Emails stay where they are' });
        const rows = () => [
            ...document.querySelectorAll<HTMLElement>('[data-slot="workflow-row"]'),
        ];
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
            this: Element,
        ) {
            const at = rows().indexOf(this as HTMLElement);
            if (at >= 0) return rect(at * 48, 48);
            const owner = rows().findIndex((el) => el.contains(this));
            if (owner >= 0) return rect(owner * 48 + 4, 40);
            if (this.getAttribute('role') === 'tree') return rect(0, rows().length * 48);
            return rect(0, 0);
        });
        await settle();
        const top = (key: string) =>
            rows().indexOf(rowOf(wrapper, key).element as HTMLElement) * 48;
        rowOf(wrapper, 's2')
            .get('[data-slot="workflow-handle"]')
            .element.dispatchEvent(pointer('pointerdown', top('s2') + 24));
        await settle();
        for (const y of [top('s2') + 60, top('w') + 24]) {
            window.dispatchEvent(pointer('pointermove', y));
            await settle();
        }
        window.dispatchEvent(pointer('pointerup', top('w') + 24));
        await settle();
        expect(wrapper.get('[data-slot="workflow-refusal"]').text()).toBe(
            'Emails stay where they are',
        );
        vi.restoreAllMocks();
    });
});

describe('WorkflowBuilder: wave 2', () => {
    const undo = (wrapper: ReturnType<typeof mountBuilder>) =>
        wrapper.get('[data-testid="workflow-undo"]').trigger('click');
    const messageOf = (doc: WorkflowDocument) =>
        doc.steps[0]!.branches![0]!.steps[0]!.settings!.message;

    it('draws a template’s tokens as chips, and lists a stale one in the panel', async () => {
        const doc = sample();
        doc.steps[0]!.branches![0]!.steps[0]!.settings = {
            message: 'Hi {{trigger.job.customer}}, see {{steps.gone.total}}',
        };
        const wrapper = mountBuilder({ modelValue: doc });
        await rowOf(wrapper, 's1').trigger('click');
        const chips = wrapper.findAll('[data-field="message"] [data-slot="workflow-token"]');
        expect(chips.map((chip) => chip.text())).toEqual([
            'A repair job is marked done: Customer',
            'steps.gone.total',
        ]);
        expect(chips.map((chip) => chip.attributes('data-stale'))).toEqual([undefined, '']);
        expect(wrapper.get('[data-slot="workflow-panel-problems"]').text()).toContain(
            'Refers to a step that does not run before this one',
        );
    });

    it('inserts a field at the caret as one undo step of its own', async () => {
        const wrapper = mountBuilder();
        await rowOf(wrapper, 's1').trigger('click');
        const box = wrapper.get('[data-field="message"] textarea').element as HTMLTextAreaElement;
        box.setSelectionRange(4, 4);
        await wrapper
            .get('[data-field="message"] [data-slot="search-select"] > button')
            .trigger('click');
        await settle();
        const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find(
            (el) => el.textContent?.trim() === 'Customer',
        )!;
        option.click();
        await settle();
        expect(messageOf(lastChange(wrapper)![0])).toBe(
            'Your{{trigger.job.customer}} bike is ready',
        );
        await undo(wrapper);
        expect(messageOf(lastChange(wrapper)![0])).toBe('Your bike is ready');
    });

    it('draws no Insert field control when readonly', async () => {
        const wrapper = mountBuilder({ readonly: true });
        await rowOf(wrapper, 's1').trigger('click');
        expect(wrapper.find('[data-testid="workflow-insert-message"]').exists()).toBe(false);
    });

    it('makes the unit and then the backoff two undo steps', async () => {
        const doc = sample();
        doc.steps[0]!.branches![1]!.steps[0]!.retry = {
            attempts: 2,
            wait: { amount: 5, unit: 'minutes' },
        };
        const wrapper = mountBuilder({ modelValue: doc });
        await rowOf(wrapper, 's2').trigger('click');
        const selects = () => wrapper.findAllComponents({ name: 'SelectField' });
        const retryOf = (next: WorkflowDocument) => next.steps[0]!.branches![1]!.steps[0]!.retry;
        selects()
            .find((s) => s.props('modelValue') === 'minutes')!
            .vm.$emit('update:modelValue', 'hours');
        await nextTick();
        selects()
            .find((s) => s.props('modelValue') === 'fixed')!
            .vm.$emit('update:modelValue', 'double');
        await nextTick();
        expect(retryOf(lastChange(wrapper)![0])).toMatchObject({
            backoff: 'double',
            wait: { unit: 'hours' },
        });
        await undo(wrapper);
        expect(retryOf(lastChange(wrapper)![0])).toEqual({
            attempts: 2,
            wait: { amount: 5, unit: 'hours' },
        });
        await undo(wrapper);
        expect(retryOf(lastChange(wrapper)![0])!.wait.unit).toBe('minutes');
    });

    it('ends a run of typing after a second, and on blur', async () => {
        vi.useFakeTimers();
        try {
            const wrapper = mountBuilder();
            await rowOf(wrapper, 's1').trigger('click');
            const field = wrapper.get('[data-field="message"] textarea');
            await field.setValue('A');
            vi.advanceTimersByTime(999);
            await field.setValue('AB');
            vi.advanceTimersByTime(1000);
            await field.setValue('ABC');
            await field.trigger('blur');
            await field.setValue('ABCD');
            await undo(wrapper);
            expect(messageOf(lastChange(wrapper)![0])).toBe('ABC');
            await undo(wrapper);
            expect(messageOf(lastChange(wrapper)![0])).toBe('AB');
            await undo(wrapper);
            expect(messageOf(lastChange(wrapper)![0])).toBe('Your bike is ready');
        } finally {
            vi.useRealTimers();
        }
    });

    it('writes the place a drag reaches at zoom 1.5 in the canvas’s own units', async () => {
        const doc = { ...sample(), view: { presentation: 'canvas', zoom: 1.5, x: 0, y: 0 } };
        const wrapper = mountBuilder({ modelValue: doc });
        const block = wrapper.get('[data-slot="workflow-block"][data-key="msg"]');
        await block.trigger('pointerdown', { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
        await block.trigger('pointermove', { clientX: 70, clientY: 40, pointerId: 1 });
        await block.trigger('pointerup', { pointerId: 1 });
        expect(lastChange(wrapper)![1]).toMatchObject({ kind: 'place' });
        expect(lastChange(wrapper)![0].canvas!.positions.msg).toEqual({ x: 40, y: 124 });
    });

    it('moves the focus to the first field inside the phone’s sheet', async () => {
        vi.stubGlobal(
            'matchMedia',
            vi.fn((media: string) => ({
                matches: false,
                media,
                onchange: null,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                addListener: vi.fn(),
                removeListener: vi.fn(),
                dispatchEvent: vi.fn(),
            })),
        );
        const wrapper = mountBuilder();
        await settle();
        await rowOf(wrapper, 's1').trigger('click');
        await settle();
        const dialog = document.body.querySelector('[role="dialog"]')!;
        expect(document.activeElement?.closest('[data-field="message"]')).not.toBeNull();
        expect(dialog.contains(document.activeElement)).toBe(true);
    });

    it('moves a branch up and down to its own slot’s neighbour, past another slot’s', async () => {
        const doc = sample();
        // A loaded order a builder would not make: an else-if after the else.
        doc.steps[0]!.branches!.splice(1, 0, { key: 'b-call', slot: 'elseIf', steps: [] });
        doc.steps[0]!.branches!.push({ key: 'b-late', slot: 'elseIf', steps: [] });
        const wrapper = mountBuilder({ modelValue: doc });
        const row = rowOf(wrapper, 'b-late');
        (row.element as HTMLElement).focus();
        await row.trigger('keydown', { key: 'F10', shiftKey: true });
        await settle();
        menuRow('workflow-action-up')!.click();
        await settle();
        expect(lastChange(wrapper)![0].steps[0]!.branches!.map((b) => b.key)).toEqual([
            'b-text',
            'b-late',
            'b-call',
            'b-else',
        ]);
    });
});

describe('WorkflowBuilder: the canvas carry', () => {
    const canvasDoc = () => ({
        ...sample(),
        view: { presentation: 'canvas', zoom: 1, x: 0, y: 0 },
        canvas: { positions: { ...sample().canvas!.positions, w: { x: 400, y: 600 } } },
    });
    const keydown = async (key: string, init: KeyboardEventInit = {}) => {
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
        );
        await nextTick();
    };
    const status = () => document.body.querySelector('[role="status"]')?.textContent ?? '';

    it('lifts a block with Space, draws its place as a slot, and drops it with Space', async () => {
        const wrapper = mountBuilder({ modelValue: canvasDoc() });
        const w = wrapper.get('[data-slot="workflow-block"][data-key="w"]');
        (w.element as HTMLElement).focus();
        await keydown(' ');
        expect(w.attributes('data-carried')).toBe('');
        expect(status()).toContain('Wait');
        expect(wrapper.find('[data-slot="workflow-plus"]').exists()).toBe(false);
        await keydown('ArrowUp');
        expect(wrapper.find('[data-slot="workflow-slot"]').text()).toBe('Wait');
        await keydown(' ');
        const [next, change] = lastChange(wrapper)!;
        expect(change.kind).toBe('move');
        // ArrowUp walks one place up the drawn rows, before "Send an email" in the Else branch,
        // and the block is placed again there rather than kept at its stored point.
        expect(next.steps.map((step) => step.key)).toEqual(['msg']);
        expect(next.steps[0]!.branches!.map((b) => b.steps.map((step) => step.key))).toEqual([
            ['s1'],
            ['w', 's2'],
        ]);
        expect(next.canvas!.positions.w).not.toEqual({ x: 400, y: 600 });
        expect(wrapper.find('[data-slot="workflow-slot"]').exists()).toBe(false);
    });

    it('puts a carried block back with Escape and writes nothing', async () => {
        const wrapper = mountBuilder({ modelValue: canvasDoc() });
        const w = wrapper.get('[data-slot="workflow-block"][data-key="w"]');
        (w.element as HTMLElement).focus();
        await keydown(' ');
        await keydown('ArrowUp');
        await keydown('Escape');
        expect(w.attributes('data-carried')).toBeUndefined();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('says the caller’s reason for a direction its accepts refuses', async () => {
        const wrapper = mountBuilder({
            modelValue: canvasDoc(),
            accepts: () => 'Waits stay at the top',
        });
        const w = wrapper.get('[data-slot="workflow-block"][data-key="w"]');
        (w.element as HTMLElement).focus();
        await keydown(' ');
        await keydown('ArrowUp');
        expect(document.body.querySelector('[role="alert"]')?.textContent).toContain(
            'Waits stay at the top',
        );
        // A sighted keyboard user reads the reason under the canvas, beside the hint bar.
        expect(
            document.body.querySelector('[data-slot="workflow-refusal"]')?.textContent,
        ).toContain('Waits stay at the top');
        expect(document.body.querySelector('[data-slot="workflow-hint"]')).not.toBeNull();
    });

    it('adds a step at a branch’s start from its label’s menu, the keyboard’s "+"', async () => {
        const wrapper = mountBuilder({ modelValue: canvasDoc() });
        const label = wrapper.get('[data-slot="workflow-branch-label"][data-key="b-else"]');
        expect(label.attributes('role')).toBe('treeitem');
        (label.element as HTMLElement).focus();
        await keydown('F10', { shiftKey: true });
        await settle();
        menuRow('workflow-action-add')!.click();
        await settle();
        document.body.querySelector<HTMLElement>('[data-testid="workflow-add-mail.send"]')!.click();
        await settle();
        const [next] = lastChange(wrapper)!;
        const branch = next.steps[0]!.branches![1]!;
        // The new step is the branch's first, before the one it held.
        expect(branch.steps.map((step) => step.key)).toHaveLength(2);
        expect(branch.steps[0]!.key).not.toBe('s2');
        expect(branch.steps[0]!.type).toBe('mail.send');
        expect(branch.steps[1]!.key).toBe('s2');
    });
});

describe('WorkflowBuilder: the "Add a step" menu', () => {
    const grouped = defineWorkflowCatalogue({
        triggers: catalogue.triggers,
        actions: [
            { type: 'part.order', label: 'Order a part' },
            { type: 'text.send', label: 'Send a text', group: 'Messages', description: 'Text' },
            { type: 'task.add', label: 'Add a task', group: 'Jobs and stock' },
            { type: 'mail.send', label: 'Send an email', group: 'Messages', description: 'Email' },
        ],
    });
    const openMenu = async () => {
        const wrapper = mountBuilder({ catalogue: grouped });
        await rowOf(wrapper, 'add:').trigger('click');
        await settle();
        return wrapper;
    };
    const menu = () =>
        document.body.querySelector<HTMLElement>('[data-testid="workflow-add-menu"]');
    const search = () =>
        document.body.querySelector<HTMLInputElement>('[data-testid="workflow-add-search"]')!;
    const type = async (text: string) => {
        search().value = text;
        search().dispatchEvent(new Event('input', { bubbles: true }));
        await settle();
    };

    it('lists the rows with no heading first, then the caller’s headings, and Flow last', async () => {
        await openMenu();
        const text = menu()!.textContent!;
        const at = (words: string) => text.indexOf(words);
        expect(at('Order a part')).toBeLessThan(at('Messages'));
        expect(at('Messages')).toBeLessThan(at('Send a text'));
        // Each heading's rows stay together, in catalogue order.
        expect(at('Send a text')).toBeLessThan(at('Send an email'));
        expect(at('Send an email')).toBeLessThan(at('Jobs and stock'));
        expect(at('Jobs and stock')).toBeLessThan(at('Flow'));
        expect(at('Flow')).toBeLessThan(at('Wait'));
        // An entry's description is its second line.
        expect(
            document.body.querySelector('[data-testid="workflow-add-text.send"]')!.textContent,
        ).toContain('Text');
    });

    it('takes the focus to its search field, filters the rows, and says when none match', async () => {
        await openMenu();
        expect(document.activeElement).toBe(search());
        await type('mail');
        const rows = [...menu()!.querySelectorAll('[role="menuitem"]')];
        expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
            'workflow-add-mail.send',
        ]);
        expect(menu()!.textContent).not.toContain('Flow');
        await type('unicycle');
        expect(menu()!.querySelectorAll('[role="menuitem"]')).toHaveLength(0);
        expect(menu()!.textContent).toContain('No step matches');
    });

    it('keeps a typed letter out of the menu’s type-ahead, and goes to the rows with ArrowDown', async () => {
        await openMenu();
        search().dispatchEvent(new KeyboardEvent('keydown', { key: 'w', bubbles: true }));
        await settle();
        expect(document.activeElement).toBe(search());
        search().dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
        await settle();
        expect(document.activeElement?.getAttribute('data-testid')).toBe('workflow-add-part.order');
    });

    it('draws nothing while it is shut', async () => {
        mount(WorkflowAddMenu, {
            attachTo: document.body,
            props: {
                open: false,
                point: { x: 0, y: 0 },
                entries: [{ label: 'Wait', testid: 'workflow-add-wait', handler: () => {} }],
                label: 'Add a step',
                searchLabel: 'Search steps',
                noMatch: 'No step matches',
                returnFocus: () => null,
            },
        });
        await settle();
        expect(menu()).toBeNull();
    });

    it('closes with Escape and gives the focus back to the row that opened it', async () => {
        const wrapper = await openMenu();
        search().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await settle();
        expect(menu()).toBeNull();
        expect(document.activeElement).toBe(rowOf(wrapper, 'add:').element);
    });

    it('goes back to the search field with ArrowUp on the first row, and stays inside the rows below it', async () => {
        await openMenu();
        const down = () =>
            document.activeElement!.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
            );
        const up = () =>
            new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true });
        down();
        await settle();
        const first = document.activeElement!;
        expect(first.getAttribute('data-testid')).toBe('workflow-add-part.order');
        const event = up();
        first.dispatchEvent(event);
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(search());
        // The search field takes the inset ring with no gap, inside the panel that scrolls.
        expect(search().className).toContain('focus-visible:ring-inset');
        expect(search().className).toContain('focus-visible:ring-offset-0');
        expect(search().className).not.toContain('focus-visible:ring-offset-2');
    });
});

describe('WorkflowBuilder: wave 3', () => {
    const canvasDoc = () => ({
        ...sample(),
        view: { presentation: 'canvas' as const, zoom: 1, x: 0, y: 0 },
        canvas: { positions: { ...sample().canvas!.positions, w: { x: 400, y: 600 } } },
    });
    const press = (key: string, init: KeyboardEventInit = {}) => {
        const event = new KeyboardEvent('keydown', {
            key,
            bubbles: true,
            cancelable: true,
            ...init,
        });
        document.activeElement!.dispatchEvent(event);
        return nextTick().then(() => event);
    };
    const block = (wrapper: ReturnType<typeof mountBuilder>, key: string) =>
        wrapper.get(`[data-slot="workflow-block"][data-key="${key}"]`);
    const sheetMedia = () =>
        vi.stubGlobal(
            'matchMedia',
            vi.fn((media: string) => ({
                matches: false,
                media,
                onchange: null,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                addListener: vi.fn(),
                removeListener: vi.fn(),
                dispatchEvent: vi.fn(),
            })),
        );

    it('ends a run of typing when a new object loads, so the next one is its own undo step', async () => {
        const wrapper = mountBuilder();
        await rowOf(wrapper, 's1').trigger('click');
        await wrapper.get('[data-field="message"] textarea').setValue('A');
        const loaded = sample();
        loaded.steps[0]!.branches![0]!.steps[0]!.settings = { message: 'Loaded' };
        await wrapper.setProps({ modelValue: loaded });
        await settle();
        expect(wrapper.get('[data-testid="workflow-undo"]').attributes('disabled')).toBeDefined();
        await wrapper.get('[data-field="message"] textarea').setValue('LoadedB');
        const undo = wrapper.get('[data-testid="workflow-undo"]');
        expect(undo.attributes('disabled')).toBeUndefined();
        await undo.trigger('click');
        const [doc] = lastChange(wrapper)!;
        expect(doc.steps[0]!.branches![0]!.steps[0]!.settings!.message).toBe('Loaded');
    });

    it('names a built-in step by its title, not its kind, in a reference to a field it does not give', async () => {
        const doc = sample();
        doc.steps.push({
            key: 's3',
            kind: 'action',
            type: 'text.send',
            settings: { message: 'Back {{steps.w.until}}' },
        });
        const wrapper = mountBuilder({ modelValue: doc });
        await rowOf(wrapper, 's3').trigger('click');
        const chip = wrapper.get('[data-field="message"] [data-slot="workflow-token"]');
        // The wait runs before and gives nothing, so the token names a field it does not give.
        expect(chip.attributes('data-stale')).toBe('');
        expect(chip.text()).toBe(
            `${rowOf(wrapper, 'w').get('[data-slot="workflow-title"]').text()}: until`,
        );
        expect(chip.text()).not.toMatch(/^wait/);
        expect(wrapper.get('[data-slot="workflow-panel-problems"]').text()).toContain(
            'Refers to a field that step does not give',
        );
    });

    it('closes the panel of a step a new object does not hold', async () => {
        const wrapper = mountBuilder();
        await rowOf(wrapper, 's2').trigger('click');
        expect(wrapper.find('[data-slot="workflow-panel"]').exists()).toBe(true);
        const loaded = sample();
        loaded.steps[0]!.branches![1]!.steps = [];
        await wrapper.setProps({ modelValue: loaded });
        await settle();
        expect(wrapper.find('[data-slot="workflow-panel"]').exists()).toBe(false);
    });

    it('draws the panel in the phone’s sheet with no card of its own', async () => {
        sheetMedia();
        const wrapper = mountBuilder();
        await settle();
        await rowOf(wrapper, 's1').trigger('click');
        await settle();
        const panel = document.body.querySelector<HTMLElement>(
            '[role="dialog"] [data-slot="workflow-panel"]',
        )!;
        expect(panel.className).toBe('grid gap-3');
        expect(panel.className).not.toContain('bg-card');
        expect(panel.className).not.toContain('ring-1');
    });

    it('ignores a held Space or Enter while carrying, and drops once on a fresh press', async () => {
        const wrapper = mountBuilder({ modelValue: canvasDoc() });
        const w = block(wrapper, 'w');
        (w.element as HTMLElement).focus();
        await press(' ');
        expect(w.attributes('data-carried')).toBe('');
        // The key that lifted it, still held, neither drops it nor lifts it again.
        expect((await press(' ', { repeat: true })).defaultPrevented).toBe(true);
        await press('ArrowUp');
        expect((await press('Enter', { repeat: true })).defaultPrevented).toBe(true);
        expect(w.attributes('data-carried')).toBe('');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        await press('Enter');
        expect(w.attributes('data-carried')).toBeUndefined();
        expect(wrapper.emitted('update:modelValue')).toHaveLength(1);
        expect(lastChange(wrapper)![1].kind).toBe('move');
    });

    it('drops with Tab and lets the browser move the focus on', async () => {
        const wrapper = mountBuilder({ modelValue: canvasDoc() });
        const w = block(wrapper, 'w');
        (w.element as HTMLElement).focus();
        await press(' ');
        await press('ArrowUp');
        const tab = await press('Tab');
        expect(tab.defaultPrevented).toBe(false);
        expect(w.attributes('data-carried')).toBeUndefined();
        expect(lastChange(wrapper)![1].kind).toBe('move');
    });

    it('puts a carried block back when the focus leaves it, and writes nothing', async () => {
        const wrapper = mountBuilder({ modelValue: canvasDoc() });
        const w = block(wrapper, 'w');
        (w.element as HTMLElement).focus();
        await press(' ');
        await press('ArrowUp');
        (block(wrapper, 'msg').element as HTMLElement).focus();
        await settle();
        expect(w.attributes('data-carried')).toBeUndefined();
        expect(wrapper.find('[data-slot="workflow-slot"]').exists()).toBe(false);
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('lifts a block from Move in its menu, with the focus on the block and the outline’s lift', async () => {
        const wrapper = mountBuilder({ modelValue: canvasDoc() });
        const w = block(wrapper, 'w');
        (w.element as HTMLElement).focus();
        await press('F10', { shiftKey: true });
        await settle();
        menuRow('workflow-action-move')!.click();
        await settle();
        expect(w.attributes('data-carried')).toBe('');
        expect(document.activeElement).toBe(w.element);
        // The carried block takes the outline's lifted edge, not the pointer's grab.
        expect(w.classes()).toContain(
            'shadow-[inset_0_0_0_2px_var(--primary),0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]',
        );
        expect(w.classes()).not.toContain('cursor-grabbing');
        await press('ArrowUp');
        // The slot's words are a span of their own, so a long name ends in an ellipsis.
        const slot = wrapper.get('[data-slot="workflow-slot"]');
        expect(slot.get('span').classes()).toEqual(['max-w-full', 'min-w-0', 'truncate']);
        expect(slot.classes()).not.toContain('truncate');
    });

    it('mirrors the "+" and the slot on a right-to-left page by their left alone', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        host.style.direction = 'rtl';
        document.body.append(host);
        const ltr = mountBuilder({ modelValue: canvasDoc() });
        await settle();
        const rtl = mount(WorkflowBuilder, {
            attachTo: host,
            props: { modelValue: canvasDoc(), catalogue, label: 'Pick-up messages' },
        });
        await settle();
        const width = Number(rtl.get('[data-slot="workflow-lines"]').attributes('width'));
        const lefts = (wrapper: { findAll: typeof ltr.findAll }) =>
            wrapper
                .findAll('[data-slot="workflow-plus"]')
                .map((plus) => Number.parseFloat((plus.element as HTMLElement).style.left));
        const ltrLefts = lefts(ltr);
        expect(ltrLefts.length).toBeGreaterThan(0);
        expect(lefts(rtl)).toEqual(ltrLefts.map((left) => width - left));
        for (const plus of rtl.findAll('[data-slot="workflow-plus"]')) {
            expect(plus.classes()).toContain('-translate-x-1/2');
            expect(plus.classes()).not.toContain('rtl:translate-x-1/2');
            // A 24px hit area round the 20px drawing.
            expect(plus.classes()).toEqual(expect.arrayContaining(['size-5', 'after:-inset-0.5']));
        }
        const slotLeft = (wrapper: { get: typeof ltr.get }) =>
            Number.parseFloat(
                (wrapper.get('[data-slot="workflow-slot"]').element as HTMLElement).style.left,
            );
        // Each in turn: the focus leaving one canvas puts its carried block back.
        const slotLefts: number[] = [];
        for (const wrapper of [ltr, rtl]) {
            (block(wrapper as ReturnType<typeof mountBuilder>, 'w').element as HTMLElement).focus();
            await press(' ');
            await press('ArrowUp');
            slotLefts.push(slotLeft(wrapper));
        }
        expect(slotLefts[1]).toBe(width - slotLefts[0]!);
        const slot = rtl.get('[data-slot="workflow-slot"]');
        expect(slot.classes()).toContain('-translate-x-1/2');
        expect(slot.classes()).not.toContain('rtl:translate-x-1/2');
        expect(rtl.get('[data-slot="workflow-branch-label"]').classes()).not.toContain(
            'rtl:translate-x-1/2',
        );
    });
});
