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
            'A night across midnight',
            'The night the clocks go back',
            'The night the clocks go forward',
            'At 360px',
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

    it('draws the night over two days, the endurance test one block over midnight', async () => {
        const page = mount(TimelineRowsView, { attachTo: document.body });
        await flushPromises();
        const night = page.find('[data-testid="timeline-rows-night"]');
        expect(night.attributes('data-days')).toBe('several');
        expect(night.findAll('[data-slot="timeline-rows-day"]').map((day) => day.text())).toEqual([
            'Friday 22 October',
            'Saturday 23 October',
        ]);
        expect(night.findAll('[data-block="endurance"]')).toHaveLength(1);
        expect(night.find('[data-block="endurance"]').text()).toContain('20:00–06:00');
    });

    it('writes a carried job back as instants', async () => {
        const page = mount(TimelineRowsView, { attachTo: document.body });
        await flushPromises();
        const night = page.find('[data-testid="timeline-rows-night"]');
        const check = () => night.find<HTMLElement>('[data-block="check"]').element;
        check().focus();
        press(check(), ' ');
        await flushPromises();
        press(check(), 'ArrowRight');
        await flushPromises();
        press(check(), ' ');
        await flushPromises();
        expect(page.find('[data-testid="timeline-rows-night-answer"]').text()).toBe(
            'Night check: 2027-10-22T23:45:00+02:00 to 2027-10-23T00:45:00+02:00.',
        );
    });

    it('labels the hour that comes twice, and skips the one that never comes', async () => {
        const page = mount(TimelineRowsView, { attachTo: document.body });
        await flushPromises();
        const hours = (id: string) =>
            page
                .find(`[data-testid="${id}"]`)
                .findAll('[data-slot="timeline-rows-hour"]')
                .map((hour) => hour.text());
        expect(hours('timeline-rows-back')).toHaveLength(11);
        expect(hours('timeline-rows-back').filter((hour) => hour.startsWith('02:00'))).toHaveLength(
            2,
        );
        expect(hours('timeline-rows-forward')).toEqual([
            '00:00',
            '01:00',
            '03:00',
            '04:00',
            '05:00',
        ]);
        expect(page.find('[data-testid="timeline-rows-phone-rtl"]').attributes('dir')).toBe('rtl');
    });
});
