import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { defineComponent, h, ref, type PropType } from 'vue';
import Dialog from '../dialog/Dialog.vue';
import TimelineRows from './TimelineRows.vue';
import type { TimelineBlock, TimelineRow, TimelineRowsAnswer, TimelineRowsChange } from './types';

const ROWS: TimelineRow[] = [
    { id: 'bench-1', label: 'Bench 1', window: { start: '09:00', end: '15:00' } },
    { id: 'bench-2', label: 'Bench 2', window: { start: '13:00', end: '17:00' } },
];

const BLOCKS: TimelineBlock[] = [
    { id: 'truing', rowId: 'bench-1', start: '09:00', end: '10:30', title: 'Wheel truing' },
    {
        id: 'brakes',
        rowId: 'bench-1',
        start: '10:00',
        end: '11:00',
        title: 'Brake bleed',
        tone: 'warning',
    },
    { id: 'chain', rowId: 'bench-1', start: '12:00', end: '13:00', title: 'Chain swap' },
    {
        id: 'fork',
        rowId: 'bench-2',
        start: '14:00',
        end: '15:00',
        title: 'Fork service',
        locked: true,
    },
];

const mounted: VueWrapper[] = [];
let layout: MockInstance | null = null;
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    layout?.mockRestore();
    layout = null;
    document.body.innerHTML = '';
});

const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const changes: TimelineRowsChange[] = [];

/** The caller: writes a change it keeps into its blocks, unless `answer` answers for it. */
const Host = defineComponent({
    props: {
        answer: {
            type: Function as PropType<(change: TimelineRowsChange) => TimelineRowsAnswer>,
            default: undefined,
        },
        readonly: { type: Boolean, default: false },
        rows: { type: Array as PropType<TimelineRow[]>, default: () => ROWS },
        initial: { type: Array as PropType<TimelineBlock[]>, default: () => BLOCKS },
        hide: { type: String, default: '' },
    },
    emits: ['open'],
    setup(props, { emit }) {
        const blocks = ref(props.initial.slice());
        const selected = ref<string | null>(null);
        return () =>
            h(TimelineRows, {
                rows: props.rows,
                blocks: blocks.value.filter((one) => one.id !== props.hide),
                readonly: props.readonly,
                selected: selected.value,
                'onUpdate:selected': (id: string | null) => (selected.value = id),
                onOpen: (block: TimelineBlock) => emit('open', block),
                onChange: (change: TimelineRowsChange) => {
                    changes.push(change);
                    const answer = props.answer?.(change);
                    const keep = (value: boolean | string | void) => {
                        if (value === false || typeof value === 'string') return;
                        blocks.value = blocks.value.map((block) =>
                            block.id === change.id
                                ? {
                                      ...block,
                                      rowId: change.rowId,
                                      start: change.start,
                                      end: change.end,
                                  }
                                : block,
                        );
                    };
                    if (answer instanceof Promise) void answer.then(keep, () => undefined);
                    else keep(answer);
                    return answer;
                },
            });
    },
});

function render(props: Record<string, unknown> = {}) {
    changes.length = 0;
    const wrapper = mount(Host, { props, attachTo: document.body });
    mounted.push(wrapper);
    return wrapper;
}

const block = (wrapper: VueWrapper, id: string) =>
    wrapper.find<HTMLButtonElement>(`[data-slot="timeline-rows-block"][data-block="${id}"]`);
const live = (wrapper: VueWrapper) => wrapper.find('[data-slot="timeline-rows-live"]').text();

async function key(wrapper: VueWrapper, id: string, name: string, init: KeyboardEventInit = {}) {
    const element = block(wrapper, id).element;
    element.focus();
    element.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
    );
    await flushPromises();
}

/** A key on whatever holds the focus, which the test does not move first. */
async function press(name: string, init: KeyboardEventInit = {}) {
    (document.activeElement ?? document.body).dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
    );
    await flushPromises();
}

/** A control outside the rows, for the focus to move to. */
function elsewhere(): HTMLButtonElement {
    const button = document.createElement('button');
    button.textContent = 'Elsewhere';
    document.body.append(button);
    return button;
}

