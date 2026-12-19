// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import SortableGroup from './SortableGroup.vue';
import SortableList from './SortableList.vue';
import type { SortableItem } from './sortableItem';

const SECTIONS: SortableItem[] = [
    { id: 'drivetrain', label: 'Drivetrain' },
    { id: 'brakes', label: 'Brakes' },
];
const STEPS: Record<string, SortableItem[]> = {
    drivetrain: [{ id: 'chain', label: 'Lube chain' }],
    brakes: [],
};

describe('SortableGroup on a server', () => {
    it('draws two lists, one empty with its line, and a nested slot, reading no document', async () => {
        expect(typeof document).toBe('undefined');
        const html = await renderToString(
            createSSRApp(() =>
                h(SortableGroup, { label: 'Workshop' }, () => [
                    h(SortableList, {
                        listId: 'bench-1',
                        label: 'Bench 1 · Mara',
                        items: [{ id: '1040', label: '#1040 Gear tune' }],
                    }),
                    h(SortableList, {
                        listId: 'bench-2',
                        label: 'Bench 2 · Tomás',
                        items: [],
                        emptyText: 'No jobs yet.',
                    }),
                    h(
                        SortableList,
                        { label: 'Service sections', items: SECTIONS },
                        {
                            list: ({ item }: { item: SortableItem }) =>
                                h(SortableList, {
                                    listId: item.id,
                                    label: `${item.label} steps`,
                                    items: STEPS[item.id] ?? [],
                                }),
                        },
                    ),
                ]),
            ),
        );
        expect(html).toContain('data-slot="sortable-group"');
        expect(html).toContain('No jobs yet.');
        expect(html).toContain('Nothing here yet.');
        expect(html).toContain('data-slot="sortable-list-nested"');
        expect(html).toContain('#1040 Gear tune');
    });
});
