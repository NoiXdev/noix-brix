import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import StepperView from './StepperView.vue';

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
});

describe('the stepper page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(StepperView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('stepper');
        const text = page.text();
        expect(text).toContain('Vertical, on a card');
        expect(text).toContain('No callback: nothing takes focus');
        expect(text).toContain('Beside a form panel');
        expect(text).toContain('Usage');
    });

    it('changes the form panel title and the record when a step is chosen', async () => {
        const page = mount(StepperView, { attachTo: document.body });
        await flushPromises();
        const buttons = page.findAll('button[data-slot="stepper-label"]');
        expect(buttons.length).toBeGreaterThan(0);
        const form = page.get('[data-testid="stepper-title"]');
        expect(form.text()).toBe('Quote');
        await buttons[0]!.trigger('click');
        expect(page.get('[data-testid="stepper-chosen"]').text()).toContain('Customer');
        expect(page.get('[data-testid="stepper-title"]').text()).toBe('Customer');
    });
});
