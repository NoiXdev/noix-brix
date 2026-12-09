import { useState } from 'react';
import { Card, FormField, Input, Stepper } from '@noix-dev/brix-react';
import type { StepperStep } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const intake: StepperStep[] = [
    { label: 'Customer', description: 'Mara Linden', state: 'done' },
    { label: 'Bike', description: 'Gravel 700c, size 54', state: 'done' },
    { label: 'Parts', description: 'One part has no price.', state: 'error' },
    {
        label: 'Quote',
        description: 'Labour and parts, with the price you will hold.',
        state: 'current',
    },
    { label: 'Confirm', description: 'Send it to the customer.', state: 'upcoming' },
];

const row: StepperStep[] = [
    { label: 'Customer', state: 'done' },
    { label: 'Bike', state: 'done' },
    { label: 'Parts', description: 'One part has no price.', state: 'error' },
    { label: 'Quote', state: 'current' },
    { label: 'Confirm', state: 'upcoming' },
];

const finished: StepperStep[] = intake.map((step) => ({ ...step, state: 'done' }));

const failing: StepperStep[] = [
    { label: 'Customer', state: 'done' },
    { label: 'Bike', state: 'done' },
    { label: 'Parts', description: 'One part has no price.', state: 'error' },
    { label: 'Quote', state: 'upcoming' },
    { label: 'Confirm', state: 'upcoming' },
];

export function StepperView() {
    const [chosen, setChosen] = useState(3);
    const [notes, setNotes] = useState('Labour 1.5 h, one chain, two tubes.');
    const [selected, setSelected] = useState('none yet');

    const select = (index: number, step: StepperStep) => {
        setChosen(index);
        setSelected(`${index}: ${step.label}`);
    };

    return (
        <FamilyPage
            family="stepper"
            crumb="Structure & overlays · Stepper"
            title="Stepper"
            lead="An ordered list of steps and where you are in it. It is display only: the caller owns
              the forms and decides what is done. Four states, each with a mark of its own, so
              none depends on colour: a tick, a number in a ring, a number, and an exclamation
              mark with the reason in words."
            variants={
                <>
                    <DemoBlock
                        title="Vertical, on a card"
                        note="The default. The connector is the primary colour below a done step and the
                      border colour elsewhere. Only the error step prints its word."
                    >
                        <Card className="max-w-sm p-4">
                            <Stepper steps={intake} />
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Horizontal, on a card"
                        note="The same marks in a row with the label under each. A description is
                      optional here and wraps under the label."
                    >
                        <Card className="p-4">
                            <Stepper steps={row} layout="horizontal" />
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Compact"
                        note="For a narrow screen: the count, the name of the step the position falls on
                      and a 4px bar."
                    >
                        <div className="max-w-[300px]">
                            <Stepper steps={intake} layout="compact" />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="No callback: nothing takes focus"
                        note="Without onStepSelect every label is plain text. Tab passes through the stepper."
                    >
                        <Card className="max-w-sm p-4">
                            <Stepper steps={intake} />
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="With a callback: done and error steps are buttons"
                        note="The current and the upcoming step never are. The last choice is recorded
                      below."
                    >
                        <Card className="max-w-sm p-4">
                            <Stepper steps={intake} onStepSelect={select} />
                            <p
                                className="text-muted-foreground mt-3 text-xs"
                                data-testid="stepper-chosen"
                            >
                                Chosen: {selected}
                            </p>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Every step done"
                        note="The compact form reads Step 5 of 5 with a full bar."
                    >
                        <div className="grid max-w-sm gap-4">
                            <Card className="p-4">
                                <Stepper steps={finished} />
                            </Card>
                            <div className="max-w-[300px]">
                                <Stepper steps={finished} layout="compact" />
                            </div>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Compact, error"
                        note="The bar takes the destructive colour and the line below says why."
                    >
                        <div className="max-w-[300px]">
                            <Stepper steps={failing} layout="compact" />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Compact by width"
                        note="With compactBelow of 360 the same list is vertical in the wide frame and
                      compact in the 300px one."
                    >
                        <div className="grid gap-4">
                            <Card className="p-4">
                                <Stepper steps={intake} compactBelow={360} />
                            </Card>
                            <Card className="w-[300px] p-4">
                                <Stepper steps={intake} compactBelow={360} />
                            </Card>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a form panel"
                    note="Choosing a done or error step changes the panel's title. The stepper does
                      not move on by itself: the caller does, and moves focus to the new title."
                >
                    <div className="grid max-w-2xl gap-6 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
                        <Stepper steps={intake} onStepSelect={select} />
                        <Card className="p-4">
                            <h3 className="text-lg font-semibold" data-testid="stepper-title">
                                {intake[chosen]!.label}
                            </h3>
                            <form
                                className="mt-3 grid gap-3"
                                onSubmit={(event) => event.preventDefault()}
                            >
                                <FormField label="Notes">
                                    {({ id }) => (
                                        <Input
                                            id={id}
                                            value={notes}
                                            onChange={(event) => setNotes(event.target.value)}
                                        />
                                    )}
                                </FormField>
                            </form>
                        </Card>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { Stepper, type StepperStep } from '@noix-dev/brix-react';

const steps: StepperStep[] = [
  { label: 'Customer', description: 'Mara Linden', state: 'done' },
  { label: 'Parts', description: 'One part has no price.', state: 'error' },
  { label: 'Quote', state: 'current' },
  { label: 'Confirm', state: 'upcoming' },
];

<Stepper steps={steps} onStepSelect={(index, step) => open(step)} />

\`state\` is yours to set: done, current, upcoming or error. The first current step is marked
\`aria-current="step"\`. With \`onStepSelect\` the label of a done or error step is a button;
without it nothing in the stepper takes focus. \`layout\` is vertical (default), horizontal or
compact, and \`compactBelow\` draws the compact form under a width in pixels. The stepper
announces nothing when the current step changes: move focus to the new step's heading.

It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
