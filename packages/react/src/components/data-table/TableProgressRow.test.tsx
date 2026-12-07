import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TableProgressRow } from './TableProgressRow';

afterEach(cleanup);

// A row, so it mounts inside a table's header to keep the DOM valid.
function inHead(props: { colspan: number; label: string; className?: string }) {
    return render(
        <table>
            <thead>
                <TableProgressRow {...props} />
            </thead>
        </table>,
    );
}

describe('TableProgressRow', () => {
    // Fails if: the role, the accessible name or the colspan go missing.
    it('shows a labelled progress bar across the given columns', () => {
        const { container } = inHead({ colspan: 3, label: 'Loading' });

        const bar = container.querySelector('[data-testid="data-table-progress"]') as HTMLElement;
        expect(bar.getAttribute('role')).toBe('progressbar');
        expect(bar.getAttribute('aria-label')).toBe('Loading');
        expect(bar.closest('td')?.getAttribute('colspan')).toBe('3');
    });

    // Fails if: the row stops drawing no border and no hover wash, or className replaces them.
    it('draws no border or hover of its own, and keeps them beside a consumer className', () => {
        const { container } = inHead({ colspan: 1, label: 'Loading', className: 'extra-class' });
        const classes = container.querySelector('tr')!.className.split(/\s+/);
        expect(classes).toContain('border-0');
        expect(classes).toContain('hover:bg-transparent');
        expect(classes).toContain('extra-class');
    });
});
