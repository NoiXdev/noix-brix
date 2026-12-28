import { useState } from 'react';
import { ChoiceCards, Radio, RadioGroup, SortableList } from '@noix-dev/brix-react';

const contactOptions = [
    { value: 'sms', label: 'Text message' },
    { value: 'email', label: 'Email', disabled: true, reason: 'No email address on file.' },
];
const kindOptions = [
    { value: 'repair', label: 'Repair', badge: 'Most common' },
    { value: 'service', label: 'Service' },
];

export function Example() {
    const [contact, setContact] = useState('sms');
    const [views, setViews] = useState([
        { id: 'bench', label: 'Bench overview' },
        { id: 'parts', label: 'Waiting for parts' },
    ]);
    return (
        <>
            <RadioGroup
                value={contact}
                onValueChange={setContact}
                groupLabel="How should we tell the customer?"
                options={contactOptions}
            />
            <ChoiceCards groupLabel="What kind of job is this?" options={kindOptions} />
            <RadioGroup defaultValue="bench" groupLabel="Start view">
                <SortableList
                    items={views}
                    label="Saved views"
                    onReorder={setViews}
                    renderItem={(item) => <Radio value={item.id} label={item.label} />}
                />
            </RadioGroup>
        </>
    );
}
