import { useState } from 'react';
import { Stepper, type StepperStep } from '@noix-dev/brix-react';

const steps: StepperStep[] = [
    { label: 'Customer', description: 'Mara Linden', state: 'done' },
    { label: 'Bike', description: 'Gravel 700c, size 54', state: 'done' },
    { label: 'Parts', description: 'One part has no price.', state: 'error' },
    { label: 'Quote', state: 'current' },
    { label: 'Confirm', state: 'upcoming' },
];

export function Example() {
    const [chosen, setChosen] = useState('none');
    return (
        <>
            <Stepper steps={steps} onStepSelect={(_index, step) => setChosen(step.label)} />
            <p>Chosen: {chosen}</p>
        </>
    );
}
