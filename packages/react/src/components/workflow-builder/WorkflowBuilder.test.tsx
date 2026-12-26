import {
    defineWorkflowCatalogue,
    type WorkflowChange,
    type WorkflowDocument,
} from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { WorkflowBuilder, type WorkflowBuilderProps } from './WorkflowBuilder';
import { WorkflowAddMenu } from './WorkflowAddMenu';
import { WorkflowCanvas } from './WorkflowCanvas';
import { WorkflowOutline } from './WorkflowOutline';
import { WorkflowPanel } from './WorkflowPanel';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});

/** The engines mount their menus across turns, so a step waits on a real timer. */
const settle = async (): Promise<void> => {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 30));
    });
};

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

function draw(props: Partial<WorkflowBuilderProps> = {}) {
    const onValueChange = vi.fn<(value: WorkflowDocument, change: WorkflowChange) => void>();
    const onChange = vi.fn();
    const onProblems = vi.fn();
    const onLoadReport = vi.fn();
    const onStepOpen = vi.fn();
    const onViewChange = vi.fn();
    render(
        <WorkflowBuilder
            defaultValue={sample()}
            catalogue={catalogue}
            label="Pick-up messages"
            onValueChange={onValueChange}
            onChange={onChange}
            onProblems={onProblems}
            onLoadReport={onLoadReport}
            onStepOpen={onStepOpen}
            onViewChange={onViewChange}
            {...props}
        />,
    );
    const last = () => onValueChange.mock.calls[onValueChange.mock.calls.length - 1];
    return { onValueChange, onChange, onProblems, onLoadReport, onStepOpen, onViewChange, last };
}

const rowOf = (key: string) =>
    document.querySelector<HTMLElement>(`[data-slot="workflow-row"][data-key="${key}"]`)!;
const press = (el: Element, key: string, init: KeyboardEventInit = {}) =>
    act(() => {
        el.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
        );
    });
/** The panel's Off switch: a shipped part keeps its own `data-slot`, so it is named by a test id. */
const offSwitch = () => document.querySelector<HTMLElement>('[data-testid="workflow-panel-off"]')!;
const click = (el: HTMLElement) => act(() => el.click());
const focus = (el: HTMLElement) => act(() => el.focus());

describe('WorkflowBuilder: loading', () => {
    it('calls back no update on load, and keeps the object it was given', async () => {
        const doc = sample();
        const copy = JSON.stringify(doc);
        const seen = draw({ defaultValue: undefined, value: doc });
        await settle();
        expect(seen.onValueChange).not.toHaveBeenCalled();
        expect(seen.onChange).not.toHaveBeenCalled();
        expect(JSON.stringify(doc)).toBe(copy);
        expect(seen.onLoadReport).toHaveBeenCalledTimes(1);
        expect(seen.onProblems).toHaveBeenCalledTimes(1);
    });

    it('reports the steps it placed and changes nothing for them', async () => {
        const seen = draw();
        await settle();
        expect(seen.onLoadReport.mock.calls[0]![0].placed).toEqual(['s1', 's2', 'w']);
    });

    it('draws the trigger, the steps, the branches and an "Add a step" row in each list', () => {
        draw();
        const keys = [...document.querySelectorAll('[data-slot="workflow-row"]')].map((row) =>
            row.getAttribute('data-key'),
        );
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
        expect(document.querySelector('[role="tree"]')!.getAttribute('aria-label')).toBe(
            'Pick-up messages',
        );
        expect(rowOf('t').textContent).toContain('A repair job is marked done');
        expect(rowOf('b-else').textContent).toContain('Else');
    });

    it('draws a newer version read-only under a neutral callout, and calls nothing back', () => {
        const seen = draw({ defaultValue: { ...sample(), version: 9 } });
        expect(document.querySelector('[data-testid="workflow-newer"]')).not.toBeNull();
        expect(document.querySelector('[data-slot="workflow-handle"]')).toBeNull();
        focus(rowOf('msg'));
        press(rowOf('msg'), ' ');
        expect(seen.onValueChange).not.toHaveBeenCalled();
    });
});

