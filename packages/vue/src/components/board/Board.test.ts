import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, type PropType } from 'vue';
import Dialog from '../dialog/Dialog.vue';
import Board from './Board.vue';
import type { BoardCard, BoardColumn, BoardMove, BoardMoveAnswer } from './types';

const COLUMNS: BoardColumn[] = [
    { id: 'waiting', title: 'Waiting' },
    { id: 'bench', title: 'On the bench', limit: 2 },
    { id: 'parts', title: 'Waiting for parts', emptyText: 'No jobs are waiting for parts.' },
    { id: 'ready', title: 'Ready for pick-up' },
];

const CARDS: BoardCard[] = [
    { id: '1046', columnId: 'waiting', label: '#1046' },
    { id: '1047', columnId: 'waiting', label: '#1047' },
    { id: '1044', columnId: 'waiting', label: '#1044' },
    { id: '1042', columnId: 'bench', label: '#1042' },
    { id: '1043', columnId: 'bench', label: '#1043' },
    { id: '1038', columnId: 'ready', label: '#1038' },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    vi.useRealTimers();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** Vue drops an event dispatched in the render's own tick, so every press waits on a real timer. */
const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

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

const Host = defineComponent({
    props: {
        boardProps: { type: Object, default: () => ({}) },
        refuse: {
            type: Function as PropType<(move: BoardMove) => BoardMoveAnswer>,
            default: undefined,
        },
    },
    setup(props, { slots }) {
        const cards = ref(CARDS.slice());
        return () =>
            h(
                Board,
                {
                    columns: COLUMNS,
                    cards: cards.value,
                    ...props.boardProps,
                    onMove: async (move: BoardMove) => {
                        moves.push(move);
                        const answer = await props.refuse?.(move);
                        if (typeof answer === 'string') return answer;
                        cards.value = apply(cards.value, move);
                    },
                },
                slots,
            );
    },
});

async function make(
    boardProps: Record<string, unknown> = {},
    refuse?: (move: BoardMove) => BoardMoveAnswer,
) {
    moves.length = 0;
    const wrapper = mount(Host, { props: { boardProps, refuse }, attachTo: document.body });
    mounted.push(wrapper);
    await wait();
    return wrapper;
}

const card = (id: string) => {
    const found = document.querySelector<HTMLElement>(
        `[data-slot="board-card"][data-card="${id}"]`,
    );
    if (!found) throw new Error(`no card ${id}`);
    return found;
};
const columnOf = (id: string) =>
    card(id).closest<HTMLElement>('[data-slot="board-column"]')!.dataset.column;
const inColumn = (id: string) =>
    [
        ...document.querySelectorAll<HTMLElement>(
            `[data-slot="board-column"][data-column="${id}"] [data-slot="board-card"]`,
        ),
    ].map((el) => el.dataset.card);
const column = (id: string) =>
    document.querySelector<HTMLElement>(`[data-slot="board-column"][data-column="${id}"]`)!;
const clean = (text: string | null | undefined) =>
    (text ?? '').replaceAll(String.fromCharCode(0xa0), '').trim();
const live = () => clean(document.querySelector('[data-slot="board-live"]')?.textContent);
const alert = () => clean(document.querySelector('[data-slot="board-alert"]')?.textContent);

async function press(target: Element, key: string): Promise<KeyboardEvent> {
    const down = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    target.dispatchEvent(down);
    target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    await flushPromises();
    await wait();
    await flushPromises();
    return down;
}
async function keys(...pressed: string[]): Promise<void> {
    for (const key of pressed) await press(document.activeElement ?? document.body, key);
}

describe('Board', () => {
    it('draws a tray per column, named by its heading, with a spoken count', async () => {
        await make();
        const waiting = column('waiting');
        expect(waiting.tagName).toBe('SECTION');
        const heading = waiting.querySelector('h3')!;
        expect(heading.textContent).toBe('Waiting');
        expect(waiting.getAttribute('aria-labelledby')).toBe(heading.id);
        expect(waiting.className).toContain('bg-muted/40');
        expect(waiting.style.width).toBe('272px');
        const count = waiting.querySelector('[data-slot="board-count"]')!;
        expect(count.querySelector('[aria-hidden="true"]')!.textContent).toBe('3');
        expect(count.querySelector('.sr-only')!.textContent).toBe('3 cards');
        expect(
            column('bench').querySelector('[data-slot="board-count"] .sr-only')!.textContent,
        ).toBe('2 cards, limit 2');
        expect(
            column('bench').querySelector('[data-slot="board-count"] [aria-hidden]')!.textContent,
        ).toBe('2 / 2');
        expect(waiting.querySelector('ul')!.children).toHaveLength(3);
        expect(card('1046').tagName).toBe('LI');
    });

    it('shows the empty line, the column’s own or the label contract’s', async () => {
        await make({ columns: [...COLUMNS, { id: 'collected', title: 'Collected' }] });
        expect(
            column('parts').querySelector('[data-slot="board-empty"]')!.textContent!.trim(),
        ).toBe('No jobs are waiting for parts.');
        expect(
            column('collected').querySelector('[data-slot="board-empty"]')!.textContent!.trim(),
        ).toBe('No cards here yet.');
    });

    it('takes the warning tone past a limit, with a line in words', async () => {
        await make({ columns: [COLUMNS[0], { ...COLUMNS[1], limit: 1 }] });
        const bench = column('bench');
        expect(bench.className).toContain('ring-warning');
        expect(bench.querySelector('[data-slot="board-over-limit"]')!.textContent!.trim()).toBe(
            '1 over the limit of 1',
        );
        expect(bench.querySelector('[data-slot="board-count"]')!.className).toContain(
            'text-warning-on-wash',
        );
        expect(column('waiting').querySelector('[data-slot="board-over-limit"]')).toBeNull();
        expect(column('waiting').querySelector('[data-slot="board-count"]')!.className).toContain(
            'bg-muted',
        );
    });

    it('has one tab stop per column, which follows the focus', async () => {
        await make();
        const stops = () =>
            [...document.querySelectorAll<HTMLElement>('[data-slot="board-card"]')]
                .filter((el) => el.tabIndex === 0)
                .map((el) => el.dataset.card);
        expect(stops()).toEqual(['1046', '1042', '1038']);
        card('1046').focus();
        await keys('ArrowDown', 'ArrowDown');
        expect(document.activeElement).toBe(card('1044'));
        await keys('ArrowDown');
        // Clamps at the end of the column.
        expect(document.activeElement).toBe(card('1044'));
        expect(stops()).toEqual(['1044', '1042', '1038']);
    });

    it('moves the focus sideways to the nearest card, past an empty column', async () => {
        await make();
        card('1044').focus();
        await keys('ArrowRight');
        expect(document.activeElement).toBe(card('1043'));
        await keys('ArrowRight');
        // Waiting for parts is empty, so the focus goes on to Ready for pick-up.
        expect(document.activeElement).toBe(card('1038'));
        await keys('ArrowRight');
        expect(document.activeElement).toBe(card('1038'));
    });

    it('carries a card to another column and asks the caller on drop', async () => {
        await make();
        card('1044').focus();
        await keys(' ');
        expect(live()).toBe('#1044 picked up, Waiting, position 3 of 3.');
        expect(card('1044').className).toContain('-rotate-[1.2deg]');
        await keys('ArrowRight');
        expect(columnOf('1044')).toBe('bench');
        expect(inColumn('bench')).toEqual(['1042', '1043', '1044']);
        expect(document.activeElement).toBe(card('1044'));
        expect(live()).toBe('On the bench, position 3 of 3. On the bench is over its limit of 2.');
        await keys('ArrowUp');
        expect(inColumn('bench')).toEqual(['1042', '1044', '1043']);
        expect(live()).toBe('On the bench, position 2 of 3. On the bench is over its limit of 2.');
        expect(moves).toHaveLength(0);
        await keys(' ');
        expect(moves).toEqual([{ card: CARDS[2], from: 'waiting', to: 'bench', toIndex: 1 }]);
        expect(inColumn('bench')).toEqual(['1042', '1044', '1043']);
        expect(inColumn('waiting')).toEqual(['1046', '1047']);
        expect(live()).toBe('#1044 dropped in On the bench, position 2 of 3.');
        expect(document.activeElement).toBe(card('1044'));
        expect(card('1044').className).not.toContain('-rotate-[1.2deg]');
    });

    it('carries into an empty column', async () => {
        await make();
        card('1043').focus();
        await keys(' ', 'ArrowRight');
        expect(inColumn('parts')).toEqual(['1043']);
        expect(column('parts').querySelector('[data-slot="board-empty"]')).toBeNull();
        await keys('Enter');
        expect(moves.at(-1)).toMatchObject({ from: 'bench', to: 'parts', toIndex: 0 });
    });

    it('puts the card back on a refusal, keeps the focus on it and says why', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        await make({}, (move) => (move.to === 'parts' ? 'it has no parts on order.' : undefined));
        card('1043').focus();
        await keys(' ', 'ArrowRight', ' ');
        expect(inColumn('bench')).toEqual(['1042', '1043']);
        expect(inColumn('parts')).toEqual([]);
        expect(document.activeElement).toBe(card('1043'));
        expect(alert()).toBe('#1043 was not moved: it has no parts on order.');
        const line = column('parts').querySelector('[data-slot="board-refusal"]')!;
        expect(line.textContent!.trim()).toBe('#1043 cannot go here: it has no parts on order.');
        expect(line.className).toContain('text-destructive');
        vi.advanceTimersByTime(6000);
        await flushPromises();
        expect(document.querySelector('[data-slot="board-refusal"]')).toBeNull();
    });

    it('clears the refusal line on the next move', async () => {
        await make({}, (move) => (move.to === 'parts' ? 'it has no parts on order.' : undefined));
        card('1043').focus();
        await keys(' ', 'ArrowRight', ' ');
        expect(document.querySelector('[data-slot="board-refusal"]')).not.toBeNull();
        await keys(' ');
        expect(document.querySelector('[data-slot="board-refusal"]')).toBeNull();
    });

    it('drops where it started without asking', async () => {
        await make();
        card('1047').focus();
        await keys(' ', 'ArrowDown', 'ArrowUp', ' ');
        expect(moves).toHaveLength(0);
        expect(live()).toBe('#1047 dropped in Waiting, position 2 of 3.');
    });

    it('cancels on Escape, consumed, and says where the card is', async () => {
        await make();
        card('1044').focus();
        await keys(' ', 'ArrowRight');
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(inColumn('waiting')).toEqual(['1046', '1047', '1044']);
        expect(moves).toHaveLength(0);
        expect(live()).toBe('Cancelled. #1044 is back in Waiting.');
        expect(document.activeElement).toBe(card('1044'));
    });

    it('keeps a dialog around it open on Escape while carrying', async () => {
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
        card('1046').focus();
        await keys(' ', 'Escape');
        expect(open.value).toBe(true);
        await keys('Escape');
        expect(open.value).toBe(false);
    });

    it('opens a card on Enter at rest and on a press', async () => {
        const opened: BoardCard[] = [];
        await make({ onOpen: (c: BoardCard) => opened.push(c) });
        card('1042').focus();
        await keys('Enter');
        card('1038').click();
        await wait();
        expect(opened.map((c) => c.id)).toEqual(['1042', '1038']);
        expect(moves).toHaveLength(0);
    });

    it('cancels a carry when the focus leaves the card', async () => {
        await make();
        card('1044').focus();
        await keys(' ', 'ArrowRight');
        card('1038').focus();
        await wait(10);
        expect(inColumn('waiting')).toEqual(['1046', '1047', '1044']);
        expect(live()).toBe('Cancelled. #1044 is back in Waiting.');
    });

    it('collapses a column to a strip and opens it again', async () => {
        const changes: string[][] = [];
        await make({
            collapsible: true,
            'onUpdate:collapsed': (next: string[]) => changes.push(next),
        });
        const button = column('ready').querySelector<HTMLButtonElement>(
            '[data-slot="board-collapse"] button',
        )!;
        expect(button.getAttribute('aria-label')).toBe('Collapse Ready for pick-up');
        // After the cards in the tab order.
        expect(
            column('ready').querySelector('ul')!.compareDocumentPosition(button) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        button.click();
        await wait();
        expect(changes).toEqual([['ready']]);
        const strip = document.querySelector<HTMLElement>('[data-slot="board-collapsed"]')!;
        expect(strip.tagName).toBe('BUTTON');
        expect(strip.getAttribute('aria-expanded')).toBe('false');
        expect(strip.getAttribute('aria-label')).toBe('Ready for pick-up, 1 cards, collapsed');
        expect(column('ready')).toBeNull();
        // A collapsed column is skipped, by the focus and by a carry.
        card('1043').focus();
        await keys('ArrowRight');
        expect(document.activeElement).toBe(card('1043'));
        strip.click();
        await wait();
        expect(changes.at(-1)).toEqual([]);
        expect(column('ready')).not.toBeNull();
    });

    it('draws no collapse button unless collapsible', async () => {
        await make();
        expect(document.querySelector('[data-slot="board-collapse"]')).toBeNull();
    });

    it('takes the column width, the heading level and the count words', async () => {
        await make({
            columnWidth: 240,
            titleAs: 'h2',
            countLabel: (count: number, limit?: number) =>
                `${count} jobs${limit ? ` of ${limit}` : ''}`,
        });
        expect(column('waiting').style.width).toBe('240px');
        expect(column('waiting').querySelector('h2')).not.toBeNull();
        expect(
            column('bench').querySelector('[data-slot="board-count"] .sr-only')!.textContent,
        ).toBe('2 jobs of 2');
    });

    it('renders the card slot with its state', async () => {
        const wrapper = mount(Host, {
            props: {},
            slots: {
                card: ({
                    card: c,
                    column: col,
                    index,
                    lifted,
                }: {
                    card: BoardCard;
                    column: BoardColumn;
                    index: number;
                    lifted: boolean;
                }) =>
                    h(
                        'span',
                        { 'data-test': 'content' },
                        `${c.label} ${col.title} ${index} ${lifted}`,
                    ),
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await wait();
        expect(card('1047').querySelector('[data-test="content"]')!.textContent).toBe(
            '#1047 Waiting 1 false',
        );
    });

    it('scrolls sideways in its own box, paying the ring’s room', async () => {
        await make();
        const board = document.querySelector('[data-slot="board"]')!;
        expect(board.className).toContain('overflow-x-auto');
        expect(board.className).toContain('p-1 -m-1');
    });
});
