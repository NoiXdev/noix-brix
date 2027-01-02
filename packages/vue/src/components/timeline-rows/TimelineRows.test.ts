import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, expectTypeOf, it, vi, type MockInstance } from 'vitest';
import { defineComponent, h, ref, type PropType } from 'vue';
import Dialog from '../dialog/Dialog.vue';
import TimelineRows from './TimelineRows.vue';
import { TIMELINE_ROWS_BLOCK_HIT } from './timelineRowsClasses';
import type { TimelineTime } from '@noix-dev/brix-core';
import type {
    TimelineBlock,
    TimelineBlockScope,
    TimelineRow,
    TimelineRowsAnswer,
    TimelineRowsChange,
} from './types';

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
        openOn: { type: String as PropType<'double' | 'press'>, default: undefined },
        rows: { type: Array as PropType<TimelineRow[]>, default: () => ROWS },
        initial: { type: Array as PropType<TimelineBlock[]>, default: () => BLOCKS },
        hide: { type: String, default: '' },
    },
    emits: ['open'],
    setup(props, { emit }) {
        const blocks = ref(props.initial.slice());
        const selected = ref<string | null>(null);
        return () =>
            h(TimelineRows<string>, {
                rows: props.rows,
                blocks: blocks.value.filter((one) => one.id !== props.hide),
                readonly: props.readonly,
                openOn: props.openOn,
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

        describe('open on press', () => {
            const click = (target: Element, detail: number) =>
                target.dispatchEvent(
                    new MouseEvent('click', { bubbles: true, cancelable: true, detail }),
                );
            const opened = (wrapper: VueWrapper) =>
                (wrapper.emitted('open') ?? []).map(([one]) => (one as TimelineBlock).id);

            it('opens on one press, and selects as before', async () => {
                const wrapper = render({ openOn: 'press' });
                click(block(wrapper, 'chain').element, 1);
                await flushPromises();
                expect(opened(wrapper)).toEqual(['chain']);
                expect(block(wrapper, 'chain').attributes('data-selected')).toBe('');
            });

            const keyup = async (id: string, name: string) => {
                document
                    .querySelector(`[data-slot="timeline-rows-block"][data-block="${id}"]`)!
                    .dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true }));
                await wait();
            };

            it('never opens on the focus, and once on Enter with the click it makes', async () => {
                const wrapper = render({ openOn: 'press' });
                block(wrapper, 'brakes').element.focus();
                await flushPromises();
                expect(block(wrapper, 'brakes').attributes('data-selected')).toBe('');
                expect(opened(wrapper)).toEqual([]);
                await key(wrapper, 'brakes', 'Enter');
                click(block(wrapper, 'brakes').element, 0);
                await keyup('brakes', 'Enter');
                expect(opened(wrapper)).toEqual(['brakes']);
            });

            it('opens on a later press when the Enter that opened it lifts elsewhere', async () => {
                const wrapper = render({ openOn: 'press' });
                block(wrapper, 'brakes').element.focus();
                await key(wrapper, 'brakes', 'Enter');
                // A dialog the open showed takes the focus, and the keyup and any click land there.
                document.body.dispatchEvent(
                    new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }),
                );
                await wait();
                expect(opened(wrapper)).toEqual(['brakes']);
                block(wrapper, 'brakes').element.dispatchEvent(pointer('pointerdown', 250, 20));
                window.dispatchEvent(pointer('pointerup', 250, 20));
                click(block(wrapper, 'brakes').element, 0);
                await flushPromises();
                expect(opened(wrapper)).toEqual(['brakes', 'brakes']);
            });

            it("opens on an assistive technology's click once the focus left after an Enter", async () => {
                const wrapper = render({ openOn: 'press' });
                block(wrapper, 'brakes').element.focus();
                await key(wrapper, 'brakes', 'Enter');
                block(wrapper, 'chain').element.focus();
                await flushPromises();
                (block(wrapper, 'brakes').element as HTMLElement).click();
                await flushPromises();
                expect(opened(wrapper)).toEqual(['brakes', 'brakes']);
            });

            it("opens on an assistive technology's click, which has no press count", async () => {
                const wrapper = render({ openOn: 'press' });
                (block(wrapper, 'chain').element as HTMLElement).click();
                await flushPromises();
                expect(opened(wrapper)).toEqual(['chain']);
            });

            it('does not open on the click of the Space that lifts it, nor while carried', async () => {
                const wrapper = render({ openOn: 'press' });
                await key(wrapper, 'chain', ' ');
                click(block(wrapper, 'chain').element, 0);
                await keyup('chain', ' ');
                expect(block(wrapper, 'chain').attributes('data-carried')).toBe('');
                click(block(wrapper, 'chain').element, 1);
                await flushPromises();
                expect(opened(wrapper)).toEqual([]);
                await press('Escape');
            });

            it('opens once on a double click', async () => {
                const wrapper = render({ openOn: 'press' });
                click(block(wrapper, 'chain').element, 1);
                click(block(wrapper, 'chain').element, 2);
                await block(wrapper, 'chain').trigger('dblclick');
                expect(opened(wrapper)).toEqual(['chain']);
            });

            it('keeps a press to the double click by default', async () => {
                const wrapper = render();
                click(block(wrapper, 'chain').element, 1);
                await flushPromises();
                expect(opened(wrapper)).toEqual([]);
                expect(block(wrapper, 'chain').attributes('data-selected')).toBe('');
            });

            it('does not open on a press that became a drag', async () => {
                const wrapper = render({ openOn: 'press' });
                layOut();
                await dragFrom(block(wrapper, 'chain').element, [370, 20], [407, 20]);
                // The release's click, which the pointer engine swallows.
                window.dispatchEvent(pointer('pointerup', 407, 20));
                click(block(wrapper, 'chain').element, 1);
                await flushPromises();
                await wait();
                expect(changes).toHaveLength(1);
                expect(opened(wrapper)).toEqual([]);
            });

            /**
             * A press that travels through `path` and is released at its last point; `clicks` is
             * its click count, which a browser gives the `mousedown` after the `pointerdown`.
             */
            async function wobble(target: Element, path: [number, number][], clicks = 1) {
                await wait();
                target.dispatchEvent(pointer('pointerdown', ...path[0]!));
                target.dispatchEvent(
                    new MouseEvent('mousedown', {
                        bubbles: true,
                        cancelable: true,
                        detail: clicks,
                    }),
                );
                await flushPromises();
                for (const at of path.slice(1)) {
                    window.dispatchEvent(pointer('pointermove', ...at));
                    await flushPromises();
                }
                const last = path[path.length - 1]!;
                window.dispatchEvent(pointer('pointerup', ...last));
                // The release's click, which the pointer engine swallows after a drag.
                click(target, clicks);
                await flushPromises();
                await wait();
            }

            it('opens on a press that wobbled 5px and came back', async () => {
                const wrapper = render({ openOn: 'press' });
                layOut();
                await wobble(block(wrapper, 'chain').element, [
                    [370, 20],
                    [375, 20],
                    [370, 20],
                ]);
                expect(changes).toEqual([]);
                expect(opened(wrapper)).toEqual(['chain']);
                expect(block(wrapper, 'chain').attributes('data-selected')).toBe('');
            });

            it('opens on a press that dragged past the threshold and ended at the same time', async () => {
                const wrapper = render({ openOn: 'press' });
                layOut();
                // 6 minutes on: under half the 15-minute step, so the block snaps back where it was.
                await wobble(block(wrapper, 'chain').element, [
                    [370, 20],
                    [380, 20],
                    [376, 20],
                ]);
                expect(changes).toEqual([]);
                expect(opened(wrapper)).toEqual(['chain']);
            });

            it('opens nothing on a drag that changed the time', async () => {
                const wrapper = render({ openOn: 'press' });
                layOut();
                await wobble(block(wrapper, 'chain').element, [
                    [370, 20],
                    [380, 20],
                    [400, 20],
                ]);
                expect(changes).toEqual([expect.objectContaining({ id: 'chain', start: '12:30' })]);
                expect(opened(wrapper)).toEqual([]);
            });

            it('opens nothing on the release of a drag Escape put back, and on the next press', async () => {
                const wrapper = render({ openOn: 'press' });
                layOut();
                await dragFrom(block(wrapper, 'chain').element, [370, 20], [370, 20]);
                // The drag started: its copy is drawn and the block is faded behind it.
                expect(wrapper.find('[data-slot="timeline-rows-copy"]').exists()).toBe(true);
                expect(block(wrapper, 'chain').classes()).toContain('opacity-40');
                await press('Escape');
                // Escape put it back: no copy, the block unfaded at its own time.
                expect(wrapper.find('[data-slot="timeline-rows-copy"]').exists()).toBe(false);
                expect(block(wrapper, 'chain').classes()).not.toContain('opacity-40');
                expect(block(wrapper, 'chain').attributes('aria-label')).toContain(
                    '12:00 to 13:00',
                );
                window.dispatchEvent(pointer('pointerup', 370, 20));
                click(block(wrapper, 'chain').element, 1);
                await flushPromises();
                await wait();
                expect(changes).toEqual([]);
                expect(opened(wrapper)).toEqual([]);
                // The same drag, coming back without Escape, is a press and opens.
                await wobble(block(wrapper, 'chain').element, [
                    [370, 20],
                    [380, 20],
                    [370, 20],
                ]);
                expect(opened(wrapper)).toEqual(['chain']);
            });

            it('opens on an edge resize that ended where the edge was', async () => {
                const wrapper = render({ openOn: 'press' });
                layOut();
                block(wrapper, 'chain').element.focus();
                await flushPromises();
                // The end edge is at 13:00 (x = 400); a minute off snaps back to it.
                await wobble(block(wrapper, 'chain').find('[data-edge="end"]').element, [
                    [400, 20],
                    [410, 20],
                    [401, 20],
                ]);
                expect(changes).toEqual([]);
                expect(opened(wrapper)).toEqual(['chain']);
            });

            it('opens on a drag to another row and back to the same place', async () => {
                const wrapper = render({ openOn: 'press' });
                layOut();
                await dragFrom(block(wrapper, 'chain').element, [370, 20], [370, 120]);
                // The copy is drawn on the second row while the pointer is over it.
                const axes = wrapper.findAll('[data-slot="timeline-rows-axis"]');
                expect(axes[1]!.find('[data-slot="timeline-rows-copy"]').exists()).toBe(true);
                window.dispatchEvent(pointer('pointermove', 370, 20));
                await flushPromises();
                expect(axes[0]!.find('[data-slot="timeline-rows-copy"]').exists()).toBe(true);
                window.dispatchEvent(pointer('pointerup', 370, 20));
                click(block(wrapper, 'chain').element, 1);
                await flushPromises();
                await wait();
                expect(changes).toEqual([]);
                expect(opened(wrapper)).toEqual(['chain']);
            });

            it('opens once on a double click whose second press drags and comes back', async () => {
                const wrapper = render({ openOn: 'press' });
                layOut();
                const chain = block(wrapper, 'chain').element;
                await wobble(chain, [[370, 20]], 1);
                expect(opened(wrapper)).toEqual(['chain']);
                await wobble(
                    chain,
                    [
                        [370, 20],
                        [380, 20],
                        [370, 20],
                    ],
                    2,
                );
                await block(wrapper, 'chain').trigger('dblclick');
                expect(changes).toEqual([]);
                expect(opened(wrapper)).toEqual(['chain']);
            });

            it('keeps a drag that came back to the double click by default, and selects', async () => {
                const wrapper = render();
                layOut();
                await wobble(block(wrapper, 'chain').element, [
                    [370, 20],
                    [375, 20],
                    [370, 20],
                ]);
                // The drop took it as a press: it selects, and leaves the opening to the double click.
                expect(block(wrapper, 'chain').attributes('data-selected')).toBe('');
                expect(opened(wrapper)).toEqual([]);
                await block(wrapper, 'chain').trigger('dblclick');
                expect(opened(wrapper)).toEqual(['chain']);
            });

            it("opens on a press on a selected block's edge handle that did not drag", async () => {
                const wrapper = render({ openOn: 'press' });
                block(wrapper, 'chain').element.focus();
                await flushPromises();
                click(block(wrapper, 'chain').find('[data-edge="end"]').element, 1);
                await flushPromises();
                expect(opened(wrapper)).toEqual(['chain']);
            });

            it('takes a press on a hit area as a press on its block', async () => {
                const wrapper = render({ openOn: 'press' });
                const hits = wrapper.findAll('[data-slot="timeline-rows-hit"]');
                // The hit areas are in the blocks' order: truing, brakes, chain.
                hits[2]!.element.dispatchEvent(pointer('pointerdown', 370, 20));
                window.dispatchEvent(pointer('pointerup', 370, 20));
                click(hits[2]!.element, 1);
                await flushPromises();
                expect(opened(wrapper)).toEqual(['chain']);
                expect(document.activeElement).toBe(block(wrapper, 'chain').element);
                expect(block(wrapper, 'chain').attributes('data-selected')).toBe('');
            });

            it("keeps the block's focus from a mouse press on a hit area", async () => {
                const wrapper = render({ openOn: 'press' });
                const hit = wrapper.findAll('[data-slot="timeline-rows-hit"]')[2]!.element;
                const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
                hit.dispatchEvent(down);
                expect(down.defaultPrevented).toBe(true);
            });

            it('drags a block from its hit area', async () => {
                const wrapper = render({ openOn: 'press' });
                layOut();
                const hit = wrapper.findAll('[data-slot="timeline-rows-hit"]')[2]!.element;
                await dragFrom(hit, [370, 20], [407, 120]);
                window.dispatchEvent(pointer('pointerup', 407, 120));
                click(hit, 1);
                await flushPromises();
                await wait();
                expect(changes).toEqual([
                    expect.objectContaining({ id: 'chain', rowId: 'bench-2', start: '13:00' }),
                ]);
                expect(opened(wrapper)).toEqual([]);
                expect(document.activeElement).toBe(block(wrapper, 'chain').element);
                expect(block(wrapper, 'chain').attributes('data-selected')).toBe('');
            });
        });

        describe('a hold that moves nothing', () => {
            /** Ends half an hour past the bench's 15:00, and starts off the 15-minute step. */
            const LATE: TimelineBlock[] = [
                { id: 'late', rowId: 'bench-1', start: '14:00', end: '15:30', title: 'Late job' },
                { id: 'odd', rowId: 'bench-1', start: '10:07', end: '11:07', title: 'Odd job' },
            ];
            const touch = (type: string, x: number, y: number) =>
                new PointerEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    pointerId: 1,
                    pointerType: 'touch',
                    isPrimary: true,
                    button: 0,
                    buttons: type === 'pointerup' ? 0 : 1,
                    clientX: x,
                    clientY: y,
                });
            const click = (target: Element) =>
                target.dispatchEvent(
                    new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }),
                );
            const opened = (wrapper: VueWrapper) =>
                (wrapper.emitted('open') ?? []).map(([one]) => (one as TimelineBlock).id);
            const copied = () =>
                document.querySelector<HTMLElement>('[data-slot="timeline-rows-copy"]');
            const alerted = () =>
                document.querySelector('[data-slot="timeline-rows-alert"]')!.textContent;
            /** Presses `target` with a finger for 300ms, past the engine's hold, then moves by `by`. */
            async function hold(target: Element, x: number, by: number[]) {
                await flushPromises();
                await wait();
                target.dispatchEvent(touch('pointerdown', x, 20));
                await wait(300);
                for (const step of by) {
                    window.dispatchEvent(touch('pointermove', x + step, 20));
                }
                await flushPromises();
                await wait();
                expect(copied()).not.toBeNull();
            }
            async function letGo(target: Element, x: number) {
                window.dispatchEvent(touch('pointerup', x, 20));
                click(target);
                await flushPromises();
                await wait();
            }
            /** The press changed nothing, opened once and said nothing. */
            function untouched(wrapper: VueWrapper, id: string, name: string) {
                expect(changes).toEqual([]);
                expect(opened(wrapper)).toEqual([id]);
                expect(block(wrapper, id).element.getAttribute('aria-label')).toBe(name);
                expect(live(wrapper)).toBe('');
                expect(alerted()).toBe('');
            }
            const late = 'Late job, Bench 1, 14:00 to 15:30';
            const odd = 'Odd job, Bench 1, 10:07 to 11:07';

            it('leaves a block past its window where it is, and its copy too', async () => {
                const wrapper = render({ openOn: 'press', initial: LATE });
                layOut();
                await hold(block(wrapper, 'late').element, 470, []);
                expect(copied()!.style.insetInlineStart).toBe(
                    block(wrapper, 'late').element.style.insetInlineStart,
                );
                expect(copied()!.style.width).toBe(block(wrapper, 'late').element.style.width);
                await letGo(block(wrapper, 'late').element, 470);
                untouched(wrapper, 'late', late);
            });

            it('takes a trembling finger as the same hold', async () => {
                const wrapper = render({ openOn: 'press', initial: LATE });
                layOut();
                await hold(block(wrapper, 'late').element, 470, [3, -4, 2]);
                await letGo(block(wrapper, 'late').element, 472);
                untouched(wrapper, 'late', late);
            });

            it('takes a mouse that wobbled by less than half a step as a press', async () => {
                const wrapper = render({ openOn: 'press', initial: LATE });
                layOut();
                await dragFrom(block(wrapper, 'late').element, [470, 20], [477, 20]);
                expect(copied()).not.toBeNull();
                window.dispatchEvent(pointer('pointerup', 477, 20));
                click(block(wrapper, 'late').element);
                await flushPromises();
                await wait();
                untouched(wrapper, 'late', late);
            });

            it('snaps no block that starts off the step', async () => {
                const wrapper = render({ openOn: 'press', initial: LATE });
                layOut();
                await hold(block(wrapper, 'odd').element, 230, [2]);
                await letGo(block(wrapper, 'odd').element, 232);
                untouched(wrapper, 'odd', odd);
            });

            it.each(['start', 'end'])('leaves the %s edge where it is', async (edge) => {
                const wrapper = render({ openOn: 'press', initial: LATE });
                layOut();
                const id = edge === 'start' ? 'odd' : 'late';
                block(wrapper, id).element.focus();
                await flushPromises();
                await wait();
                const handle = block(wrapper, id).element.querySelector(`[data-edge="${edge}"]`)!;
                await hold(handle, 500, [1]);
                await letGo(handle, 501);
                untouched(wrapper, id, edge === 'start' ? odd : late);
            });

            it('takes a drag out and back as a press, over other rows too', async () => {
                const wrapper = render({ openOn: 'press', initial: LATE });
                layOut();
                await dragFrom(block(wrapper, 'late').element, [470, 20], [380, 120]);
                window.dispatchEvent(pointer('pointermove', 471, 20));
                await flushPromises();
                window.dispatchEvent(pointer('pointerup', 471, 20));
                click(block(wrapper, 'late').element);
                await flushPromises();
                await wait();
                untouched(wrapper, 'late', late);
            });

            it('leaves it where it is over a row that cannot hold it', async () => {
                const wrapper = render({
                    initial: LATE,
                    rows: [
                        ROWS[0]!,
                        {
                            id: 'bench-3',
                            label: 'Bench 3',
                            window: { start: '16:00', end: '17:00' },
                        },
                    ],
                });
                layOut();
                await dragFrom(block(wrapper, 'late').element, [470, 20], [471, 120]);
                await release([471, 120]);
                expect(changes).toEqual([]);
            });

            it('asks for the clamped times once it was dragged to the edge', async () => {
                const wrapper = render({ openOn: 'press', initial: LATE });
                layOut();
                await dragFrom(block(wrapper, 'late').element, [470, 20], [490, 20]);
                await release([490, 20]);
                expect(changes).toEqual([
                    expect.objectContaining({ id: 'late', start: '13:30', end: '15:00' }),
                ]);
                expect(opened(wrapper)).toEqual([]);
            });

            it('asks for the clamped end once its edge was dragged by half a step', async () => {
                const wrapper = render({ initial: LATE });
                layOut();
                block(wrapper, 'late').element.focus();
                await flushPromises();
                await wait();
                const end = block(wrapper, 'late').element.querySelector('[data-edge="end"]')!;
                await dragFrom(end, [550, 20], [542, 20]);
                await release([542, 20]);
                expect(changes).toEqual([
                    expect.objectContaining({ id: 'late', start: '14:00', end: '15:00' }),
                ]);
            });

            it('moves a block to another row with its own time, off the step or not', async () => {
                const wrapper = render({
                    initial: [{ ...LATE[1]!, start: '13:07', end: '14:07' }],
                });
                layOut();
                await dragFrom(block(wrapper, 'odd').element, [420, 20], [421, 120]);
                await release([421, 120]);
                expect(changes).toEqual([
                    expect.objectContaining({ rowId: 'bench-2', start: '13:07', end: '14:07' }),
                ]);
            });

            it.each(['late', 'odd'])('asks nothing when Space lifts and drops %s', async (id) => {
                const wrapper = render({ openOn: 'press', initial: LATE });
                await key(wrapper, id, ' ');
                await key(wrapper, id, ' ');
                expect(changes).toEqual([]);
                expect(opened(wrapper)).toEqual([]);
                expect(block(wrapper, id).element.getAttribute('aria-label')).toBe(
                    id === 'late' ? late : odd,
                );
            });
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

