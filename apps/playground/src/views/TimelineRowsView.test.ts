import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import TimelineRowsView from './TimelineRowsView.vue';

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
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

const press = (element: Element, key: string) =>
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

describe('the timeline rows page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(TimelineRowsView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('timeline-rows');
        const text = page.text();
        for (const title of [
            'Two benches',
            'Its own content',
            'Read only',
            'A locked job',
            'Beside a step select',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws Bench 1 in two lanes', async () => {
        const page = mount(TimelineRowsView, { attachTo: document.body });
        await flushPromises();
        const planner = page.find('[data-testid="timeline-rows-planner"]');
        const axis = planner.find('[data-slot="timeline-rows-axis"]');
        expect(axis.attributes('style')).toContain('height: 84px');
    });

    it('refuses a move into Bench 2 while it is shut, with its reason', async () => {
        vi.useFakeTimers();
        const page = mount(TimelineRowsView, { attachTo: document.body });
        await flushPromises();
        const planner = page.find('[data-testid="timeline-rows-planner"]');
        const fork = planner.find<HTMLElement>('[data-block="fork"]').element;
        fork.focus();
        press(fork, ' ');
        await flushPromises();
        // 13:30 to 14:30, then six quarter hours later: 15:00 to 16:00, over the shut half hour.
        for (let i = 0; i < 6; i += 1) {
            press(planner.find<HTMLElement>('[data-block="fork"]').element, 'ArrowRight');
            await flushPromises();
        }
        press(planner.find<HTMLElement>('[data-block="fork"]').element, ' ');
        await flushPromises();
        vi.advanceTimersByTime(400);
        await flushPromises();
        expect(planner.find('[data-slot="timeline-rows-alert"]').text()).toBe(
            'Fork service was not moved: Bench 2 is not open then',
        );
        expect(page.find('[data-testid="timeline-rows-answer"]').text()).toBe(
            'Fork service was not moved: Bench 2 is not open then.',
        );
        expect(planner.find('[data-block="fork"]').attributes('aria-label')).toBe(
            'Fork service, Bench 2, 13:30 to 14:30',
        );
    });

    it('keeps a move the planner takes', async () => {
        vi.useFakeTimers();
        const page = mount(TimelineRowsView, { attachTo: document.body });
        await flushPromises();
        const planner = page.find('[data-testid="timeline-rows-planner"]');
        const chain = planner.find<HTMLElement>('[data-block="chain"]').element;
        chain.focus();
        press(chain, ' ');
        await flushPromises();
        press(planner.find<HTMLElement>('[data-block="chain"]').element, 'ArrowDown');
        await flushPromises();
        press(planner.find<HTMLElement>('[data-block="chain"]').element, ' ');
        await flushPromises();
        vi.advanceTimersByTime(400);
        await flushPromises();
        expect(planner.find('[data-block="chain"]').attributes('aria-label')).toBe(
            'Chain swap, Bench 2, 13:00 to 14:00',
        );
    });
});
