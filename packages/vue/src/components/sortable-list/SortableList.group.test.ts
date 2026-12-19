import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, type PropType } from 'vue';
import SortableGroup from './SortableGroup.vue';
import SortableList from './SortableList.vue';
import type { SortableItem, SortableMove, SortableMoveAnswer } from './sortableItem';

const BENCH_1: SortableItem[] = [
    { id: '1040', label: '#1040 Gear tune' },
    { id: '1042', label: '#1042 Brake bleed' },
];
const BENCH_2: SortableItem[] = [
    { id: '1044', label: '#1044 Headset service' },
    { id: '1046', label: '#1046 Wheel true' },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
});

/** Vue drops an event dispatched in the render's own tick, so every press waits on a real timer. */
const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const moves: SortableMove[] = [];
const reorders: SortableItem[][] = [];

/** A caller that owns two benches and moves a job as each `move` asks. */
const Host = defineComponent({
    props: {
        answer: {
            type: Function as PropType<(move: SortableMove) => SortableMoveAnswer>,
            default: undefined,
        },
        accepts: {
            type: Function as PropType<(item: SortableItem, to: string) => boolean>,
            default: undefined,
        },
        benches: {
            type: Object as PropType<Record<string, SortableItem[]>>,
            default: () => ({ 'bench-1': BENCH_1, 'bench-2': BENCH_2 }),
        },
        groupAttrs: { type: Object, default: () => ({}) },
        /** No `@move` at all: nothing moves an item between the lists. */
        noMove: { type: Boolean, default: false },
        /** The lists the caller no longer draws. */
        hidden: { type: Array as PropType<string[]>, default: () => [] },
        listProps: { type: Object, default: () => ({}) },
    },
    setup(props, { expose }) {
        const lists = ref<Record<string, SortableItem[]>>(
            Object.fromEntries(
                Object.entries(props.benches).map(([id, items]) => [id, items.slice()]),
            ),
        );
        const apply = (move: SortableMove) => {
            const from = lists.value[move.from]!.filter((item) => item.id !== move.item.id);
            const next = { ...lists.value, [move.from]: from };
            const to = (move.from === move.to ? from : next[move.to]!).slice();
            to.splice(move.toIndex, 0, move.item);
            lists.value = { ...next, [move.to]: to };
        };
        expose({ lists, apply });
        const names: Record<string, string> = {
            'bench-1': 'Bench 1 · Mara',
            'bench-2': 'Bench 2 · Tomás',
        };
        return () =>
            h(
                SortableGroup,
                {
                    label: 'Workshop benches',
                    accepts: props.accepts,
                    onMove: props.noMove
                        ? undefined
                        : (move: SortableMove) => {
                              moves.push(move);
                              const answer = props.answer?.(move);
                              if (answer === undefined) apply(move);
                              return answer;
                          },
                    ...props.groupAttrs,
                },
                () =>
                    h(
                        'div',
                        Object.keys(lists.value)
                            .filter((id) => !props.hidden.includes(id))
                            .map((id) =>
                                h(SortableList, {
                                    key: id,
                                    listId: id,
                                    label: names[id] ?? id,
                                    items: lists.value[id]!,
                                    onReorder: (next: SortableItem[]) => reorders.push(next),
                                    ...props.listProps,
                                }),
                            ),
                    ),
            );
    },
});

type HostVm = { lists: Record<string, SortableItem[]>; apply: (move: SortableMove) => void };

async function make(props: Record<string, unknown> = {}) {
    moves.length = 0;
    reorders.length = 0;
    const wrapper = mount(Host, { props, attachTo: document.body });
    mounted.push(wrapper);
    await wait();
    return wrapper as unknown as VueWrapper & { vm: HostVm };
}

