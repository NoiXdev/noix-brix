import {
    ruleWords,
    RULE_BUILDER_LABELS,
    type RuleField,
    type RuleGroup,
} from '@noix-dev/brix-core';
import { RuleBuilder } from '@noix-dev/brix-react/rule-builder';
import { useState } from 'react';

// Which repair jobs get a text when they are done.
const fields: RuleField[] = [
    { key: 'customer.wantsText', label: 'Wants a text', group: 'Customer', type: 'boolean' },
    { key: 'bill.paid', label: 'Paid', group: 'Bill', type: 'boolean' },
    { key: 'job.total', label: 'Total', group: 'Job', type: 'money', currency: 'EUR' },
    { key: 'job.readySince', label: 'Ready since', group: 'Job', type: 'date' },
];

export function Example() {
    const [rules, setRules] = useState<RuleGroup>({
        key: 'g1',
        match: 'all',
        rules: [
            { key: 'r1', field: 'customer.wantsText', operator: 'is', value: true },
            { key: 'r2', field: 'bill.paid', operator: 'is', value: true },
        ],
    });
    return (
        <>
            <RuleBuilder
                value={rules}
                onValueChange={setRules}
                fields={fields}
                label="Send a text when"
            />
            <p>{ruleWords(rules, fields, RULE_BUILDER_LABELS)}</p>
        </>
    );
}
