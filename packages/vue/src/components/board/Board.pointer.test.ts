import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { defineComponent, h, ref, type PropType } from 'vue';
import Dialog from '../dialog/Dialog.vue';
import Board from './Board.vue';
import type { BoardCard, BoardColumn, BoardMove, BoardMoveAnswer } from './types';

const COLUMNS: BoardColumn[] = [
    { id: 'waiting', title: 'Waiting' },
    { id: 'bench', title: 'On the bench', limit: 2 },
    { id: 'parts', title: 'Waiting for parts', emptyText: 'No jobs are waiting for parts.' },
];

const CARDS: BoardCard[] = [
    { id: '1046', columnId: 'waiting', label: '#1046' },
    { id: '1047', columnId: 'waiting', label: '#1047' },
    { id: '1044', columnId: 'waiting', label: '#1044' },
    { id: '1042', columnId: 'bench', label: '#1042' },
    { id: '1043', columnId: 'bench', label: '#1043' },
];

const mounted: VueWrapper[] = [];
let layout: MockInstance | null = null;
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    layout?.mockRestore();
    layout = null;
    document.body.innerHTML = '';
});

/** Vue drops an event dispatched in the render's own tick, so every press waits on a real timer. */
const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));
/** Longer than the 300 ms a pointer rests on a target before the move is said. */
const REST = 340;

function rect(left: number, top: number, width: number, height: number): DOMRect {
    const box = { left, top, width, height, right: left + width, bottom: top + height };
    return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
}

/**
 * jsdom lays nothing out: the open columns stand 300px apart from x = 0, 600px tall, and each
 * card is 70px tall from y = 100, 80px apart, in the order its column draws it.
 */
function layOut() {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const columns = [...document.querySelectorAll('[data-slot="board-column"]')];
        const column = columns.indexOf(this);
        if (column >= 0) return rect(column * 300, 0, 280, 600);
        if (this.matches('[data-slot="board-card"]')) {
            const home = this.closest('[data-slot="board-column"]')!;
            const cards = [...home.querySelectorAll('[data-slot="board-card"]')];
            return rect(columns.indexOf(home) * 300 + 8, 100 + cards.indexOf(this) * 80, 264, 70);
        }
        return rect(0, 0, 0, 0);
    });
}

function pointer(type: string, x: number, y: number, init: PointerEventInit = {}) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        // jsdom's default is false, and the engine takes only a primary pointer (ADR 0028).
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
        ...init,
    });
}
async function pressAt(target: Element, x: number, y: number, init: PointerEventInit = {}) {
    target.dispatchEvent(pointer('pointerdown', x, y, init));
    await flushPromises();
}
async function moveTo(x: number, y: number) {
    window.dispatchEvent(pointer('pointermove', x, y));
    await flushPromises();
}
async function releaseAt(x: number, y: number) {
    window.dispatchEvent(pointer('pointerup', x, y));
    await flushPromises();
    await wait();
    await flushPromises();
}

const moves: BoardMove[] = [];

/** Takes a move: the card goes where the board says, unless `refuse` answers for it. */
function apply(cards: BoardCard[], move: BoardMove): BoardCard[] {
    const rest = cards.filter((card) => card.id !== move.card.id);
    const into = rest.filter((card) => card.columnId === move.to);
    const anchor = into[move.toIndex];
    const moved = { ...move.card, columnId: move.to };
    const at = anchor === undefined ? rest.length : rest.indexOf(anchor);
    return [...rest.slice(0, at), moved, ...rest.slice(at)];
}

/** Counts the mounts of the component the slot draws, by card. */
const mounts: string[] = [];
const Job = defineComponent({
    props: { id: { type: String, required: true } },
    setup(props) {
        mounts.push(props.id);
        return () =>
            h('label', { for: `main-${props.id}` }, [
                h('input', {
                    type: 'radio',
                    id: `main-${props.id}`,
                    name: 'main',
                    checked: props.id === '1044',
                }),
                h('button', { type: 'button', 'data-testid': `open-${props.id}` }, 'Notes'),
                props.id,
            ]);
    },
});

