import { useState } from 'react';
import { ChoiceCards, RadioGroup, type RadioOption } from '@noix-dev/brix-react';

const contactOptions: RadioOption[] = [
    { value: 'sms', label: 'Text message' },
    { value: 'phone', label: 'Phone call' },
    {
        value: 'email',
        label: 'Email',
        disabled: true,
        reason: 'No email address on file for this customer.',
    },
];
const kindOptions: RadioOption[] = [
    { value: 'repair', label: 'Repair', badge: 'Most common' },
    { value: 'service', label: 'Service' },
    { value: 'build', label: 'Custom build' },
];

export function Example() {
    const [contact, setContact] = useState('sms');

    return (
        <>
            <RadioGroup
                value={contact}
                onValueChange={setContact}
                groupLabel="How should we tell the customer?"
                options={contactOptions}
            />
            <ChoiceCards
                defaultValue="repair"
                groupLabel="What kind of job is this?"
                options={kindOptions}
            />
        </>
    );
}
