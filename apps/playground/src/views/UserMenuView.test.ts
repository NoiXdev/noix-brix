import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import UserMenuView from './UserMenuView.vue';

enableAutoUnmount(afterEach);

describe('the user menu page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(UserMenuView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('user-menu');
        const text = page.text();
        expect(text).toContain('With a name, a quiet line and a way out');
        expect(text).toContain('A picture, no quiet line, and nothing to leave');
        expect(text).toContain('Beside a field in a header');
    });

    it('declares the five open states the contrast walk drives', async () => {
        const page = mount(UserMenuView, { attachTo: document.body });
        await flushPromises();

        const states = page.findComponent(FamilyPage).props('openStates') ?? [];
        expect(states.map((state: { name: string }) => state.name)).toEqual([
            'the user menu open, with its identity and rows',
            'the user menu open, the first row highlighted',
            'the user menu open, the leaving row highlighted',
            'the user menu open, with a mode group under the identity and a line at its foot',
            "the user menu open, with the person's availability under the quiet line",
        ]);
    });

    it('draws a mode group in the slot, a version line at the foot, and the failed line', async () => {
        // Reddened by: dropping the `content` or the `footer` slot from the demonstration.
        const page = mount(UserMenuView, { attachTo: document.body });
        await flushPromises();
        expect(page.text()).toContain(
            'A mode group under the identity, a version line at the foot',
        );

        const states = page.findComponent(FamilyPage).props('openStates') ?? [];
        await states[3]!.open();
        const panel = document.querySelector('[data-slot="menu-content"]')!;
        expect(panel.getAttribute('role')).toBe('dialog');
        expect(panel.getAttribute('aria-label')).toBe('Mara Linden');
        const region = panel.querySelector('[data-slot="user-menu-content"]')!;
        expect(region.querySelector('[data-slot="appearance-picker"]')).not.toBeNull();
        expect(panel.querySelector('[data-slot="user-menu-footer"]')!.textContent).toContain(
            'Version 1.4.2',
        );
        await states[3]!.close();
    });

    it('draws a presence chip in the head, and the row trigger shows the name alone', async () => {
        // Reddened by: dropping the `status` slot, or `opens` from the status row, in the demonstration.
        const page = mount(UserMenuView, { attachTo: document.body });
        await flushPromises();
        const row = page.get('[data-testid="status-row-trigger"] [data-slot="user-menu-trigger"]');
        expect(row.text()).toBe('PIPavel Idris');
        expect(row.find('[data-slot="presence-chip"]').exists()).toBe(false);

        const states = page.findComponent(FamilyPage).props('openStates') ?? [];
        await states[4]!.open();
        const panel = document.querySelector('[data-slot="menu-content"]')!;
        const status = panel.querySelector('[data-slot="user-menu-status"]')!;
        expect(status.querySelector('[data-slot="presence-chip"]')).not.toBeNull();
        expect(panel.getAttribute('aria-describedby')).toBe(status.id);
        const statusRow = panel.querySelector('[data-testid="user-menu-status"]')!;
        expect(statusRow.getAttribute('aria-haspopup')).toBe('dialog');
        expect(statusRow.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
        await states[4]!.close();
    });

    it('opens upwards, and draws a link of each kind and the colour mode switch', async () => {
        // Reddened by: dropping `side="top"`, or the link and radio rows from the measured menu.
        const page = mount(UserMenuView, { attachTo: document.body });
        await flushPromises();
        expect(page.text()).toContain('Opening upwards');

        const states = page.findComponent(FamilyPage).props('openStates') ?? [];
        await states[0]!.open();
        const hub = document.querySelector<HTMLElement>('[data-testid="user-menu-hub"]')!;
        expect(hub.tagName).toBe('A');
        expect(hub.getAttribute('target')).toBe('_blank');
        expect(hub.getAttribute('rel')).toBe('noopener noreferrer');
        expect(
            document.querySelector('[data-testid="user-menu-account"]')!.getAttribute('href'),
        ).toBe('/user-menu');
        expect(document.querySelectorAll('[role="menuitemradio"]')).toHaveLength(3);
        await states[0]!.close();
    });

    it('draws the row trigger in a footer and marks the outside links', async () => {
        // Reddened by: dropping `trigger="row"` or the two link rows from the footer's menu.
        const page = mount(UserMenuView, { attachTo: document.body });
        await flushPromises();
        const trigger = page.get('[data-testid="footer-trigger"] [data-slot="user-menu-trigger"]');
        expect(trigger.classes()).toContain('w-full');
        expect(trigger.attributes('aria-label')).toBe('Pavel Idris');
        await trigger.trigger('click');
        await flushPromises();
        const security = document.querySelector('[data-testid="user-menu-security"]')!;
        expect(security.querySelector('svg')).not.toBeNull();
        const hub = document.querySelector('[data-testid="user-menu-workshop-hub"]')!;
        expect(hub.querySelector('.sr-only')!.textContent).toBe(', opens in a new tab');
    });

    it('draws a round avatar on every trigger', async () => {
        const page = mount(UserMenuView, { attachTo: document.body });
        await flushPromises();

        const triggers = page.findAll('[data-slot="user-menu-trigger"]');
        expect(triggers.length).toBeGreaterThanOrEqual(4);
        for (const trigger of triggers) {
            expect(trigger.get('[data-slot="record-avatar"]').classes()).toContain('rounded-full');
        }
    });
});