const Host = defineComponent({
    props: {
        refuse: {
            type: Function as PropType<(move: BoardMove) => BoardMoveAnswer>,
            default: undefined,
        },
        slotted: { type: Boolean, default: false },
    },
    emits: ['open'],
    setup(props, { expose, emit }) {
        const cards = ref(CARDS.slice());
        expose({ cards });
        return () =>
            h(
                Board,
                {
                    columns: COLUMNS,
                    cards: cards.value,
                    onOpen: (opened: BoardCard) => emit('open', opened),
                    onMove: async (move: BoardMove) => {
                        moves.push(move);
                        const answer = await props.refuse?.(move);
                        if (typeof answer === 'string') return answer;
                        cards.value = apply(cards.value, move);
                    },
                },
                props.slotted
                    ? { card: ({ card: each }: { card: BoardCard }) => h(Job, { id: each.id }) }
                    : undefined,
            );
    },
});

async function make(refuse?: (move: BoardMove) => BoardMoveAnswer, slotted = false) {
    moves.length = 0;
    mounts.length = 0;
    layOut();
    const wrapper = mount(Host, { props: { refuse, slotted }, attachTo: document.body });
    mounted.push(wrapper);
    await wait();
    return wrapper as unknown as VueWrapper & { vm: { cards: BoardCard[] } };
}

const card = (id: string) => document.querySelector<HTMLElement>(`[data-card="${id}"]`)!;
const handle = (id: string) =>
    card(id).querySelector<HTMLElement>('[data-slot="board-card-handle"]')!;
const columnOf = (id: string) =>
    document.querySelector<HTMLElement>(`[data-slot="board-column"][data-column="${id}"]`)!;
const cardsIn = (id: string) =>
    [...columnOf(id).querySelectorAll<HTMLElement>('[data-slot="board-card"]')].map(
        (each) => each.dataset.card,
    );
const slotIn = (id: string) => columnOf(id).querySelector<HTMLElement>('[data-slot="board-slot"]');
const copy = () => document.querySelector<HTMLElement>('[data-slot="board-copy"]');
const liveText = () =>
    document
        .querySelector('[data-slot="board-live"]')!
        .textContent!.replaceAll(String.fromCharCode(0xa0), '')
        .trim();
const count2 = (id: string) =>
    columnOf(id).querySelector('[data-slot="board-count"] [aria-hidden="true"]')!.textContent!;
const alertText = () => document.querySelector('[data-slot="board-alert"]')!.textContent!.trim();

/** The listeners on the window and the document still registered, by type, function and phase. */
function listenerLedger() {
    const live = new Set<string>();
    const ids = new WeakMap<object, number>();
    let next = 0;
    const idOf = (fn: unknown) => {
        if (typeof fn !== 'function' && (typeof fn !== 'object' || fn === null)) return 0;
        if (!ids.has(fn)) ids.set(fn, (next += 1));
        return ids.get(fn)!;
    };
    const keyOf = (name: string, args: unknown[]) => {
        const options = args[2];
        const capture =
            typeof options === 'boolean'
                ? options
                : Boolean((options as AddEventListenerOptions | undefined)?.capture);
        return `${name}:${String(args[0])}:${idOf(args[1])}:${capture}`;
    };
    const spies = (
        [
            [window, 'window'],
            [document, 'document'],
        ] as const
    ).flatMap(([target, name]) => {
        const add = target.addEventListener.bind(target);
        const remove = target.removeEventListener.bind(target);
        return [
            vi.spyOn(target, 'addEventListener').mockImplementation((...args: unknown[]) => {
                live.add(keyOf(name, args));
                (add as (...rest: unknown[]) => void)(...args);
            }),
            vi.spyOn(target, 'removeEventListener').mockImplementation((...args: unknown[]) => {
                live.delete(keyOf(name, args));
                (remove as (...rest: unknown[]) => void)(...args);
            }),
        ];
    });
    return {
        open: () => live.size,
        restore: () => spies.forEach((spy) => spy.mockRestore()),
    };
}

