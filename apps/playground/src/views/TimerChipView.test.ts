import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import FamilyPage from '../components/FamilyPage.vue';
import TimerChipView from './TimerChipView.vue';

enableAutoUnmount(afterEach);
afterEach(() => void vi.useRealTimers());

const slot = (name: string) => `[data-slot="timer-chip-${name}"]`;

describe('the timer chip page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(TimerChipView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('timer-chip');
        const text = page.text();
        expect(text).toContain('In a top bar, beside the idle chip');
        expect(text).toContain('Running, paused, idle');
        expect(text).toContain('In a list row, and with a long label');
        expect(text).toContain('A stop that takes time');
        expect(text).toContain('A start time in the future');
        expect(text).toContain('Log work');
        expect(text).toContain('Usage');
        expect(page.find('[data-slot="idle-timer"]').exists()).toBe(true);
    });

    it('pauses, resumes and stops the chip the page drives', async () => {
        const page = mount(TimerChipView, { attachTo: document.body });
        await flushPromises();

        const chip = () => page.get('[data-testid="timer-chip-driven"]');
        expect(chip().attributes('data-state')).toBe('running');
        await chip().get(slot('pause')).trigger('click');
        expect(chip().attributes('data-state')).toBe('paused');
        expect(chip().get(slot('time')).text()).toMatch(/^1:24:0[78]$/);
        await chip().get(slot('resume')).trigger('click');
        expect(chip().attributes('data-state')).toBe('running');
        await chip().get(slot('stop')).trigger('click');
        expect(chip().attributes('data-state')).toBe('idle');
        await chip().get(slot('start')).trigger('click');
        expect(chip().attributes('data-state')).toBe('running');
    });

    it('waits for a stop that takes 2.5 s, which fails or works', async () => {
        vi.useFakeTimers();
        const page = mount(TimerChipView, { attachTo: document.body });
        await nextTick();
        const chip = () => page.get('[data-testid="timer-chip-stopping"]');
        const error = () => page.get('[data-testid="timer-chip-error"]').text();
        expect(chip().get(slot('stop-hint')).text()).toBe('Logs the time on the job');

        await page.get('[data-testid="timer-chip-fails"]').trigger('click');
        await chip().get(slot('stop')).trigger('click');
        expect(chip().get(slot('stop')).attributes('aria-busy')).toBe('true');
        await vi.advanceTimersByTimeAsync(2499);
        expect(chip().get(slot('stop')).attributes('aria-busy')).toBe('true');
        await vi.advanceTimersByTimeAsync(1);
        expect(chip().attributes('data-state')).toBe('running');
        expect(chip().get(slot('stop')).attributes('aria-busy')).toBeUndefined();
        expect(error()).toContain('did not answer');

        await page.get('[data-testid="timer-chip-fails"]').trigger('click');
        await chip().get(slot('stop')).trigger('click');
        expect(error()).toBe('');
        await vi.advanceTimersByTimeAsync(2500);
        expect(chip().attributes('data-state')).toBe('idle');
        expect(chip().get(slot('status')).text()).toBe('Timer stopped');
    });

    it('stops the chip and fills the duration when the work is logged', async () => {
        const page = mount(TimerChipView, { attachTo: document.body });
        await flushPromises();

        const chip = () => page.get('[data-testid="timer-chip-form"]');
        expect(chip().attributes('data-state')).toBe('running');
        await page.get('form').trigger('submit');
        expect(chip().attributes('data-state')).toBe('idle');
        expect(chip().find(slot('start')).exists()).toBe(true);
        const duration = (
            page.get('[data-testid="timer-chip-duration"]').element as HTMLInputElement
        ).value;
        expect(duration).toMatch(/^0:4\d$/);
        expect(page.get('[data-testid="timer-chip-logged"]').text()).toContain(
            `Logged ${duration}`,
        );
    });
});
