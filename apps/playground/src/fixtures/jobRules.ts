import type { RuleField, RuleGroup } from '@noix-dev/brix-core';

/**
 * The fields a repair job's rules can test: the job, its customer and its bill, as stage 24's
 * approved page names them. Shared by the Vue and the React rule builder pages.
 */
export const jobFields: RuleField[] = [
    {
        key: 'customer.wantsText',
        label: 'Wants a text',
        group: 'Customer',
        type: 'boolean',
        phrase: 'Customer wants a text',
    },
    {
        key: 'customer.tags',
        label: 'Tags',
        group: 'Customer',
        type: 'set',
        options: [
            { value: 'club', label: 'club' },
            { value: 'regular', label: 'regular' },
            { value: 'trade', label: 'trade' },
        ],
    },
    { key: 'bill.paid', label: 'Paid', group: 'Bill', type: 'boolean', phrase: 'The bill is paid' },
    { key: 'job.total', label: 'Total', group: 'Job', type: 'money', currency: 'EUR' },
    { key: 'job.hours', label: 'Hours on the bench', group: 'Job', type: 'number' },
    { key: 'job.readySince', label: 'Ready since', group: 'Job', type: 'date' },
    { key: 'job.note', label: 'Note', group: 'Job', type: 'text' },
    {
        key: 'job.bench',
        label: 'Bench',
        group: 'Job',
        type: 'choice',
        options: [
            { value: 'bench-1', label: 'Bench 1' },
            { value: 'bench-2', label: 'Bench 2' },
            { value: 'wheel-truing', label: 'Wheel truing stand' },
        ],
    },
];

/**
 * "If the customer wants a text and the bill is paid", and a nested "any of" group whose last
 * rule has no value yet: the approved page's first scene.
 */
export function pickUpRules(): RuleGroup {
    return {
        key: 'g1',
        match: 'all',
        rules: [
            { key: 'r1', field: 'customer.wantsText', operator: 'is', value: true },
            { key: 'r2', field: 'bill.paid', operator: 'is', value: true },
            {
                key: 'g2',
                match: 'any',
                rules: [
                    { key: 'r3', field: 'job.total', operator: 'isMoreThan', value: 12000 },
                    {
                        key: 'r4',
                        field: 'customer.tags',
                        operator: 'hasAnyOf',
                        value: ['club', 'regular'],
                    },
                    { key: 'r5', field: 'job.readySince', operator: 'isBefore' },
                ],
            },
        ],
    };
}

/** The narrow scene's two rules, as the side panel on a narrow screen draws them. */
export function narrowRules(): RuleGroup {
    return {
        key: 'g1',
        match: 'all',
        rules: [
            { key: 'r1', field: 'customer.wantsText', operator: 'is', value: true },
            { key: 'r2', field: 'bill.paid', operator: 'is', value: true },
        ],
    };
}

/** A rule whose field the fields no longer hold, and one with an operator the table does not know. */
export function keptRules(): RuleGroup {
    return {
        key: 'g1',
        match: 'any',
        rules: [
            { key: 'r1', field: 'frame.size', operator: 'is', value: 54 },
            { key: 'r2', field: 'job.note', operator: 'startsWith', value: 'brake' },
        ],
    };
}
