import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states beside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around it.
const declared: { current: { family?: string; states?: OpenState[] } } = { current: {} };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.current = { family: props.family, states: props.openStates };
            return real.FamilyPage(props);
        },
    };
});

import { PaginationView } from './PaginationView';

installDomShims();
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));
const at = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const menus = (): number => document.body.querySelectorAll('[role="menu"]').length;
const prompt = () => at('page-show-all-dialog');
const measured = () => at('pager-measured')!;

async function declaredStates(): Promise<OpenState[]> {
    render(<PaginationView />);
    await settle();
    return declared.current.states ?? [];
}

async function drive(step: () => void | Promise<void>): Promise<void> {
    await act(async () => {
        await step();
    });
}

describe('the pagination page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const { container } = render(<PaginationView />);
        await settle();

        expect(declared.current.family).toBe('pagination');
        const text = container.textContent ?? '';
        expect(text).toContain('With the size switch, and without');
        expect(text).toContain('Nothing, one page, and a page past the end');
        expect(text).toContain('Showing everything, past the cap');
        expect(text).toContain('Your own sizes and wording');
        expect(text).toContain('Its own glyphs');
        expect(text).toContain('Under a list that a filter narrows');
        expect(text).toContain('With numbered page buttons');
        expect(document.body.querySelectorAll('[data-slot="pagination"]')).toHaveLength(12);
        // The unoffered size reads as itself, and the caller's wording replaces the range.
        expect(text).toContain('200 per page');
        expect(text).toContain('1–100 of 412 jobs');
        expect(menus()).toBe(0);
    });

    it('declares the two open states the contrast walk drives, as the Vue page does', async () => {
        expect((await declaredStates()).map((state) => state.name)).toEqual([
            'the page-size menu open',
            'the show-all prompt open',
        ]);
    });

    it('opens and closes each declared state as the walk drives it', async () => {
        const [menu, showAll] = await declaredStates();

        await drive(menu!.open);
        expect(menus()).toBe(1);
        await drive(menu!.close);
        await settle();
        expect(menus()).toBe(0);

        await drive(showAll!.open);
        expect(prompt()).not.toBeNull();
        await drive(showAll!.close);
        await settle();
        expect(prompt()).toBeNull();
        expect(menus()).toBe(0);
    });

    it('refuses the reading when the size button is not there, naming what it looked for', async () => {
        const [menu] = await declaredStates();
        measured().removeAttribute('data-testid');
        let failure: unknown;
        await drive(async () => {
            try {
                await menu!.open();
            } catch (error) {
                failure = error;
            }
        });
        expect(String(failure)).toMatch(/no size button with data-testid "page-size-select"/);
    });

    it('moves both shelf pagers to the page a number asks for', async () => {
        render(<PaginationView />);
        await settle();
        const block = at('pagination-page-buttons')!;
        expect(block.querySelectorAll('nav')).toHaveLength(2);
        const eight = block.querySelector<HTMLButtonElement>('button[aria-label="Page 8"]')!;
        await drive(() => eight.click());
        const current = block.querySelectorAll('[aria-current="page"]');
        expect(Array.from(current, (el) => el.textContent)).toEqual(['8', '8']);
    });

    it('applies a page and a size the first pager asks for', async () => {
        render(<PaginationView />);
        await settle();
        const range = () =>
            measured().querySelector('[data-testid="page-range"]')?.textContent ?? '';
        expect(range()).toBe('26–50 of 312');

        fireEvent.click(measured().querySelector('[data-testid="page-next"]')!);
        await settle();
        expect(range()).toBe('51–75 of 312');

        fireEvent.pointerDown(measured().querySelector('[data-testid="page-size-select"]')!, {
            button: 0,
            ctrlKey: false,
            pointerType: 'mouse',
        });
        await settle();
        fireEvent.click(at('page-size-option-10')!);
        await settle();
        expect(range()).toBe('1–10 of 312');
    });

    it('reads an empty narrowed list as page 1 of 1, and draws the empty table', async () => {
        const { container } = render(<PaginationView />);
        await settle();
        const pagers = document.body.querySelectorAll('[data-slot="pagination"]');
        const listPager = pagers[pagers.length - 1]!;
        const input = container.querySelector<HTMLInputElement>('input')!;

        fireEvent.change(input, { target: { value: 'zzz-nothing-matches' } });
        await settle();
        expect(listPager.textContent).toContain('0 entries');
        expect(listPager.textContent).toContain('Page 1 / 1');
        expect(container.textContent).toContain('Nothing on this page.');
    });

    // Page 3 of a list narrowed to one page: the pager asks for page 1, and the page applies it,
    // so the rows come back. Without the ask the table would slice page 3 of two rows: nothing.
    it('follows the page the pager asks for when a filter narrows the list', async () => {
        const { container } = render(<PaginationView />);
        await settle();
        const pagers = document.body.querySelectorAll('[data-slot="pagination"]');
        const listPager = pagers[pagers.length - 1]!;
        const input = container.querySelector<HTMLInputElement>('input')!;

        fireEvent.change(input, { target: { value: 'brake' } });
        await settle();
        expect(listPager.textContent).toContain('Page 1 / 1');
        expect(container.textContent).toContain('Brake pads, organic');
        expect(container.textContent).toContain('Brake rotor, 160 mm');
        expect(container.textContent).not.toContain('Nothing on this page.');
    });
});