describe('WorkflowBuilder: editing', () => {
    it('keeps the keys it does not know through a change, and the canvas as it was', () => {
        const seen = draw();
        click(rowOf('w'));
        click(offSwitch());
        const [next, change] = seen.last()!;
        expect(change.kind).toBe('toggle');
        expect((next as unknown as { savedBy: string }).savedBy).toBe('the front desk');
        expect((next.steps[0] as unknown as { shopNote: string }).shopNote).toBe('kept as it is');
        expect(next.steps[1]!.disabled).toBe(true);
        expect(next.canvas).toEqual(sample().canvas);
    });

    it('opens a step’s panel on a press and writes a setting as one change', () => {
        const seen = draw();
        click(rowOf('s1'));
        expect(seen.onStepOpen).toHaveBeenCalledWith('s1');
        const field = document.querySelector<HTMLTextAreaElement>(
            '[data-field="message"] textarea',
        )!;
        act(() => {
            fireEvent.change(field, { target: { value: 'Your bike is ready to collect' } });
        });
        const [next, change] = seen.last()!;
        expect(change.kind).toBe('settings');
        expect(next.steps[0]!.branches![0]!.steps[0]!.settings).toEqual({
            message: 'Your bike is ready to collect',
        });
    });

    it('lifts a step with Space, walks it with the arrows and drops it with Space', () => {
        const seen = draw();
        focus(rowOf('w'));
        press(rowOf('w'), ' ');
        expect(document.querySelector('[data-slot="workflow-hint"]')).not.toBeNull();
        // One row up is the gap above "Send an email", inside the else branch.
        press(rowOf('w'), 'ArrowUp');
        press(rowOf('w'), ' ');
        const [next, change] = seen.last()!;
        expect(change.kind).toBe('move');
        expect(next.steps.map((s) => s.key)).toEqual(['msg']);
        expect(next.steps[0]!.branches![1]!.steps.map((s) => s.key)).toEqual(['w', 's2']);
    });

    it('never offers a place under a step that holds nothing', () => {
        const seen = draw();
        focus(rowOf('w'));
        press(rowOf('w'), ' ');
        press(rowOf('w'), 'ArrowUp');
        press(rowOf('w'), 'ArrowUp');
        press(rowOf('w'), 'ArrowRight');
        press(rowOf('w'), ' ');
        const [next] = seen.last()!;
        const s2 = next.steps[0]!.branches![1]!.steps.find((s) => s.key === 's2');
        expect(s2?.branches).toBeUndefined();
    });

    it('puts a carried step back with Escape and calls nothing back', () => {
        const seen = draw();
        focus(rowOf('w'));
        press(rowOf('w'), ' ');
        press(rowOf('w'), 'ArrowUp');
        press(document.activeElement!, 'Escape');
        expect(seen.onValueChange).not.toHaveBeenCalled();
        expect(document.querySelector('[data-slot="workflow-hint"]')).toBeNull();
    });

    it('undoes and redoes with Ctrl+Z and Ctrl+Shift+Z, each an update', () => {
        const seen = draw();
        click(rowOf('w'));
        click(offSwitch());
        press(rowOf('w'), 'z', { ctrlKey: true });
        expect(seen.last()![1].kind).toBe('undo');
        expect(seen.last()![0].steps[1]!.disabled).toBeUndefined();
        press(rowOf('w'), 'z', { ctrlKey: true, shiftKey: true });
        expect(seen.last()![1].kind).toBe('redo');
        expect(seen.last()![0].steps[1]!.disabled).toBe(true);
    });

    it('adds a step from the "Add a step" menu with its position, as one add', async () => {
        const seen = draw();
        click(rowOf('add:'));
        await settle();
        const item = document.querySelector<HTMLElement>('[data-testid="workflow-add-mail.send"]');
        expect(item).not.toBeNull();
        click(item!);
        await settle();
        const [next, change] = seen.last()!;
        expect(change.kind).toBe('add');
        expect(next.steps.map((s) => s.kind)).toEqual(['condition', 'wait', 'action']);
        const added = next.steps[2]!.key;
        const written = Object.keys(next.canvas!.positions).filter(
            (key) => !(key in sample().canvas!.positions),
        );
        expect(written).toContain(added);
        expect(written).not.toContain('s1');
        expect(document.querySelector('[data-slot="workflow-panel"]')).not.toBeNull();
        click(document.querySelector<HTMLElement>('[data-testid="workflow-undo"]')!);
        expect(document.querySelector('[data-slot="workflow-panel"]')).toBeNull();
    });

    it('lists the problems in a danger callout, each a link that opens the step', () => {
        const doc = sample();
        doc.steps[0]!.branches![0]!.steps[0]!.settings = {};
        const seen = draw({ defaultValue: doc });
        const link = document.querySelector<HTMLElement>('[data-slot="workflow-problem-link"]')!;
        expect(link.textContent).toContain('Message');
        click(link);
        expect(seen.onStepOpen).toHaveBeenCalledWith('s1');
        expect(document.querySelector('[data-slot="workflow-panel"]')).not.toBeNull();
    });

    it('runs a consumer’s onKeyDown first, and its preventDefault keeps the undo', () => {
        const seen = draw({ onKeyDown: (event) => event.preventDefault() });
        click(rowOf('w'));
        click(offSwitch());
        press(rowOf('w'), 'z', { ctrlKey: true });
        expect(seen.last()![1].kind).toBe('toggle');
    });
});

