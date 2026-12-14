// @vitest-environment node
import type { DataTableColumn } from '@noix-dev/brix-core';
import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import DataTable from './DataTable.vue';

// A table's name is rendered, not written in an effect after mounting, so a server render carries
// it, and on the table element rather than on the outer box.

interface Job {
    id: number;
    service: string;
}

const columns: DataTableColumn[] = [{ key: 'service', label: 'Service' }];
const rows: Job[] = [{ id: 1042, service: 'Brake bleed' }];

describe('DataTable on the server', () => {
    // Fails if: the name is only written once mounted, or lands on the outer box.
    it('renders the name on the table element of a flat table', async () => {
        expect(typeof document).toBe('undefined');
        const app = createSSRApp({
            render: () =>
                h(DataTable, {
                    'aria-label': 'Jobs on the bench',
                    columns,
                    rows,
                    rowKey: (row: unknown) => (row as Job).id,
                    visibleKeys: ['service'],
                    sort: null,
                    columnMenu: false,
                } as never),
        });
        const html = await renderToString(app);
        expect(html).toMatch(/<table[^>]*aria-label="Jobs on the bench"/);
        const outer = /<div[^>]*data-testid="data-table"[^>]*>/.exec(html)?.[0];
        expect(outer).toBeDefined();
        expect(outer).not.toContain('aria-label');
        expect(html.match(/aria-label="Jobs on the bench"/g)).toHaveLength(1);
    });
});