describe('TimelineRows, the hit area', () => {
    const vars = (element: Element) => {
        const style = (element as HTMLElement).style;
        return [
            '--brix-timeline-hit-start',
            '--brix-timeline-hit-width',
            '--brix-timeline-hit-from',
            '--brix-timeline-hit-to',
        ].map((name) => style.getPropertyValue(name));
    };

    it('gives every block a hit area at least 44px wide, centred and clamped in its stretch', () => {
        expect(TIMELINE_ROWS_BLOCK_HIT).toContain(
            '[--brix-timeline-hit-size:min(max(var(--brix-timeline-hit,44px),var(--brix-timeline-hit-width,0px)),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-from,0px)))]',
        );
        expect(TIMELINE_ROWS_BLOCK_HIT).toContain('w-(--brix-timeline-hit-size)');
        expect(TIMELINE_ROWS_BLOCK_HIT).toContain(
            'start-[clamp(var(--brix-timeline-hit-from,0px),calc(var(--brix-timeline-hit-start,0px)_+_var(--brix-timeline-hit-width,0px)/2_-_var(--brix-timeline-hit-size,0px)/2),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-size,0px)))]',
        );
        expect(TIMELINE_ROWS_BLOCK_HIT).not.toMatch(/\b(bg|border|ring|shadow|opacity)-/);
    });

    it("cuts each stretch at the window's ends and halfway to a neighbour in the lane", () => {
        const wrapper = render();
        const hits = wrapper.findAll('[data-slot="timeline-rows-hit"]');
        // The axis is 09:00 to 17:00: 480 minutes. Wheel truing (09:00 to 10:30) and Chain swap
        // (12:00 to 13:00) share the first lane and meet at 11:15; Brake bleed is alone in its
        // lane; Fork service is alone in Bench 2, open from 13:00 to 17:00.
        expect(hits.map((hit) => vars(hit.element))).toEqual([
            ['0%', '18.75%', '0%', '28.125%'],
            ['12.5%', '12.5%', '0%', '75%'],
            ['37.5%', '12.5%', '28.125%', '75%'],
            ['62.5%', '12.5%', '50%', '100%'],
        ]);
        // Each hit area has its block's own top and height.
        expect((hits[1]!.element as HTMLElement).style.top).toBe(
            (block(wrapper, 'brakes').element as HTMLElement).style.top,
        );
        expect((hits[1]!.element as HTMLElement).style.height).toBe('36px');
    });

    it('draws every hit area under every block, so a drawn block takes a press first', () => {
        const wrapper = render();
        for (const axis of wrapper.findAll('[data-slot="timeline-rows-axis"]')) {
            const slots = [...axis.element.children].map((child) =>
                child.getAttribute('data-slot'),
            );
            const lastHit = slots.lastIndexOf('timeline-rows-hit');
            const firstBlock = slots.indexOf('timeline-rows-block');
            expect(lastHit).toBeGreaterThanOrEqual(0);
            expect(lastHit).toBeLessThan(firstBlock);
        }
        expect(wrapper.find('[data-slot="timeline-rows-hit"]').attributes('aria-hidden')).toBe(
            'true',
        );
    });
});