describe('WorkflowBuilder: read-only and the view', () => {
    it('draws no handles, menus or "Add a step" rows when readonly', () => {
        draw({ readonly: true });
        expect(document.querySelector('[data-slot="workflow-handle"]')).toBeNull();
        expect(document.querySelector('[data-type="add"]')).toBeNull();
        expect(document.querySelector('[data-testid="workflow-undo"]')).toBeNull();
    });

    it('writes the presentation into the object as a view change that is not undoable', () => {
        const seen = draw();
        click(document.querySelector<HTMLElement>('[data-testid="workflow-presentation-canvas"]')!);
        const [next, change] = seen.last()!;
        expect(change).toEqual({ kind: 'view', keys: [], undoable: false });
        expect(next.view?.presentation).toBe('canvas');
    });

    it('keeps the view out of the object with storeView off', () => {
        const seen = draw({ storeView: false });
        click(document.querySelector<HTMLElement>('[data-testid="workflow-presentation-canvas"]')!);
        expect(seen.onValueChange).not.toHaveBeenCalled();
        expect(seen.onViewChange.mock.calls[0]![0]).toMatchObject({ presentation: 'canvas' });
    });

    it('draws the canvas, and Alt with an arrow nudges a block as one place', () => {
        const seen = draw({
            defaultValue: { ...sample(), view: { presentation: 'canvas', zoom: 1, x: 0, y: 0 } },
        });
        const blocks = [...document.querySelectorAll<HTMLElement>('[data-slot="workflow-block"]')];
        expect(blocks.map((b) => b.getAttribute('data-key'))).toEqual([
            't',
            'msg',
            's1',
            's2',
            'w',
        ]);
        expect(document.querySelectorAll('[data-testid="workflow-placed"]').length).toBe(3);
        press(blocks[1]!, 'ArrowDown', { altKey: true });
        press(blocks[1]!, 'ArrowDown', { altKey: true, repeat: true });
        // Drawn where it goes while the key is held, written once as it is released.
        expect(seen.onValueChange).not.toHaveBeenCalled();
        act(() => {
            blocks[1]!.dispatchEvent(
                new KeyboardEvent('keyup', { key: 'ArrowDown', altKey: true, bubbles: true }),
            );
        });
        expect(seen.onValueChange).toHaveBeenCalledTimes(1);
        const [next, change] = seen.last()!;
        expect(change.kind).toBe('place');
        expect(next.canvas?.positions).toEqual({ t: { x: 0, y: 0 }, msg: { x: 0, y: 120 } });
        expect(document.querySelectorAll('[data-testid="workflow-placed"]').length).toBe(3);
    });

    it('draws a run on top and never writes it', () => {
        const seen = draw({
            run: { steps: { s1: { status: 'done', at: '10:42' } }, branches: { msg: 'b-text' } },
        });
        expect(rowOf('s1').querySelector('[data-slot="workflow-run"]')!.textContent).toContain(
            '10:42',
        );
        expect(rowOf('b-else').textContent).toContain('Not taken');
        expect(seen.onValueChange).not.toHaveBeenCalled();
    });

    it('draws the caller’s own text through the step render prop', () => {
        draw({ step: ({ title }) => <em>Step: {title}</em> });
        expect(rowOf('w').textContent).toContain('Step: Wait');
    });

    it('is drawn from its private parts', () => {
        expect([WorkflowOutline, WorkflowCanvas, WorkflowPanel].every(Boolean)).toBe(true);
    });
});

const menuRow = (testid: string) =>
    document.body.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

