import { useState } from 'react';
import {
    Card,
    CardContent,
    ChoiceCards,
    FormField,
    Radio,
    RadioGroup,
    SortableList,
    type RadioOption,
    type SortableItem,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

interface BenchView extends SortableItem {
    jobs: number;
}
const BENCH_VIEWS: BenchView[] = [
    { id: 'bench', label: 'Bench overview', jobs: 14 },
    { id: 'parts', label: 'Waiting for parts', jobs: 5 },
    { id: 'ready', label: 'Ready for pickup', jobs: 3 },
    { id: 'today', label: 'Due today', jobs: 6 },
];

const contactOptions: RadioOption[] = [
    {
        value: 'sms',
        label: 'Text message',
        description: 'Sent as soon as the job is marked ready.',
    },
    {
        value: 'phone',
        label: 'Phone call',
        description: "Shows up on the front desk's call list.",
    },
    {
        value: 'email',
        label: 'Email',
        description: 'A written note with the quote attached.',
        disabled: true,
        reason: 'No email address on file for this customer.',
    },
];
const priorityOptions: RadioOption[] = [
    { value: 'low', label: 'Low' },
    { value: 'normal', label: 'Normal' },
    { value: 'urgent', label: 'Urgent' },
];
const payerOptions: RadioOption[] = [
    { value: 'customer', label: 'Customer' },
    { value: 'warranty', label: 'Warranty' },
    { value: 'workshop', label: 'Workshop' },
];
const kindOptions: RadioOption[] = [
    {
        value: 'repair',
        label: 'Repair',
        badge: 'Most common',
        description: 'Something is broken. You quote after a look at the bike.',
    },
    {
        value: 'service',
        label: 'Service',
        description: 'A fixed list of checks at a fixed price.',
    },
    {
        value: 'build',
        label: 'Custom build',
        description: 'A bike from a frame and a parts list.',
        disabled: true,
        reason: 'Not available: no frames in stock.',
    },
];

function Glyph({ option }: { option: RadioOption }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {option.value === 'repair' ? (
                <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />
            ) : option.value === 'service' ? (
                <>
                    <path d="M20 11a8 8 0 1 0-2.3 5.7" />
                    <path d="M20 4v7h-7" />
                </>
            ) : (
                <>
                    <path d="M21 8 12 3 3 8v8l9 5 9-5z" />
                    <path d="M3 8l9 5 9-5M12 13v8" />
                </>
            )}
        </svg>
    );
}

export function RadioGroupView() {
    const [contact, setContact] = useState('sms');
    const [priority, setPriority] = useState('normal');
    const [payer, setPayer] = useState('');
    const [kind, setKind] = useState('repair');
    const [nothing, setNothing] = useState('');
    const [nothingCards, setNothingCards] = useState('');
    const [benchViews, setBenchViews] = useState(BENCH_VIEWS);
    const [startView, setStartView] = useState('bench');

    return (
        <FamilyPage
            family="radio-group"
            crumb="Controls · Radio group"
            title="Radio group"
            lead="One of a few options, each with room for a sentence. A radio group is a list of
              filled circles, and choice cards are the same control as larger targets with a title,
              a description and an optional glyph. Tab lands on the chosen option once, the arrow
              keys move and choose and wrap, Home and End jump, and a disabled option says why."
            variants={
                <>
                    <DemoBlock
                        title="Vertical with descriptions"
                        note="The chosen circle is filled with `--primary` as the checkbox beside it is. The
                      disabled option fades its circle and label; its reason is read with it and
                      stays at full strength."
                    >
                        <Card className="max-w-md">
                            <CardContent>
                                <FormField label="How should we tell the customer?">
                                    {({ id, describedBy }) => (
                                        <RadioGroup
                                            id={id}
                                            value={contact}
                                            onValueChange={setContact}
                                            options={contactOptions}
                                            groupLabel="How should we tell the customer?"
                                            aria-describedby={describedBy}
                                        />
                                    )}
                                </FormField>
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Horizontal with a hint"
                        note="A row that wraps. The field's note is wired to the group as its description."
                    >
                        <div className="max-w-md">
                            <FormField
                                label="Priority"
                                note="Urgent jobs go to the top of the bench list."
                            >
                                {({ id, describedBy }) => (
                                    <RadioGroup
                                        id={id}
                                        value={priority}
                                        onValueChange={setPriority}
                                        orientation="horizontal"
                                        options={priorityOptions}
                                        groupLabel="Priority"
                                        aria-describedby={describedBy}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Choice cards"
                        note="The whole card is the hit area. A chosen card has a 2px `--primary` edge and the
                      filled radio, with no wash behind its text. The last card is disabled and says
                      why."
                    >
                        <ChoiceCards
                            value={kind}
                            onValueChange={setKind}
                            options={kindOptions}
                            groupLabel="What kind of job is this?"
                            icon={(option) => <Glyph option={option} />}
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Across the rows of a list"
                        note="Without `options` the group draws free content, and a `Radio` sits in each row of
                      a sortable list of saved bench views, beside the row's drag handle and move
                      buttons. The radios are still one tab stop; the arrows walk them in the order
                      the rows are drawn, so a sorted list is walked as sorted."
                    >
                        <Card className="max-w-md">
                            <CardContent>
                                <RadioGroup
                                    value={startView}
                                    onValueChange={setStartView}
                                    groupLabel="Start view"
                                >
                                    <SortableList
                                        items={benchViews}
                                        label="Saved bench views"
                                        moveButtons
                                        onReorder={setBenchViews}
                                        renderItem={(item) => (
                                            <>
                                                <Radio
                                                    value={item.id}
                                                    aria-label={`Open ${item.label} at start`}
                                                />
                                                <span className="min-w-0 flex-1 truncate">
                                                    {item.label}
                                                </span>
                                                <span className="text-muted-foreground text-xs">
                                                    {item.jobs} jobs
                                                </span>
                                            </>
                                        )}
                                    />
                                </RadioGroup>
                            </CardContent>
                        </Card>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Nothing chosen"
                    note="A group with no value: no circle is filled and the first enabled option is the tab
                      stop."
                >
                    <div className="grid max-w-md gap-4">
                        <RadioGroup
                            value={nothing}
                            onValueChange={setNothing}
                            options={priorityOptions}
                            groupLabel="Priority, nothing chosen"
                        />
                        <ChoiceCards
                            value={nothingCards}
                            onValueChange={setNothingCards}
                            options={priorityOptions}
                            groupLabel="Priority cards, nothing chosen"
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Required and invalid"
                    note="Nothing is chosen, so the field shows its error and the group is invalid: every
                      circle takes the destructive edge at full strength. Choose one and the error
                      goes."
                >
                    <div className="max-w-md">
                        <FormField
                            label="Who pays?"
                            error={payer ? undefined : 'Choose who pays for this job.'}
                        >
                            {({ id, describedBy }) => (
                                <RadioGroup
                                    id={id}
                                    value={payer}
                                    onValueChange={setPayer}
                                    orientation="horizontal"
                                    required
                                    options={payerOptions}
                                    groupLabel="Who pays?"
                                    aria-invalid={payer ? undefined : true}
                                    aria-describedby={describedBy}
                                />
                            )}
                        </FormField>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<RadioGroup
    value={contact}
    onValueChange={setContact}
    options={[{ value: 'sms', label: 'Text message' }]}
    groupLabel="How should we tell the customer?"
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
