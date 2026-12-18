import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import TaskListView from './TaskListView.vue';

enableAutoUnmount(afterEach);

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('the task list page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(TaskListView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('task-list');
        const text = page.text();
        for (const title of [
            'Every state, on a popover',
            'Empty',
            'The tray in a status bar',
            'The trigger at rest, with a failure, and all done',
            'Docked by the caller',
            'Grouped, the long set',
            'Or one task per batch',
            'A live run',
        ]) {
            expect(text).toContain(title);
        }
    });

    it("changes the page's own tasks when an action is pressed", async () => {
        const page = mount(TaskListView, { attachTo: document.body });
        await flushPromises();
        const first = page.find('[data-slot="task-list-item"]');
        await first.find('[aria-label="Pause"]').trigger('click');
        expect(page.find('[data-slot="task-list-item"]').attributes('data-state')).toBe('paused');
        expect(page.find('[data-testid="task-log"]').text()).toContain('pause photos');
    });

    it('opens the tray from its status bar', async () => {
        const page = mount(TaskListView, { attachTo: document.body });
        await flushPromises();
        await page
            .find('[data-testid="tray-frame"] [data-slot="task-tray-trigger"]')
            .trigger('click');
        await flushPromises();
        expect(
            document.querySelector('[data-slot="task-tray"] [data-slot="task-list"]'),
        ).not.toBeNull();
    });

    it('moves the live run on from the button', async () => {
        vi.useFakeTimers();
        const page = mount(TaskListView, { attachTo: document.body });
        await page.find('[data-testid="task-start"]').trigger('click');
        vi.advanceTimersByTime(800 * 8);
        await flushPromises();
        const block = page.find('[data-testid="task-start"]').element.parentElement!;
        const live = page
            .findAll('[data-slot="task-list"]')
            .find((list) => block.contains(list.element))!;
        expect(live.find('[data-state="failed"]').exists()).toBe(true);
        expect(live.find('[data-slot="task-list-status"]').text()).toBe(
            'Backing up the job archive failed',
        );
    });
});
