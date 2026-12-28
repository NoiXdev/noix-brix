import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSkipWindow } from '../tooltip/skipWindow';
import ColumnHint from './ColumnHint.vue';

// The private info button a hinted column head draws (`SortableHead`). The table's own cases are
// in `DataTable.hint.test.ts`; the React package's `ColumnHint.test.tsx` holds the same ones.

const mounted: VueWrapper[] = [];

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    resetSkipWindow();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

describe('ColumnHint', () => {
    it('is a button named after the label, which a press opens the hint on', async () => {
        mounted.push(
            mount(ColumnHint, {
                props: { label: 'Parts', hint: 'Parts at cost, before VAT' },
                attachTo: document.body,
            }),
        );
        const button = document.querySelector<HTMLElement>('[data-slot="data-table-hint"]')!;
        expect(button.getAttribute('aria-label')).toBe('About Parts');
        expect(document.querySelector('[data-slot="tooltip"]')).toBeNull();
        button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
        document.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
        button.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
        await vi.advanceTimersByTimeAsync(0);
        await flushPromises();
        expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain(
            'Parts at cost, before VAT',
        );
    });
});
