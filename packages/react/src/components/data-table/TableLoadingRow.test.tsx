import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { cleanup, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { TableLoadingRow } from './TableLoadingRow';

afterEach(cleanup);

// A row, so it mounts inside a table to keep the DOM valid.
function inTable(row: ReactNode) {
    return render(
        <table>
            <tbody>{row}</tbody>
        </table>,
    );
}

describe('TableLoadingRow', () => {
    // Fails if: the spinner, the status role or the colspan go missing, or the label is ignored.
    it('shows a spinner and the label as a status, across the given columns', () => {
        const { container } = inTable(<TableLoadingRow colspan={4} label="Loading rows…" />);

        const row = container.querySelector('[data-testid="data-table-loading"]') as HTMLElement;
        const status = row.querySelector('[role="status"]') as HTMLElement;
        expect(status.getAttribute('data-state')).toBe('loading');
        expect(status.textContent).toBe('Loading rows…');
        expect(status.querySelector('[aria-hidden="true"]')).not.toBeNull();
        expect(row.querySelector('td')!.getAttribute('colspan')).toBe('4');
    });

    // Fails if: the contract's wording stops being the fallback.
    it('says what the contract says when it is given no label', () => {
        const { container } = inTable(<TableLoadingRow colspan={2} />);
        expect(container.querySelector('[role="status"]')!.textContent).toBe(
            DEFAULT_UI_LABELS.tableLoading,
        );
    });

    // Fails if: the row's own test id can be overwritten, or an attribute passed as undefined
    // erases it.
    it('keeps its test id against a consumer value, even undefined, and lets other attributes land on the row', () => {
        const hostile = { 'data-testid': undefined, 'data-extra': 'y' };
        const { container } = inTable(<TableLoadingRow colspan={2} {...(hostile as object)} />);
        const row = container.querySelector('[data-testid="data-table-loading"]') as HTMLElement;
        expect(row.tagName).toBe('TR');
        expect(row.getAttribute('data-extra')).toBe('y');
    });
});
