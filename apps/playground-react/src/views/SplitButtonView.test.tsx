import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open state beside the component, so the only way to reach it is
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

import { SplitButtonView } from './SplitButtonView';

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
    render(<SplitButtonView />);
    await settle();
    return declared.current ?? [];
}

async function drive(step: () => void | Promise<void>): Promise<void> {
    await act(async () => {
        await step();
    });
}

describe('the split button page', () => {
    it('renders its sections and a closed menu for each demonstration', () => {
        const { container } = render(<SplitButtonView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Split button');
        expect(text).toContain('The main part, the arrow and the menu');
        expect(text).toContain('Disabled, no alternatives, and its own arrow');
        expect(text).toContain('A long entry, and inside a card that clips');
        expect(text).toContain("As a form's submit");
        expect(text).toContain('Usage');
        expect(panels()).toBe(0);
    });

    // Reddened by dropping the state: a surface silently unmeasured is the defect the walk
    // exists to prevent.
    it('declares the one surface the contrast walk is to measure', async () => {
        expect((await declaredStates()).map((state) => state.name)).toEqual([
            'the menu open, the first row highlighted',
        ]);
    });

    it('opens and closes the declared surface as the walk drives it, highlight by pointer', async () => {
        const [state] = await declaredStates();
        expect(panels()).toBe(0);

        await drive(state!.open);
        expect(panels()).toBe(1);
        expect(at('split-measured-item-show')?.hasAttribute('data-highlighted')).toBe(true);

        await drive(state!.close);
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
        expect(String(failure)).toMatch(/no trigger|no menu row|left no data-highlighted/);
        await drive(state!.close);
    });

    it('shows the last thing chosen, from the menu and from the main part', async () => {
        const { container } = render(<SplitButtonView />);
        const arrow = at('split-measured-menu')!;
        fireEvent.pointerDown(arrow, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        await settle();
        fireEvent.click(at('split-measured-item-edit')!);
        await settle();
        expect(container.textContent).toContain('Chosen: edit');

        fireEvent.click(at('split-measured')!);
        await settle();
        expect(container.textContent).toContain('Chosen: save');
    });

    it('draws the disabled, plain and own-arrow buttons the states block names', () => {
        render(<SplitButtonView />);
        expect(at('split-off')?.hasAttribute('disabled')).toBe(true);
        expect(at('split-off-menu')?.hasAttribute('disabled')).toBe(true);
        expect(at('split-plain-menu')).toBeNull();
        expect(at('split-own-menu')?.textContent).toBe('+');
    });
});

describe('the busy demo', () => {
    afterEach(() => vi.useRealTimers());

    it('busies the main part for two seconds after a press, with the arrow shut', () => {
        vi.useFakeTimers();
        render(<SplitButtonView />);
        expect(at('split-busy')?.hasAttribute('aria-busy')).toBe(false);
        fireEvent.click(at('split-busy')!);
        expect(at('split-busy')?.getAttribute('aria-busy')).toBe('true');
        expect(at('split-busy-menu')?.getAttribute('aria-disabled')).toBe('true');
        act(() => {
            vi.advanceTimersByTime(2000);
        });
        expect(at('split-busy')?.hasAttribute('aria-busy')).toBe(false);
        expect(at('split-busy-menu')?.hasAttribute('aria-disabled')).toBe(false);
    });
});