describe('TimelineRows', () => {
    it('draws a named group per row, with its window as its second line', () => {
        const wrapper = render();
        const groups = wrapper.findAll('[role="group"]');
        expect(groups).toHaveLength(2);
        // Two references, which a name joins with a space: "Bench 1 09:00–15:00".
        const names = groups[0]!
            .attributes('aria-labelledby')!
            .split(' ')
            .map((id) => document.getElementById(id)!.textContent);
        expect(names).toEqual(['Bench 1', '09:00–15:00']);
        expect(groups[1]!.find('[data-slot="timeline-rows-label"]').text()).toContain(
            '13:00–17:00',
        );
    });

    it('names each block by its title, its row and its times', () => {
        const wrapper = render();
        expect(block(wrapper, 'brakes').attributes('aria-label')).toBe(
            'Brake bleed, Bench 1, 10:00 to 11:00',
        );
        expect(block(wrapper, 'brakes').text()).toContain('10:00–11:00');
    });

    it('stacks overlapping blocks into lanes, and the row grows', () => {
        const wrapper = render();
        const axes = wrapper.findAll('[data-slot="timeline-rows-axis"]');
        expect(axes[0]!.attributes('style')).toContain('height: 84px');
        expect(axes[1]!.attributes('style')).toContain('height: 44px');
        expect(block(wrapper, 'truing').attributes('style')).toContain('top: 4px');
        expect(block(wrapper, 'brakes').attributes('style')).toContain('top: 44px');
        expect(block(wrapper, 'chain').attributes('style')).toContain('top: 4px');
    });

    it('draws the closed time outside a window, hidden', () => {
        const wrapper = render();
        const closed = wrapper.findAll('[data-slot="timeline-rows-closed"]');
        // Bench 1 closes at 15:00 before the axis's 17:00; Bench 2 opens at 13:00 after 09:00.
        expect(closed).toHaveLength(2);
        expect(closed[0]!.classes()).toContain('border-s');
        expect(closed[1]!.classes()).toContain('border-e');
        expect(closed.every((part) => part.attributes('aria-hidden') === 'true')).toBe(true);
    });

    it('is one tab stop with a roving tabindex, the arrows moving it', async () => {
        const wrapper = render();
        const stops = wrapper
            .findAll('[data-slot="timeline-rows-block"]')
            .filter((part) => part.attributes('tabindex') === '0');
        expect(stops.map((part) => part.attributes('data-block'))).toEqual(['truing']);
        await key(wrapper, 'truing', 'ArrowRight');
        expect(document.activeElement).toBe(block(wrapper, 'brakes').element);
        expect(block(wrapper, 'brakes').attributes('tabindex')).toBe('0');
        await key(wrapper, 'brakes', 'End');
        expect(document.activeElement).toBe(block(wrapper, 'chain').element);
        await key(wrapper, 'chain', 'ArrowDown');
        expect(document.activeElement).toBe(block(wrapper, 'fork').element);
        await key(wrapper, 'fork', 'ArrowDown');
        expect(document.activeElement).toBe(block(wrapper, 'fork').element);
    });

    it('selects the focused block and draws its edge handles', async () => {
        const wrapper = render();
        expect(wrapper.findAll('[data-slot="timeline-rows-handle"]')).toHaveLength(0);
        block(wrapper, 'chain').element.focus();
        await flushPromises();
        expect(block(wrapper, 'chain').attributes('data-selected')).toBe('');
        expect(block(wrapper, 'chain').findAll('[data-slot="timeline-rows-handle"]')).toHaveLength(
            2,
        );
        // A locked block selects and draws none.
        block(wrapper, 'fork').element.focus();
        await flushPromises();
        expect(wrapper.findAll('[data-slot="timeline-rows-handle"]')).toHaveLength(0);
    });

    it('opens a block at rest on Enter and on a double click', async () => {
        const wrapper = render();
        await key(wrapper, 'fork', 'Enter');
        await block(wrapper, 'chain').trigger('dblclick');
        expect(wrapper.emitted('open')!.map(([opened]) => (opened as TimelineBlock).id)).toEqual([
            'fork',
            'chain',
        ]);
    });

    describe('the keyboard carry', () => {
        it('lifts on Space, moves a step, changes the end, and drops with one change', async () => {
            const wrapper = render();
            await key(wrapper, 'chain', ' ');
            expect(live(wrapper)).toBe('Chain swap picked up, Bench 1, 12:00 to 13:00.');
            expect(block(wrapper, 'chain').attributes('data-carried')).toBe('');
            expect(wrapper.find('[data-slot="timeline-rows-hint"]').exists()).toBe(true);
            await key(wrapper, 'chain', 'ArrowRight');
            expect(live(wrapper)).toBe('Bench 1, 12:15 to 13:15.');
            await key(wrapper, 'chain', 'ArrowRight', { shiftKey: true });
            expect(live(wrapper)).toBe('Bench 1, 12:15 to 13:30.');
            await key(wrapper, 'chain', ' ');
            expect(changes).toEqual([
                expect.objectContaining({
                    id: 'chain',
                    rowId: 'bench-1',
                    start: '12:15',
                    end: '13:30',
                    by: 'key',
                    from: { rowId: 'bench-1', start: '12:00', end: '13:00' },
                }),
            ]);
            expect(live(wrapper)).toBe('Chain swap dropped in Bench 1, 12:15 to 13:30.');
            expect(block(wrapper, 'chain').attributes('aria-label')).toBe(
                'Chain swap, Bench 1, 12:15 to 13:30',
            );
        });

        it('clamps to the window and moves to a row that holds the block', async () => {
            const wrapper = render();
            await key(wrapper, 'chain', ' ');
            for (let i = 0; i < 12; i += 1) await key(wrapper, 'chain', 'ArrowRight');
            expect(live(wrapper)).toBe('Bench 1, 14:00 to 15:00.');
            await key(wrapper, 'chain', 'ArrowDown');
            expect(live(wrapper)).toBe('Bench 2, 14:00 to 15:00.');
            expect(document.activeElement).toBe(block(wrapper, 'chain').element);
            await key(wrapper, 'chain', 'Enter');
            expect(changes[0]).toMatchObject({ rowId: 'bench-2', start: '14:00', end: '15:00' });
        });

        it('puts the block back on Escape, and asks nothing', async () => {
            const wrapper = render();
            await key(wrapper, 'chain', ' ');
            await key(wrapper, 'chain', 'ArrowLeft');
            await key(wrapper, 'chain', 'Escape');
            expect(live(wrapper)).toBe('Cancelled. Chain swap is back in Bench 1, 12:00 to 13:00.');
            expect(changes).toEqual([]);
            expect(block(wrapper, 'chain').attributes('data-carried')).toBeUndefined();
        });

        it('acts once on a held Space, and never lifts a locked block or in readonly', async () => {
            const wrapper = render();
            await key(wrapper, 'chain', ' ', { repeat: true });
            expect(block(wrapper, 'chain').attributes('data-carried')).toBeUndefined();
            await key(wrapper, 'fork', ' ');
            expect(block(wrapper, 'fork').attributes('data-carried')).toBeUndefined();
            const still = render({ readonly: true });
            await key(still, 'chain', ' ');
            expect(block(still, 'chain').attributes('data-carried')).toBeUndefined();
        });

        it('drops on Tab', async () => {
            const wrapper = render();
            await key(wrapper, 'chain', ' ');
            await key(wrapper, 'chain', 'ArrowLeft');
            await key(wrapper, 'chain', 'Tab');
            expect(changes[0]).toMatchObject({ start: '11:45', end: '12:45', by: 'key' });
        });
    });

    describe('the answer', () => {
        it('puts the block back on false', async () => {
            const wrapper = render({ answer: () => false });
            await key(wrapper, 'chain', ' ');
            await key(wrapper, 'chain', 'ArrowRight');
            await key(wrapper, 'chain', ' ');
            expect(block(wrapper, 'chain').attributes('aria-label')).toContain('12:00 to 13:00');
            expect(live(wrapper)).toBe('Cancelled. Chain swap is back in Bench 1, 12:00 to 13:00.');
        });

        it('says a refusal with its reason, assertively', async () => {
            const wrapper = render({ answer: () => 'Bench 2 is not open then' });
            await key(wrapper, 'chain', ' ');
            await key(wrapper, 'chain', 'ArrowRight');
            await key(wrapper, 'chain', ' ');
            expect(wrapper.find('[data-slot="timeline-rows-alert"]').text()).toBe(
                'Chain swap was not moved: Bench 2 is not open then',
            );
            expect(block(wrapper, 'chain').attributes('aria-label')).toContain('12:00 to 13:00');
        });

        it('waits for a promise, drawn where it was dropped, and lifts nothing meanwhile', async () => {
            let resolve: (value: boolean) => void = () => undefined;
            const wrapper = render({
                answer: () => new Promise<boolean>((done) => (resolve = done)),
            });
            await key(wrapper, 'chain', ' ');
            await key(wrapper, 'chain', 'ArrowRight');
            await key(wrapper, 'chain', ' ');
            expect(block(wrapper, 'chain').attributes('aria-busy')).toBe('true');
            expect(block(wrapper, 'chain').attributes('aria-label')).toContain('12:15 to 13:15');
            await key(wrapper, 'truing', ' ');
            expect(block(wrapper, 'truing').attributes('data-carried')).toBeUndefined();
            resolve(false);
            await flushPromises();
            await wait();
            expect(block(wrapper, 'chain').attributes('aria-busy')).toBeUndefined();
            expect(block(wrapper, 'chain').attributes('aria-label')).toContain('12:00 to 13:00');
        });

        it('puts the block back when the answer throws', async () => {
            const wrapper = render({
                answer: () => {
                    throw new Error('no');
                },
            });
            await key(wrapper, 'chain', ' ');
            await key(wrapper, 'chain', 'ArrowRight');
            await key(wrapper, 'chain', ' ');
            expect(block(wrapper, 'chain').attributes('aria-label')).toContain('12:00 to 13:00');
        });
    });

    describe('the pointer', () => {
        function rect(left: number, top: number, width: number, height: number): DOMRect {
            const box = { left, top, width, height, right: left + width, bottom: top + height };
            return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
        }
        /** Each row's axis is 480px from x = 160, one pixel a minute of 09:00 to 17:00. */
        function layOut() {
            layout = vi
                .spyOn(Element.prototype, 'getBoundingClientRect')
                .mockImplementation(function (this: Element) {
                    const axes = [...document.querySelectorAll('[data-slot="timeline-rows-axis"]')];
                    const at = axes.indexOf(this);
                    if (at >= 0) return rect(160, at * 100, 480, 84);
                    return rect(0, 0, 0, 0);
                });
        }
        const pointer = (type: string, x: number, y: number) =>
            new PointerEvent(type, {
                bubbles: true,
                cancelable: true,
                pointerId: 1,
                pointerType: 'mouse',
                isPrimary: true,
                button: 0,
                buttons: type === 'pointerup' ? 0 : 1,
                clientX: x,
                clientY: y,
            });
        async function dragFrom(target: Element, from: [number, number], to: [number, number]) {
            await wait();
            target.dispatchEvent(pointer('pointerdown', ...from));
            await flushPromises();
            window.dispatchEvent(pointer('pointermove', from[0] + 10, from[1]));
            await flushPromises();
            window.dispatchEvent(pointer('pointermove', ...to));
            await flushPromises();
        }
        async function release(at: [number, number]) {
            window.dispatchEvent(pointer('pointerup', ...at));
            await flushPromises();
            await wait();
        }

        it('moves a block along the axis, snapped, and onto a row that holds it', async () => {
            const wrapper = render();
            layOut();
            // Chain swap, 12:00 to 13:00, is pressed at 12:30 (x = 160 + 210).
            await dragFrom(block(wrapper, 'chain').element, [370, 20], [407, 120]);
            const copy = wrapper.find('[data-slot="timeline-rows-copy"]');
            expect(copy.exists()).toBe(true);
            expect(block(wrapper, 'chain').classes()).toContain('opacity-40');
            await release([407, 120]);
            expect(changes).toEqual([
                expect.objectContaining({
                    id: 'chain',
                    rowId: 'bench-2',
                    start: '13:00',
                    end: '14:00',
                    by: 'pointer',
                }),
            ]);
        });

        it('is clamped to its window, and a drop where it was asks nothing', async () => {
            const wrapper = render();
            layOut();
            // Before 09:00 the block stays at its window's start, which is where it was.
            await dragFrom(block(wrapper, 'truing').element, [200, 20], [100, 20]);
            await release([100, 20]);
            expect(changes).toEqual([]);
            await dragFrom(block(wrapper, 'truing').element, [200, 20], [560, 20]);
            await release([560, 20]);
            expect(changes[0]).toMatchObject({ rowId: 'bench-1', start: '13:30', end: '15:00' });
        });

        it("resizes from a selected block's end handle", async () => {
            const wrapper = render();
            layOut();
            block(wrapper, 'chain').element.focus();
            await flushPromises();
            const end = block(wrapper, 'chain').find('[data-edge="end"]').element;
            await dragFrom(end, [400, 20], [430, 20]);
            await release([430, 20]);
            expect(changes[0]).toMatchObject({ start: '12:00', end: '13:30', by: 'pointer' });
        });

        it('keeps a block in its own row over a row that cannot hold it, clamped', async () => {
            const wrapper = render({
                rows: [
                    ...ROWS,
                    { id: 'bench-3', label: 'Bench 3', window: { start: '16:00', end: '16:30' } },
                ],
            });
            layOut();
            await dragFrom(block(wrapper, 'chain').element, [370, 20], [407, 220]);
            await release([407, 220]);
            expect(changes).toEqual([
                expect.objectContaining({
                    id: 'chain',
                    rowId: 'bench-1',
                    start: '12:30',
                    end: '13:30',
                }),
            ]);
        });

        it('never drags a locked block', async () => {
            const wrapper = render();
            layOut();
            await dragFrom(block(wrapper, 'fork').element, [500, 120], [560, 120]);
            await release([560, 120]);
            expect(wrapper.find('[data-slot="timeline-rows-copy"]').exists()).toBe(false);
            expect(changes).toEqual([]);
        });
    });

    describe('fix wave', () => {
        it('names a row whose id holds a space', () => {
            const wrapper = render({
                rows: [
                    { id: 'bench one', label: 'Bench 1', window: { start: '09:00', end: '15:00' } },
                ],
                initial: [],
            });
            const names = wrapper
                .find('[role="group"]')
                .attributes('aria-labelledby')!
                .split(' ')
                .map((id) => document.getElementById(id)?.textContent);
            expect(names).toEqual(['Bench 1', '09:00–15:00']);
        });

        it('opens the block under a press with no pointer down, as a screen reader clicks', async () => {
            const wrapper = render();
            (block(wrapper, 'chain').element as HTMLElement).click();
            await flushPromises();
            expect(block(wrapper, 'chain').attributes('data-selected')).toBe('');
        });

        it('opens once on a held Enter', async () => {
            const wrapper = render();
            await key(wrapper, 'chain', 'Enter');
            await key(wrapper, 'chain', 'Enter', { repeat: true });
            expect(wrapper.emitted('open')).toHaveLength(1);
        });

        it('opens the selected movable block, so its touch handles reach past it', async () => {
            const wrapper = render();
            expect(block(wrapper, 'chain').classes()).not.toContain('overflow-visible');
            block(wrapper, 'chain').element.focus();
            await flushPromises();
            expect(block(wrapper, 'chain').classes()).toContain('overflow-visible');
            expect(block(wrapper, 'chain').classes()).not.toContain('overflow-hidden');
            // A locked block draws no handles and stays clipped.
            block(wrapper, 'fork').element.focus();
            await flushPromises();
            expect(block(wrapper, 'fork').classes()).toContain('overflow-hidden');
        });

        it('keeps the other blocks in their lanes while one is carried', async () => {
            const wrapper = render({
                initial: [
                    { id: 'a', rowId: 'bench-1', start: '09:00', end: '10:00', title: 'Truing' },
                    { id: 'b', rowId: 'bench-1', start: '09:30', end: '11:00', title: 'Brakes' },
                    { id: 'c', rowId: 'bench-1', start: '10:00', end: '12:00', title: 'Chain' },
                ],
            });
            const top = (id: string) =>
                /top: (\d+)px/.exec(block(wrapper, id).attributes('style')!)![1];
            expect([top('a'), top('b'), top('c')]).toEqual(['4', '44', '4']);
            await key(wrapper, 'a', ' ');
            await press('ArrowRight');
            // c keeps lane 0; the carried block takes a third lane of its own.
            expect([top('a'), top('b'), top('c')]).toEqual(['84', '44', '4']);
            await press('ArrowLeft');
            expect([top('a'), top('b'), top('c')]).toEqual(['4', '44', '4']);
            await press('Escape');
        });

        it('keeps the focus on the block after a drop and after a refusal', async () => {
            const wrapper = render({
                answer: (change: TimelineRowsChange) =>
                    change.start === '12:30' ? 'No' : undefined,
            });
            await key(wrapper, 'chain', ' ');
            await press('ArrowRight');
            await press(' ');
            expect(changes).toHaveLength(1);
            expect(document.activeElement).toBe(block(wrapper, 'chain').element);
            await press(' ');
            await press('ArrowRight');
            await press('Enter');
            expect(wrapper.find('[data-slot="timeline-rows-alert"]').text()).toContain('No');
            expect(document.activeElement).toBe(block(wrapper, 'chain').element);
        });

        it('never takes the focus back on a late answer after a Tab drop', async () => {
            let resolve: (value: boolean) => void = () => undefined;
            const wrapper = render({
                answer: () => new Promise<boolean>((done) => (resolve = done)),
            });
            const other = elsewhere();
            await key(wrapper, 'chain', ' ');
            await press('ArrowRight');
            await press('Tab');
            // The browser moves the focus on.
            other.focus();
            resolve(true);
            await flushPromises();
            await wait();
            expect(document.activeElement).toBe(other);
        });

        it('never takes the focus back from where the reader moved while an answer waits', async () => {
            let resolve: (value: boolean | string) => void = () => undefined;
            const wrapper = render({
                answer: () => new Promise<boolean | string>((done) => (resolve = done)),
            });
            const other = elsewhere();
            await key(wrapper, 'chain', ' ');
            await press('ArrowRight');
            await press(' ');
            other.focus();
            resolve('Bench 1 is busy');
            await flushPromises();
            await wait();
            expect(document.activeElement).toBe(other);
            expect(wrapper.find('[data-slot="timeline-rows-alert"]').text()).toBe(
                'Chain swap was not moved: Bench 1 is busy',
            );
            expect(block(wrapper, 'chain').attributes('aria-label')).toContain('12:00 to 13:00');
        });

        it('puts the block back when the promise rejects', async () => {
            const wrapper = render({ answer: () => Promise.reject(new Error('no')) });
            await key(wrapper, 'chain', ' ');
            await press('ArrowRight');
            await press(' ');
            await flushPromises();
            await wait();
            expect(block(wrapper, 'chain').attributes('aria-label')).toContain('12:00 to 13:00');
            expect(block(wrapper, 'chain').attributes('aria-busy')).toBeUndefined();
            expect(document.activeElement).toBe(block(wrapper, 'chain').element);
        });

        it('ends the carry when the carried block leaves the data', async () => {
            const wrapper = render();
            await key(wrapper, 'chain', ' ');
            await press('ArrowRight');
            await wrapper.setProps({ hide: 'chain' });
            await flushPromises();
            expect(live(wrapper)).toContain('Chain swap');
            expect(wrapper.find('[data-carried]').exists()).toBe(false);
            expect(wrapper.find('[data-slot="timeline-rows-hint"]').exists()).toBe(false);
            expect(changes).toEqual([]);
        });

        it('cancels the carry when the focus leaves the block', async () => {
            const wrapper = render();
            const other = elsewhere();
            await key(wrapper, 'chain', ' ');
            await press('ArrowRight');
            other.focus();
            await wait();
            expect(live(wrapper)).toBe('Cancelled. Chain swap is back in Bench 1, 12:00 to 13:00.');
            expect(block(wrapper, 'chain').attributes('data-carried')).toBeUndefined();
            expect(changes).toEqual([]);
        });

        it('turns the arrows in a right-to-left page', async () => {
            const host = document.createElement('div');
            host.setAttribute('dir', 'rtl');
            host.style.direction = 'rtl';
            document.body.append(host);
            changes.length = 0;
            const wrapper = mount(Host, { attachTo: host });
            mounted.push(wrapper);
            await key(wrapper, 'chain', ' ');
            await press('ArrowLeft');
            expect(live(wrapper)).toBe('Bench 1, 12:15 to 13:15.');
            await press('ArrowRight', { shiftKey: true });
            expect(live(wrapper)).toBe('Bench 1, 12:15 to 13:00.');
            await press('Escape');
        });

        it('keeps a dialog around it open on Escape while carrying', async () => {
            const open = ref(true);
            changes.length = 0;
            const wrapper = mount(
                defineComponent({
                    setup: () => () =>
                        h(
                            Dialog,
                            {
                                open: open.value,
                                title: 'Benches',
                                description: 'Move the jobs.',
                                'onUpdate:open': (value: boolean) => (open.value = value),
                            },
                            () => h(Host),
                        ),
                }),
                { attachTo: document.body },
            );
            mounted.push(wrapper);
            await flushPromises();
            await wait(20);
            const chain = document.querySelector<HTMLElement>('[data-block="chain"]')!;
            chain.focus();
            await press(' ');
            expect(chain.hasAttribute('data-carried')).toBe(true);
            await press('Escape');
            expect(open.value).toBe(true);
            expect(
                document.querySelector('[data-block="chain"]')!.hasAttribute('data-carried'),
            ).toBe(false);
            await press('Escape');
            expect(open.value).toBe(false);
        });
    });
});
