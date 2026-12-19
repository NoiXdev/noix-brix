import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SortableGroup } from './SortableGroup';
import { SortableList } from './SortableList';

afterEach(() => cleanup());

describe('SortableGroup', () => {
    it('renders its children', () => {
        const { container } = render(
            <SortableGroup label="Workshop">
                <div data-own="">Benches</div>
            </SortableGroup>,
        );
        expect(container.querySelector('[data-own]')?.textContent).toBe('Benches');
    });

    it('is the root of the live regions, and its lists draw none', () => {
        const { container } = render(
            <SortableGroup label="Workshop">
                <SortableList
                    listId="bench-1"
                    label="Bench 1 · Mara"
                    items={[{ id: '1040', label: '#1040 Gear tune' }]}
                />
            </SortableGroup>,
        );
        const root = container.querySelector('[data-slot="sortable-group"]')!;
        expect(root.querySelector('[data-slot="sortable-group-live"]')?.getAttribute('role')).toBe(
            'status',
        );
        expect(root.querySelector('[data-slot="sortable-group-alert"]')?.getAttribute('role')).toBe(
            'alert',
        );
        expect(container.querySelector('[data-slot="sortable-list-live"]')).toBeNull();
    });

    it('takes the consumer’s class and attributes on its root', () => {
        const { container } = render(
            <SortableGroup label="Workshop" className="grid gap-4" id="benches" data-own="yes" />,
        );
        const root = container.querySelector('[data-slot="sortable-group"]')!;
        expect(root.className).toBe('grid gap-4');
        expect(root.id).toBe('benches');
        expect(root.getAttribute('data-own')).toBe('yes');
        expect(root.getAttribute('role')).toBe('group');
        expect(root.getAttribute('aria-label')).toBe('Workshop');
    });
});