const handle = (label: string) => {
    const found = [
        ...document.querySelectorAll<HTMLElement>('[data-slot="sortable-list-handle"]'),
    ].find((el) => el.getAttribute('aria-label')?.startsWith(`Reorder ${label},`));
    if (!found) throw new Error(`no handle for ${label}`);
    return found;
};
const listOf = (name: string) => document.querySelector<HTMLElement>(`ul[aria-label="${name}"]`)!;
const orderOf = (name: string) =>
    [
        ...listOf(name).querySelectorAll<HTMLElement>(':scope > [data-slot="sortable-list-item"]'),
    ].map((row) => row.dataset.item);
const clean = (text: string | null | undefined) =>
    (text ?? '').replaceAll(String.fromCharCode(0xa0), '').trim();
const liveText = () =>
    clean(document.querySelector('[data-slot="sortable-group-live"]')?.textContent);
const alertText = () =>
    clean(document.querySelector('[data-slot="sortable-group-alert"]')?.textContent);

async function press(target: Element, key: string) {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    await flushPromises();
    await wait();
}
/** Presses each key on whatever holds the focus, as a person would. */
async function keys(...pressed: string[]) {
    for (const key of pressed) await press(document.activeElement ?? document.body, key);
}

describe('SortableList in a SortableGroup', () => {
    it('a list with a listId and no group behaves as today', async () => {
        const changed: SortableItem[][] = [];
        const Alone = defineComponent({
            setup() {
                const items = ref(BENCH_1.slice());
                return () =>
                    h('div', [
                        h(SortableList, {
                            listId: 'bench-1',
                            label: 'Bench 1 · Mara',
                            items: items.value,
                            onReorder: (next: SortableItem[]) => {
                                changed.push(next);
                                items.value = next;
                            },
                        }),
                        h(SortableList, { listId: 'bench-2', label: 'Bench 2 · Tomás', items: [] }),
                    ]);
            },
        });
        mounted.push(mount(Alone, { attachTo: document.body }));
        await wait();
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowDown', ' ');
        expect(changed).toEqual([[BENCH_1[1], BENCH_1[0]]]);
        expect(document.querySelector('[data-slot="sortable-list-empty"]')).toBeNull();
        expect(document.querySelector('[data-slot="sortable-list-live"]')).not.toBeNull();
    });

    it("ArrowDown at a list's end crosses, keeps the carry and focuses the handle in the target list", async () => {
        await make();
        const brake = handle('#1042 Brake bleed');
        brake.focus();
        await keys(' ');
        expect(liveText()).toBe('#1042 Brake bleed picked up, Bench 1 · Mara, position 2 of 2.');
        // jsdom fires no blur when the focused element is removed; Chrome does, in the same task
        // as the key, before the refocus: the blur's check has to come after that refocus.
        brake.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
        brake.dispatchEvent(new FocusEvent('blur'));
        await flushPromises();
        await wait(10);
        const moved = handle('#1042 Brake bleed');
        expect(listOf('Bench 2 · Tomás').contains(moved)).toBe(true);
        expect(document.activeElement).toBe(moved);
        expect(moved.getAttribute('aria-pressed')).toBe('true');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1042', '1044', '1046']);
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040']);
        expect(liveText()).toBe('Bench 2 · Tomás, position 1 of 3.');
    });

    it('ArrowRight goes to the next list at the nearest index; ArrowLeft returns', async () => {
        await make();
        handle('#1042 Brake bleed').focus();
        await keys(' ', 'ArrowRight');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1044', '1042', '1046']);
        expect(liveText()).toBe('Bench 2 · Tomás, position 2 of 3.');
        await keys('ArrowLeft');
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        expect(document.activeElement).toBe(handle('#1042 Brake bleed'));
    });

    it('rtl swaps ArrowLeft and ArrowRight', async () => {
        await make({ groupAttrs: { dir: 'rtl' } });
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowRight');
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        await keys('ArrowLeft');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1040', '1044', '1046']);
    });

    it('a drop in another list asks onMove once with item, from, to and toIndex, and emits no reorder', async () => {
        const wrapper = await make();
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowRight', 'ArrowDown', ' ');
        expect(moves).toEqual([{ item: BENCH_1[0], from: 'bench-1', to: 'bench-2', toIndex: 1 }]);
        expect(reorders).toHaveLength(0);
        expect(wrapper.vm.lists['bench-2']!.map((item) => item.id)).toEqual([
            '1044',
            '1040',
            '1046',
        ]);
        expect(liveText()).toBe('#1040 Gear tune dropped in Bench 2 · Tomás, position 2 of 3.');
        await wait();
        expect(document.activeElement).toBe(handle('#1040 Gear tune'));
    });

    it('a drop where it started asks nothing', async () => {
        await make();
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowDown', 'ArrowUp', ' ');
        expect(moves).toHaveLength(0);
        expect(liveText()).toBe('#1040 Gear tune dropped in Bench 1 · Mara, position 1 of 2.');
    });

    it('a refusal draws the line under the refusing list, says it assertively and clears after 6 s', async () => {
        await make({ answer: () => 'Bench 2 has no truing stand.' });
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowRight');
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        const line = document.querySelector<HTMLElement>('[data-slot="sortable-list-refusal"]')!;
        expect(line.textContent?.trim()).toBe(
            '#1040 Gear tune cannot go here: Bench 2 has no truing stand.',
        );
        expect(line.className).toBe('mt-1 px-1 text-[12.5px] text-destructive');
        expect(listOf('Bench 2 · Tomás').nextElementSibling).toBe(line);
        expect(alertText()).toBe('#1040 Gear tune was not moved: Bench 2 has no truing stand.');
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        expect(document.activeElement).toBe(handle('#1040 Gear tune'));
        vi.advanceTimersByTime(6000);
        await flushPromises();
        expect(document.querySelector('[data-slot="sortable-list-refusal"]')).toBeNull();
    });

    it('the next lift clears the refusal line', async () => {
        await make({ answer: () => 'Bench 2 has no truing stand.' });
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowRight', ' ');
        expect(document.querySelector('[data-slot="sortable-list-refusal"]')).not.toBeNull();
        await keys(' ');
        expect(document.querySelector('[data-slot="sortable-list-refusal"]')).toBeNull();
    });

    it('a rejected answer is a cancel', async () => {
        await make({ answer: () => Promise.reject(new Error('offline')) });
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowRight', ' ');
        await wait();
        expect(liveText()).toBe(
            'Cancelled. #1040 Gear tune is back in Bench 1 · Mara, position 1 of 2.',
        );
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        expect(document.querySelector('[data-slot="sortable-list-refusal"]')).toBeNull();
    });

    it('while an answer is pending no carry starts', async () => {
        let settle: (value: string | void) => void = () => undefined;
        await make({ answer: () => new Promise<string | void>((resolve) => (settle = resolve)) });
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowRight', ' ');
        // Shown where it was dropped while the answer is out.
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1040', '1044', '1046']);
        await press(handle('#1044 Headset service'), ' ');
        expect(handle('#1044 Headset service').getAttribute('aria-pressed')).toBe('false');
        handle('#1044 Headset service').click();
        await wait();
        expect(handle('#1044 Headset service').getAttribute('aria-pressed')).toBe('false');
        settle();
        await wait();
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
    });

    it('accepts: a refusing list is skipped by the keys and asked with the caller’s item', async () => {
        const asked: [string, string][] = [];
        await make({
            accepts: (item: SortableItem, to: string) => {
                asked.push([item.id, to]);
                return to !== 'bench-2';
            },
        });
        handle('#1042 Brake bleed').focus();
        await keys(' ', 'ArrowRight');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1044', '1046']);
        expect(handle('#1042 Brake bleed').getAttribute('aria-pressed')).toBe('true');
        await keys('ArrowDown');
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        expect(asked).toContainEqual(['1042', 'bench-2']);
        // Never asked for the list the item came from.
        expect(asked.some(([, to]) => to === 'bench-1')).toBe(false);
    });

    it('the carried item moved by the caller during the answer is not announced as removed', async () => {
        let settle: (value: string | void) => void = () => undefined;
        const wrapper = await make({
            answer: (move: SortableMove) =>
                new Promise<string | void>((resolve) => {
                    settle = (value) => {
                        wrapper.vm.apply(move);
                        resolve(value);
                    };
                }),
        });
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowRight', ' ');
        settle();
        await wait();
        expect(liveText()).toBe('#1040 Gear tune dropped in Bench 2 · Tomás, position 1 of 3.');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1040', '1044', '1046']);
    });

    it('an empty grouped list draws its line, with emptyText or the label contract’s', async () => {
        await make({ benches: { 'bench-1': BENCH_1, 'bench-2': [] } });
        const empty = document.querySelector<HTMLElement>('[data-slot="sortable-list-empty"]')!;
        expect(empty.tagName).toBe('LI');
        expect(empty.textContent?.trim()).toBe('Nothing here yet.');
        expect(empty.className).toBe(
            'grid min-h-10 place-items-center rounded-lg border border-dashed border-border px-3 py-2 text-[12.5px] text-muted-foreground',
        );
        mounted.splice(0).forEach((each) => each.unmount());
        await make({
            benches: { 'bench-1': BENCH_1, 'bench-2': [] },
            listProps: { emptyText: 'No jobs yet.' },
        });
        expect(
            document.querySelector('[data-slot="sortable-list-empty"]')?.textContent?.trim(),
        ).toBe('No jobs yet.');
    });

    it('the target bar follows the carry, including in its own list', async () => {
        await make();
        const bar = 'before:bg-primary';
        handle('#1042 Brake bleed').focus();
        expect(listOf('Bench 1 · Mara').className).not.toContain(bar);
        await keys(' ');
        expect(listOf('Bench 1 · Mara').className).toContain(bar);
        expect(listOf('Bench 1 · Mara').className).toContain('relative');
        await keys('ArrowRight');
        expect(listOf('Bench 1 · Mara').className).not.toContain(bar);
        expect(listOf('Bench 2 · Tomás').className).toContain(bar);
        await keys('Escape');
        expect(listOf('Bench 2 · Tomás').className).not.toContain(bar);
    });

    it('move buttons in a group ask onMove with from equal to to', async () => {
        await make({ listProps: { moveButtons: true } });
        const down = document.querySelector<HTMLButtonElement>(
            '[aria-label="Move #1040 Gear tune down"]',
        )!;
        down.click();
        await wait();
        expect(moves).toEqual([{ item: BENCH_1[0], from: 'bench-1', to: 'bench-1', toIndex: 1 }]);
        expect(reorders).toHaveLength(0);
        expect(orderOf('Bench 1 · Mara')).toEqual(['1042', '1040']);
        expect(liveText()).toBe('Bench 1 · Mara, position 2 of 2.');
    });

    it('the group’s hint bar has the other-list group; the lists draw none', async () => {
        await make();
        handle('#1040 Gear tune').focus();
        await keys(' ');
        const group = document.querySelector('[data-slot="sortable-group"]')!;
        const hint = document.querySelector<HTMLElement>('[data-slot="sortable-group-hint"]')!;
        expect(group.lastElementChild).toBe(hint);
        expect(hint.textContent).toContain('other list');
        expect(hint.textContent).toContain('←');
        expect(document.querySelector('[data-slot="sortable-list-hint"]')).toBeNull();
        expect(document.querySelector('[data-slot="sortable-list-live"]')).toBeNull();
        await keys('Escape');
        expect(document.querySelector('[data-slot="sortable-group-hint"]')).toBeNull();
    });

    it('a grouped handle is described by both instruction sentences', async () => {
        await make();
        const id = handle('#1044 Headset service').getAttribute('aria-describedby')!;
        expect(handle('#1040 Gear tune').getAttribute('aria-describedby')).toBe(id);
        expect(clean(document.getElementById(id)?.textContent)).toBe(
            'Press Space or Enter to pick up. Arrow keys move. Space or Enter drops. Escape cancels. Left and right arrows move to another list.',
        );
    });

    it('the carried item removed from the data ends the carry, says so and focuses a neighbour', async () => {
        const wrapper = await make();
        handle('#1042 Brake bleed').focus();
        await keys(' ');
        wrapper.vm.lists = {
            ...wrapper.vm.lists,
            'bench-1': wrapper.vm.lists['bench-1']!.filter((item) => item.id !== '1042'),
        };
        await flushPromises();
        await wait();
        expect(liveText()).toBe('#1042 Brake bleed was removed.');
        expect(document.querySelector('[data-slot="sortable-group-hint"]')).toBeNull();
        expect(document.activeElement).toBe(handle('#1040 Gear tune'));
    });

    it('the list holding the carried item leaving ends the carry, disarms the guard and keeps the focus in the group', async () => {
        const wrapper = await make();
        handle('#1044 Headset service').focus();
        await keys(' ');
        expect(document.querySelector('[data-slot="sortable-group-hint"]')).not.toBeNull();
        await wrapper.setProps({ hidden: ['bench-2'] });
        await flushPromises();
        await wait();
        expect(liveText()).toBe('#1044 Headset service was removed.');
        expect(document.querySelector('[data-slot="sortable-group-hint"]')).toBeNull();
        expect(document.activeElement).toBe(handle('#1040 Gear tune'));
        // The guard is off: a later Escape reaches a listener outside the group.
        const outside = vi.fn();
        document.addEventListener('keydown', outside);
        await keys('Escape');
        document.removeEventListener('keydown', outside);
        expect(outside).toHaveBeenCalledTimes(1);
    });

    it('the whole group leaving mid-carry ends quietly: no removal check, no throw, no console error or warning', async () => {
        const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const warnings = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const wrapper = await make();
        handle('#1044 Headset service').focus();
        await keys(' ');
        const live = document.querySelector('[data-slot="sortable-group-live"]')!;
        const before = clean(live.textContent);
        mounted.splice(mounted.indexOf(wrapper), 1);
        expect(() => wrapper.unmount()).not.toThrow();
        await flushPromises();
        await wait();
        // The watch that ends a carry is stopped with the group: it never says the item left.
        expect(clean(live.textContent)).toBe(before);
        expect(errors).not.toHaveBeenCalled();
        expect(warnings).not.toHaveBeenCalled();
        errors.mockRestore();
        warnings.mockRestore();
    });

    it('the caller moving the carried item to another list mid-carry does not say it was removed', async () => {
        const wrapper = await make();
        handle('#1040 Gear tune').focus();
        await keys(' ');
        wrapper.vm.apply({ item: BENCH_1[0]!, from: 'bench-1', to: 'bench-2', toIndex: 0 });
        await flushPromises();
        await wait();
        expect(liveText()).not.toContain('removed');
        expect(handle('#1040 Gear tune').getAttribute('aria-pressed')).toBe('true');
    });

    it('Escape after a crossing puts the item back home, says the home list, focuses its handle and is consumed', async () => {
        await make();
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowRight');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1040', '1044', '1046']);
        const outside = vi.fn();
        document.addEventListener('keydown', outside);
        await keys('Escape');
        document.removeEventListener('keydown', outside);
        expect(outside).not.toHaveBeenCalled();
        expect(liveText()).toBe(
            'Cancelled. #1040 Gear tune is back in Bench 1 · Mara, position 1 of 2.',
        );
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1044', '1046']);
        expect(document.activeElement).toBe(handle('#1040 Gear tune'));
        expect(listOf('Bench 1 · Mara').contains(document.activeElement)).toBe(true);
        expect(moves).toHaveLength(0);
    });

    it('Tab drops a crossing and leaves the focus to the browser', async () => {
        await make();
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowRight');
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        document.activeElement!.dispatchEvent(tab);
        await flushPromises();
        await wait();
        expect(tab.defaultPrevented).toBe(false);
        expect(moves).toEqual([{ item: BENCH_1[0], from: 'bench-1', to: 'bench-2', toIndex: 0 }]);
        expect(liveText()).toBe('#1040 Gear tune dropped in Bench 2 · Tomás, position 1 of 3.');
        expect(document.querySelector('[data-slot="sortable-group-hint"]')).toBeNull();
    });

    it('Home and End stay within the list the carry is in', async () => {
        await make();
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowRight', 'End');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1044', '1046', '1040']);
        expect(liveText()).toBe('Bench 2 · Tomás, position 3 of 3.');
        await keys('Home');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1040', '1044', '1046']);
        expect(liveText()).toBe('Bench 2 · Tomás, position 1 of 3.');
        expect(orderOf('Bench 1 · Mara')).toEqual(['1042']);
    });

    it('a crossing dropped with no @move goes back home and is said as a cancel, not a drop', async () => {
        await make({ noMove: true });
        handle('#1040 Gear tune').focus();
        await keys(' ', 'ArrowRight', ' ');
        expect(liveText()).toBe(
            'Cancelled. #1040 Gear tune is back in Bench 1 · Mara, position 1 of 2.',
        );
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1044', '1046']);
        expect(alertText()).toBe('');
    });
});

