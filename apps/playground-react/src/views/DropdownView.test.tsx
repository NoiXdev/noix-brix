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

import { DropdownView } from './DropdownView';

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
    render(<DropdownView />);
    await settle();
    return declared.current ?? [];
}

async function drive(step: () => void | Promise<void>): Promise<void> {
    await act(async () => {
        await step();
    });
}

describe('the dropdown page', () => {
    it('renders its sections and a closed trigger for each demonstration', () => {
        const { container } = render(<DropdownView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Dropdown');
        expect(text).toContain('Actions, separators and a hint column');
        expect(text).toContain('Headings, radio rows and tickable rows');
        expect(text).toContain('Sub-menus');
        expect(text).toContain('Link rows');
        expect(text).toContain('Driven from outside, and a trigger of your own');
        expect(text).toContain("Beside a form's actions");
        expect(text).toContain('Usage');
        // The panel is drawn only while open, so a closed page holds no menu.
        expect(panels()).toBe(0);
    });

    // Reddened by dropping a state: a surface silently unmeasured is the defect the walk exists
    // to prevent.
    it('declares the three surfaces the contrast walk is to measure', async () => {
        expect((await declaredStates()).map((state) => state.name)).toEqual([
            'the dropdown open, the first row highlighted',
            'a sub-panel over the dropdown, a row of it highlighted',
            'headings, radio rows and tickable rows open',
        ]);
    });

    // Driving them in turn is what the walk does: the next open refuses outright if the
    // previous state left a panel standing. Reddened by any state whose panel does not open
    // under the keys it sends, or whose close leaves one behind.
    it('opens and closes each declared surface in turn, as the walk drives them', async () => {
        const states = await declaredStates();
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
        const states = await declaredStates();
        const rows = ['dd-main-rename', 'dd-sub-one', 'dd-groups-parts'];
        for (const [index, id] of rows.entries()) {
            await drive(states[index]!.open);
            expect(at(id)?.hasAttribute('data-highlighted'), id).toBe(true);
            await drive(states[index]!.close);
            await settle();
        }
    });

    it('refuses the reading when no row lights up, rather than reporting a clean panel', async () => {
        const states = await declaredStates();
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
        await drive(states[0]!.close);
    });

    it('draws the sub-panel over the panel that holds its trigger, not inside it', async () => {
        const cascade = (await declaredStates())[1]!;
        await drive(cascade.open);

        expect(panels()).toBe(2);
        const [above, sub] = [...document.body.querySelectorAll('[role="menu"]')];
        expect(above?.contains(sub ?? null)).toBe(false);
        await drive(cascade.close);
    });

    it('shows a heading naming the radio rows it wraps once the groups are open', async () => {
        const state = (await declaredStates())[2]!;
        await drive(state.open);

        const group = document.body.querySelector<HTMLElement>('[role="group"]');
        const name = document.getElementById(group?.getAttribute('aria-labelledby') ?? '');
        expect(name?.textContent).toBe('Sort by');
        expect(group?.querySelectorAll('[role="menuitemradio"]')).toHaveLength(3);
        await drive(state.close);
    });

    // Reddened by dropping the `preventDefault` from the check row in `DropdownItems.tsx`: the
    // first tick closes the panel (open panels 1 to 0), and the second row is gone.
    it('keeps the groups panel open while two rows are ticked, then closes it on a radio pick', async () => {
        const { container } = render(<DropdownView />);
        const trigger = at('dd-groups')!;
        expect(trigger.getAttribute('data-slot')).toBe('button');

        trigger.focus();
        fireEvent.keyDown(trigger, { key: 'ArrowDown' });
        await settle();
        expect(panels()).toBe(1);

        for (const id of ['dd-groups-parts', 'dd-groups-labour']) {
            fireEvent.click(at(id)!);
            await settle();
            expect(panels(), `after ticking ${id}`).toBe(1);
            expect(trigger.getAttribute('aria-expanded')).toBe('true');
        }
        expect(container.textContent).toMatch(/showing\s*labour/);

        fireEvent.click(
            document.body.querySelector<HTMLElement>(
                '[role="menuitemradio"]:not([aria-checked="true"])',
            )!,
        );
        await settle();
        expect(panels()).toBe(0);
    });

    // Reddened by swapping the two glyphs, or by not handing the function its `open`: the
    // trigger would read the same in both states.
    it('draws the trigger of your own as an ellipsis while closed and a cross while open', async () => {
        render(<DropdownView />);
        const trigger = document.body.querySelector<HTMLElement>(
            '[data-slot="button"][aria-label="More actions"]',
        )!;
        expect(trigger.textContent).toBe('…');
        expect(trigger.getAttribute('aria-expanded')).toBe('false');

        trigger.focus();
        fireEvent.keyDown(trigger, { key: 'Enter' });
        await settle();
        expect(trigger.textContent).toBe('×');
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
    });
});
