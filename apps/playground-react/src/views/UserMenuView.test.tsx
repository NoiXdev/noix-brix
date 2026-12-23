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

import { UserMenuView } from './UserMenuView';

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
    render(<UserMenuView />);
    await settle();
    return declared.current.states ?? [];
}

async function drive(step: () => void | Promise<void>): Promise<void> {
    await act(async () => {
        await step();
    });
}

describe('the user menu page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const { container } = render(<UserMenuView />);
        await settle();

        expect(declared.current.family).toBe('user-menu');
        const text = container.textContent ?? '';
        expect(text).toContain('With a name, a quiet line and a way out');
        expect(text).toContain('A picture, no quiet line, and nothing to leave');
        expect(text).toContain('Beside a field in a header');
        expect(panels()).toBe(0);
    });

    it('declares the five open states the contrast walk drives', async () => {
        expect((await declaredStates()).map((state) => state.name)).toEqual([
            'the user menu open, with its identity and rows',
            'the user menu open, the first row highlighted',
            'the user menu open, the leaving row highlighted',
            'the user menu open, with a mode group under the identity and a line at its foot',
            "the user menu open, with the person's availability under the quiet line",
        ]);
    });

    it('draws a mode group in the slot and a version line at the foot', async () => {
        // Reddened by: dropping `content` or `footer` from the demonstration.
        const states = await declaredStates();
        expect(document.body.textContent).toContain(
            'A mode group under the identity, a version line at the foot',
        );
        await act(() => states[3]!.open());
        const panel = document.querySelector('[data-slot="menu-content"]')!;
        expect(panel.getAttribute('role')).toBe('dialog');
        expect(panel.getAttribute('aria-label')).toBe('Mara Linden');
        const region = panel.querySelector('[data-slot="user-menu-content"]')!;
        expect(region.querySelector('[data-slot="appearance-picker"]')).not.toBeNull();
        expect(panel.querySelector('[data-slot="user-menu-footer"]')!.textContent).toContain(
            'Version 1.4.2',
        );
        await act(() => states[3]!.close());
    });

    it('draws a presence chip in the head, and the row trigger shows the name alone', async () => {
        // Reddened by: dropping `status`, or `opens` from the status row, in the demonstration.
        const states = await declaredStates();
        const row = document.querySelector<HTMLElement>(
            '[data-testid="status-row-trigger"] [data-slot="user-menu-trigger"]',
        )!;
        expect(row.textContent).toBe('PIPavel Idris');
        expect(row.querySelector('[data-slot="presence-chip"]')).toBeNull();

        await act(() => states[4]!.open());
        const panel = document.querySelector('[data-slot="menu-content"]')!;
        const status = panel.querySelector('[data-slot="user-menu-status"]')!;
        expect(status.querySelector('[data-slot="presence-chip"]')).not.toBeNull();
        expect(panel.getAttribute('aria-describedby')).toBe(status.id);
        const statusRow = panel.querySelector('[data-testid="user-menu-status"]')!;
        expect(statusRow.getAttribute('aria-haspopup')).toBe('dialog');
        expect(statusRow.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
        await act(() => states[4]!.close());
    });

    it('draws the row trigger in a footer and marks the outside links', async () => {
        // Reddened by: dropping `trigger="row"` or the two link rows from the footer's menu.
        render(<UserMenuView />);
        await settle();
        const trigger = document.querySelector<HTMLElement>(
            '[data-testid="footer-trigger"] [data-slot="user-menu-trigger"]',
        )!;
        expect(trigger.className).toContain('w-full');
        expect(trigger.getAttribute('aria-label')).toBe('Pavel Idris');
        fireEvent.pointerDown(trigger, { button: 0, pointerType: 'mouse' });
        await settle();
        const security = document.querySelector('[data-testid="user-menu-security"]')!;
        expect(security.querySelector('svg')).not.toBeNull();
        const hub = document.querySelector('[data-testid="user-menu-workshop-hub"]')!;
        expect(hub.querySelector('.sr-only')!.textContent).toBe(', opens in a new tab');
    });

    it('draws a round avatar on every trigger', async () => {
        render(<UserMenuView />);
        await settle();

        const triggers = document.body.querySelectorAll('[data-slot="user-menu-trigger"]');
        expect(triggers.length).toBeGreaterThanOrEqual(4);
        for (const trigger of triggers) {
            expect(
                trigger
                    .querySelector('[data-slot="record-avatar"]')
                    ?.classList.contains('rounded-full'),
            ).toBe(true);
        }
    });

    it('opens and closes each declared state as the walk drives it', async () => {
        const states = await declaredStates();
        for (const state of states) {
            await drive(state.open);
            expect(panels()).toBe(1);
            await drive(state.close);
            await settle();
            expect(panels()).toBe(0);
        }
    });

    it('opens upwards, and draws a link of each kind and the colour mode switch', async () => {
        // Reddened by: dropping `side="top"`, or the link and radio rows from the measured menu.
        const states = await declaredStates();
        expect(document.body.textContent).toContain('Opening upwards');
        await drive(states[0]!.open);
        const hub = at('user-menu-hub')!;
        expect(hub.tagName).toBe('A');
        expect(hub.getAttribute('target')).toBe('_blank');
        expect(hub.getAttribute('rel')).toBe('noopener noreferrer');
        expect(at('user-menu-account')!.getAttribute('href')).toMatch(/\/user-menu$/);
        expect(document.body.querySelectorAll('[role="menuitemradio"]')).toHaveLength(3);
        await drive(states[0]!.close);
    });

    it('puts the highlight on the first row and on the leaving row by pointer', async () => {
        const [, first, leaving] = await declaredStates();

        await drive(first!.open);
        expect(at('user-menu-profile')?.hasAttribute('data-highlighted')).toBe(true);
        await drive(first!.close);
        await settle();

        await drive(leaving!.open);
        expect(at('user-menu-sign-out')?.hasAttribute('data-highlighted')).toBe(true);
        await drive(leaving!.close);
        await settle();
        expect(panels()).toBe(0);
    });

    it('refuses the reading when no row lights up, rather than reporting a clean panel', async () => {
        const [, first] = await declaredStates();
        // A pane without focus: the library never hears the focus event a highlight comes from.
        vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(() => {});
        let failure: unknown;
        await drive(async () => {
            try {
                await first!.open();
            } catch (error) {
                failure = error;
            }
        });
        expect(String(failure)).toMatch(
            /no user menu trigger|no menu row|left no data-highlighted/,
        );
        await drive(first!.close);
    });

    it('shows the last row chosen', async () => {
        const { container } = render(<UserMenuView />);
        const trigger = at('usermenu-measured')!.querySelector<HTMLElement>(
            '[data-slot="user-menu-trigger"]',
        )!;
        fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        await settle();
        fireEvent.click(at('user-menu-settings')!);
        await settle();
        expect(container.textContent).toContain('Chosen: settings');
    });

    it('names the trigger beside the field after what is typed into it', async () => {
        render(<UserMenuView />);
        const input = document.body.querySelector<HTMLInputElement>('input')!;
        fireEvent.change(input, { target: { value: '' } });
        await settle();
        const triggers = document.body.querySelectorAll('[data-slot="user-menu-trigger"]');
        expect(triggers[triggers.length - 1]?.getAttribute('aria-label')).toBe('Unnamed');
    });
});
