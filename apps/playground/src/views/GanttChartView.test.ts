import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { ColumnMenu } from '@noix-dev/brix-vue';
import FamilyPage from '../components/FamilyPage.vue';
import GanttChartView from './GanttChartView.vue';

enableAutoUnmount(afterEach);

describe('the Gantt chart page', () => {
    it('renders the rebuild, the read-only chart and the empty one', async () => {
        const page = mount(GanttChartView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('gantt-chart');
        const planner = page.get('[data-testid="gantt-chart-planner"]');
        expect(planner.get('[role="tree"]').attributes('aria-label')).toBe('Frame rebuild');
        expect(planner.findAll('[data-slot="gantt-chart-name"]')).toHaveLength(9);
        const read = page.get('[data-testid="gantt-chart-read"]');
        expect(read.find('[data-slot="gantt-chart-toolbar"]').exists()).toBe(false);
        expect(page.text()).toContain('Nothing planned');
    });

    it('keeps a change by keyboard after its answer, with the push said on the page', async () => {
        const page = mount(GanttChartView, { attachTo: document.body });
        await flushPromises();
        const planner = page.get('[data-testid="gantt-chart-planner"]');
        const order = planner.get('[data-slot="gantt-chart-name"][data-task="order"]');
        await order.trigger('keydown', { key: ' ' });
        await order.trigger('keydown', { key: 'ArrowRight' });
        await order.trigger('keydown', { key: ' ' });
        await nextTick();
        await new Promise((resolve) => setTimeout(resolve, 450));
        await flushPromises();
        expect(page.get('[data-testid="gantt-chart-answer"]').text()).toContain(
            'Order the frame: 2026-12-02 to 2026-12-07',
        );
    });

    it('opens a task on Enter', async () => {
        const page = mount(GanttChartView, { attachTo: document.body });
        await flushPromises();
        const planner = page.get('[data-testid="gantt-chart-planner"]');
        await planner.get('[data-slot="gantt-chart-name"][data-task="fit"]').trigger('keydown', {
            key: 'Enter',
        });
        expect(page.get('[data-testid="gantt-chart-opened"]').text()).toBe(
            'Opened: Fit the groupset',
        );
    });

    it('keeps the columns the head chooses', async () => {
        const page = mount(GanttChartView, { attachTo: document.body });
        await flushPromises();
        const planner = page.get('[data-testid="gantt-chart-planner"]');
        const head = () =>
            planner.get('[data-slot="gantt-chart-head"]').element.firstElementChild!.textContent;
        expect(head()).toContain('Start');
        page.findComponent(ColumnMenu).vm.$emit('update:visibleKeys', ['assignee']);
        await nextTick();
        expect(head()).toContain('Assignee');
        expect(head()).not.toContain('Start');
    });
});