describe("TimelineRows in today's form", () => {
    it('types its times as strings unless a caller says otherwise', () => {
        expectTypeOf<TimelineBlock['start']>().toEqualTypeOf<string>();
        expectTypeOf<TimelineRow['window']['end']>().toEqualTypeOf<string>();
        expectTypeOf<TimelineRowsChange['block']['start']>().toEqualTypeOf<string>();
        expectTypeOf<TimelineBlockScope['row']['window']['start']>().toEqualTypeOf<string>();
        expectTypeOf<TimelineBlock<number>['start']>().toEqualTypeOf<number>();
        expectTypeOf<TimelineBlock<TimelineTime>['end']>().toEqualTypeOf<string | number>();
    });

    it('draws the markup it drew before the days', () => {
        const wrapper = mount(TimelineRows<string>, {
            props: { rows: ROWS, blocks: BLOCKS.slice(0, 2), readonly: true },
        });
        mounted.push(wrapper);
        // Vue's placeholder comments for the parts only the days draw are not markup.
        const html = wrapper
            .html()
            .replace(/v-\d+/g, 'v-id')
            .replace(/\s*<!--v-if-->/g, '');
        expect(html).toMatchInlineSnapshot(`
          "<div data-slot="timeline-rows" class="flex flex-col">
            <div class="overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10 text-xs">
              <div class="overflow-x-auto">
                <div class="min-w-[640px]">
                  <div aria-hidden="true" data-slot="timeline-rows-head" class="flex h-7 border-b border-border">
                    <div class="w-40 shrink-0 border-e border-border"></div>
                    <div class="relative flex-1"><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 0%;">09:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 12.5%;">10:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 25%;">11:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 37.5%;">12:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 50%;">13:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 62.5%;">14:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 75%;">15:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 87.5%;">16:00</span></div>
                  </div>
                  <div role="group" aria-labelledby="v-id-row-0 v-id-window-0" data-slot="timeline-rows-row" data-row="bench-1" class="flex border-b border-border last:border-b-0">
                    <div data-slot="timeline-rows-label" class="grid w-40 shrink-0 content-center border-e border-border px-3 py-2"><span data-state="closed" data-grace-area-trigger="" id="v-id-row-0" tabindex="-1" class="truncate text-[13px] font-semibold text-foreground">Bench 1</span><span id="v-id-window-0" class="truncate text-[11.5px] text-muted-foreground tabular-nums">09:00–15:00</span>
                    </div>
                    <div data-slot="timeline-rows-axis" class="relative flex-1" style="height: 84px;"><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 0%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 12.5%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 25%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 37.5%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 50%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 62.5%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 75%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 87.5%;"></span><span aria-hidden="true" data-slot="timeline-rows-closed" class="pointer-events-none absolute inset-y-0 bg-muted border-s border-muted-foreground" style="inset-inline-start: 75%; inset-inline-end: 0;"></span><span aria-hidden="true" data-slot="timeline-rows-hit" class="absolute [--brix-timeline-hit-size:min(max(var(--brix-timeline-hit,44px),var(--brix-timeline-hit-width,0px)),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-from,0px)))] w-(--brix-timeline-hit-size) start-[clamp(var(--brix-timeline-hit-from,0px),calc(var(--brix-timeline-hit-start,0px)_+_var(--brix-timeline-hit-width,0px)/2_-_var(--brix-timeline-hit-size,0px)/2),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-size,0px)))]" style="top: 4px; height: 36px; --brix-timeline-hit-start: 0%; --brix-timeline-hit-width: 18.75%; --brix-timeline-hit-from: 0%; --brix-timeline-hit-to: 75%;"></span><span aria-hidden="true" data-slot="timeline-rows-hit" class="absolute [--brix-timeline-hit-size:min(max(var(--brix-timeline-hit,44px),var(--brix-timeline-hit-width,0px)),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-from,0px)))] w-(--brix-timeline-hit-size) start-[clamp(var(--brix-timeline-hit-from,0px),calc(var(--brix-timeline-hit-start,0px)_+_var(--brix-timeline-hit-width,0px)/2_-_var(--brix-timeline-hit-size,0px)/2),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-size,0px)))]" style="top: 44px; height: 36px; --brix-timeline-hit-start: 12.5%; --brix-timeline-hit-width: 12.5%; --brix-timeline-hit-from: 0%; --brix-timeline-hit-to: 75%;"></span><button type="button" data-slot="timeline-rows-block" data-block="truing" tabindex="0" aria-label="Wheel truing, Bench 1, 09:00 to 10:30" class="absolute grid content-start gap-px overflow-hidden rounded-[5px] px-1.5 py-[3px] text-start text-[11.5px] leading-[15px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring bg-muted text-foreground border-s-3 border-s-(color:--brix-tone-edge) dark:border-s-(color:--brix-tone-edge-dark) ps-[3px]" style="--brix-tone-edge: var(--muted-foreground); --brix-tone-edge-dark: var(--muted-foreground); inset-inline-start: 0%; width: 18.75%; top: 4px; height: 36px;"><span class="truncate font-bold">Wheel truing</span><span class="truncate tabular-nums">09:00–10:30</span>
                      </button><button type="button" data-slot="timeline-rows-block" data-block="brakes" tabindex="-1" aria-label="Brake bleed, Bench 1, 10:00 to 11:00" class="absolute grid content-start gap-px overflow-hidden rounded-[5px] px-1.5 py-[3px] text-start text-[11.5px] leading-[15px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring bg-warning/10 text-warning-on-wash border-s-3 border-s-(color:--brix-tone-edge) dark:border-s-(color:--brix-tone-edge-dark) ps-[3px]" style="--brix-tone-edge: var(--warning); --brix-tone-edge-dark: var(--warning); inset-inline-start: 12.5%; width: 12.5%; top: 44px; height: 36px;"><span class="truncate font-bold">Brake bleed</span><span class="truncate tabular-nums">10:00–11:00</span>
                      </button>
                    </div>
                  </div>
                  <div role="group" aria-labelledby="v-id-row-1 v-id-window-1" data-slot="timeline-rows-row" data-row="bench-2" class="flex border-b border-border last:border-b-0">
                    <div data-slot="timeline-rows-label" class="grid w-40 shrink-0 content-center border-e border-border px-3 py-2"><span data-state="closed" data-grace-area-trigger="" id="v-id-row-1" tabindex="-1" class="truncate text-[13px] font-semibold text-foreground">Bench 2</span><span id="v-id-window-1" class="truncate text-[11.5px] text-muted-foreground tabular-nums">13:00–17:00</span>
                    </div>
                    <div data-slot="timeline-rows-axis" class="relative flex-1" style="height: 44px;"><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 0%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 12.5%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 25%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 37.5%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 50%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 62.5%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 75%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 87.5%;"></span><span aria-hidden="true" data-slot="timeline-rows-closed" class="pointer-events-none absolute inset-y-0 bg-muted border-e border-muted-foreground" style="inset-inline-start: 0; width: 50%;"></span>
                    </div>
                  </div>
                </div>
              </div>
            </div><span id="v-id-instructions" hidden="">Press Space to pick up. Left and Right move, Up and Down change the row, Shift with Left or Right changes the end. Space drops. Escape cancels. Enter opens.</span><span data-slot="timeline-rows-live" role="status" aria-live="polite" aria-atomic="true" class="sr-only"></span><span data-slot="timeline-rows-alert" role="alert" aria-atomic="true" class="sr-only"></span>
          </div>"
        `);
    });
});

