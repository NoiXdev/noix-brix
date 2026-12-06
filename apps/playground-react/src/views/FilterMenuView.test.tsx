import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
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

import { FilterMenuView } from './FilterMenuView';

installDomShims();
afterEach(cleanup);

const present = (id: string) => document.querySelector(`[data-testid="${id}"]`) !== null;
const rows = (selector: string) =>
    document.querySelectorAll(`[data-testid^="filter-check-row-"]${selector}`).length;
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

describe('the filter menu page', () => {
    it('renders its sections, four menus and the one the states drive', () => {
        const { container } = render(<FilterMenuView />);
        const text = container.textContent ?? '';
        expect(text).toContain('With a group, a search field and a tail');
        expect(text).toContain('Nothing selected, and a trigger that says what is');
        expect(text).toContain('Flat, without counts');
        expect(text).toContain('In a filter bar');
        expect(text).toContain('Usage');
        expect(present('filter-driven-trigger')).toBe(true);
        expect(
            container.querySelectorAll('button[data-testid="filter-check-trigger"]'),
        ).toHaveLength(4);
        expect(text).toContain('Only: 2 stages');
    });

    it('declares the full menu and the empty search', () => {
        render(<FilterMenuView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the filter menu open, tail revealed, a group expanded',
            'the filter menu open, a search with no match',
        ]);
    });

    it('reveals the tail and expands a group', async () => {
        render(<FilterMenuView />);
        const state = declared.current![0]!;
        await act(async () => {
            await state.open();
        });
        expect(rows('[data-row~="tail"]')).toBeGreaterThan(0);
        expect(rows('[data-row~="child"]')).toBeGreaterThan(0);
        expect(
            document
                .querySelector('[data-testid="filter-check-reveal"]')
                ?.getAttribute('aria-expanded'),
        ).toBe('true');
        expect(
            document
                .querySelector('[data-testid^="filter-check-group-toggle-"]')
                ?.getAttribute('aria-expanded'),
        ).toBe('true');
        await act(async () => {
            await state.close();
        });
        expect(present('filter-check-panel')).toBe(false);
    });

    it('drives a query that matches nothing to the empty sentence', async () => {
        render(<FilterMenuView />);
        const state = declared.current![1]!;
        await act(async () => {
            await state.open();
        });
        expect(present('filter-check-empty')).toBe(true);
        await act(async () => {
            await state.close();
        });
        expect(present('filter-check-panel')).toBe(false);
    });

    it('refuses to open a state over a panel that was left open', async () => {
        render(<FilterMenuView />);
        await act(async () => {
            await declared.current![0]!.open();
        });
        await expect(declared.current![1]!.open()).rejects.toThrow(/already open/);
        await act(async () => {
            await declared.current![0]!.close();
        });
    });

    it('starts the driven menu on one child and one leaf: the group indeterminate, the badge at one', async () => {
        render(<FilterMenuView />);
        const trigger = document.querySelector<HTMLElement>(
            '[data-testid="filter-driven-trigger"]',
        )!;
        expect(trigger.querySelector('[data-testid="filter-check-count"]')?.textContent).toBe('1');
        fireEvent.click(trigger);
        await settle();
        expect(
            document
                .querySelector('[data-testid="filter-check-option-on-the-bench"]')
                ?.getAttribute('aria-checked'),
        ).toBe('mixed');
    });
});