describe('Board by pointer', () => {
    it('drags a card to another column: a ghost, a copy and a slot, and the drop asks onMove', async () => {
        await make();
        await pressAt(handle('1044'), 20, 280);
        await moveTo(20, 283);
        expect(copy()).toBeNull();
        await moveTo(320, 190);
        expect(card('1044').className).toContain('opacity-40');
        expect(card('1044').className).not.toContain('ring-primary');
        expect(copy()?.className).toContain('ring-2 ring-primary');
        expect(copy()?.getAttribute('aria-hidden')).toBe('true');
        expect(copy()?.hasAttribute('inert')).toBe(true);
        expect(copy()?.style.left).toBe('308px');
        expect(copy()?.style.top).toBe('170px');
        expect(copy()?.textContent).toContain('#1044');
        // The slot opens before the card it would land before, as tall as the dragged card.
        const slot = slotIn('bench')!;
        expect(slot.nextElementSibling?.getAttribute('data-card')).toBe('1043');
        expect(slot.getAttribute('aria-hidden')).toBe('true');
        expect(slot.style.height).toBe('70px');
        // The cards stay where they are; the counts read as the keyboard's preview does.
        expect(cardsIn('waiting')).toEqual(['1046', '1047', '1044']);
        expect(cardsIn('bench')).toEqual(['1042', '1043']);
        expect(columnOf('bench').querySelector('[data-slot="board-count"]')?.textContent).toContain(
            '3 / 2',
        );
        await wait(REST);
        expect(liveText()).toBe(
            'On the bench, position 2 of 3. On the bench is over its limit of 2.',
        );
        expect(document.activeElement).toBe(handle('1044'));
        expect(handle('1044').getAttribute('aria-pressed')).toBe('true');
        await releaseAt(320, 190);
        expect(moves).toEqual([{ card: CARDS[2], from: 'waiting', to: 'bench', toIndex: 1 }]);
        expect(cardsIn('bench')).toEqual(['1042', '1044', '1043']);
        expect(liveText()).toBe('#1044 dropped in On the bench, position 2 of 3.');
        expect(copy()).toBeNull();
        expect(slotIn('bench')).toBeNull();
        expect(document.activeElement).toBe(handle('1044'));
    });

    it('says the pick-up in the keyboard’s words when the drag begins', async () => {
        await make();
        await pressAt(handle('1044'), 20, 280);
        await moveTo(20, 290);
        expect(liveText()).toBe('#1044 picked up, Waiting, position 3 of 3.');
    });

    it('moves a card within its column', async () => {
        await make();
        await pressAt(handle('1044'), 20, 280);
        await moveTo(20, 110);
        expect(slotIn('waiting')?.nextElementSibling?.getAttribute('data-card')).toBe('1046');
        await releaseAt(20, 110);
        expect(moves).toEqual([{ card: CARDS[2], from: 'waiting', to: 'waiting', toIndex: 0 }]);
        expect(cardsIn('waiting')).toEqual(['1044', '1046', '1047']);
    });

    it('opens the slot in place of an empty column’s line', async () => {
        await make();
        await pressAt(handle('1044'), 20, 280);
        await moveTo(620, 150);
        expect(columnOf('parts').querySelector('[data-slot="board-empty"]')).toBeNull();
        expect(slotIn('parts')).not.toBeNull();
        await releaseAt(620, 150);
        expect(moves).toEqual([{ card: CARDS[2], from: 'waiting', to: 'parts', toIndex: 0 }]);
        expect(cardsIn('parts')).toEqual(['1044']);
    });

    it('puts a refused card back and says why, as a keyboard drop does', async () => {
        await make(() => 'it has no parts on order.');
        await pressAt(handle('1044'), 20, 280);
        await moveTo(620, 150);
        await releaseAt(620, 150);
        expect(cardsIn('waiting')).toEqual(['1046', '1047', '1044']);
        expect(alertText()).toBe('#1044 was not moved: it has no parts on order.');
        expect(
            columnOf('parts').querySelector('[data-slot="board-refusal"]')?.textContent,
        ).toContain('#1044 cannot go here');
        expect(document.activeElement).toBe(handle('1044'));
    });

    it('takes a press that does not move as a press, and drags only with the main button', async () => {
        await make();
        await pressAt(handle('1044'), 20, 280, { button: 2, buttons: 2 });
        await moveTo(320, 190);
        expect(copy()).toBeNull();
        await releaseAt(320, 190);
        await pressAt(handle('1044'), 20, 280);
        await moveTo(21, 281);
        await releaseAt(21, 281);
        handle('1044').click();
        await flushPromises();
        expect(handle('1044').getAttribute('aria-pressed')).toBe('true');
        expect(copy()).toBeNull();
        expect(moves).toEqual([]);
    });

    it('puts the card back on a cancelled pointer, says so, and asks nothing', async () => {
        await make();
        await pressAt(handle('1044'), 20, 280);
        await moveTo(320, 190);
        window.dispatchEvent(pointer('pointercancel', 320, 190));
        await flushPromises();
        expect(moves).toEqual([]);
        expect(copy()).toBeNull();
        expect(slotIn('bench')).toBeNull();
        expect(liveText()).toBe('Cancelled. #1044 is back in Waiting.');
    });

    it('ends the drag, and says so, when the parent removes the dragged card', async () => {
        const wrapper = await make();
        await pressAt(handle('1044'), 20, 280);
        await moveTo(320, 190);
        wrapper.vm.cards = wrapper.vm.cards.filter((each) => each.id !== '1044');
        await flushPromises();
        await wait();
        expect(liveText()).toBe('#1044 was removed.');
        expect(copy()).toBeNull();
        expect(slotIn('bench')).toBeNull();
        await releaseAt(320, 190);
        expect(moves).toEqual([]);
    });

    it('leaves no listener behind after a drop, a cancel and an unmount', async () => {
        const wrapper = await make();
        const ledger = listenerLedger();
        await pressAt(handle('1044'), 20, 280);
        await moveTo(20, 110);
        expect(ledger.open()).toBeGreaterThan(0);
        await releaseAt(20, 110);
        expect(ledger.open()).toBe(0);
        await pressAt(handle('1047'), 20, 280);
        await moveTo(320, 190);
        window.dispatchEvent(pointer('pointercancel', 320, 190));
        await flushPromises();
        await wait();
        expect(ledger.open()).toBe(0);
        await pressAt(handle('1047'), 20, 280);
        await moveTo(320, 190);
        mounted.splice(mounted.indexOf(wrapper), 1);
        wrapper.unmount();
        await wait();
        expect(ledger.open()).toBe(0);
        expect(document.documentElement.style.userSelect).toBe('');
        ledger.restore();
    });

    it('draws the copy from the card, never rendering the slot a second time', async () => {
        await make(undefined, true);
        expect(mounts).toEqual(['1046', '1047', '1044', '1042', '1043']);
        const radio = card('1044').querySelector<HTMLInputElement>('input[type="radio"]')!;
        expect(radio.checked).toBe(true);
        await pressAt(handle('1044'), 20, 280);
        await moveTo(320, 190);
        expect(copy()?.textContent).toContain('1044');
        expect(copy()?.style.height).toBe('70px');
        expect(mounts).toHaveLength(5);
        // No id or name of the card is in the document twice while the copy is drawn.
        expect(document.querySelectorAll('#main-1044')).toHaveLength(1);
        expect(document.querySelectorAll('[name="main"]')).toHaveLength(5);
        expect(copy()?.querySelector('input')?.checked).toBe(true);
        expect(radio.checked).toBe(true);
        // Dropped within its column, so no column draws the card anew.
        await moveTo(20, 110);
        await releaseAt(20, 110);
        expect(cardsIn('waiting')).toEqual(['1044', '1046', '1047']);
        expect(mounts).toHaveLength(5);
        expect(card('1044').querySelector<HTMLInputElement>('input')!.checked).toBe(true);
    });

    it('starts no pointer drag while a move is waiting for its answer', async () => {
        let answer: () => void = () => {};
        await make(() => new Promise<void>((resolve) => (answer = resolve)));
        card('1046').focus();
        card('1046').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
        await flushPromises();
        card('1046').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
        );
        await flushPromises();
        card('1046').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
        await flushPromises();
        expect(moves).toHaveLength(1);
        const previewed = cardsIn('bench');
        expect(previewed).toContain('1046');
        const said = liveText();
        await pressAt(handle('1047'), 20, 200);
        await moveTo(320, 190);
        await moveTo(330, 200);
        expect(copy()).toBeNull();
        expect(liveText()).toBe(said);
        expect(cardsIn('bench')).toEqual(previewed);
        await releaseAt(330, 200);
        expect(moves).toHaveLength(1);
        answer();
        await flushPromises();
    });

    it('grabs a card anywhere on it, and puts the focus on the card', async () => {
        await make();
        await pressAt(card('1044').lastElementChild!, 100, 280);
        await moveTo(320, 190);
        expect(copy()).not.toBeNull();
        expect(document.activeElement).toBe(card('1044'));
        await releaseAt(320, 190);
        expect(moves).toEqual([{ card: CARDS[2], from: 'waiting', to: 'bench', toIndex: 1 }]);
        expect(document.activeElement).toBe(card('1044'));
    });

    it('starts no drag from a control in a card, and opens the card on a still press', async () => {
        const wrapper = await make(undefined, true);
        const notes = document.querySelector<HTMLElement>('[data-testid="open-1044"]')!;
        await pressAt(notes, 100, 280);
        await moveTo(320, 190);
        expect(copy()).toBeNull();
        await releaseAt(320, 190);
        const body = card('1047').lastElementChild!;
        await pressAt(body, 100, 200);
        await moveTo(101, 201);
        await releaseAt(101, 201);
        (body as HTMLElement).click();
        await flushPromises();
        expect(wrapper.emitted('open')).toEqual([[CARDS[1]]]);
        expect(moves).toEqual([]);
    });

    it('starts no drag from a label, a media element, a summary, an editable or a widget role', async () => {
        await make();
        const roles = ['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'menuitem'];
        roles.push('option', 'slider', 'spinbutton', 'textbox', 'combobox');
        const controls = [
            '<label><span data-press>Paid</span></label>',
            '<audio data-press controls></audio>',
            '<video data-press></video>',
            '<details><summary><span data-press>Notes</span></summary>Front only</details>',
            '<div contenteditable="true"><span data-press>Note</span></div>',
            ...roles.map((role) => `<div role="${role}"><span data-press>${role}</span></div>`),
        ];
        const body = card('1044').lastElementChild!;
        for (const markup of controls) {
            const holder = document.createElement('div');
            holder.innerHTML = markup;
            body.append(holder);
            await pressAt(holder.querySelector('[data-press]')!, 100, 280);
            await moveTo(320, 190);
            expect(copy(), markup).toBeNull();
            await releaseAt(320, 190);
            holder.remove();
        }
        expect(moves).toEqual([]);
        // The card's own body still starts one.
        await pressAt(body, 100, 280);
        await moveTo(320, 190);
        expect(copy()).not.toBeNull();
        await releaseAt(320, 190);
    });

    it('lets a finger swipe over cards scroll, and drags a card held still', async () => {
        await make();
        const touch = { pointerType: 'touch' as const };
        await pressAt(card('1044'), 100, 280, touch);
        window.dispatchEvent(pointer('pointermove', 100, 300, touch));
        await flushPromises();
        await wait(300);
        expect(copy()).toBeNull();
        window.dispatchEvent(pointer('pointerup', 100, 300, touch));
        await flushPromises();
        await pressAt(card('1044'), 100, 280, touch);
        await wait(300);
        await flushPromises();
        expect(copy()).not.toBeNull();
        window.dispatchEvent(pointer('pointercancel', 100, 280, touch));
        await flushPromises();
    });

    it('reads the count, the line and the edge of the column under the drag as a carry does', async () => {
        await make();
        const count = (id: string) =>
            columnOf(id).querySelector('[data-slot="board-count"]')!.textContent!;
        await pressAt(handle('1044'), 20, 280);
        await moveTo(320, 190);
        expect(count('bench')).toBe('3 / 2Cards: 3, limit 2');
        expect(count('waiting')).toBe('2Cards: 2');
        expect(columnOf('bench').className).toContain('ring-warning');
        expect(columnOf('bench').querySelector('[data-slot="board-over-limit"]')?.textContent).toBe(
            '1 over the limit of 2',
        );
        expect(cardsIn('waiting')).toEqual(['1046', '1047', '1044']);
        // Back over its own column, the bench reads as it is.
        await moveTo(20, 280);
        expect(count('bench')).toBe('2 / 2Cards: 2, limit 2');
        expect(count('waiting')).toBe('3Cards: 3');
        expect(columnOf('bench').className).not.toContain('ring-warning');
        window.dispatchEvent(pointer('pointercancel', 20, 280));
        await flushPromises();
        expect(count('bench')).toBe('2 / 2Cards: 2, limit 2');
    });

    it('says a refused drop over the limit in the keyboard’s words', async () => {
        await make(() => 'the bench is full.');
        await pressAt(handle('1044'), 20, 280);
        await moveTo(320, 190);
        await releaseAt(320, 190);
        expect(alertText()).toBe('#1044 was not moved: the bench is full.');
        expect(
            columnOf('bench').querySelector('[data-slot="board-refusal"]')?.textContent?.trim(),
        ).toBe('#1044 cannot go here: the bench is full.');
        expect(count2('bench')).toBe('2 / 2');
    });

    it('says a pointer’s move only once it rests on a target, and the drop at once', async () => {
        await make();
        await pressAt(handle('1044'), 20, 280);
        await moveTo(20, 290);
        expect(liveText()).toBe('#1044 picked up, Waiting, position 3 of 3.');
        await moveTo(320, 190);
        await wait(150);
        await moveTo(320, 110);
        await wait(150);
        expect(liveText()).toBe('#1044 picked up, Waiting, position 3 of 3.');
        await wait(REST);
        expect(liveText()).toBe(
            'On the bench, position 1 of 3. On the bench is over its limit of 2.',
        );
        await moveTo(620, 150);
        await releaseAt(620, 150);
        expect(liveText()).toBe('#1044 dropped in Waiting for parts, position 1 of 1.');
        await wait(REST);
        expect(liveText()).toBe('#1044 dropped in Waiting for parts, position 1 of 1.');
    });

    it('consumes the Escape that cancels a drag in a dialog, and the next Escape is the dialog’s', async () => {
        moves.length = 0;
        layOut();
        const open = ref(true);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            title: 'Bench',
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
        await pressAt(handle('1044'), 20, 280);
        await moveTo(320, 190);
        const escape = () =>
            (document.activeElement ?? document.body).dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
        escape();
        await flushPromises();
        expect(open.value).toBe(true);
        expect(copy()).toBeNull();
        expect(liveText()).toBe('Cancelled. #1044 is back in Waiting.');
        document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
        await releaseAt(320, 190);
        expect(moves).toEqual([]);
        escape();
        await flushPromises();
        await wait(20);
        expect(open.value).toBe(false);
    });
});

