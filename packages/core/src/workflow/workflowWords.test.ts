import { describe, expect, it } from 'vitest';
import { RULE_BUILDER_LABELS } from '../labels/rule-builder';
import { WORKFLOW_BUILDER_LABELS } from '../labels/workflow-builder';
import { workflowNewStep, workflowProblems, type WorkflowDocument } from './workflow';
import { defineWorkflowCatalogue } from './workflowCatalogue';
import {
    workflowBranchBadge,
    workflowBranchText,
    workflowDurationWords,
    workflowProblemWords,
    workflowRunWords,
    workflowSettingFields,
    workflowStepSummary,
    workflowStepTitle,
} from './workflowWords';

const labels = { ...WORKFLOW_BUILDER_LABELS, ...RULE_BUILDER_LABELS };

const catalogue = defineWorkflowCatalogue({
    triggers: [
        {
            type: 'job.done',
            label: 'A repair job is marked done',
            outputs: [
                {
                    key: 'job',
                    label: 'Repair job',
                    type: 'object',
                    fields: [{ key: 'parts', label: 'Parts on the job', type: 'list' }],
                },
            ],
        },
    ],
    actions: [
        {
            type: 'text.send',
            label: 'Send a text',
            settings: [{ key: 'to', label: 'To', type: 'data', required: true }],
            summary: (s) => (s.message === 'pick-up' ? 'The pick-up message' : ''),
        },
    ],
    events: [{ type: 'part.delivered', label: 'A part is delivered' }],
    fields: [{ key: 'customer.wantsText', label: 'Customer wants a text', type: 'boolean' }],
    workflows: [{ id: 'rework', label: 'Rework a bike' }],
});

const doc: WorkflowDocument = {
    version: 1,
    trigger: { key: 't', kind: 'trigger', type: 'job.done' },
    steps: [
        {
            key: 'parts',
            kind: 'forEach',
            settings: { list: { $data: 'trigger.job.parts' } },
            branches: [{ key: 'body', slot: 'body', steps: [] }],
        },
        {
            key: 'msg',
            kind: 'condition',
            branches: [
                {
                    key: 'b1',
                    slot: 'if',
                    when: {
                        key: 'g',
                        match: 'all',
                        rules: [
                            { key: 'r', field: 'customer.wantsText', operator: 'is', value: true },
                        ],
                    },
                    steps: [
                        {
                            key: 's1',
                            kind: 'action',
                            type: 'text.send',
                            settings: { message: 'pick-up' },
                        },
                    ],
                },
                { key: 'b2', slot: 'else', steps: [] },
            ],
        },
        { key: 'w', kind: 'wait', settings: { for: { amount: 3, unit: 'days' } } },
        { key: 'sub', kind: 'callWorkflow', settings: { workflow: 'rework', wait: true } },
        { key: 'end', kind: 'end', settings: { outcome: 'done' } },
    ],
};

describe('the workflow words', () => {
    it("titles a step by its entry, else by the builder's words for its kind", () => {
        const title = (key: string) =>
            workflowStepTitle(
                doc,
                [doc.trigger!, ...doc.steps].find((s) => s.key === key),
                catalogue,
                labels,
            );
        expect(title('t')).toBe('A repair job is marked done');
        expect(title('parts')).toBe('For each Parts on the job');
        expect(title('msg')).toBe('If / else');
        expect(title('sub')).toBe('Run Rework a bike');
        expect(workflowStepTitle(doc, null, catalogue, labels)).toBe('Choose a trigger');
        expect(
            workflowStepTitle(doc, { key: 'x', kind: 'bench.calibrate' }, catalogue, labels),
        ).toBe('Unknown step: bench.calibrate');
    });

    it("summarises a step by the caller's summary, else by its settings", () => {
        const summary = (key: string) =>
            workflowStepSummary(doc, workflowFindStep(key), catalogue, labels);
        expect(summary('s1')).toBe('The pick-up message');
        expect(summary('msg')).toBe('Branches: 2');
        expect(summary('w')).toBe('Days: 3');
        expect(summary('sub')).toBe('Waits for it');
        expect(summary('end')).toBe('Done');
        expect(workflowDurationWords({ amount: 10, unit: 'minutes' }, labels)).toBe('Minutes: 10');
    });

    it('badges a branch by its slot and reads its rule in words', () => {
        const msg = doc.steps[1]!;
        expect(workflowBranchBadge(msg.branches![0]!, msg, catalogue, labels)).toBe('If');
        expect(workflowBranchBadge(msg.branches![1]!, msg, catalogue, labels)).toBe('Else');
        expect(workflowBranchText(doc, msg.branches![0]!, catalogue, labels)).toBe(
            'Customer wants a text is Yes',
        );
    });

    it('says every problem in words', () => {
        const broken: WorkflowDocument = {
            ...doc,
            steps: [
                ...doc.steps,
                workflowNewStep(doc, 'repeatUntil'),
                { key: 'q', kind: 'switch', branches: [] },
            ],
        };
        broken.steps[5] = { ...broken.steps[5]!, settings: {} };
        const words = workflowProblems(broken, catalogue).map((p) =>
            workflowProblemWords(broken, p, catalogue, labels),
        );
        expect(words).toContain('Fill in To');
        expect(words).toContain('Never runs');
        expect(words).toContain('Set the most times it repeats');
        expect(words).toContain('Switch on … needs a Case');
    });

    it("words a run's status", () => {
        expect(workflowRunWords({ status: 'done', at: '10:42' }, labels)).toBe('Done 10:42');
        expect(workflowRunWords({ status: 'waiting', at: '13 Dec' }, labels)).toBe(
            'Waiting until 13 Dec',
        );
        expect(
            workflowRunWords({ status: 'failed', message: 'the text was not sent' }, labels),
        ).toBe('Failed: the text was not sent');
    });

    it("draws the builder's own settings for its kinds and the entry's for an action", () => {
        const keys = (key: string) =>
            workflowSettingFields(doc, workflowFindStep(key)!, catalogue, labels).map((f) => f.key);
        expect(keys('t')).toEqual(['$type']);
        expect(keys('parts')).toEqual(['list']);
        expect(keys('w')).toEqual(['for']);
        expect(keys('s1')).toEqual(['to']);
        expect(keys('end')).toEqual(['outcome', 'message']);
    });
});

function workflowFindStep(key: string) {
    const all = [
        doc.trigger!,
        ...doc.steps,
        ...doc.steps.flatMap((s) => (s.branches ?? []).flatMap((b) => b.steps)),
    ];
    return all.find((s) => s.key === key);
}
