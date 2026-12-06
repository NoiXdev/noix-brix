import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import TableProgressRow from './TableProgressRow.vue';

// A row, so it mounts inside a table's header to keep the DOM valid.
function inHead(props: { colspan: number; label: string }) {
    return mount({
        render: () => h('table', [h('thead', [h(TableProgressRow as never, props)])]),
    });
}

describe('TableProgressRow', () => {
    it('shows a labelled progress bar across the given columns', () => {
        const wrapper = inHead({ colspan: 3, label: 'Loading' });

        const bar = wrapper.get('[data-testid="data-table-progress"]');
        expect(bar.attributes('role')).toBe('progressbar');
        expect(bar.attributes('aria-label')).toBe('Loading');
        expect(bar.element.closest('td')?.getAttribute('colspan')).toBe('3');
    });
});