describe('Board without the pointer', () => {
    it('draws what it drew before the pointer drag, but for the handle and the card', () => {
        const wrapper = mount(Board, {
            props: { columns: COLUMNS, cards: CARDS.slice(0, 4), collapsible: true },
        });
        mounted.push(wrapper);
        // The card is its own pointer handle: the grab cursor and the touch action, nothing else.
        expect(wrapper.find('[data-slot="board-card"]').classes().slice(0, 5)).toEqual([
            'flex',
            'items-start',
            'gap-1',
            'cursor-grab',
            'touch-manipulation',
        ]);
        const html = wrapper
            .html()
            .replace(/<!--[\s\S]*?-->/g, '')
            .replace(/v-\d+/g, 'ID')
            .replace(/>\s+</g, '><');
        expect(html).toMatchInlineSnapshot(
            `"<div data-slot="board" class="flex items-start gap-3 overflow-x-auto p-1 -m-1"><section data-slot="board-column" data-column="waiting" aria-labelledby="ID-title-0" class="relative grid shrink-0 content-start gap-2 rounded-xl bg-muted/40 p-2" style="width: 272px;"><header data-slot="board-column-header" class="flex min-h-7 items-center gap-2 px-1 py-0.5 pe-8"><h3 id="ID-title-0" class="font-heading text-[13.5px] font-semibold">Waiting</h3><span data-slot="board-count" class="rounded-full px-[7px] text-[11px] leading-[18px] font-bold tabular-nums bg-muted text-foreground"><span aria-hidden="true">3</span><span class="sr-only">Cards: 3</span></span></header><ul class="grid gap-2"><li data-slot="board-card" data-card="1046" tabindex="0" aria-describedby="ID-instructions" class="flex items-start gap-1 cursor-grab touch-manipulation rounded-[10px] bg-card px-3 py-2.5 text-[13px] text-card-foreground ring-1 ring-foreground/10 shadow-[0_1px_2px_color-mix(in_oklab,var(--foreground)_6%,transparent)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><button type="button" tabindex="-1" data-slot="board-card-handle" aria-label="Move #1046" aria-describedby="ID-instructions" aria-pressed="false" class="grid h-6 w-5 shrink-0 -ms-1.5 cursor-grab touch-manipulation place-items-center rounded-[5px] text-muted-foreground outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="19" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="19" r="1"></circle></svg></button><div class="grid min-w-0 flex-1 gap-1.5">#1046</div></li><li data-slot="board-card" data-card="1047" tabindex="-1" aria-describedby="ID-instructions" class="flex items-start gap-1 cursor-grab touch-manipulation rounded-[10px] bg-card px-3 py-2.5 text-[13px] text-card-foreground ring-1 ring-foreground/10 shadow-[0_1px_2px_color-mix(in_oklab,var(--foreground)_6%,transparent)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><button type="button" tabindex="-1" data-slot="board-card-handle" aria-label="Move #1047" aria-describedby="ID-instructions" aria-pressed="false" class="grid h-6 w-5 shrink-0 -ms-1.5 cursor-grab touch-manipulation place-items-center rounded-[5px] text-muted-foreground outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="19" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="19" r="1"></circle></svg></button><div class="grid min-w-0 flex-1 gap-1.5">#1047</div></li><li data-slot="board-card" data-card="1044" tabindex="-1" aria-describedby="ID-instructions" class="flex items-start gap-1 cursor-grab touch-manipulation rounded-[10px] bg-card px-3 py-2.5 text-[13px] text-card-foreground ring-1 ring-foreground/10 shadow-[0_1px_2px_color-mix(in_oklab,var(--foreground)_6%,transparent)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><button type="button" tabindex="-1" data-slot="board-card-handle" aria-label="Move #1044" aria-describedby="ID-instructions" aria-pressed="false" class="grid h-6 w-5 shrink-0 -ms-1.5 cursor-grab touch-manipulation place-items-center rounded-[5px] text-muted-foreground outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="19" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="19" r="1"></circle></svg></button><div class="grid min-w-0 flex-1 gap-1.5">#1044</div></li></ul><span data-slot="board-collapse" class="absolute end-2.5 top-2.5"><button data-slot="button" data-variant="ghost" data-size="icon-xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&amp;_svg:not([class*=size-])]:size-3" type="button" aria-label="Collapse Waiting"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" class="size-3.5"><path d="m6 9 6 6 6-6"></path></svg></button></span></section><section data-slot="board-column" data-column="bench" aria-labelledby="ID-title-1" class="relative grid shrink-0 content-start gap-2 rounded-xl bg-muted/40 p-2" style="width: 272px;"><header data-slot="board-column-header" class="flex min-h-7 items-center gap-2 px-1 py-0.5 pe-8"><h3 id="ID-title-1" class="font-heading text-[13.5px] font-semibold">On the bench</h3><span data-slot="board-count" class="rounded-full px-[7px] text-[11px] leading-[18px] font-bold tabular-nums bg-muted text-foreground"><span aria-hidden="true">1 / 2</span><span class="sr-only">Cards: 1, limit 2</span></span></header><ul class="grid gap-2"><li data-slot="board-card" data-card="1042" tabindex="0" aria-describedby="ID-instructions" class="flex items-start gap-1 cursor-grab touch-manipulation rounded-[10px] bg-card px-3 py-2.5 text-[13px] text-card-foreground ring-1 ring-foreground/10 shadow-[0_1px_2px_color-mix(in_oklab,var(--foreground)_6%,transparent)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><button type="button" tabindex="-1" data-slot="board-card-handle" aria-label="Move #1042" aria-describedby="ID-instructions" aria-pressed="false" class="grid h-6 w-5 shrink-0 -ms-1.5 cursor-grab touch-manipulation place-items-center rounded-[5px] text-muted-foreground outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="19" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="19" r="1"></circle></svg></button><div class="grid min-w-0 flex-1 gap-1.5">#1042</div></li></ul><span data-slot="board-collapse" class="absolute end-2.5 top-2.5"><button data-slot="button" data-variant="ghost" data-size="icon-xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&amp;_svg:not([class*=size-])]:size-3" type="button" aria-label="Collapse On the bench"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" class="size-3.5"><path d="m6 9 6 6 6-6"></path></svg></button></span></section><section data-slot="board-column" data-column="parts" aria-labelledby="ID-title-2" class="relative grid shrink-0 content-start gap-2 rounded-xl bg-muted/40 p-2" style="width: 272px;"><header data-slot="board-column-header" class="flex min-h-7 items-center gap-2 px-1 py-0.5 pe-8"><h3 id="ID-title-2" class="font-heading text-[13.5px] font-semibold">Waiting for parts</h3><span data-slot="board-count" class="rounded-full px-[7px] text-[11px] leading-[18px] font-bold tabular-nums bg-muted text-foreground"><span aria-hidden="true">0</span><span class="sr-only">Cards: 0</span></span></header><div data-slot="board-empty" class="grid min-h-[90px] place-items-center rounded-[10px] border border-dashed border-border p-3 text-center text-[12.5px] text-muted-foreground">No jobs are waiting for parts.</div><span data-slot="board-collapse" class="absolute end-2.5 top-2.5"><button data-slot="button" data-variant="ghost" data-size="icon-xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&amp;_svg:not([class*=size-])]:size-3" type="button" aria-label="Collapse Waiting for parts"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" class="size-3.5"><path d="m6 9 6 6 6-6"></path></svg></button></span></section><span id="ID-instructions" class="sr-only">Press Space to pick up. Arrow keys move. Space drops. Escape cancels. Enter opens.</span><span data-slot="board-live" role="status" aria-live="polite" aria-atomic="true" class="sr-only"></span><span data-slot="board-alert" role="alert" aria-atomic="true" class="sr-only"></span></div>"`,
        );
    });
});
