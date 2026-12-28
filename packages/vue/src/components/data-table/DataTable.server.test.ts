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

    const render = (props: Record<string, unknown>) =>
        renderToString(
            createSSRApp({
                render: () =>
                    h(DataTable, {
                        'aria-label': 'Jobs on the bench',
                        columns,
                        rows,
                        rowKey: (row: unknown) => (row as Job).id,
                        visibleKeys: ['service'],
                        sort: null,
                        columnMenu: false,
                        ...props,
                    } as never),
            }),
        );

    // Fails if: the totals row is drawn only once mounted, after the footer, or not on the server.
    it('renders the totals row before the footer on the server', async () => {
        const html = await renderToString(
            createSSRApp({
                render: () =>
                    h(
                        DataTable,
                        {
                            'aria-label': 'Jobs on the bench',
                            columns: [...columns, { key: 'hours', label: 'Hours', align: 'right' }],
                            rows,
                            rowKey: (row: unknown) => (row as Job).id,
                            visibleKeys: ['service', 'hours'],
                            sort: null,
                            columnMenu: false,
                        } as never,
                        {
                            'footer-cell:hours': () => '3.5',
                            footer: () => 'Page 1',
                        } as never,
                    ),
            }),
        );
        const foot = /<tfoot[^>]*>([\s\S]*)<\/tfoot>/.exec(html)?.[1] ?? '';
        expect(foot).toMatch(/^<!--\[--><tr[^>]*data-testid="data-table-totals"/);
        expect(/<td[^>]*data-footer-cell="hours"[^>]*>/.exec(foot)?.[0]).toContain('text-right');
        expect(foot.indexOf('3.5')).toBeLessThan(foot.indexOf('Page 1'));
    });

    // Fails if: `virtual: false` writes anything a table without the prop does not.
    it('a table without virtual writes the same server markup', async () => {
        expect(await render({ virtual: false })).toBe(await render({}));
    });

    // Fails if: the server draws every row, or the row count lands on the box.
    it('a windowed table renders its first rows and its row count on the server', async () => {
        const many = Array.from({ length: 20000 }, (_, i) => ({
            id: i + 1,
            service: `Brake bleed ${i + 1}`,
        }));
        const html = await render({ rows: many, virtual: true });
        expect(html.match(/data-testid="data-table-row"/g)).toHaveLength(30);
        expect(html.match(/data-slot="data-table-spacer"/g)).toHaveLength(1);
        expect(html).toMatch(/<table[^>]*aria-rowcount="20001"/);
    });

    // Fails if: a draggable table reads the document while it renders, writes `draggable` on a row
    // of a table that drags nothing, or puts the drag preview inside the table element.
    it('draws draggable rows and the drag preview outside the table, and none without the prop', async () => {
        expect(typeof document).toBe('undefined');
        const render = (more: Record<string, unknown>) =>
            renderToString(
                createSSRApp({
                    render: () =>
                        h(DataTable, {
                            'aria-label': 'Jobs on the bench',
                            columns,
                            rows,
                            rowKey: (row: unknown) => (row as Job).id,
                            sort: null,
                            columnMenu: false,
                            ...more,
                        } as never),
                }),
            );
        const plain = await render({});
        expect(plain).not.toContain('draggable');
        expect(plain).not.toContain('data-table-drag-preview');
        const html = await render({ rowDraggable: true, canDrop: () => true });
        expect(html).toMatch(
            /<tr[^>]*draggable="true"[^>]*data-testid="data-table-row"|<tr[^>]*data-testid="data-table-row"[^>]*draggable="true"/,
        );
        expect(html).toMatch(
            /<\/table><\/div><div data-slot="data-table-drag-preview" aria-hidden="true"/,
        );
        expect(html).not.toContain('data-drop-target');
    });

    // Fails if: a cards table given none of the long list props (`selectionCount`, `backToTop`,
    // `reserveRows`) writes an anchor, a comment or a node it did not write before them, in its
    // toolbar or at the root's foot. The strings are the markup taken from the component as it
    // was before those props.
    it('a cards table without the long list props writes the toolbar and foot it wrote before', async () => {
        const html = await renderToString(
            createSSRApp({
                render: () =>
                    h(
                        DataTable,
                        {
                            'aria-label': 'Jobs on the bench',
                            columns: [{ key: 'service', label: 'Service', sortable: true }],
                            rows,
                            rowKey: (row: unknown) => (row as Job).id,
                            visibleKeys: ['service'],
                            sort: null,
                            columnMenu: false,
                            cardsBelow: 'md',
                        } as never,
                        {
                            toolbar: () => h('button', { type: 'button' }, 'Move to shelf'),
                        } as never,
                    ),
            }),
        );
        expect(html).toContain(
            '<div data-testid="data-table-toolbar" class="flex flex-wrap items-center gap-2">' +
                '<!--[--><!----><!--[--><button type="button">Move to shelf</button><!--]--><!--]-->' +
                '</div>',
        );
        expect(html.endsWith('</tbody><!----><!--]--></table></div><!----></div>')).toBe(true);
    });
});
