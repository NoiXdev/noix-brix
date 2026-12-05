import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import TableLoadingRow from './TableLoadingRow.vue';
import TableProgressRow from './TableProgressRow.vue';

// Both are rows, so they mount inside a table to keep the DOM valid.
function inTable(row: unknown, props: { colspan: number; label?: string }, inHead = false) {
    return mount({
        render: () => h('table', [h(inHead ? 'thead' : 'tbody', [h(row as never, props)])]),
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

describe('TableProgressRow', () => {
    it('shows a labelled progress bar across the given columns', () => {
        const wrapper = inTable(TableProgressRow, { colspan: 3, label: 'Loading' }, true);

        const bar = wrapper.get('[data-testid="data-table-progress"]');
        expect(bar.attributes('role')).toBe('progressbar');
        expect(bar.attributes('aria-label')).toBe('Loading');
        expect(bar.element.closest('td')?.getAttribute('colspan')).toBe('3');
    });
});
