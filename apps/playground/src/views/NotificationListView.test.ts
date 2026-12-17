import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import NotificationListView from './NotificationListView.vue';

enableAutoUnmount(afterEach);

describe('the notification list page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(NotificationListView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('notification-list');
        const text = page.text();
        expect(text).toContain('With an unread filter and its count');
        expect(text).toContain('Empty, loading, and a capped count');
        expect(text).toContain('At the end of a header');
    });

    it("takes the trigger's count from the server, not from the three rows it holds", async () => {
        // Reddened by: dropping `:unread-count="42"` from the block.
        const page = mount(NotificationListView, { attachTo: document.body });
        await flushPromises();

        const trigger = page.get('[data-testid="notifications-server-count"] button');
        expect(trigger.text()).toContain('9+');
        expect(trigger.attributes('aria-label')).toContain('42');
    });

    it('ends the thirty-unread panel with the foot line and See all', async () => {
        // Reddened by: dropping `:unread-count="30"` or the `see-all` slot from the block.
        const page = mount(NotificationListView, { attachTo: document.body });
        await flushPromises();
        await page.get('[data-testid="notifications-foot"] button').trigger('click');
        await flushPromises();
        const foot = document.querySelector('[data-testid="notification-foot"]')!;
        expect(foot.textContent).toContain('Showing the latest unread: 8 of 30.');
        expect(foot.querySelector('a')!.textContent).toBe('See all');
        page.unmount();
    });

    it('declares the three open states the contrast walk drives', async () => {
        const page = mount(NotificationListView, { attachTo: document.body });
        await flushPromises();

        const states = page.findComponent(FamilyPage).props('openStates') ?? [];
        expect(states.map((state: { name: string }) => state.name)).toEqual([
            'the notification list open, with rows',
            'the notification list open, empty',
            'the notification list open, loading',
        ]);
    });

    it('shows the unread filter with its count on the chip, and the page does the filtering', async () => {
        const page = mount(NotificationListView, { attachTo: document.body });
        await flushPromises();

        const trigger = page.get('[data-testid="notifications-measured"] button');
        await trigger.trigger('click');
        await flushPromises();

        const chip = document.body.querySelector('[data-testid="notification-filter-unread"]');
        expect(chip?.getAttribute('aria-pressed')).toBe('true');
        expect(chip?.textContent).toContain('2');
        expect(document.body.querySelectorAll('[data-slot="notification-row"]')).toHaveLength(2);
    });
});
