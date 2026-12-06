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

import { MenuView } from './MenuView';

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

async function declared_(): Promise<OpenState[]> {
    render(<MenuView />);
    await settle();
    return declared.current ?? [];
}

async function drive(step: () => void | Promise<void>): Promise<void> {
    await act(async () => {
        await step();
    });
}

describe('the menu page', () => {
    it('renders its sections, each part on its own, and the trigger the contrast walk drives', () => {
        const { container } = render(<MenuView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Menu');
        expect(text).toContain('Root, trigger, content and rows');
        expect(text).toContain('A group with a heading');
        expect(text).toContain('A radio group');
        expect(text).toContain('A sub-menu, three levels deep');
        expect(text).toContain('Tickable rows');
        expect(text).toContain('A disabled row, and driven from outside');
        expect(text).toContain("Beside a form's actions");
        expect(text).toContain('Usage');
        expect(container.querySelectorAll('[data-testid="menu-measured"]')).toHaveLength(1);
        // The panel is drawn only while open, so a closed page holds no menu.
        expect(document.body.querySelector('[role="menu"]')).toBeNull();
    });

    it('shows the heading as the name of its group once the labelled menu is open', async () => {
        render(<MenuView />);
        fireEvent.keyDown(at('menu-labelled')!, { key: 'Enter' });
        await settle();
        const group = document.body.querySelector<HTMLElement>('[role="group"]');
        const heading = document.getElementById(group?.getAttribute('aria-labelledby') ?? '');
        expect(heading?.textContent).toBe('Sort by');
    });

    // The depth is the point of the demo, so the page's own case walks it: one key per level in,
    // and the deepest row reachable at the end of it.
    it('opens all three levels of the cascade from the keyboard', async () => {
        render(<MenuView />);
        const step = async (id: string, key: string) => {
            at(id)?.focus();
            fireEvent.keyDown(at(id)!, { key });
            await settle();
        };
        await step('menu-cascade', 'Enter');
        await step('menu-cascade-bench', 'ArrowRight');
        await step('menu-cascade-store', 'ArrowRight');
        expect(document.body.querySelectorAll('[data-slot="menu-sub-content"]')).toHaveLength(2);
        expect(at('menu-cascade-rack')?.textContent).toContain('Wheel rack');
    });

    // One open menu reads one ground, and this family publishes five. The names are the Vue
    // page's, pinned because a state silently dropped is a surface silently unmeasured.
    it('declares the five surfaces the contrast walk is to measure', async () => {
        expect((await declared_()).map((state) => state.name)).toEqual([
            'the menu open, the first row highlighted',
            'the cascade one level in, a sub-panel over the menu',
            'the cascade two levels in, a panel over a panel over the menu',
            'the tickable menu open, a tick drawn and a row in the third state',
            'the labelled menu open, its group heading over the panel',
        ]);
    });

    // Each state asserts its own surface and throws, naming it, when it is absent, so driving
    // them in turn is the verification, the way the walk drives them: the second state's open
    // refuses outright if the first one left its panel standing.
    it('opens and closes each declared surface in turn, as the walk drives them', async () => {
        const states = await declared_();
        expect(panels()).toBe(0);
        for (const state of states) {
            await drive(state.open);
            expect(panels(), `${state.name}: panels on the page`).toBeGreaterThan(0);
            await drive(state.close);
            await settle();
            expect(panels(), `${state.name}: panels left behind`).toBe(0);
        }
    });

    it('puts the highlight on the row each state names, by pointer', async () => {
        const states = await declared_();
        const rows = [
            'menu-measured-row',
            'menu-cascade-bench-two',
            'menu-cascade-rack',
            'menu-tickable-parts',
        ];
        for (const [index, id] of rows.entries()) {
            await drive(states[index]!.open);
            expect(at(id)?.hasAttribute('data-highlighted'), id).toBe(true);
            // Opening by key highlights a panel's first row; the cascade's named row is the
            // second, so only the pointer step can have put the highlight there.
            if (id === 'menu-cascade-bench-two') {
                expect(at('menu-cascade-bench-one')?.hasAttribute('data-highlighted')).toBe(false);
            }
            await drive(states[index]!.close);
            await settle();
        }
    });

    it('refuses the reading when no row lights up, rather than reporting a clean panel', async () => {
        const states = await declared_();
        // A pane without focus: the library never hears the focus event a highlight comes from.
        vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(() => {});
        let failure: unknown;
        await drive(async () => {
            try {
                await states[0]!.open();
            } catch (error) {
                failure = error;
            }
        });
        expect(String(failure)).toContain('left no data-highlighted');
        expect(String(failure)).toContain('real focus event');
        await drive(states[0]!.close);
    });

    it('refuses to open a state over one that was left open', async () => {
        const states = await declared_();
        await drive(states[0]!.open);
        let failure: unknown;
        await drive(async () => {
            try {
                await states[0]!.open();
            } catch (error) {
                failure = error;
            }
        });
        expect(String(failure)).toContain('was already open');
        await drive(states[0]!.close);
    });

    it('draws a sub-panel over the panel that holds its trigger, not inside it', async () => {
        const states = await declared_();
        const cascade = states[1]!;
        await drive(cascade.open);
        const sub = at('menu-cascade-sub');
        const above = at('menu-cascade-panel');
        expect(sub).not.toBeNull();
        expect(above?.contains(sub)).toBe(false);
        await drive(cascade.close);
    });

    it('reports a tickable row in its third state as mixed', async () => {
        render(<MenuView />);
        fireEvent.keyDown(at('menu-tickable')!, { key: 'Enter' });
        await settle();
        const notes = at('menu-tickable-notes');
        expect(notes?.getAttribute('role')).toBe('menuitemcheckbox');
        expect(notes?.getAttribute('aria-checked')).toBe('mixed');
    });

    it('keeps the tickable menu open while rows are ticked, and adds them up', async () => {
        const { container } = render(<MenuView />);
        fireEvent.keyDown(at('menu-tickable')!, { key: 'Enter' });
        await settle();
        fireEvent.click(at('menu-tickable-notes')!);
        await settle();
        expect(at('menu-tickable-panel')).not.toBeNull();
        expect(at('menu-tickable-notes')?.getAttribute('aria-checked')).toBe('true');
        expect(container.textContent).toContain('Shown: parts · notes');
    });

    it('reports the chosen row of the first menu', async () => {
        const { container } = render(<MenuView />);
        fireEvent.keyDown(at('menu-measured')!, { key: 'Enter' });
        await settle();
        fireEvent.click(at('menu-measured-row')!);
        await settle();
        expect(container.textContent).toContain('Chosen: Rename');
        expect(panels()).toBe(0);
    });
});
