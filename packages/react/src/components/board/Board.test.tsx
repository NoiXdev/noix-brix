import { act, cleanup, render } from '@testing-library/react';
import { useEffect, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '../dialog';
import { Board, type BoardProps } from './Board';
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

afterEach(() => {
    vi.useRealTimers();
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));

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

function Host({
    refuse,
    ...boardProps
}: { refuse?: (move: BoardMove) => BoardMoveAnswer } & Partial<BoardProps<BoardCard>>) {
    const [cards, setCards] = useState(CARDS);
    return (
        <Board
            columns={COLUMNS}
            cards={cards}
            {...boardProps}
            onMove={async (move) => {
                moves.push(move);
                const answer = await refuse?.(move);
                if (typeof answer === 'string') return answer;
                setCards((was) => apply(was, move));
            }}
        />
    );
}

async function make(node: ReactNode = <Host />) {
    moves.length = 0;
    const view = render(node);
    await settle();
    return view;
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
    await act(async () => {
        target.dispatchEvent(down);
        target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    });
    await settle();
    return down;
}
/** Holds a key down past the repeat delay: a keydown, a repeated one, then the keyup. */
async function hold(target: Element, key: string): Promise<void> {
    await act(async () => {
        target.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
        );
    });
    await settle();
    const again = document.activeElement ?? target;
    await act(async () => {
        again.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, repeat: true }),
        );
        again.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    });
    await settle();
}
async function keys(...pressed: string[]): Promise<void> {
    for (const key of pressed) await press(document.activeElement ?? document.body, key);
}
const focus = (element: HTMLElement) => act(() => element.focus());
const click = (element: HTMLElement) => act(() => element.click());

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
        expect(count.querySelector('.sr-only')!.textContent).toBe('Cards: 3');
        expect(
            column('bench').querySelector('[data-slot="board-count"] .sr-only')!.textContent,
        ).toBe('Cards: 2, limit 2');
        expect(
            column('bench').querySelector('[data-slot="board-count"] [aria-hidden]')!.textContent,
        ).toBe('2 / 2');
        expect(waiting.querySelector('ul')!.children).toHaveLength(3);
        expect(card('1046').tagName).toBe('LI');
    });

    it('shows the empty line, the column’s own or the label contract’s', async () => {
        await make(<Host columns={[...COLUMNS, { id: 'collected', title: 'Collected' }]} />);
        expect(
            column('parts').querySelector('[data-slot="board-empty"]')!.textContent!.trim(),
        ).toBe('No jobs are waiting for parts.');
        expect(
            column('collected').querySelector('[data-slot="board-empty"]')!.textContent!.trim(),
        ).toBe('No cards here yet.');
    });

    it('takes the warning tone past a limit, with a line in words', async () => {
        await make(<Host columns={[COLUMNS[0]!, { ...COLUMNS[1]!, limit: 1 }]} />);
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
        await focus(card('1046'));
        await keys('ArrowDown', 'ArrowDown');
        expect(document.activeElement).toBe(card('1044'));
        await keys('ArrowDown');
        // Clamps at the end of the column.
        expect(document.activeElement).toBe(card('1044'));
        expect(stops()).toEqual(['1044', '1042', '1038']);
    });

    it('moves the focus sideways to the nearest card, past an empty column', async () => {
        await make();
        await focus(card('1044'));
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
        await focus(card('1044'));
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
        await focus(card('1043'));
        await keys(' ', 'ArrowRight');
        expect(inColumn('parts')).toEqual(['1043']);
        expect(column('parts').querySelector('[data-slot="board-empty"]')).toBeNull();
        await keys('Enter');
        expect(moves.at(-1)).toMatchObject({ from: 'bench', to: 'parts', toIndex: 0 });
    });

    it('puts the card back on a refusal, keeps the focus on it and says why', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        await make(
            <Host
                refuse={(move) => (move.to === 'parts' ? 'it has no parts on order.' : undefined)}
            />,
        );
        await focus(card('1043'));
        await keys(' ', 'ArrowRight', ' ');
        expect(inColumn('bench')).toEqual(['1042', '1043']);
        expect(inColumn('parts')).toEqual([]);
        expect(document.activeElement).toBe(card('1043'));
        expect(alert()).toBe('#1043 was not moved: it has no parts on order.');
        const line = column('parts').querySelector('[data-slot="board-refusal"]')!;
        expect(line.textContent!.trim()).toBe('#1043 cannot go here: it has no parts on order.');
        expect(line.className).toContain('text-destructive');
        act(() => vi.advanceTimersByTime(6000));
        expect(document.querySelector('[data-slot="board-refusal"]')).toBeNull();
    });

    it('clears the refusal line on the next move', async () => {
        await make(
            <Host
                refuse={(move) => (move.to === 'parts' ? 'it has no parts on order.' : undefined)}
            />,
        );
        await focus(card('1043'));
        await keys(' ', 'ArrowRight', ' ');
        expect(document.querySelector('[data-slot="board-refusal"]')).not.toBeNull();
        await keys(' ');
        expect(document.querySelector('[data-slot="board-refusal"]')).toBeNull();
    });

    it('drops where it started without asking', async () => {
        await make();
        await focus(card('1047'));
        await keys(' ', 'ArrowDown', 'ArrowUp', ' ');
        expect(moves).toHaveLength(0);
        expect(live()).toBe('#1047 dropped in Waiting, position 2 of 3.');
    });

    it('cancels on Escape, consumed, and says where the card is', async () => {
        await make();
        await focus(card('1044'));
        await keys(' ', 'ArrowRight');
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(inColumn('waiting')).toEqual(['1046', '1047', '1044']);
        expect(moves).toHaveLength(0);
        expect(live()).toBe('Cancelled. #1044 is back in Waiting.');
        expect(document.activeElement).toBe(card('1044'));
    });

    it('keeps a dialog around it open on Escape while carrying', async () => {
        const log = { open: true };
        const record = (open: boolean) => {
            log.open = open;
        };
        function InDialog() {
            const [open, setOpen] = useState(true);
            useEffect(() => record(open));
            return (
                <Dialog
                    open={open}
                    onOpenChange={setOpen}
                    title="Bench"
                    description="Move the jobs."
                >
                    <Host />
                </Dialog>
            );
        }
        await make(<InDialog />);
        await settle();
        await focus(card('1046'));
        await keys(' ', 'Escape');
        expect(log.open).toBe(true);
        await keys('Escape');
        expect(log.open).toBe(false);
    });

    it('opens a card on Enter at rest and on a press', async () => {
        const opened: BoardCard[] = [];
        await make(<Host onCardOpen={(c) => opened.push(c)} />);
        await focus(card('1042'));
        await keys('Enter');
        await click(card('1038'));
        expect(opened.map((c) => c.id)).toEqual(['1042', '1038']);
        expect(moves).toHaveLength(0);
    });

    it('cancels a carry when the focus leaves the card', async () => {
        await make();
        await focus(card('1044'));
        await keys(' ', 'ArrowRight');
        await focus(card('1038'));
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 10)));
        expect(inColumn('waiting')).toEqual(['1046', '1047', '1044']);
        expect(live()).toBe('Cancelled. #1044 is back in Waiting.');
    });

    it('collapses a column to a strip and opens it again', async () => {
        const changes: string[][] = [];
        await make(<Host collapsible onCollapsedChange={(next) => changes.push(next)} />);
        const button = column('ready').querySelector<HTMLButtonElement>(
            '[data-slot="board-collapse"] button',
        )!;
        expect(button.getAttribute('aria-label')).toBe('Collapse Ready for pick-up');
        // After the cards in the tab order.
        expect(
            column('ready').querySelector('ul')!.compareDocumentPosition(button) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        await click(button);
        expect(changes).toEqual([['ready']]);
        const strip = document.querySelector<HTMLElement>('[data-slot="board-collapsed"]')!;
        expect(strip.tagName).toBe('BUTTON');
        expect(strip.getAttribute('aria-expanded')).toBe('false');
        expect(strip.getAttribute('aria-label')).toBe('Ready for pick-up, Cards: 1, collapsed');
        expect(column('ready')).toBeNull();
        // A collapsed column is skipped, by the focus and by a carry.
        await focus(card('1043'));
        await keys('ArrowRight');
        expect(document.activeElement).toBe(card('1043'));
        await click(strip);
        expect(changes.at(-1)).toEqual([]);
        expect(column('ready')).not.toBeNull();
    });

    it('draws no collapse button unless collapsible', async () => {
        await make();
        expect(document.querySelector('[data-slot="board-collapse"]')).toBeNull();
    });

    it('takes the column width, the heading level and the count words', async () => {
        await make(
            <Host
                columnWidth={240}
                titleAs="h2"
                countLabel={(count, limit) => `${count} jobs${limit ? ` of ${limit}` : ''}`}
            />,
        );
        expect(column('waiting').style.width).toBe('240px');
        expect(column('waiting').querySelector('h2')).not.toBeNull();
        expect(
            column('bench').querySelector('[data-slot="board-count"] .sr-only')!.textContent,
        ).toBe('2 jobs of 2');
    });

    it('renders the card slot with its state', async () => {
        await make(
            <Host
                renderCard={(c, { column: col, index, lifted }) => (
                    <span data-test="content">{`${c.label} ${col.title} ${index} ${lifted}`}</span>
                )}
            />,
        );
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

    it('keeps the focus on the collapse control as a column folds and opens', async () => {
        await make(<Host collapsible />);
        const button = column('ready').querySelector<HTMLButtonElement>(
            '[data-slot="board-collapse"] button',
        )!;
        await focus(button);
        await click(button);
        await settle();
        const strip = document.querySelector<HTMLElement>(
            '[data-slot="board-collapsed"][data-column="ready"]',
        )!;
        expect(document.activeElement).toBe(strip);
        await click(strip);
        await settle();
        expect(document.activeElement).toBe(
            column('ready').querySelector('[data-slot="board-collapse"] button'),
        );
    });

    it('submits no form around it', async () => {
        const submitted: unknown[] = [];
        await make(
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    submitted.push(event);
                }}
            >
                <Host collapsible />
            </form>,
        );
        for (const button of document.querySelectorAll<HTMLButtonElement>('form button')) {
            expect(button.type).toBe('button');
        }
        await click(
            column('ready').querySelector<HTMLButtonElement>(
                '[data-slot="board-collapse"] button',
            )!,
        );
        await settle();
        await click(document.querySelector<HTMLButtonElement>('[data-slot="board-collapsed"]')!);
        await settle();
        expect(submitted).toHaveLength(0);
    });

    it('gives every card a handle that moves it by a press and by its keys', async () => {
        const opened: BoardCard[] = [];
        await make(<Host onCardOpen={(c) => opened.push(c)} />);
        const grip = () =>
            card('1044').querySelector<HTMLButtonElement>('[data-slot="board-card-handle"]')!;
        expect(grip().tagName).toBe('BUTTON');
        expect(grip().type).toBe('button');
        expect(grip().getAttribute('aria-label')).toBe('Move #1044');
        await click(grip());
        await settle();
        expect(grip().getAttribute('aria-pressed')).toBe('true');
        expect(document.activeElement).toBe(grip());
        await keys('ArrowRight');
        expect(columnOf('1044')).toBe('bench');
        expect(document.activeElement).toBe(grip());
        await keys(' ');
        expect(moves.at(-1)).toMatchObject({ from: 'waiting', to: 'bench' });
        expect(opened).toHaveLength(0);
        // A press on the card itself still opens it.
        await click(card('1046'));
        expect(opened.map((c) => c.id)).toEqual(['1046']);
    });

    it('follows the reading direction sideways', async () => {
        document.documentElement.setAttribute('dir', 'rtl');
        try {
            await make();
            await focus(card('1046'));
            await keys('ArrowLeft');
            expect(document.activeElement).toBe(card('1042'));
            await keys('ArrowRight');
            expect(document.activeElement).toBe(card('1046'));
            await keys(' ', 'ArrowLeft');
            expect(columnOf('1046')).toBe('bench');
            await keys('ArrowRight');
            expect(columnOf('1046')).toBe('waiting');
        } finally {
            document.documentElement.removeAttribute('dir');
        }
    });

    it('scrolls the carried card into view after every move', async () => {
        const scrolled: unknown[] = [];
        const was = HTMLElement.prototype.scrollIntoView;
        HTMLElement.prototype.scrollIntoView = function (this: HTMLElement, options?: unknown) {
            scrolled.push([this.dataset.card, options]);
        };
        try {
            await make();
            await focus(card('1046'));
            await keys(' ', 'ArrowDown', 'ArrowUp', 'ArrowRight');
            const nearest = { block: 'nearest', inline: 'nearest' };
            expect(scrolled).toEqual([
                ['1046', nearest],
                ['1046', nearest],
                ['1046', nearest],
            ]);
        } finally {
            HTMLElement.prototype.scrollIntoView = was;
        }
    });

    it('leaves the keys and the presses of a control inside a card to it', async () => {
        const opened: BoardCard[] = [];
        await make(
            <Host
                onCardOpen={(c) => opened.push(c)}
                renderCard={(c) => (
                    <button type="button" data-test={`inner-${c.id}`}>
                        {c.label}
                    </button>
                )}
            />,
        );
        const inner = document.querySelector<HTMLButtonElement>('[data-test="inner-1044"]')!;
        await focus(inner);
        const space = await press(inner, ' ');
        expect(space.defaultPrevented).toBe(false);
        expect(card('1044').className).not.toContain('-rotate-[1.2deg]');
        const enter = await press(inner, 'Enter');
        expect(enter.defaultPrevented).toBe(false);
        await click(inner);
        expect(opened).toHaveLength(0);
    });

    it('keeps a carry through a parent that derives a new array on every render', async () => {
        const caller = { tick: () => {} };
        const expose = (tick: () => void) => {
            caller.tick = tick;
        };
        function Deriving() {
            const [cards, setCards] = useState(CARDS);
            const [tick, setTick] = useState(0);
            useEffect(() => expose(() => setTick((was) => was + 1)), []);
            return (
                <div data-tick={tick}>
                    <Board
                        columns={COLUMNS}
                        cards={cards.map((c) => c)}
                        onMove={(move) => {
                            moves.push(move);
                            setCards((was) => apply(was, move));
                        }}
                    />
                </div>
            );
        }
        await make(<Deriving />);
        await focus(card('1044'));
        await keys(' ', 'ArrowRight');
        await act(async () => caller.tick());
        await settle();
        expect(inColumn('bench')).toEqual(['1042', '1043', '1044']);
        await keys(' ');
        expect(moves).toEqual([{ card: CARDS[2], from: 'waiting', to: 'bench', toIndex: 2 }]);
    });

    it('drops a card the caller removed during a carry, and ends with the carried one', async () => {
        const caller = { splice: () => {}, remove: () => {} };
        const expose = (next: typeof caller) => {
            Object.assign(caller, next);
        };
        function Outside() {
            const [cards, setCards] = useState(() => CARDS.slice());
            const [, setTick] = useState(0);
            useEffect(
                () =>
                    expose({
                        // In place, then a render, as a parent that mutates its own array does.
                        splice: () => {
                            cards.splice(3, 1);
                            setTick((was) => was + 1);
                        },
                        remove: () => setCards((was) => was.filter((c) => c.id !== '1046')),
                    }),
                [cards],
            );
            return (
                <Board columns={COLUMNS} cards={cards} onMove={(move) => void moves.push(move)} />
            );
        }
        await make(<Outside />);
        await focus(card('1044'));
        await keys(' ', 'ArrowRight', 'ArrowUp');
        expect(inColumn('bench')).toEqual(['1042', '1044', '1043']);
        await act(async () => caller.splice());
        await settle();
        expect(inColumn('bench')).toEqual(['1044', '1043']);
        await keys(' ');
        expect(moves).toEqual([{ card: CARDS[2], from: 'waiting', to: 'bench', toIndex: 0 }]);
        // The carried card itself going away ends the carry, and says so.
        await focus(card('1046'));
        await keys(' ', 'ArrowRight');
        await act(async () => caller.remove());
        await settle();
        expect(document.querySelector('[data-card="1046"]')).toBeNull();
        expect(live()).toBe('#1046 was removed.');
        // The focus is not left on the page's body: the tab stop of the column it was in takes it.
        expect(document.activeElement).toBe(card('1043'));
    });

    it('ignores a held Space and a held Enter, and keeps a dialog open under a held Escape', async () => {
        const log = { open: true };
        const opened: BoardCard[] = [];
        const record = (open: boolean) => {
            log.open = open;
        };
        function InDialog() {
            const [open, setOpen] = useState(true);
            useEffect(() => record(open));
            return (
                <Dialog
                    open={open}
                    onOpenChange={setOpen}
                    title="Bench"
                    description="Move the jobs."
                >
                    <Host onCardOpen={(c) => opened.push(c)} />
                </Dialog>
            );
        }
        await make(<InDialog />);
        await settle();
        await focus(card('1046'));
        await hold(document.activeElement!, 'Enter');
        expect(opened).toHaveLength(1);
        await hold(document.activeElement!, ' ');
        expect(card('1046').className).toContain('-rotate-[1.2deg]');
        await keys('ArrowRight');
        await hold(document.activeElement!, 'Escape');
        expect(log.open).toBe(true);
        expect(columnOf('1046')).toBe('waiting');
    });

    it('drops on Tab, and the browser moves on', async () => {
        await make();
        await focus(card('1044'));
        await keys(' ', 'ArrowRight');
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        await act(async () => {
            card('1044').dispatchEvent(tab);
        });
        await settle();
        expect(tab.defaultPrevented).toBe(false);
        expect(moves).toEqual([{ card: CARDS[2], from: 'waiting', to: 'bench', toIndex: 2 }]);
    });

    it('waits for an answer that comes later, and keeps the focus on a late refusal', async () => {
        let answer: (value: string | void) => void = () => {};
        await make(
            <Host refuse={() => new Promise<string | void>((resolve) => (answer = resolve))} />,
        );
        await focus(card('1043'));
        await keys(' ', 'ArrowRight', ' ');
        // Shown where it was dropped, and the keys wait.
        expect(inColumn('parts')).toEqual(['1043']);
        await keys('ArrowLeft', ' ');
        expect(moves).toHaveLength(1);
        await act(async () => answer('the parts have not arrived.'));
        await settle();
        expect(inColumn('bench')).toEqual(['1042', '1043']);
        expect(alert()).toBe('#1043 was not moved: the parts have not arrived.');
        expect(document.activeElement).toBe(card('1043'));
    });

    it('puts the card back and says so when the answer fails', async () => {
        await make(<Host refuse={() => Promise.reject(new Error('offline'))} />);
        await focus(card('1043'));
        await keys(' ', 'ArrowRight', ' ');
        await settle();
        expect(inColumn('bench')).toEqual(['1042', '1043']);
        expect(live()).toBe('Cancelled. #1043 is back in On the bench.');
        expect(document.activeElement).toBe(card('1043'));
    });

    function InDialog({ children }: { children: ReactNode }) {
        const [open, setOpen] = useState(true);
        return (
            <Dialog open={open} onOpenChange={setOpen} title="Bench" description="Move the jobs.">
                {children}
                <span data-test="open">{String(open)}</span>
            </Dialog>
        );
    }
    const isOpen = () => document.querySelector('[data-test="open"]') !== null;

    it('ends a carry on an Escape from a control inside the card, and the next is the dialog’s', async () => {
        await make(
            <InDialog>
                <Host
                    renderCard={(c) => (
                        <button type="button" data-test={`inner-${c.id}`}>
                            {c.label}
                        </button>
                    )}
                />
            </InDialog>,
        );
        await settle();
        await focus(card('1046'));
        await keys(' ', 'ArrowDown');
        const inner = document.querySelector<HTMLElement>('[data-test="inner-1046"]')!;
        // The focus has not moved (a press that focuses nothing): the Escape still ends the carry.
        const escape = await press(inner, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(card('1046').className).not.toContain('-rotate-[1.2deg]');
        expect(inColumn('waiting')).toEqual(['1046', '1047', '1044']);
        expect(live()).toBe('Cancelled. #1046 is back in Waiting.');
        expect(isOpen()).toBe(true);
        await press(document.querySelector('[data-test="inner-1046"]')!, 'Escape');
        expect(isOpen()).toBe(false);
    });

    it('cancels, and says so, when the focus moves into a control inside the carried card', async () => {
        await make(
            <Host
                renderCard={(c) => (
                    <input aria-label={`Note ${c.id}`} data-test={`inner-${c.id}`} />
                )}
            />,
        );
        await focus(card('1044'));
        await keys(' ', 'ArrowRight');
        await focus(document.querySelector<HTMLInputElement>('[data-test="inner-1044"]')!);
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 10)));
        await settle();
        expect(inColumn('waiting')).toEqual(['1046', '1047', '1044']);
        expect(live()).toBe('Cancelled. #1044 is back in Waiting.');
        const field = document.querySelector<HTMLInputElement>('[data-test="inner-1044"]')!;
        expect(document.activeElement).toBe(field);
        // The control keeps its own keys.
        const arrow = await press(field, 'ArrowLeft');
        expect(arrow.defaultPrevented).toBe(false);
    });

    it('does not swallow the next Escape when the keyup of the one that cancelled is lost', async () => {
        await make(
            <InDialog>
                <Host />
            </InDialog>,
        );
        await settle();
        await focus(card('1046'));
        await keys(' ');
        const down = () =>
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        await act(async () => card('1046').dispatchEvent(down()));
        await settle();
        expect(isOpen()).toBe(true);
        // No keyup: the window lost the focus while the key was down. A fresh Escape is the dialog's.
        const fresh = down();
        await act(async () => document.activeElement!.dispatchEvent(fresh));
        await settle();
        // The dialog's own layer takes it (and cancels it once it has closed).
        expect(isOpen()).toBe(false);
    });

    it('puts the focus on the strip when its column is folded from outside mid-carry', async () => {
        const caller = { fold: () => {} };
        function Folding() {
            const [collapsed, setCollapsed] = useState<string[]>([]);
            useEffect(() => {
                caller.fold = () => setCollapsed(['waiting']);
            }, []);
            return (
                <Board
                    columns={COLUMNS}
                    cards={CARDS}
                    collapsible
                    collapsed={collapsed}
                    onCollapsedChange={setCollapsed}
                />
            );
        }
        await make(<Folding />);
        await focus(card('1044'));
        await keys(' ');
        await act(async () => caller.fold());
        await settle();
        const strip = document.querySelector(
            '[data-slot="board-collapsed"][data-column="waiting"]',
        );
        expect(strip).not.toBeNull();
        expect(document.activeElement).toBe(strip);
        expect(live()).toBe('Cancelled. #1044 is back in Waiting.');
    });

    it('takes its window listeners away when it unmounts mid-carry', async () => {
        const view = await make();
        await focus(card('1044'));
        await keys(' ');
        view.unmount();
        const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        document.body.dispatchEvent(escape);
        expect(escape.defaultPrevented).toBe(false);
    });
});
