import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states beside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around them.
const declared: { family?: string; states?: OpenState[] } = {};
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.family = props.family;
            declared.states = props.openStates;
            return real.FamilyPage(props);
        },
    };
});

import { ResultWindowView } from './ResultWindowView';

installDomShims();
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const at = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

describe('the result window page', () => {
    it('opens the command palette on Ctrl+K, with the recent list, then asks for more', async () => {
        render(<ResultWindowView />);
        await settle();
        fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
        await settle();

        const palette = at('result-palette')!;
        expect(palette.textContent).toContain('Recent');
        expect(palette.textContent).toContain('Oyelaran, Tomás');
        fireEvent.change(palette.querySelector('input')!, { target: { value: 'l' } });
        await settle();
        expect(at('result-palette')!.textContent).toContain('Minimum characters to search: 2.');
    });

    it('renders its sections and the family it takes its facts from', async () => {
        const { container } = render(<ResultWindowView />);
        await settle();

        expect(declared.family).toBe('result-window');
        const text = container.textContent ?? '';
        expect(text).toContain('Search and jump');
        expect(text).toContain('With rows, empty, and failed');
        expect(text).toContain('Beside a header');
    });

    it('declares the four open states the contrast walk drives', async () => {
        render(<ResultWindowView />);
        await settle();

        expect((declared.states ?? []).map((state) => state.name)).toEqual([
            'the result window open, with rows and a match',
            'the result window open, empty',
            'the result window open, failed',
            'the command palette open, with its recent list',
        ]);
    });

    it('drives each open state to a window that is on the page, and closes it again', async () => {
        render(<ResultWindowView />);
        await settle();

        for (const state of declared.states ?? []) {
            await act(async () => {
                await state.open();
            });
            expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
            await act(async () => {
                await state.close!();
            });
            await settle();
            expect(document.body.querySelector('[role="dialog"]')).toBeNull();
        }
    });

    it('draws no heading for the groups the answer left empty', async () => {
        render(<ResultWindowView />);
        await settle();

        fireEvent.click(at('result-window-open')!);
        await settle();
        const field = document.body.querySelector<HTMLInputElement>('[data-slot="input"]')!;
        fireEvent.change(field, { target: { value: 'ines' } });

        // The page answers after its own debounce: poll for the answer under a deadline instead of
        // sleeping a fixed time next to it, which is a wall-clock race on a loaded machine.
        const headings = () =>
            [...document.body.querySelectorAll('[data-slot="result-heading"]')].map((el) =>
                el.textContent?.trim(),
            );
        await waitFor(() => expect(headings()).toEqual(['Customers']), {
            timeout: 3000,
            interval: 10,
        });
    });

    // Reddened by changing the state's query to one whose rows have no secondary line, or that
    // leaves only one row: the contrast walk would then lose one of its two colour pairings
    // (the selected row's secondary ink and the unselected row's) and no test would go red.
    it('puts a selected and an unselected secondary line on screen in the rows state', async () => {
        render(<ResultWindowView />);
        await settle();

        const withRows = (declared.states ?? []).find((state) =>
            state.name.includes('with rows and a match'),
        )!;
        await act(async () => {
            await withRows.open();
        });

        const secondary = (selected: boolean) =>
            document.body.querySelectorAll(
                `[data-slot="result-row"][aria-selected="${selected}"] [data-slot="result-secondary"]`,
            );
        expect(secondary(true).length).toBeGreaterThanOrEqual(1);
        expect(secondary(false).length).toBeGreaterThanOrEqual(1);

        await act(async () => {
            await withRows.close!();
        });
    });

    it('closes the window when a row is chosen, with nothing but onOpenChange to do it', async () => {
        render(<ResultWindowView />);
        await settle();

        fireEvent.click(at('result-window-open')!);
        await settle();
        fireEvent.click(document.body.querySelector<HTMLElement>('[data-slot="result-row"]')!);
        await settle();

        expect(at('result-window-log')?.textContent).toBe('/orders/2041');
        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    });

    it('draws the square in the narrow header only, and names a breakpoint for the other', async () => {
        render(<ResultWindowView />);
        await settle();
        const before = at('result-header-search')!;
        expect(before.hasAttribute('data-compact')).toBe(false);
        fireEvent.click(at('result-header-tight')!);
        expect(at('result-header-search')!.hasAttribute('data-compact')).toBe(false);
        fireEvent.click(at('result-header-narrow')!);
        expect(at('result-header-search')!.hasAttribute('data-compact')).toBe(true);
        expect(at('result-header-search')).toBe(before);
        expect(at('result-below-search')!.getAttribute('data-compact-below')).toBe('lg');
    });
});
