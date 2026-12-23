import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import FamilyPage from '../components/FamilyPage.vue';
import TabsView from './TabsView.vue';

enableAutoUnmount(afterEach);

async function mountPage() {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/tabs', component: TabsView }],
    });
    await router.push('/tabs');
    const page = mount(TabsView, { global: { plugins: [router] }, attachTo: document.body });
    await flushPromises();
    return { page, router };
}

describe('the tabs page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const { page } = await mountPage();
        expect(page.findComponent(FamilyPage).props('family')).toBe('tabs');
        for (const title of [
            'Underline bar, with counts and a tag',
            'Manual activation',
            'Links',
            'Horizontal navigation: a record page',
            'Horizontal navigation: a top bar',
            'Count label and cap',
        ])
            expect(page.text()).toContain(title);
    });

    it('logs the source of each change, follows a link bar and caps a count', async () => {
        const { page, router } = await mountPage();
        const manual = page.get('[role="tablist"][aria-label="Manual sections"]');
        const tabs = manual.findAll('[role="tab"]');
        const log = () => page.get('[data-testid="tabs-change-log"]').text();
        tabs[1]!.element.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        await tabs[1]!.trigger('mousedown');
        expect(log()).toBe('parts (pointer)');
        (tabs[1]!.element as HTMLElement).focus();
        await nextTick();
        await tabs[1]!.trigger('keydown', { key: 'ArrowRight' });
        await flushPromises();
        expect(log()).toBe('parts (pointer)');
        await tabs[2]!.trigger('keydown', { key: 'Enter' });
        expect(log()).toBe('photos (keyboard) · parts (pointer)');

        const nav = page.get('nav[aria-label="Repair job W-1042"]');
        expect(nav.findAll('a')).toHaveLength(3);
        expect(nav.findAll('a')[0]!.attributes('aria-current')).toBe('page');
        await router.push('/tabs?job=history');
        await flushPromises();
        expect(nav.findAll('a')[2]!.attributes('aria-current')).toBe('page');
        expect(nav.findAll('a')[2]!.attributes('href')).toBe('/tabs?job=history');

        // Fails if: the bars stop reading the path, or a child page stops marking its section.
        const record = page.get('[data-testid="tabs-record"] nav');
        const current = (nav: typeof record) =>
            nav
                .findAll('a')
                .filter((a) => a.attributes('aria-current') === 'page')
                .map((a) => a.text());
        expect(current(record)).toEqual(['Jobs']);
        await record.findAll('a')[2]!.trigger('click');
        expect(current(record)).toEqual(['Invoices']);
        const top = page.get('[data-testid="tabs-topbar"] nav');
        expect(current(top)).toEqual(['My bikes']);
        expect(top.element.parentElement!.className).toContain('border-b-0');

        const waiting = page.get('[data-testid="tab-count-waiting"]');
        expect(waiting.text()).toBe('99+');
        expect(waiting.element.nextElementSibling!.textContent).toBe('140');
    });

    it('draws toned counts, a wrapping strip and a bar that becomes a menu', async () => {
        // Reddened by: dropping `countTone` from the job tabs, or `overflow` from either bar.
        const { page } = await mountPage();
        const alerts = page.get('[data-testid="tabs-toned"] [data-testid="tab-count-alerts"]');
        expect(alerts.classes()).toContain('bg-background');
        expect(alerts.get('span').classes()).toContain('text-destructive-on-wash');
        expect(
            page.get('[data-testid="tabs-wrapped"] [data-slot="tabs-list"]').classes(),
        ).toContain('flex-wrap');
        // jsdom has no matchMedia, so the menu bar draws its scrolling bar.
        expect(page.find('[data-testid="tabs-phone"] [data-slot="tabs-list"]').exists()).toBe(true);
    });

    it('draws a disabled tab and one with a reason, and refuses both', async () => {
        // Reddened by: dropping `disabled` or `disabledReason` from the locked tabs.
        const { page } = await mountPage();
        const bar = page.get('[role="tablist"][aria-label="Job record, locked"]');
        const tabs = bar.findAll('[role="tab"]');
        expect(tabs.map((tab) => tab.attributes('aria-disabled'))).toEqual([
            undefined,
            'true',
            'true',
            undefined,
        ]);
        await nextTick();
        expect(tabs[2]!.attributes('aria-describedby')).toBeTruthy();
        expect(tabs[2]!.get('[data-slot="tabs-reason-text"]').text()).toBe(
            'The invoice opens once the repair is done.',
        );
        await tabs[1]!.trigger('mousedown');
        expect(tabs[0]!.attributes('aria-selected')).toBe('true');
    });
});