describe('SortableList in a SortableGroup, nested', () => {
    const SECTIONS: SortableItem[] = [
        { id: 'drivetrain', label: 'Drivetrain' },
        { id: 'brakes', label: 'Brakes' },
    ];
    const Sections = defineComponent({
        setup() {
            const sections = ref(SECTIONS.slice());
            const steps = ref<Record<string, SortableItem[]>>({
                drivetrain: [
                    { id: 'chain', label: 'Lube chain' },
                    { id: 'gears', label: 'Index gears' },
                ],
                brakes: [],
            });
            return () =>
                h(
                    SortableGroup,
                    {
                        label: 'Service steps',
                        onMove: (move: SortableMove) => {
                            moves.push(move);
                            const from = steps.value[move.from]!.filter(
                                (s) => s.id !== move.item.id,
                            );
                            const all = { ...steps.value, [move.from]: from };
                            const to = (all[move.to] ?? []).slice();
                            to.splice(move.toIndex, 0, move.item);
                            steps.value = { ...all, [move.to]: to };
                        },
                    },
                    () =>
                        h(
                            SortableList,
                            {
                                label: 'Service sections',
                                items: sections.value,
                                onReorder: (next: SortableItem[]) => (sections.value = next),
                            },
                            {
                                list: ({ item }: { item: SortableItem }) =>
                                    h(SortableList, {
                                        listId: item.id,
                                        label: `${item.label} steps`,
                                        items: steps.value[item.id] ?? [],
                                    }),
                            },
                        ),
                );
        },
    });

    it('a step crosses from Drivetrain into the empty Brakes section; a section lifted by the keys says the shipped words and ArrowLeft does nothing', async () => {
        moves.length = 0;
        mounted.push(mount(Sections, { attachTo: document.body }));
        await wait();
        expect(document.querySelectorAll('[data-slot="sortable-list-empty"]')).toHaveLength(1);
        handle('Index gears').focus();
        await keys(' ', 'ArrowDown');
        expect(orderOf('Brakes steps')).toEqual(['gears']);
        expect(liveText()).toBe('Brakes steps, position 1 of 1.');
        await keys(' ');
        expect(moves).toEqual([
            {
                item: { id: 'gears', label: 'Index gears' },
                from: 'drivetrain',
                to: 'brakes',
                toIndex: 0,
            },
        ]);
        expect(document.querySelector('[data-slot="sortable-list-empty"]')).toBeNull();

        const section = handle('Drivetrain');
        section.focus();
        await keys(' ');
        const own = document.querySelector('ul[aria-label="Service sections"]')!.parentElement!;
        const sectionLive = own.querySelector(':scope > [data-slot="sortable-list-live"]')!;
        expect(clean(sectionLive.textContent)).toBe('Drivetrain picked up, position 1 of 2.');
        const left = new KeyboardEvent('keydown', {
            key: 'ArrowLeft',
            bubbles: true,
            cancelable: true,
        });
        section.dispatchEvent(left);
        await wait();
        expect(left.defaultPrevented).toBe(false);
        expect(handle('Drivetrain').getAttribute('aria-pressed')).toBe('true');
        await keys('Escape');
    });
});
