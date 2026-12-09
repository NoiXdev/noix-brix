import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { stateToneDotClasses } from '../badge';
import { StatusDot, type StatusDotProps } from './StatusDot';

installDomShims();
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

function draw(props: Partial<StatusDotProps> = {}) {
    return render(<StatusDot label="Server" {...props} />).container;
}
const part = (root: Element, slot: string) =>
    root.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!;

describe('StatusDot', () => {
    it('draws a dot, a label and a hidden word when fine', () => {
        const root = draw({ tone: 'success' });
        expect(part(root, 'status-dot-label').textContent).toBe('Server');
        const state = part(root, 'status-dot-state');
        expect(state.textContent!.trim()).toBe('reachable');
        expect(state.classList).toContain('sr-only');
        expect(part(root, 'status-dot-dot').classList).toContain(stateToneDotClasses.success);
        expect(part(root, 'status-dot').dataset.tone).toBe('success');
    });

    it('prints the state word when not fine', () => {
        const state = part(draw({ tone: 'warning' }), 'status-dot-state');
        expect(state.textContent!.trim()).toBe('slow');
        expect(state.classList).toContain('font-semibold');
        expect(state.classList).not.toContain('sr-only');
        expect(part(draw({ tone: 'danger' }), 'status-dot-state').textContent!.trim()).toBe('down');
        expect(part(draw({ tone: 'info' }), 'status-dot-state').textContent!.trim()).toBe('active');
    });

    it("takes the caller's word", () => {
        const state = part(draw({ tone: 'danger', state: 'offline' }), 'status-dot-state');
        expect(state.textContent!.trim()).toBe('offline');
    });

    it('draws unknown hollow', () => {
        const root = draw({ tone: 'neutral' });
        const dot = part(root, 'status-dot-dot');
        expect(dot.classList).toContain('bg-transparent');
        expect(dot.classList).toContain('shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]');
        expect(dot.classList).not.toContain(stateToneDotClasses.neutral);
        expect(part(root, 'status-dot-state').textContent!.trim()).toBe('unknown');
    });

    it('defaults to neutral', () => {
        const root = draw();
        expect(part(root, 'status-dot').dataset.tone).toBe('neutral');
        expect(part(root, 'status-dot-state').textContent!.trim()).toBe('unknown');
    });

    it('hides the dot from assistive technology', () => {
        expect(part(draw({ tone: 'success' }), 'status-dot-dot').getAttribute('aria-hidden')).toBe(
            'true',
        );
    });

    it('is not focusable without a title', () => {
        const root = part(draw({ tone: 'success' }), 'status-dot');
        expect(root.hasAttribute('tabindex')).toBe(false);
        expect(root.hasAttribute('role')).toBe(false);
    });

    it('becomes a tooltip trigger with a title', () => {
        vi.useFakeTimers();
        const root = part(draw({ tone: 'success', title: 'Checked 12 s ago' }), 'status-dot');
        expect(root.getAttribute('tabindex')).toBe('0');
        expect(root.classList).toContain('focus-visible:ring-2');
        act(() => {
            root.focus();
            fireEvent.focus(root);
        });
        act(() => vi.advanceTimersByTime(1000));
        const id = root.getAttribute('aria-describedby');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toContain('Checked 12 s ago');
    });

    it('is smaller at sm', () => {
        const dot = part(draw({ tone: 'success', size: 'sm' }), 'status-dot-dot');
        expect(dot.classList).toContain('size-1.5');
        expect(dot.classList).not.toContain('size-[7px]');
    });

    it('merges a consumer class', () => {
        const root = part(draw({ tone: 'success', className: 'text-xs' }), 'status-dot');
        expect(root.classList).toContain('text-xs');
        expect(root.classList).toContain('inline-flex');
    });

    it('draws no animation, so reduced motion has nothing to stop', () => {
        for (const tone of ['success', 'warning', 'danger', 'neutral', 'info'] as const)
            expect(draw({ tone }).innerHTML).not.toMatch(/animate-|transition/);
    });
});
