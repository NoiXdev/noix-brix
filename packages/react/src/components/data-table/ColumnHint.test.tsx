import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { resetSkipWindow } from '../tooltip/skipWindow';
import { ColumnHint } from './ColumnHint';

// The private info button a hinted column head draws (`SortableHead`). The table's own cases are
// in `DataTable.hint.test.tsx`; the Vue package's `ColumnHint.test.ts` holds the same ones.

installDomShims();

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
    cleanup();
    resetSkipWindow();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.replaceChildren();
});

describe('ColumnHint', () => {
    it('is a button named after the label, which a press opens the hint on', async () => {
        render(<ColumnHint label="Parts" hint="Parts at cost, before VAT" />);
        const button = document.querySelector<HTMLElement>('[data-slot="data-table-hint"]')!;
        expect(button.getAttribute('aria-label')).toBe('About Parts');
        expect(document.querySelector('[data-slot="tooltip"]')).toBeNull();
        fireEvent.pointerDown(button, { button: 0 });
        fireEvent.pointerUp(document, { button: 0 });
        fireEvent.click(button, { button: 0 });
        await act(() => vi.advanceTimersByTimeAsync(0));
        expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain(
            'Parts at cost, before VAT',
        );
    });
});
