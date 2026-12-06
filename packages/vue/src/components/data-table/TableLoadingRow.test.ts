import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import TableLoadingRow from './TableLoadingRow.vue';

// A row, so it mounts inside a table to keep the DOM valid.
function inTable(row: unknown, props: { colspan: number; label?: string }) {
    return mount({
        render: () => h('table', [h('tbody', [h(row as never, props)])]),
    });
}

describe('TableLoadingRow', () => {
    it('shows a spinner and the label as a status, across the given columns', () => {
        const wrapper = inTable(TableLoadingRow, { colspan: 4, label: 'Loading rows…' });

        const row = wrapper.get('[data-testid="data-table-loading"]');
        const status = row.get('[role="status"]');
        expect(status.attributes('data-state')).toBe('loading');
        expect(status.text()).toBe('Loading rows…');
        expect(status.find('[aria-hidden="true"]').exists()).toBe(true);
        expect(row.get('td').attributes('colspan')).toBe('4');
    });

    it('says what the contract says when it is given no label', () => {
        const wrapper = mount({
            render: () => h('table', [h('tbody', [h(TableLoadingRow as never, { colspan: 2 })])]),
        });

        expect(wrapper.get('[role="status"]').text()).toBe(DEFAULT_UI_LABELS.tableLoading);
    });
});
