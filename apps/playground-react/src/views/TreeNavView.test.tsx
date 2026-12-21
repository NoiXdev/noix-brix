import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states beside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around them.
const declared: { current: OpenState[] | undefined } = { current: undefined };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.current = props.openStates;
            return real.FamilyPage(props);
        },
    };
});

import { TreeNavView } from './TreeNavView';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

/**
 * Runs a state the way the instrument does, outside any `act`: the state dispatches an event and
 * then polls the page, so React has to be free to render between the two, which an `act` around
 * the whole call would defer until it returned.
 */
async function drive(run: () => void | Promise<void>): Promise<void> {
    const flags = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const before = flags.IS_REACT_ACT_ENVIRONMENT;
    flags.IS_REACT_ACT_ENVIRONMENT = false;
    try {
        await run();
    } finally {
        flags.IS_REACT_ACT_ENVIRONMENT = before;
    }
}

describe('the tree navigation page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<TreeNavView />);
        const text = container.textContent ?? '';
        for (const title of [
            'In a column',
            'In the rail',
            'Moving folders',
            'Folders that load their children',
            'Disabled, capped and taking a drop',
            'Two mailboxes, beside the message being written',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
        expect(container.querySelectorAll('[data-slot="tree-nav"]')).toHaveLength(7);
    });

    it('opens the current row’s folders, and draws the rail’s glyph rows only', () => {
        const { container } = render(<TreeNavView />);
        const column = container.querySelector('[data-testid="tree-nav-column"]')!;
        expect(column.querySelector('[aria-current="page"]')!.textContent).toContain(
            'Tyres and inner tubes',
        );
        const rail = container.querySelector('[data-testid="tree-nav-rail"]')!;
        expect(rail.querySelectorAll('[data-slot="tree-nav-row"]')).toHaveLength(4);
    });

    it('caps a count at 99 and reports a selected row', () => {
        const { container } = render(<TreeNavView />);
        const states = container.querySelector('[data-testid="tree-nav-states"]')!;
        expect(states.textContent).toContain('99+');
        const trash = [
            ...container
                .querySelector('[data-testid="tree-nav-column"]')!
                .querySelectorAll<HTMLElement>('[data-slot="tree-nav-row"]'),
        ].find((row) => row.textContent?.includes('Trash'))!;
        act(() => trash.click());
        expect(container.textContent).toContain('Last row selected: trash');
    });

    // Reddened by dropping a state: a surface silently unmeasured is the defect the walk exists
    // to prevent.
    it('declares the drop mark and the row menu, and drives each open and shut', async () => {
        render(<TreeNavView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'a row marked under a drag',
            "a row's menu open, from Shift+F10",
        ]);
        for (const state of declared.current ?? []) {
            await drive(state.open);
            await drive(state.close);
        }
        expect(document.querySelector('.outline-dashed')).toBeNull();
        expect(document.querySelector('[role="menu"]')).toBeNull();
    });

    it('offers a part to drag, which carries its name as text', () => {
        const { container } = render(<TreeNavView />);
        const chip = container.querySelector('[data-testid="tree-nav-chip"]')!;
        expect(chip.getAttribute('draggable')).toBe('true');
        const setData = vi.fn();
        const event = new Event('dragstart', { bubbles: true });
        Object.defineProperty(event, 'dataTransfer', { value: { setData } });
        act(() => {
            chip.dispatchEvent(event);
        });
        expect(setData).toHaveBeenCalledWith('text/plain', 'Rim tape');
    });

    // Fails if: the shelf is not movable, or its moves are not written back.
    it('moves a shelf folder from the menu and writes the move back', async () => {
        const { container } = render(<TreeNavView />);
        const shelf = container.querySelector('[data-testid="tree-nav-shelf"]')!;
        const rowNamed = (name: string) =>
            [...shelf.querySelectorAll<HTMLElement>('[data-slot="tree-nav-row"]')].find(
                (row) => row.querySelector('[data-slot="tree-nav-label"]')?.textContent === name,
            )!;
        const key = (el: Element, name: string, init: KeyboardEventInit = {}) =>
            act(() => {
                el.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: name,
                        bubbles: true,
                        cancelable: true,
                        ...init,
                    }),
                );
            });
        const settle = () =>
            act(async () => {
                await new Promise((resolve) => setTimeout(resolve, 10));
            });
        act(() => rowNamed('Tyres').focus());
        key(rowNamed('Tyres'), 'F10', { shiftKey: true });
        await settle();
        const move = document.querySelector<HTMLElement>('[data-testid="tree-nav-move"]')!;
        act(() => move.focus());
        key(move, 'Enter');
        await settle();
        key(rowNamed('Tyres'), 'ArrowRight');
        await settle();
        key(rowNamed('Tyres'), 'Enter');
        await settle();
        // Drawn where it was dropped while the stock list answers.
        expect(rowNamed('Tyres').getAttribute('aria-level')).toBe('2');
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 450));
        });
        expect(container.textContent).toContain('Last move: Tyres into Tools, at 2.');
        expect(rowNamed('Tyres').getAttribute('aria-level')).toBe('2');
        expect(rowNamed('Returns, locked').querySelector('[data-slot="tree-nav-more"]')).toBeNull();
    });

    // Fails if: the stock list's refusal does not put the folder back, or the badges are missing.
    it('puts a folder the locked cabinet refuses back, and shows each row its stock', async () => {
        const { container } = render(<TreeNavView />);
        const shelf = container.querySelector('[data-testid="tree-nav-shelf"]')!;
        const rowNamed = (name: string) =>
            [...shelf.querySelectorAll<HTMLElement>('[data-slot="tree-nav-row"]')].find(
                (row) => row.querySelector('[data-slot="tree-nav-label"]')?.textContent === name,
            )!;
        const key = (el: Element, name: string, init: KeyboardEventInit = {}) =>
            act(() => {
                el.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: name,
                        bubbles: true,
                        cancelable: true,
                        ...init,
                    }),
                );
            });
        const settle = (ms = 10) =>
            act(async () => {
                await new Promise((resolve) => setTimeout(resolve, ms));
            });
        expect(
            rowNamed('Brake pads').querySelector('[data-slot="tree-nav-row-end"]')!.textContent,
        ).toBe('14');
        expect(rowNamed('Tyres').querySelector('[data-slot="tree-nav-row-end"]')).toBeNull();
        act(() => rowNamed('Tyres').focus());
        key(rowNamed('Tyres'), 'F10', { shiftKey: true });
        await settle();
        const move = document.querySelector<HTMLElement>('[data-testid="tree-nav-move"]')!;
        act(() => move.focus());
        key(move, 'Enter');
        await settle();
        // Down past the locked cabinet's place, then into it.
        key(rowNamed('Tyres'), 'ArrowDown');
        await settle();
        key(rowNamed('Tyres'), 'ArrowRight');
        await settle();
        key(rowNamed('Tyres'), 'Enter');
        await settle(450);
        expect(container.textContent).toContain('Last move: Tyres refused.');
        expect(rowNamed('Tyres').getAttribute('aria-level')).toBe('1');
        expect(shelf.querySelector('[data-slot="tree-nav-alert"]')!.textContent).toBe(
            'Tyres was not moved: The locked cabinet stays shut until the stocktake.',
        );
    });

    it('asks for a folder’s children, fails Wheels once and tries again', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            const { container } = render(<TreeNavView />);
            const store = container.querySelector('[data-testid="tree-nav-store"]')!;
            const row = (name: string) =>
                [...store.querySelectorAll<HTMLElement>('[data-slot="tree-nav-row"]')].find(
                    (each) =>
                        each.querySelector('[data-slot="tree-nav-label"]')?.textContent === name,
                );
            const open = (name: string) =>
                act(() => {
                    row(name)!.querySelector<HTMLElement>('[data-slot="tree-nav-toggle"]')!.click();
                });
            const wait = () => act(() => vi.advanceTimersByTime(1500));
            open('Brakes');
            expect(row('Brakes')!.getAttribute('aria-busy')).toBe('true');
            expect(container.textContent).toContain('Last asked for: Brakes.');
            wait();
            expect(row('Discs')).toBeDefined();
            open('Wheels');
            wait();
            const failed = store.querySelector<HTMLElement>('[data-state="failed"]')!;
            expect(failed.textContent).toBe('The stock list did not answerTry again');
            act(() => failed.click());
            wait();
            expect(store.querySelector('[data-state="failed"]')).toBeNull();
            expect(row('Rims')).toBeDefined();
            open('Tyres and tubes');
            wait();
            expect(row('Tyres and tubes')!.getAttribute('aria-expanded')).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });
});