describe('TimelineRows over several days', () => {
    const ZONE = 'Europe/Berlin';
    /** Friday 22 October 18:00 to Saturday 10:00, the night the page draws. */
    const NIGHT_ROWS: TimelineRow[] = [
        {
            id: 'rig',
            label: 'Test rig',
            window: { start: '2027-10-22T18:00:00+02:00', end: '2027-10-23T08:00:00+02:00' },
        },
        {
            id: 'bay',
            label: 'Front bay',
            window: { start: '2027-10-22T18:00:00+02:00', end: '2027-10-22T22:00:00+02:00' },
        },
        {
            id: 'desk',
            label: 'Night desk',
            window: { start: '2027-10-22T22:00:00+02:00', end: '2027-10-23T06:00:00+02:00' },
        },
    ];
    const NIGHT_BLOCKS: TimelineBlock[] = [
        {
            id: 'test',
            rowId: 'rig',
            title: 'Brake endurance test',
            start: '2027-10-22T20:00:00+02:00',
            end: '2027-10-23T06:00:00+02:00',
            tone: 'info',
        },
        {
            id: 'check',
            rowId: 'desk',
            title: 'Night check',
            start: '2027-10-22T23:30:00+02:00',
            end: '2027-10-23T00:30:00+02:00',
            tone: 'warning',
        },
    ];
    const NIGHT_AXIS = { start: '2027-10-22T18:00:00+02:00', end: '2027-10-23T10:00:00+02:00' };
    /** Saturday 30 October 20:00 to Sunday 06:00, the night the clocks go back. */
    const BACK_ROWS: TimelineRow[] = [
        {
            id: 'desk',
            label: 'Night desk',
            window: { start: '2027-10-30T20:00:00+02:00', end: '2027-10-31T06:00:00+01:00' },
        },
    ];
    const ALARM: TimelineBlock = {
        id: 'alarm',
        rowId: 'desk',
        title: 'Alarm check',
        start: '2027-10-31T02:30:00+02:00',
        end: '2027-10-31T02:30:00+01:00',
        tone: 'warning',
    };

    function days(rows: TimelineRow[], blocks: TimelineBlock[], props = {}) {
        changes.length = 0;
        const wrapper = mount(TimelineRows<string>, {
            props: {
                rows,
                blocks,
                timeZone: ZONE,
                locale: 'en-GB',
                onChange: (change: TimelineRowsChange) => {
                    changes.push(change);
                },
                ...props,
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        return wrapper;
    }
    const texts = (wrapper: VueWrapper, slot: string) =>
        wrapper.findAll(`[data-slot="${slot}"]`).map((part) => part.text());

    it.each([
        [80, 1280],
        [10, 384],
        [NaN, 640],
    ])('gives an hour at least hourWidth, %s', (hourWidth, width) => {
        const wrapper = days(NIGHT_ROWS, NIGHT_BLOCKS, { axis: NIGHT_AXIS, hourWidth });
        expect(wrapper.find('[data-slot="timeline-rows-axis"]').attributes('style')).toContain(
            `min-width: ${width}px`,
        );
    });

    it("draws a night across midnight in the grid's box, with each day's name and rule", () => {
        const wrapper = days(NIGHT_ROWS, NIGHT_BLOCKS, { axis: NIGHT_AXIS });
        expect(wrapper.attributes('data-days')).toBe('several');
        expect(wrapper.find('[data-slot="timeline-rows-zone"]').text()).toBe(
            'Times in Central European Time',
        );
        const head = wrapper.find('[data-slot="timeline-rows-head"]');
        expect(head.attributes('data-days')).toBe('several');
        const names = wrapper.findAll('[data-slot="timeline-rows-day"]');
        expect(names.map((name) => name.findAll('span').map((form) => form.text()))).toEqual([
            ['Friday 22 October', expect.stringMatching(/^Fri,? 22 Oct$/)],
            ['Saturday 23 October', expect.stringMatching(/^Sat,? 23 Oct$/)],
        ]);
        // Each name is as wide as its day, six hours and ten, and cut there.
        expect(names.map((name) => (name.element as HTMLElement).style.width)).toEqual([
            '37.5%',
            '62.5%',
        ]);
        expect(names[0]!.classes()).toContain('truncate');
        const hours = wrapper.findAll('[data-slot="timeline-rows-hour"]');
        expect(hours).toHaveLength(16);
        expect(hours[6]!.text()).toBe('00:00');
        expect(hours[6]!.classes()).toContain('top-[18px]');
        const axis = wrapper.find('[data-slot="timeline-rows-axis"]');
        // Sixteen hours at 40px, an hour line every 60 of the 960 minutes.
        expect(axis.attributes('style')).toContain('min-width: 640px');
        // The cell grows, so a run shorter than the box fills it.
        expect(axis.element.parentElement!.classList.contains('grow')).toBe(true);
        expect(axis.attributes('style')).toContain(
            '--brix-availability-hour: calc(100% * 60 / 960)',
        );
        expect(axis.attributes('style')).toContain('height: 48px');
        const rules = wrapper.findAll('[data-slot="timeline-rows-day-rule"]');
        expect(rules).toHaveLength(3);
        expect(rules[0]!.attributes('style')).toContain('inset-inline-start: 37.5%');
        expect(wrapper.find('[data-slot="timeline-rows-label"]').classes()).toContain('sticky');
    });

    it('draws a block over midnight once, on its plate, its name saying both days', () => {
        const wrapper = days(NIGHT_ROWS, NIGHT_BLOCKS, { axis: NIGHT_AXIS });
        const test = block(wrapper, 'test');
        expect(wrapper.findAll('[data-block="test"]')).toHaveLength(1);
        expect(test.attributes('aria-label')).toBe(
            'Brake endurance test, Test rig, Friday 22 October 20:00 to Saturday 23 October 06:00',
        );
        expect(test.text()).toContain('20:00–06:00');
        expect(test.attributes('style')).toContain('inset-inline-start: calc(12.5% + 1px)');
        expect(test.attributes('style')).toContain('width: calc(62.5% - 2px)');
        expect(test.attributes('style')).toContain('top: 6px');
        const plates = wrapper.findAll('[data-slot="timeline-rows-plate"]');
        expect(plates).toHaveLength(2);
        expect(test.attributes('style')).toContain(plates[0]!.attributes('style'));
        expect(plates[0]!.attributes('aria-hidden')).toBe('true');
    });

    it("says a row's window with its weekdays", () => {
        const wrapper = days(NIGHT_ROWS, NIGHT_BLOCKS);
        const second = wrapper
            .findAll('[data-slot="timeline-rows-label"]')
            .map((label) => label.findAll('span')[1]!.text());
        expect(second).toEqual([
            'Fri 18:00 – Sat 08:00',
            'Fri 18:00–22:00',
            'Fri 22:00 – Sat 06:00',
        ]);
    });

    it('carries a block across midnight and writes the instants back', async () => {
        const wrapper = days(NIGHT_ROWS, NIGHT_BLOCKS);
        await key(wrapper, 'check', ' ');
        expect(live(wrapper)).toBe(
            'Night check picked up, Night desk, Friday 22 October 23:30 to Saturday 23 October 00:30.',
        );
        await key(wrapper, 'check', 'ArrowRight');
        expect(live(wrapper)).toBe(
            'Night desk, Friday 22 October 23:45 to Saturday 23 October 00:45.',
        );
        await key(wrapper, 'check', ' ');
        expect(changes).toEqual([
            expect.objectContaining({
                id: 'check',
                rowId: 'desk',
                start: '2027-10-22T23:45:00+02:00',
                end: '2027-10-23T00:45:00+02:00',
                by: 'key',
                from: {
                    rowId: 'desk',
                    start: '2027-10-22T23:30:00+02:00',
                    end: '2027-10-23T00:30:00+02:00',
                },
            }),
        ]);
    });

    it('draws the night the clocks go back eleven hours long, 02:00 twice', () => {
        const wrapper = days(BACK_ROWS, [ALARM]);
        const hours = wrapper.findAll('[data-slot="timeline-rows-hour"]');
        expect(hours.map((hour) => hour.text())).toEqual([
            '20:00',
            '21:00',
            '22:00',
            '23:00',
            '00:00',
            '01:00',
            '02:00CEST',
            '02:00CET',
            '03:00',
            '04:00',
            '05:00',
        ]);
        expect(hours[6]!.find('br').exists()).toBe(true);
        expect(wrapper.find('[data-slot="timeline-rows-axis"]').attributes('style')).toContain(
            'width: 440px',
        );
        const alarm = block(wrapper, 'alarm');
        expect(alarm.text()).toContain('02:30 CEST–02:30 CET');
        expect(alarm.attributes('aria-label')).toBe(
            'Alarm check, Night desk, Sunday 31 October 02:30 CEST to Sunday 31 October 02:30 CET',
        );
    });

    it('moves a carried block through the hour that comes twice, a step at a time', async () => {
        const wrapper = days(BACK_ROWS, [ALARM]);
        await key(wrapper, 'alarm', ' ');
        for (let i = 0; i < 4; i += 1) await key(wrapper, 'alarm', 'ArrowRight');
        await key(wrapper, 'alarm', 'Enter');
        expect(changes[0]).toEqual(
            expect.objectContaining({
                start: '2027-10-31T02:30:00+01:00',
                end: '2027-10-31T03:30:00+01:00',
            }),
        );
    });

    it("draws one day in the grid's one-day head, the hour the clocks skip left out", () => {
        const wrapper = days(
            [
                {
                    id: 'rig',
                    label: 'Test rig',
                    window: {
                        start: '2027-03-28T00:00:00+01:00',
                        end: '2027-03-28T06:00:00+02:00',
                    },
                },
            ],
            [
                {
                    id: 'soak',
                    rowId: 'rig',
                    title: 'Battery soak',
                    start: '2027-03-28T01:00:00+01:00',
                    end: '2027-03-28T04:00:00+02:00',
                    tone: 'success',
                },
            ],
        );
        expect(wrapper.attributes('data-days')).toBe('one');
        expect(wrapper.find('[data-slot="timeline-rows-head"]').attributes('data-days')).toBe(
            undefined,
        );
        expect(texts(wrapper, 'timeline-rows-day')).toEqual([]);
        expect(texts(wrapper, 'timeline-rows-hour')).toEqual([
            '00:00',
            '01:00',
            '03:00',
            '04:00',
            '05:00',
        ]);
        expect(wrapper.find('[data-slot="timeline-rows-axis"]').attributes('style')).toContain(
            'width: 280px',
        );
        expect(wrapper.findAll('[data-slot="timeline-rows-day-rule"]')).toHaveLength(0);
        // One day: the names keep today's words, and the second line its plain times.
        expect(block(wrapper, 'soak').attributes('aria-label')).toBe(
            'Battery soak, Test rig, 01:00 to 04:00',
        );
        expect(wrapper.find('[data-slot="timeline-rows-label"]').text()).toContain('00:00–06:00');
    });

    it('takes the axis it is given, and epoch ms', () => {
        const start = new Date('2027-10-22T20:00:00+02:00').getTime();
        const wrapper = days(NIGHT_ROWS, NIGHT_BLOCKS, {
            axis: { start, end: start + 10 * 3_600_000 },
        });
        expect(wrapper.findAll('[data-slot="timeline-rows-hour"]')).toHaveLength(10);
        expect(block(wrapper, 'test').attributes('style')).toContain(
            'inset-inline-start: calc(0% + 1px)',
        );
    });

    it('keeps a time left to right in a right-to-left page, in the days only', () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        document.body.append(host);
        const wrapper = mount(TimelineRows<string>, {
            props: { rows: BACK_ROWS, blocks: [ALARM], timeZone: ZONE, locale: 'en-GB' },
            attachTo: host,
        });
        mounted.push(wrapper);
        const time = block(wrapper, 'alarm').find('.tabular-nums');
        expect(time.text()).toBe('02:30 CEST–02:30 CET');
        expect(time.attributes('dir')).toBe('ltr');
        const today = render();
        expect(block(today, 'truing').find('.tabular-nums').attributes('dir')).toBe(undefined);
    });

    it('warns once, in development, of a time in the other form', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const wrapper = days(NIGHT_ROWS, [
            ...NIGHT_BLOCKS,
            { ...ALARM, start: '02:30', end: '03:00' },
        ]);
        await flushPromises();
        await wrapper.setProps({
            blocks: [...NIGHT_BLOCKS, { ...ALARM, start: '02:00', end: '03:00' }],
        });
        await flushPromises();
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]![0]).toContain('TimelineRows');
        warn.mockRestore();
        const quiet = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        days(NIGHT_ROWS, NIGHT_BLOCKS);
        await flushPromises();
        expect(quiet).not.toHaveBeenCalled();
        quiet.mockRestore();
    });

    it("draws a pointer drag's copy at the block's height and place", async () => {
        const wrapper = days(NIGHT_ROWS, NIGHT_BLOCKS, { axis: NIGHT_AXIS });
        // Each timeline is 640px from x = 160: 960 minutes, a minute in two thirds of a pixel.
        layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
            this: Element,
        ) {
            const axes = [...document.querySelectorAll('[data-slot="timeline-rows-axis"]')];
            const at = axes.indexOf(this);
            const box = { left: 160, top: at * 100, width: 640, height: 48 };
            const rect = at >= 0 ? box : { left: 0, top: 0, width: 0, height: 0 };
            return {
                ...rect,
                x: rect.left,
                y: rect.top,
                right: rect.left + rect.width,
                bottom: rect.top + rect.height,
                toJSON: () => rect,
            } as DOMRect;
        });
        const pointer = (type: string, x: number) =>
            new PointerEvent(type, {
                bubbles: true,
                cancelable: true,
                pointerId: 1,
                pointerType: 'mouse',
                isPrimary: true,
                button: 0,
                buttons: type === 'pointerup' ? 0 : 1,
                clientX: x,
                clientY: 220,
            });
        await wait();
        // The night check, 23:30 to 00:30, is pressed at 00:00 (360 minutes, x = 400), and moved
        // an hour on (40px).
        block(wrapper, 'check').element.dispatchEvent(pointer('pointerdown', 400));
        await flushPromises();
        window.dispatchEvent(pointer('pointermove', 410));
        await flushPromises();
        window.dispatchEvent(pointer('pointermove', 440));
        await flushPromises();
        const copy = wrapper.find('[data-slot="timeline-rows-copy"]');
        expect(copy.attributes('style')).toContain('top: 6px');
        expect(copy.attributes('style')).toContain('height: 36px');
        expect(copy.attributes('style')).toContain('inset-inline-start: calc(40.625% + 1px)');
        window.dispatchEvent(pointer('pointerup', 440));
        await flushPromises();
        await wait();
        expect(changes).toEqual([
            expect.objectContaining({
                id: 'check',
                start: '2027-10-23T00:30:00+02:00',
                end: '2027-10-23T01:30:00+02:00',
                by: 'pointer',
            }),
        ]);
    });

    it("draws today's form with no zone line, no plate and no day rule", () => {
        const wrapper = render();
        expect(wrapper.find('[data-slot="timeline-rows"]').attributes('data-days')).toBe(undefined);
        expect(wrapper.find('[data-slot="timeline-rows-zone"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="timeline-rows-plate"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="timeline-rows-day-rule"]').exists()).toBe(false);
    });
});
