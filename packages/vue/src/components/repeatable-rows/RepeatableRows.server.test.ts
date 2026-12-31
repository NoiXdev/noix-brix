// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { RepeatableRowsField } from './index';
import RepeatableRows from './RepeatableRows.vue';

// The `errors` snapshot runs in `setup`, so it runs on a server too, where there is no `document`
// to read. A render with server messages and a details line must neither throw nor warn.

interface Line {
    name: string;
    qty: string;
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('RepeatableRows on a server', () => {
    it('draws server messages and a details line without a document', async () => {
        expect(typeof document).toBe('undefined');
        const warn = vi.spyOn(console, 'warn');
        const error = vi.spyOn(console, 'error');
        const field = (api: { field: (key: string) => RepeatableRowsField }, key: string) =>
            h('input', { ...api.field(key) });
        const html = await renderToString(
            createSSRApp(() =>
                h(
                    RepeatableRows<Line>,
                    {
                        modelValue: [
                            { name: 'Brake pads', qty: '2' },
                            { name: 'Chain', qty: '1' },
                        ],
                        columns: [
                            { key: 'name', label: 'Part' },
                            { key: 'qty', label: 'Quantity' },
                        ],
                        create: () => ({ name: '', qty: '' }),
                        rowKey: (row: Line) => row.name,
                        errors: {
                            Chain: { fields: { qty: 'Only 2 in stock.', note: 'Too long.' } },
                        },
                    },
                    {
                        row: (api: { field: (key: string) => RepeatableRowsField }) => [
                            field(api, 'name'),
                            field(api, 'qty'),
                        ],
                        details: (api: { field: (key: string) => RepeatableRowsField }) => [
                            field(api, 'note'),
                        ],
                    },
                ),
            ),
        );
        expect(html).toContain('Only 2 in stock.');
        expect(html).toContain('Too long.');
        expect(html).toContain('data-slot="repeatable-rows-details"');
        expect(warn).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
    });

    it('draws the move buttons without a document', async () => {
        expect(typeof document).toBe('undefined');
        const warn = vi.spyOn(console, 'warn');
        const error = vi.spyOn(console, 'error');
        const html = await renderToString(
            createSSRApp(() =>
                h(
                    RepeatableRows<Line>,
                    {
                        modelValue: [
                            { name: 'Brake pads', qty: '2' },
                            { name: 'Chain', qty: '1' },
                        ],
                        columns: [
                            { key: 'name', label: 'Part' },
                            { key: 'qty', label: 'Quantity' },
                        ],
                        create: () => ({ name: '', qty: '' }),
                        moveButtons: true,
                    },
                    {
                        row: (api: { field: (key: string) => RepeatableRowsField }) => [
                            h('input', { ...api.field('name') }),
                            h('input', { ...api.field('qty') }),
                        ],
                    },
                ),
            ),
        );
        expect(html.match(/data-slot="repeatable-rows-move"/g)).toHaveLength(2);
        expect(warn).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
    });

    it('opens on a text it cannot read without a document', async () => {
        const warn = vi.spyOn(console, 'warn');
        const html = await renderToString(
            createSSRApp(() =>
                h(RepeatableRows<Line>, {
                    modelValue: [],
                    columns: [{ key: 'name', label: 'Part' }],
                    create: () => ({ name: '', qty: '' }),
                    parse: () => ({ error: 'Line 1 cannot be read.' }),
                    format: () => '',
                    defaultText: 'Bell!',
                }),
            ),
        );
        expect(html).toContain('Bell!');
        expect(html).toContain('Line 1 cannot be read.');
        expect(warn).not.toHaveBeenCalled();
    });

    it('draws a stacked, labelled field without a document', async () => {
        const warn = vi.spyOn(console, 'warn');
        const html = await renderToString(
            createSSRApp(() =>
                h(RepeatableRows<Line>, {
                    modelValue: [{ name: 'Bell', qty: '1' }],
                    columns: [{ key: 'name', label: 'Part' }],
                    create: () => ({ name: '', qty: '' }),
                    label: 'Parts',
                    showLabel: true,
                    stackBelow: 'sm',
                }),
            ),
        );
        expect(html).toContain('Row 1 of 1');
        expect(html).toContain('@container/repeatable-rows');
        expect(warn).not.toHaveBeenCalled();
    });
});
