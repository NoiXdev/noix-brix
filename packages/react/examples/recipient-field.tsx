import type { Recipient, RecipientSuggestion } from '@noix-dev/brix-core';
import { FormField, RecipientField } from '@noix-dev/brix-react';
import { useState } from 'react';

const contacts: RecipientSuggestion[] = [
    { name: 'Mara Linden', address: 'mara.linden@example.test', avatar: { initials: 'ML' } },
    { name: 'Hannah Voss', address: 'hannah.voss@example.test', avatar: { initials: 'HV' } },
    { name: 'Tomás Oyelaran', address: 't.oyelaran@example.test', avatar: { initials: 'TO' } },
    { name: 'Workshop team', address: 'team@example.test', group: { count: 4 } },
];
function matching(term: string): RecipientSuggestion[] {
    const text = term.trim().toLowerCase();
    return contacts.filter((c) => text && `${c.name} ${c.address}`.toLowerCase().includes(text));
}
const isKnown = (r: Recipient) => contacts.some((c) => c.address === r.address.toLowerCase());

export function Example() {
    const [recipients, setRecipients] = useState<Recipient[]>([contacts[0]!]);
    const [shown, setShown] = useState<RecipientSuggestion[]>([]);
    const [refusal, setRefusal] = useState<string | null>(null);

    return (
        <FormField label="To" error={refusal ?? undefined}>
            {({ attrs }) => (
                <RecipientField
                    {...attrs}
                    value={recipients}
                    onValueChange={setRecipients}
                    suggestions={shown}
                    isKnown={isKnown}
                    placeholder="Add recipients"
                    onSearch={(term) => setShown(matching(term))}
                    onRefusalChange={setRefusal}
                />
            )}
        </FormField>
    );
}
