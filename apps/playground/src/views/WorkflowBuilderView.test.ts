import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import { pickUpWorkflow } from '../fixtures/workshopWorkflow';
import WorkflowBuilderView from './WorkflowBuilderView.vue';

enableAutoUnmount(afterEach);

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 40));

describe('the workflow builder page', () => {
    it('renders its scenes and the family it takes its facts from', async () => {
        const page = mount(WorkflowBuilderView, { attachTo: document.body });
        await flushPromises();
        await settle();
        expect(page.findComponent(FamilyPage).props('family')).toBe('workflow-builder');
        const text = page.text();
        for (const title of [
            'In a card',
            'On the canvas',
            'Right to left',
            'Turning a workflow on',
            'Read only, with a run',
            'A newer version',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="workflow-builder"]')).toHaveLength(6);
        expect(page.findAll('[data-slot="workflow-block"]').length).toBeGreaterThan(0);
        expect(page.get('[data-testid="workflow-problem-count"]').text()).toContain('2');
    });

    it('gives the object back exactly as it was loaded, until a change', async () => {
        const page = mount(WorkflowBuilderView, { attachTo: document.body });
        await flushPromises();
        await settle();
        expect(page.get('[data-testid="workflow-last-change"]').text()).toBe('Nothing changed yet');
        expect(JSON.parse(page.get('[data-testid="workflow-saved"]').text())).toEqual(
            pickUpWorkflow(),
        );
        const row = page.get('[data-slot="workflow-row"][data-key="end"]');
        await row.trigger('click');
        await page.get('[data-testid="workflow-panel-off"]').trigger('click');
        expect(page.get('[data-testid="workflow-last-change"]').text()).toBe('Last change: toggle');
        const saved = JSON.parse(page.get('[data-testid="workflow-saved"]').text());
        expect(saved.shopNote).toBe('Written by the front desk');
    });
});
