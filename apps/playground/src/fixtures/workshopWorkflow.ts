import {
    defineWorkflowCatalogue,
    type WorkflowDocument,
    type WorkflowRun,
} from '@noix-dev/brix-core';

// The bicycle workshop's pick-up messages: what it does when a repair job is done.

export const workshopCatalogue = defineWorkflowCatalogue({
    triggers: [
        {
            type: 'job.done',
            label: 'A repair job is marked done',
            group: 'Repair jobs',
            outputs: [
                {
                    key: 'job',
                    label: 'Repair job',
                    type: 'object',
                    fields: [
                        { key: 'number', label: 'Job number', type: 'text' },
                        {
                            key: 'partsOrdered',
                            label: 'Parts ordered',
                            type: 'list',
                            item: { key: 'part', label: 'Part', type: 'object' },
                        },
                        { key: 'customer', label: 'Customer', type: 'object' },
                    ],
                },
            ],
        },
        { type: 'job.booked', label: 'A repair job is booked', group: 'Repair jobs' },
    ],
    events: [
        {
            type: 'part.delivered',
            label: 'A part is delivered',
            outputs: [{ key: 'delivery', label: 'Delivery', type: 'object' }],
        },
    ],
    actions: [
        {
            type: 'text.send',
            label: 'Send a text',
            group: 'Customer',
            settings: [
                { key: 'to', label: 'To', type: 'data', accepts: 'object', required: true },
                { key: 'message', label: 'Message', type: 'template', required: true },
            ],
            summary: (settings) =>
                typeof settings.message === 'string' ? `“${settings.message}”` : '',
        },
        { type: 'mail.send', label: 'Send an email', group: 'Customer' },
        { type: 'supplier.remind', label: 'Remind the supplier', group: 'Parts' },
        { type: 'task.add', label: 'Add a task for the bench', group: 'Bench' },
    ],
    kinds: [
        {
            kind: 'qualityCheck',
            label: 'Quality check',
            layout: 'fork',
            branches: [
                { slot: 'pass', label: 'Passes', min: 1, max: 1 },
                { slot: 'rework', label: 'Needs work', min: 1, max: 1 },
                { slot: 'scrap', label: 'Scrap', min: 0, max: 1, last: true },
            ],
        },
    ],
    fields: [
        {
            key: 'customer.wantsText',
            label: 'Wants a text',
            group: 'Customer',
            type: 'boolean',
            phrase: 'Customer wants a text',
        },
        {
            key: 'bill.paid',
            label: 'Paid',
            group: 'Bill',
            type: 'boolean',
            phrase: 'The bill is paid',
        },
        { key: 'job.total', label: 'Total', group: 'Job', type: 'money', currency: 'EUR' },
    ],
    workflows: [{ id: 'rework', label: 'Rework a bike' }],
});

/** The approved page's sample: parts that have to arrive, then a text or an email. */
export function pickUpWorkflow(): WorkflowDocument {
    return JSON.parse(
        JSON.stringify({
            version: 1,
            trigger: { key: 't', kind: 'trigger', type: 'job.done', settings: {} },
            steps: [
                {
                    key: 'parts',
                    kind: 'forEach',
                    settings: { list: { $data: 'trigger.job.partsOrdered' } },
                    branches: [
                        {
                            key: 'parts-body',
                            slot: 'body',
                            steps: [
                                {
                                    key: 'delivery',
                                    kind: 'waitForEvent',
                                    type: 'part.delivered',
                                    settings: { timeout: { amount: 3, unit: 'days' } },
                                    branches: [
                                        {
                                            key: 'late',
                                            slot: 'timeout',
                                            steps: [
                                                {
                                                    key: 'remind',
                                                    kind: 'action',
                                                    type: 'supplier.remind',
                                                    retry: {
                                                        attempts: 3,
                                                        wait: { amount: 10, unit: 'minutes' },
                                                    },
                                                },
                                            ],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
                {
                    key: 'msg',
                    kind: 'condition',
                    branches: [
                        {
                            key: 'b-text',
                            slot: 'if',
                            when: {
                                key: 'g1',
                                match: 'all',
                                rules: [
                                    {
                                        key: 'r1',
                                        field: 'customer.wantsText',
                                        operator: 'is',
                                        value: true,
                                    },
                                ],
                            },
                            steps: [
                                {
                                    key: 's1',
                                    kind: 'action',
                                    type: 'text.send',
                                    settings: {
                                        to: { $data: 'trigger.job.customer' },
                                        message: 'Your bike is ready to collect',
                                    },
                                },
                            ],
                        },
                        {
                            key: 'b-else',
                            slot: 'else',
                            steps: [{ key: 's2', kind: 'action', type: 'mail.send', settings: {} }],
                        },
                    ],
                },
                { key: 'end', kind: 'end', settings: { outcome: 'done' } },
            ],
            canvas: { positions: {} },
            shopNote: 'Written by the front desk',
        }),
    );
}

/** A step left unfinished: a text with no message, and an action whose type is gone. */
export function unfinishedWorkflow(): WorkflowDocument {
    const doc = pickUpWorkflow();
    doc.steps[1]!.branches![0]!.steps[0]!.settings = { to: { $data: 'trigger.job.customer' } };
    doc.steps[1]!.branches![1]!.steps.push({ key: 'old', kind: 'action', type: 'fax.send' });
    return doc;
}

/** A run the workshop's own engine reported. */
export const pickUpRun: WorkflowRun = {
    steps: {
        t: { status: 'done', at: '10:40' },
        parts: { status: 'done', at: '10:41' },
        delivery: { status: 'done', at: '10:41' },
        msg: { status: 'done', at: '10:42' },
        s1: { status: 'running' },
        s2: { status: 'skipped' },
    },
    branches: { msg: 'b-text' },
};
