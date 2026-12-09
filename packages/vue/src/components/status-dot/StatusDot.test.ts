import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stateToneDotClasses } from '../badge';
import StatusDot from './StatusDot.vue';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

const mounted: VueWrapper[] = [];
beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown>, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(StatusDot, {
        props: { label: 'Server', ...props } as never,
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}
const part = (wrapper: VueWrapper, slot: string) => wrapper.get(`[data-slot="${slot}"]`);

describe('StatusDot', () => {
    it('draws a dot, a label and a hidden word when fine', () => {
        const wrapper = draw({ tone: 'success' });
        expect(part(wrapper, 'status-dot-label').text()).toBe('Server');
        const state = part(wrapper, 'status-dot-state');
        expect(state.text()).toBe('reachable');
        expect(state.classes()).toContain('sr-only');
        expect(part(wrapper, 'status-dot-dot').classes()).toContain(stateToneDotClasses.success);
        expect(part(wrapper, 'status-dot').attributes('data-tone')).toBe('success');
    });

    it('prints the state word when not fine', () => {
        const state = part(draw({ tone: 'warning' }), 'status-dot-state');
        expect(state.text()).toBe('slow');
        expect(state.classes()).toContain('font-semibold');
        expect(state.classes()).not.toContain('sr-only');
        expect(part(draw({ tone: 'danger' }), 'status-dot-state').text()).toBe('down');
        expect(part(draw({ tone: 'info' }), 'status-dot-state').text()).toBe('active');
    });

    it("takes the caller's word", () => {
        expect(part(draw({ tone: 'danger', state: 'offline' }), 'status-dot-state').text()).toBe(
            'offline',
        );
    });

    it('draws unknown hollow', () => {
        const wrapper = draw({ tone: 'neutral' });
        const dot = part(wrapper, 'status-dot-dot');
        expect(dot.classes()).toContain('bg-transparent');
        expect(dot.classes()).toContain('shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]');
        expect(dot.classes()).not.toContain(stateToneDotClasses.neutral);
        expect(part(wrapper, 'status-dot-state').text()).toBe('unknown');
    });

    it('defaults to neutral', () => {
        const wrapper = draw({});
        expect(part(wrapper, 'status-dot').attributes('data-tone')).toBe('neutral');
        expect(part(wrapper, 'status-dot-state').text()).toBe('unknown');
    });

    it('hides the dot from assistive technology', () => {
        expect(part(draw({ tone: 'success' }), 'status-dot-dot').attributes('aria-hidden')).toBe(
            'true',
        );
    });

    it('is not focusable without a title', () => {
        const root = part(draw({ tone: 'success' }), 'status-dot');
        expect(root.attributes('tabindex')).toBeUndefined();
        expect(root.attributes('role')).toBeUndefined();
    });

    it('becomes a tooltip trigger with a title', async () => {
        vi.useFakeTimers();
        const wrapper = draw({ tone: 'success', title: 'Checked 12 s ago' });
        const root = part(wrapper, 'status-dot');
        expect(root.attributes('tabindex')).toBe('0');
        expect(root.classes()).toContain('focus-visible:ring-2');
        await root.trigger('focus');
        vi.advanceTimersByTime(1000);
        await flushPromises();
        const id = root.attributes('aria-describedby');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toContain('Checked 12 s ago');
    });

    it('is smaller at sm', () => {
        const dot = part(draw({ tone: 'success', size: 'sm' }), 'status-dot-dot');
        expect(dot.classes()).toContain('size-1.5');
        expect(dot.classes()).not.toContain('size-[7px]');
    });

    it('merges a consumer class', () => {
        const root = part(draw({ tone: 'success' }, { class: 'text-xs' }), 'status-dot');
        expect(root.classes()).toContain('text-xs');
        expect(root.classes()).toContain('inline-flex');
    });

    it('draws no animation, so reduced motion has nothing to stop', () => {
        for (const tone of ['success', 'warning', 'danger', 'neutral', 'info'])
            expect(draw({ tone }).html()).not.toMatch(/animate-|transition/);
    });
});
