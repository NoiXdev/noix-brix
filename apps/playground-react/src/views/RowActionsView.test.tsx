import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states beside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around it.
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

import { RowActionsView } from './RowActionsView';

installDomShims();
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));
const panels = (): number => document.body.querySelectorAll('[role="menu"]').length;
const at = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);

async function declaredStates(): Promise<OpenState[]> {
    render(<RowActionsView />);
    await settle();
    return declared.current ?? [];
}

async function drive(step: () => void | Promise<void>): Promise<void> {
    await act(async () => {
        await step();
    });
}

describe('the row actions page', () => {
    it('renders its sections and a closed menu for each demonstration', () => {
        const { container } = render(<RowActionsView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Row actions');
        expect(text).toContain('A listing, with both ways in');
        expect(text).toContain('Link actions');
        expect(text).toContain('Disabled actions, with their hint');
        expect(text).toContain('At the edge of the window, and inside a card that clips');
        expect(text).toContain('More actions than the window has room for');
        expect(text).toContain('Row height at the four table densities');
        expect(text).toContain('As the lines of a form');
        expect(text).toContain('Usage');
        expect(panels()).toBe(0);
    });

    it('draws a kebab that its tooltip names', () => {
        const { container } = render(<RowActionsView />);
        const kebab = container.querySelector('[data-testid="kebab-tooltip"]')!;
        expect(kebab.hasAttribute('aria-label')).toBe(false);
        const id = kebab.getAttribute('aria-labelledby')!;
        expect(document.getElementById(id)?.textContent).toBe('Actions for W-1045');
    });

    // Reddened by dropping a state: a surface silently unmeasured is the defect the walk exists
    // to prevent.
    it('declares the five surfaces the contrast walk is to measure', async () => {
        expect((await declaredStates()).map((state) => state.name)).toEqual([
            'the menu open from the kebab, the first row highlighted',
            'the menu open from a right-click',
            'the menu open at the window corner',
            'a menu of twenty-four actions, opened at the bottom edge',
            'the menu open, the destructive row highlighted',
        ]);
    });

    it('opens the kebab state with the first row highlighted by pointer, and closes it', async () => {
        const [state] = await declaredStates();
        await drive(state!.open);
        expect(panels()).toBe(1);
        expect(at('rowact-measured-open')?.hasAttribute('data-highlighted')).toBe(true);
        await drive(state!.close);
        await settle();
        expect(panels()).toBe(0);
    });

    it('opens the right-click state and the corner state, and closes each', async () => {
        const states = await declaredStates();
        for (const state of [states[1]!, states[2]!]) {
            await drive(state.open);
            expect(panels()).toBe(1);
            await drive(state.close);
            await settle();
            expect(panels()).toBe(0);
        }
    });

    it('highlights the destructive row for the last state', async () => {
        const states = await declaredStates();
        await drive(states[4]!.open);
        expect(at('rowact-measured-open-danger')?.hasAttribute('data-highlighted')).toBe(true);
        await drive(states[4]!.close);
        await settle();
        expect(panels()).toBe(0);
    });

    // jsdom has no layout, so a panel holds no more than it shows; the state refuses that, and
    // accepts a panel that is taller than its box.
    it('refuses the twenty-four action state unless the panel really scrolls', async () => {
        const state = (await declaredStates())[3]!;
        let failure: unknown;
        await drive(async () => {
            try {
                await state.open();
            } catch (error) {
                failure = error;
            }
        });
        expect(String(failure)).toMatch(/is not scrolling/);
        await drive(state.close);
        await settle();
        expect(panels()).toBe(0);

        vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(900);
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
        await drive(state.open);
        expect(panels()).toBe(1);
        expect(at('rowact-long-first')).not.toBeNull();
        await drive(state.close);
        await settle();
        expect(panels()).toBe(0);
    });

    it('refuses the reading when no row lights up, rather than reporting a clean panel', async () => {
        const [state] = await declaredStates();
        // A pane without focus: the library never hears the focus event a highlight comes from.
        vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(() => {});
        let failure: unknown;
        await drive(async () => {
            try {
                await state!.open();
            } catch (error) {
                failure = error;
            }
        });
        expect(String(failure)).toMatch(/no menu row|left no data-highlighted|no element/);
        await drive(state!.close);
    });

    it('shows the last action chosen', async () => {
        const { container } = render(<RowActionsView />);
        fireEvent.pointerDown(at('rowact-measured-kebab')!, {
            button: 0,
            ctrlKey: false,
            pointerType: 'mouse',
        });
        await settle();
        fireEvent.click(document.body.querySelector('[data-testid="rowact-measured-open"]')!);
        await settle();
        expect(container.textContent).toContain('Chosen: open W-1042');
    });

    it('draws the replaced kebab glyph and the table cells the density rule reaches', () => {
        const { container } = render(<RowActionsView />);
        expect(at('kebab-own')?.textContent).toBe('…');
        expect(
            container.querySelectorAll('[data-slot="table-cell"] > [data-slot="row-actions"]'),
        ).toHaveLength(4);
    });

    it('measures a row with a menu at all four steps, comfortable first', () => {
        render(<RowActionsView />);
        for (const id of ['comfortable', 'normal', 'compact', 'dense']) {
            expect(at(`rowact-height-${id}-text`), id).not.toBeNull();
            expect(at(`rowact-height-${id}-menu`), id).not.toBeNull();
        }
        expect(
            at('rowact-height-comfortable-menu')
                ?.closest('[data-brix-table-density]')
                ?.getAttribute('data-brix-table-density'),
        ).toBe('comfortable');
    });

    // Fails if: the page stops handing an in-app link row to its onNavigate.
    it('shows the route a link row handed over', async () => {
        render(<RowActionsView />);
        await settle();
        fireEvent.pointerDown(at('kebab-linked')!, {
            button: 0,
            ctrlKey: false,
            pointerType: 'mouse',
        });
        await settle();
        const open = [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
            (row) => row.textContent === 'Open job card',
        )!;
        fireEvent.click(open, { button: 0 });
        await settle();
        expect(document.body.textContent).toContain('Last route: /jobs/w-1042');
    });
});
