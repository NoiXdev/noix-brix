import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { pickUpWorkflow } from '../../../playground/src/fixtures/workshopWorkflow';
import { WorkflowBuilderView } from './WorkflowBuilderView';

afterEach(cleanup);

const settle = () =>
    act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 40));
    });

describe('the workflow builder page', () => {
    it('renders its scenes and the family it takes its facts from', async () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<WorkflowBuilderView />);
        await settle();
        const text = container.textContent ?? '';
        for (const title of [
            'In a card',
            'On the canvas',
            'Right to left',
            'Turning a workflow on',
            'Read only, with a run',
            'A newer version',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="workflow-builder"]')).toHaveLength(6);
        expect(container.querySelectorAll('[data-slot="workflow-block"]').length).toBeGreaterThan(
            0,
        );
        expect(
            container.querySelector('[data-testid="workflow-problem-count"]')?.textContent,
        ).toContain('2');
    });

    it('gives the object back exactly as it was loaded, until a change', async () => {
        const { container } = render(<WorkflowBuilderView />);
        await settle();
        const last = () => container.querySelector('[data-testid="workflow-last-change"]')!;
        const saved = () =>
            JSON.parse(container.querySelector('[data-testid="workflow-saved"]')!.textContent!);
        expect(last().textContent).toBe('Nothing changed yet');
        expect(saved()).toEqual(pickUpWorkflow());
        const row = container.querySelector<HTMLElement>(
            '[data-slot="workflow-row"][data-key="end"]',
        )!;
        act(() => row.click());
        act(() =>
            container
                .querySelector<HTMLElement>('[data-slot="workflow-panel"] label [role="switch"]')!
                .click(),
        );
        expect(last().textContent).toBe('Last change: toggle');
        expect(saved().shopNote).toBe('Written by the front desk');
    });
});