describe('WorkflowBuilder: the review', () => {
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
        draw({
            defaultValue: { ...sample(), view: { presentation: 'canvas', zoom: 1, x: 0, y: 0 } },
        });
        await settle();
        expect(document.querySelector('[data-slot="workflow-outline"]')).not.toBeNull();
        expect(document.querySelector('[data-slot="workflow-canvas"]')).toBeNull();
        click(rowOf('w'));
        await settle();
        const dialog = document.body.querySelector('[role="dialog"]');
        expect(dialog?.querySelector('[data-slot="workflow-panel"]')).not.toBeNull();
        expect(dialog?.contains(document.activeElement)).toBe(true);
    });

    it('moves the focus to the panel’s first field as a step opens', async () => {
        draw();
        click(rowOf('s1'));
        await settle();
        expect(document.activeElement?.closest('[data-field="message"]')).not.toBeNull();
    });

    it('prints every problem of a step in its panel, a reference out of scope included', () => {
        const doc = sample();
        doc.steps[1]!.settings = {
            ...doc.steps[1]!.settings,
            to: { $data: 'steps.nowhere.mobile' },
        };
        draw({ defaultValue: doc });
        click(rowOf('w'));
        expect(
            document.querySelector('[data-slot="workflow-panel-problems"]')?.textContent,
        ).not.toBe('');
    });

    it('offers Move up and Move down among a slot’s branches, and no Delete at its minimum', async () => {
        const doc = sample();
        doc.steps[0]!.branches!.splice(1, 0, { key: 'b-call', slot: 'elseIf', steps: [] });
        doc.steps[0]!.branches!.splice(2, 0, { key: 'b-mail', slot: 'elseIf', steps: [] });
        const seen = draw({ defaultValue: doc });
        const open = async (key: string) => {
            focus(rowOf(key));
            press(rowOf(key), 'F10', { shiftKey: true });
            await settle();
        };
        await open('b-text');
        expect(menuRow('workflow-action-delete')).toBeNull();
        expect(menuRow('workflow-action-up')).toBeNull();
        press(document.activeElement!, 'Escape');
        await settle();
        await open('b-mail');
        expect(menuRow('workflow-action-down')).toBeNull();
        click(menuRow('workflow-action-up')!);
        await settle();
        expect(seen.last()![0].steps[0]!.branches!.map((b) => b.key)).toEqual([
            'b-text',
            'b-mail',
            'b-call',
            'b-else',
        ]);
    });

    it('records one undo step for a run of typing in a field', async () => {
        const seen = draw();
        click(rowOf('s1'));
        const field = document.querySelector<HTMLTextAreaElement>(
            '[data-field="message"] textarea',
        )!;
        fireEvent.change(field, { target: { value: 'Your bike' } });
        fireEvent.change(field, { target: { value: 'Your bike is' } });
        fireEvent.change(field, { target: { value: 'Your bike is done' } });
        fireEvent.blur(field);
        expect(seen.onValueChange).toHaveBeenCalledTimes(3);
        click(document.querySelector<HTMLElement>('[data-testid="workflow-undo"]')!);
        expect(seen.last()![0].steps[0]!.branches![0]!.steps[0]!.settings!.message).toBe(
            'Your bike is ready',
        );
    });

    it('draws the retry’s wait and its backoff once a step is retried', () => {
        const seen = draw();
        click(rowOf('s2'));
        expect(document.querySelector('[data-field="$backoff"]')).toBeNull();
        fireEvent.change(document.querySelector('[data-field="$retry"] input')!, {
            target: { value: '2' },
        });
        expect(seen.last()![0].steps[0]!.branches![1]!.steps[0]!.retry).toEqual({
            attempts: 2,
            wait: { amount: 5, unit: 'minutes' },
        });
        expect(document.querySelector('[data-field="$retryWait"]')).not.toBeNull();
        expect(document.querySelector('[data-field="$backoff"]')).not.toBeNull();
    });

    it('draws the empty slot’s own words, and the builder’s when none is given', () => {
        draw({
            defaultValue: {
                version: 1,
                trigger: { key: 't', kind: 'trigger', type: 'job.done' },
                steps: [],
            },
        });
        expect(document.querySelector('[data-slot="workflow-empty"]')?.textContent).toBe(
            'No steps yet',
        );
    });

    it('selects nothing at the end of a pointer drag on the canvas, and keeps the ring 2px at a zoom', () => {
        const seen = draw({
            defaultValue: { ...sample(), view: { presentation: 'canvas', zoom: 1.5, x: 0, y: 0 } },
        });
        const block = document.querySelector<HTMLElement>(
            '[data-slot="workflow-block"][data-key="msg"]',
        )!;
        expect(block.style.width).toBe('348px');
        expect(block.style.transform).toBe('');
        fireEvent.pointerDown(block, { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
        fireEvent.pointerMove(block, { clientX: 70, clientY: 70, pointerId: 1 });
        fireEvent.pointerUp(block, { pointerId: 1 });
        fireEvent.click(block);
        expect(seen.last()![1].kind).toBe('place');
        expect(document.querySelector('[data-slot="workflow-panel"]')).toBeNull();
        expect(block.querySelector('[data-slot="workflow-block-title"]')).not.toBeNull();
    });

    it('opens a block’s menu with Shift+F10, adds a step after it, and climbs with ArrowLeft', async () => {
        const seen = draw({
            defaultValue: { ...sample(), view: { presentation: 'canvas', zoom: 1, x: 0, y: 0 } },
        });
        const block = (key: string) =>
            document.querySelector<HTMLElement>(`[data-slot="workflow-block"][data-key="${key}"]`)!;
        focus(block('s1'));
        // A step climbs to its branch's label, a treeitem too, and the label to its step.
        press(block('s1'), 'ArrowLeft');
        expect(document.activeElement?.getAttribute('data-key')).toBe('b-text');
        press(document.activeElement!, 'ArrowLeft');
        expect(document.activeElement?.getAttribute('data-key')).toBe('msg');
        expect(block('msg').getAttribute('aria-expanded')).toBe('true');
        press(block('s1'), 'F10', { shiftKey: true });
        await settle();
        click(menuRow('workflow-action-add-after')!);
        await settle();
        click(menuRow('workflow-add-mail.send')!);
        await settle();
        const [next, change] = seen.last()!;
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
const openData = async (field: string) => {
    fireEvent.click(
        document.querySelector<HTMLElement>(
            `[data-field="${field}"] [data-slot="search-select"] > button`,
        )!,
    );
    await settle();
};

describe('WorkflowBuilder: the review, the fields', () => {
    it('keeps a case value a number while what is typed reads as one', () => {
        const seen = draw({ defaultValue: shelfDoc(), catalogue: shelfCatalogue });
        click(rowOf('c1'));
        const input = () => document.querySelector('[data-field="$value"] input')!;
        fireEvent.change(input(), { target: { value: '4' } });
        expect(seen.last()![0].steps[0]!.branches![0]!.value).toBe(4);
        fireEvent.change(input(), { target: { value: 'four' } });
        expect(seen.last()![0].steps[0]!.branches![0]!.value).toBe('four');
    });

    it('groups a data field’s options by step and filters them by what the setting accepts', async () => {
        draw({ defaultValue: shelfDoc(), catalogue: shelfCatalogue });
        click(rowOf('sw'));
        await openData('value');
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
        press(document.activeElement!, 'Escape');
        await settle();
        click(rowOf('fe'));
        await openData('list');
        expect(optionLabels()).toEqual(['Parts used']);
    });

    it('keeps a reference with a problem as a chip in the danger tone, its error under it', () => {
        draw({ defaultValue: shelfDoc({ $data: 'steps.gone.total' }), catalogue: shelfCatalogue });
        click(rowOf('sw'));
        const field = document.querySelector('[data-field="value"]')!;
        expect(field.querySelector('[data-slot="workflow-data-stale"]')?.textContent).toBe(
            'steps.gone.total',
        );
        expect(field.querySelector('button[aria-invalid="true"]')).not.toBeNull();
        expect(field.textContent).toContain('Refers to a step that does not run before this one');
        // Drawn under its field, not again in the panel's list.
        expect(document.querySelector('[data-slot="workflow-panel-problems"]')).toBeNull();
    });

    it('keeps a reference to a step whose outputs are not known, with no chip and no problem', () => {
        const doc = shelfDoc({ $data: 'steps.mail.id' });
        doc.steps.unshift({ key: 'mail', kind: 'action', type: 'mail.send' });
        draw({ defaultValue: doc, catalogue: shelfCatalogue });
        click(rowOf('sw'));
        const field = document.querySelector('[data-field="value"]')!;
        expect(field.querySelector('[data-slot="workflow-data-stale"]')).toBeNull();
        expect(field.querySelector('[aria-invalid="true"]')).toBeNull();
        expect(field.textContent).toContain('Send an email: id');
    });

    it('reads a rule’s reference in the step’s words', () => {
        const doc = sample();
        doc.steps[0]!.branches![0]!.when!.rules[0] = {
            key: 'r1',
            field: 'customer.wantsText',
            operator: 'is',
            value: { $data: 'trigger.job.customer' },
        };
        draw({ defaultValue: doc });
        click(rowOf('b-text'));
        expect(
            document.querySelector('[data-slot="rule-builder-rule"]')!.getAttribute('aria-label'),
        ).toContain(': Customer');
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
        draw({ accepts: () => 'Emails stay where they are' });
        const rows = () => [
            ...document.querySelectorAll<HTMLElement>('[data-slot="workflow-row"]'),
        ];
        const spy = vi
            .spyOn(Element.prototype, 'getBoundingClientRect')
            .mockImplementation(function (this: Element) {
                const at = rows().indexOf(this as HTMLElement);
                if (at >= 0) return rect(at * 48, 48);
                const owner = rows().findIndex((el) => el.contains(this));
                if (owner >= 0) return rect(owner * 48 + 4, 40);
                if (this.getAttribute('role') === 'tree') return rect(0, rows().length * 48);
                return rect(0, 0);
            });
        await settle();
        const top = (key: string) => rows().indexOf(rowOf(key)) * 48;
        act(() => {
            rowOf('s2')
                .querySelector('[data-slot="workflow-handle"]')!
                .dispatchEvent(pointer('pointerdown', top('s2') + 24));
        });
        await settle();
        for (const y of [top('s2') + 60, top('w') + 24]) {
            act(() => {
                window.dispatchEvent(pointer('pointermove', y));
            });
            await settle();
        }
        act(() => {
            window.dispatchEvent(pointer('pointerup', top('w') + 24));
        });
        await settle();
        expect(document.querySelector('[data-slot="workflow-refusal"]')?.textContent).toBe(
            'Emails stay where they are',
        );
        spy.mockRestore();
    });
});

describe('WorkflowBuilder: wave 2', () => {
    const undo = () => click(document.querySelector<HTMLElement>('[data-testid="workflow-undo"]')!);
    const messageOf = (doc: WorkflowDocument) =>
        doc.steps[0]!.branches![0]!.steps[0]!.settings!.message;
    const textarea = () =>
        document.querySelector<HTMLTextAreaElement>('[data-field="message"] textarea')!;

    it('draws a template’s tokens as chips, and lists a stale one in the panel', () => {
        const doc = sample();
        doc.steps[0]!.branches![0]!.steps[0]!.settings = {
            message: 'Hi {{trigger.job.customer}}, see {{steps.gone.total}}',
        };
        draw({ defaultValue: doc });
        click(rowOf('s1'));
        const chips = [
            ...document.querySelectorAll<HTMLElement>(
                '[data-field="message"] [data-slot="workflow-token"]',
            ),
        ];
        expect(chips.map((chip) => chip.textContent)).toEqual([
            'A repair job is marked done: Customer',
            'steps.gone.total',
        ]);
        expect(chips.map((chip) => chip.getAttribute('data-stale'))).toEqual([null, '']);
        expect(
            document.querySelector('[data-slot="workflow-panel-problems"]')?.textContent,
        ).toContain('Refers to a step that does not run before this one');
    });

    it('inserts a field at the caret as one undo step of its own', async () => {
        const seen = draw();
        click(rowOf('s1'));
        textarea().setSelectionRange(4, 4);
        fireEvent.click(
            document.querySelector<HTMLElement>(
                '[data-field="message"] [data-slot="search-select"] > button',
            )!,
        );
        await settle();
        const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find(
            (el) => el.textContent?.trim() === 'Customer',
        )!;
        click(option);
        await settle();
        expect(messageOf(seen.last()![0])).toBe('Your{{trigger.job.customer}} bike is ready');
        undo();
        expect(messageOf(seen.last()![0])).toBe('Your bike is ready');
    });

    it('draws no Insert field control when readonly', () => {
        draw({ readonly: true });
        click(rowOf('s1'));
        expect(document.querySelector('[data-testid="workflow-insert-message"]')).toBeNull();
    });

    it('makes the unit and then the backoff two undo steps', async () => {
        const doc = sample();
        doc.steps[0]!.branches![1]!.steps[0]!.retry = {
            attempts: 2,
            wait: { amount: 5, unit: 'minutes' },
        };
        const seen = draw({ defaultValue: doc });
        click(rowOf('s2'));
        const retryOf = (next: WorkflowDocument) => next.steps[0]!.branches![1]!.steps[0]!.retry;
        const choose = async (field: string, name: string) => {
            const trigger = document.querySelector<HTMLElement>(
                `[data-field="${field}"] [data-slot="select-trigger"]`,
            )!;
            fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
            await settle();
            const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
                (el) => el.textContent?.trim() === name,
            )!;
            fireEvent.click(option);
            await settle();
        };
        await choose('$retryWait', 'Hours');
        await choose('$backoff', 'Twice as long');
        expect(retryOf(seen.last()![0])).toMatchObject({
            backoff: 'double',
            wait: { unit: 'hours' },
        });
        undo();
        expect(retryOf(seen.last()![0])).toEqual({
            attempts: 2,
            wait: { amount: 5, unit: 'hours' },
        });
        undo();
        expect(retryOf(seen.last()![0])!.wait.unit).toBe('minutes');
    });

    it('ends a run of typing after a second, and on blur', () => {
        vi.useFakeTimers();
        try {
            const seen = draw();
            click(rowOf('s1'));
            fireEvent.change(textarea(), { target: { value: 'A' } });
            act(() => vi.advanceTimersByTime(999));
            fireEvent.change(textarea(), { target: { value: 'AB' } });
            act(() => vi.advanceTimersByTime(1000));
            fireEvent.change(textarea(), { target: { value: 'ABC' } });
            fireEvent.blur(textarea());
            fireEvent.change(textarea(), { target: { value: 'ABCD' } });
            undo();
            expect(messageOf(seen.last()![0])).toBe('ABC');
            undo();
            expect(messageOf(seen.last()![0])).toBe('AB');
            undo();
            expect(messageOf(seen.last()![0])).toBe('Your bike is ready');
        } finally {
            vi.useRealTimers();
        }
    });

    it('writes the place a drag reaches at zoom 1.5 in the canvas’s own units', () => {
        const seen = draw({
            defaultValue: { ...sample(), view: { presentation: 'canvas', zoom: 1.5, x: 0, y: 0 } },
        });
        const block = document.querySelector<HTMLElement>(
            '[data-slot="workflow-block"][data-key="msg"]',
        )!;
        fireEvent.pointerDown(block, { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
        fireEvent.pointerMove(block, { clientX: 70, clientY: 40, pointerId: 1 });
        fireEvent.pointerUp(block, { pointerId: 1 });
        expect(seen.last()![1]).toMatchObject({ kind: 'place' });
        expect(seen.last()![0].canvas!.positions.msg).toEqual({ x: 40, y: 124 });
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
        draw();
        await settle();
        click(rowOf('s1'));
        await settle();
        const dialog = document.body.querySelector('[role="dialog"]')!;
        expect(document.activeElement?.closest('[data-field="message"]')).not.toBeNull();
        expect(dialog.contains(document.activeElement)).toBe(true);
    });

    it('closes the panel of a step an undo takes away', async () => {
        draw();
        click(rowOf('add:'));
        await settle();
        click(document.querySelector<HTMLElement>('[data-testid="workflow-add-mail.send"]')!);
        await settle();
        expect(document.querySelector('[data-slot="workflow-panel"]')).not.toBeNull();
        undo();
        expect(document.querySelector('[data-slot="workflow-panel"]')).toBeNull();
    });

    it('moves a branch up and down to its own slot’s neighbour, past another slot’s', async () => {
        const doc = sample();
        // A loaded order a builder would not make: an else-if after the else.
        doc.steps[0]!.branches!.splice(1, 0, { key: 'b-call', slot: 'elseIf', steps: [] });
        doc.steps[0]!.branches!.push({ key: 'b-late', slot: 'elseIf', steps: [] });
        const seen = draw({ defaultValue: doc });
        focus(rowOf('b-late'));
        press(rowOf('b-late'), 'F10', { shiftKey: true });
        await settle();
        click(menuRow('workflow-action-up')!);
        await settle();
        expect(seen.last()![0].steps[0]!.branches!.map((b) => b.key)).toEqual([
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
        view: { presentation: 'canvas' as const, zoom: 1, x: 0, y: 0 },
        canvas: { positions: { ...sample().canvas!.positions, w: { x: 400, y: 600 } } },
    });
    const block = (key: string) =>
        document.querySelector<HTMLElement>(`[data-slot="workflow-block"][data-key="${key}"]`)!;
    const status = () => document.body.querySelector('[role="status"]')?.textContent ?? '';

    it('lifts a block with Space, draws its place as a slot, and drops it with Space', async () => {
        const seen = draw({ defaultValue: canvasDoc() });
        focus(block('w'));
        press(block('w'), ' ');
        await settle();
        expect(block('w').getAttribute('data-carried')).toBe('');
        expect(status()).toContain('Wait');
        expect(document.querySelector('[data-slot="workflow-plus"]')).toBeNull();
        press(block('w'), 'ArrowUp');
        expect(document.querySelector('[data-slot="workflow-slot"]')?.textContent).toBe('Wait');
        press(block('w'), ' ');
        const [next, change] = seen.last()!;
        expect(change.kind).toBe('move');
        // ArrowUp walks one place up the drawn rows, before "Send an email" in the Else branch,
        // and the block is placed again there rather than kept at its stored point.
        expect(next.steps.map((step) => step.key)).toEqual(['msg']);
        expect(next.steps[0]!.branches!.map((b) => b.steps.map((step) => step.key))).toEqual([
            ['s1'],
            ['w', 's2'],
        ]);
        expect(next.canvas!.positions.w).not.toEqual({ x: 400, y: 600 });
        expect(document.querySelector('[data-slot="workflow-slot"]')).toBeNull();
    });

    it('puts a carried block back with Escape and writes nothing', async () => {
        const seen = draw({ defaultValue: canvasDoc() });
        focus(block('w'));
        press(block('w'), ' ');
        await settle();
        press(block('w'), 'ArrowUp');
        press(block('w'), 'Escape');
        expect(block('w').getAttribute('data-carried')).toBeNull();
        expect(seen.onValueChange).not.toHaveBeenCalled();
    });

    it('says the caller’s reason for a direction its accepts refuses', async () => {
        draw({ defaultValue: canvasDoc(), accepts: () => 'Waits stay at the top' });
        focus(block('w'));
        press(block('w'), ' ');
        await settle();
        press(block('w'), 'ArrowUp');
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
        const seen = draw({ defaultValue: canvasDoc() });
        const label = document.querySelector<HTMLElement>(
            '[data-slot="workflow-branch-label"][data-key="b-else"]',
        )!;
        expect(label.getAttribute('role')).toBe('treeitem');
        focus(label);
        press(label, 'F10', { shiftKey: true });
        await settle();
        click(menuRow('workflow-action-add')!);
        await settle();
        click(menuRow('workflow-add-mail.send')!);
        await settle();
        const [next] = seen.last()!;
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
        draw({ catalogue: grouped });
        click(rowOf('add:'));
        await settle();
    };
    const menu = () =>
        document.body.querySelector<HTMLElement>('[data-testid="workflow-add-menu"]');
    const search = () =>
        document.body.querySelector<HTMLInputElement>('[data-testid="workflow-add-search"]')!;
    const type = async (text: string) => {
        act(() => {
            fireEvent.change(search(), { target: { value: text } });
        });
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
        press(search(), 'w');
        await settle();
        expect(document.activeElement).toBe(search());
        press(search(), 'ArrowDown');
        await settle();
        expect(document.activeElement?.getAttribute('data-testid')).toBe('workflow-add-part.order');
    });

    it('draws nothing while it is shut', async () => {
        render(
            <WorkflowAddMenu
                open={false}
                onOpenChange={() => {}}
                point={{ x: 0, y: 0 }}
                entries={[{ label: 'Wait', testid: 'workflow-add-wait', handler: () => {} }]}
                label="Add a step"
                searchLabel="Search steps"
                noMatch="No step matches"
                returnFocus={() => null}
            />,
        );
        await settle();
        expect(menu()).toBeNull();
    });

    it('closes with Escape and gives the focus back to the row that opened it', async () => {
        await openMenu();
        press(search(), 'Escape');
        await settle();
        expect(menu()).toBeNull();
        expect(document.activeElement).toBe(rowOf('add:'));
    });

    it('goes back to the search field with ArrowUp on the first row, and stays inside the rows below it', async () => {
        await openMenu();
        press(search(), 'ArrowDown');
        await settle();
        const first = document.activeElement!;
        expect(first.getAttribute('data-testid')).toBe('workflow-add-part.order');
        const event = new KeyboardEvent('keydown', {
            key: 'ArrowUp',
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            first.dispatchEvent(event);
        });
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
    const block = (key: string, root: ParentNode = document) =>
        root.querySelector<HTMLElement>(`[data-slot="workflow-block"][data-key="${key}"]`)!;
    const keyOn = (el: Element, key: string, init: KeyboardEventInit = {}) => {
        const event = new KeyboardEvent('keydown', {
            key,
            bubbles: true,
            cancelable: true,
            ...init,
        });
        act(() => {
            el.dispatchEvent(event);
        });
        return event;
    };
    const textarea = () =>
        document.querySelector<HTMLTextAreaElement>('[data-field="message"] textarea')!;
    const undoButton = () =>
        document.querySelector<HTMLButtonElement>('[data-testid="workflow-undo"]')!;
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
    function drawControlled(value: WorkflowDocument) {
        const onValueChange = vi.fn<(value: WorkflowDocument, change: WorkflowChange) => void>();
        const view = render(
            <WorkflowBuilder
                value={value}
                onValueChange={onValueChange}
                catalogue={catalogue}
                label="Pick-up messages"
            />,
        );
        const load = (next: WorkflowDocument) =>
            view.rerender(
                <WorkflowBuilder
                    value={next}
                    onValueChange={onValueChange}
                    catalogue={catalogue}
                    label="Pick-up messages"
                />,
            );
        const last = () => onValueChange.mock.calls[onValueChange.mock.calls.length - 1];
        return { load, last };
    }

    it('ends a run of typing when a new object loads, so the next one is its own undo step', async () => {
        const seen = drawControlled(sample());
        click(rowOf('s1'));
        fireEvent.change(textarea(), { target: { value: 'A' } });
        const loaded = sample();
        loaded.steps[0]!.branches![0]!.steps[0]!.settings = { message: 'Loaded' };
        seen.load(loaded);
        await settle();
        expect(undoButton().disabled).toBe(true);
        fireEvent.change(textarea(), { target: { value: 'LoadedB' } });
        expect(undoButton().disabled).toBe(false);
        click(undoButton());
        expect(seen.last()![0].steps[0]!.branches![0]!.steps[0]!.settings!.message).toBe('Loaded');
    });

    it('names a built-in step by its title, not its kind, in a reference to a field it does not give', () => {
        const doc = sample();
        doc.steps.push({
            key: 's3',
            kind: 'action',
            type: 'text.send',
            settings: { message: 'Back {{steps.w.until}}' },
        });
        draw({ defaultValue: doc });
        click(rowOf('s3'));
        const chip = document.querySelector<HTMLElement>(
            '[data-field="message"] [data-slot="workflow-token"]',
        )!;
        // The wait runs before and gives nothing, so the token names a field it does not give.
        expect(chip.getAttribute('data-stale')).toBe('');
        const title = rowOf('w').querySelector('[data-slot="workflow-title"]')!.textContent;
        expect(chip.textContent).toBe(`${title}: until`);
        expect(chip.textContent).not.toMatch(/^wait/);
        expect(
            document.querySelector('[data-slot="workflow-panel-problems"]')?.textContent,
        ).toContain('Refers to a field that step does not give');
    });

    it('closes the panel of a step a new object does not hold', async () => {
        const seen = drawControlled(sample());
        click(rowOf('s2'));
        expect(document.querySelector('[data-slot="workflow-panel"]')).not.toBeNull();
        const loaded = sample();
        loaded.steps[0]!.branches![1]!.steps = [];
        seen.load(loaded);
        await settle();
        expect(document.querySelector('[data-slot="workflow-panel"]')).toBeNull();
        // A row the new object holds still opens its panel.
        click(rowOf('s1'));
        expect(document.querySelector('[data-slot="workflow-panel"]')).not.toBeNull();
    });

    it('draws the panel in the phone’s sheet with no card of its own', async () => {
        sheetMedia();
        draw();
        await settle();
        click(rowOf('s1'));
        await settle();
        const panel = document.body.querySelector<HTMLElement>(
            '[role="dialog"] [data-slot="workflow-panel"]',
        )!;
        expect(panel.className).toBe('grid gap-3');
        expect(panel.className).not.toContain('bg-card');
        expect(panel.className).not.toContain('ring-1');
    });

    it('ignores a held Space or Enter while carrying, and drops once on a fresh press', async () => {
        const seen = draw({ defaultValue: canvasDoc() });
        focus(block('w'));
        keyOn(block('w'), ' ');
        await settle();
        expect(block('w').getAttribute('data-carried')).toBe('');
        // The key that lifted it, still held, neither drops it nor lifts it again.
        expect(keyOn(block('w'), ' ', { repeat: true }).defaultPrevented).toBe(true);
        keyOn(block('w'), 'ArrowUp');
        expect(keyOn(block('w'), 'Enter', { repeat: true }).defaultPrevented).toBe(true);
        expect(block('w').getAttribute('data-carried')).toBe('');
        expect(seen.onValueChange).not.toHaveBeenCalled();
        keyOn(block('w'), 'Enter');
        expect(block('w').getAttribute('data-carried')).toBeNull();
        expect(seen.onValueChange).toHaveBeenCalledTimes(1);
        expect(seen.last()![1].kind).toBe('move');
    });

    it('drops with Tab and lets the browser move the focus on', async () => {
        const seen = draw({ defaultValue: canvasDoc() });
        focus(block('w'));
        keyOn(block('w'), ' ');
        await settle();
        keyOn(block('w'), 'ArrowUp');
        const tab = keyOn(block('w'), 'Tab');
        expect(tab.defaultPrevented).toBe(false);
        expect(block('w').getAttribute('data-carried')).toBeNull();
        expect(seen.last()![1].kind).toBe('move');
    });

    it('puts a carried block back when the focus leaves it, and writes nothing', async () => {
        const seen = draw({ defaultValue: canvasDoc() });
        focus(block('w'));
        keyOn(block('w'), ' ');
        await settle();
        keyOn(block('w'), 'ArrowUp');
        focus(block('msg'));
        await settle();
        expect(block('w').getAttribute('data-carried')).toBeNull();
        expect(document.querySelector('[data-slot="workflow-slot"]')).toBeNull();
        expect(seen.onValueChange).not.toHaveBeenCalled();
    });

    it('lifts a block from Move in its menu, with the focus on the block and the outline’s lift', async () => {
        draw({ defaultValue: canvasDoc() });
        focus(block('w'));
        keyOn(block('w'), 'F10', { shiftKey: true });
        await settle();
        click(menuRow('workflow-action-move')!);
        await settle();
        expect(block('w').getAttribute('data-carried')).toBe('');
        expect(document.activeElement).toBe(block('w'));
        // The carried block takes the outline's lifted edge, not the pointer's grab.
        expect(block('w').classList).toContain(
            'shadow-[inset_0_0_0_2px_var(--primary),0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]',
        );
        expect(block('w').classList).not.toContain('cursor-grabbing');
        keyOn(block('w'), 'ArrowUp');
        // The slot's words are a span of their own, so a long name ends in an ellipsis.
        const slot = document.querySelector<HTMLElement>('[data-slot="workflow-slot"]')!;
        expect(slot.querySelector('span')!.className).toBe('max-w-full min-w-0 truncate');
        expect(slot.classList).not.toContain('truncate');
    });

    it('mirrors the "+" and the slot on a right-to-left page by their left alone', async () => {
        const ltrHost = document.createElement('div');
        const rtlHost = document.createElement('div');
        rtlHost.dir = 'rtl';
        rtlHost.style.direction = 'rtl';
        document.body.append(ltrHost, rtlHost);
        for (const host of [ltrHost, rtlHost]) {
            render(
                <WorkflowBuilder
                    defaultValue={canvasDoc()}
                    catalogue={catalogue}
                    label="Pick-up messages"
                />,
                { container: host },
            );
        }
        await settle();
        const width = Number(
            rtlHost.querySelector('[data-slot="workflow-lines"]')!.getAttribute('width'),
        );
        const lefts = (host: HTMLElement) =>
            [...host.querySelectorAll<HTMLElement>('[data-slot="workflow-plus"]')].map((plus) =>
                Number.parseFloat(plus.style.left),
            );
        expect(lefts(ltrHost).length).toBeGreaterThan(0);
        expect(lefts(rtlHost)).toEqual(lefts(ltrHost).map((left) => width - left));
        for (const plus of rtlHost.querySelectorAll('[data-slot="workflow-plus"]')) {
            expect(plus.classList).toContain('-translate-x-1/2');
            expect(plus.classList).not.toContain('rtl:translate-x-1/2');
            // A 24px hit area round the 20px drawing.
            expect(plus.classList).toContain('size-5');
            expect(plus.classList).toContain('after:-inset-0.5');
        }
        const slotOf = (host: HTMLElement) =>
            host.querySelector<HTMLElement>('[data-slot="workflow-slot"]')!;
        // Each in turn: the focus leaving one canvas puts its carried block back.
        const slotLefts: number[] = [];
        for (const host of [ltrHost, rtlHost]) {
            focus(block('w', host));
            keyOn(block('w', host), ' ');
            await settle();
            keyOn(block('w', host), 'ArrowUp');
            slotLefts.push(Number.parseFloat(slotOf(host).style.left));
        }
        expect(slotLefts[1]).toBe(width - slotLefts[0]!);
        expect(slotOf(rtlHost).classList).toContain('-translate-x-1/2');
        expect(slotOf(rtlHost).classList).not.toContain('rtl:translate-x-1/2');
        expect(
            rtlHost.querySelector('[data-slot="workflow-branch-label"]')!.classList,
        ).not.toContain('rtl:translate-x-1/2');
    });
});
