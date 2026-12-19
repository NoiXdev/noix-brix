import { useState } from 'react';
import {
    Button,
    Card,
    CardContent,
    Checkbox,
    FormField,
    PopoverPanel,
    SortableGroup,
    SortableList,
    type SortableItem,
    type SortableMove,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const STEPS: SortableItem[] = [
    { id: 'frame', label: 'Inspect frame' },
    { id: 'wheels', label: 'True wheels' },
    { id: 'lube', label: 'Lube chain' },
    { id: 'brakes', label: 'Adjust brakes' },
    { id: 'ride', label: 'Test ride' },
];

const COLUMNS: SortableItem[] = [
    { id: 'job', label: 'Job', fixed: true },
    { id: 'customer', label: 'Customer' },
    { id: 'status', label: 'Status' },
    { id: 'bike', label: 'Bike' },
    { id: 'due', label: 'Due' },
    { id: 'mechanic', label: 'Mechanic' },
];

const CARD_STEPS: SortableItem[] = [
    { id: 'quote', label: 'Send the quote' },
    { id: 'parts', label: 'Order the parts' },
    { id: 'repair', label: 'Repair' },
    { id: 'call', label: 'Call the customer' },
];

/** Moves an item between the lists of a record, as a group's `onMove` asks. */
function moveIn(lists: Record<string, SortableItem[]>, { item, from, to, toIndex }: SortableMove) {
    const next = { ...lists, [from]: lists[from]!.filter((each) => each.id !== item.id) };
    const into = next[to]!;
    return { ...next, [to]: [...into.slice(0, toIndex), item, ...into.slice(toIndex)] };
}

const BENCH_NAMES: Record<string, string> = {
    'bench-1': 'Bench 1 · Mara',
    'bench-2': 'Bench 2 · Tomás',
};
const BENCHES: Record<string, SortableItem[]> = {
    'bench-1': [
        { id: '1040', label: '#1040 Gear tune' },
        { id: '1042', label: '#1042 Brake bleed' },
        { id: '1051', label: '#1051 Wheel build' },
    ],
    'bench-2': [
        { id: '1044', label: '#1044 Headset service' },
        { id: '1046', label: '#1046 Wheel true' },
    ],
};

const SECTIONS: SortableItem[] = [
    { id: 'intake', label: 'Intake' },
    { id: 'drivetrain', label: 'Drivetrain' },
    { id: 'brakes', label: 'Brakes' },
    { id: 'handover', label: 'Before handover', fixed: true },
];
const SECTION_STEPS: Record<string, SortableItem[]> = {
    intake: [
        { id: 'photos', label: 'Take photos' },
        { id: 'frame-check', label: 'Inspect frame' },
    ],
    drivetrain: [
        { id: 'chain', label: 'Lube chain' },
        { id: 'gears', label: 'Index gears' },
    ],
    brakes: [],
    handover: [
        { id: 'clean', label: 'Clean the bike' },
        { id: 'test-ride', label: 'Test ride', fixed: true },
    ],
};

export function SortableListView() {
    const [benches, setBenches] = useState(BENCHES);
    const [sections, setSections] = useState(SECTIONS);
    const [sectionSteps, setSectionSteps] = useState(SECTION_STEPS);
    // Bench 2 has no truing stand, so a wheel build is refused there with the reason.
    const moveJob = (move: SortableMove): string | void => {
        if (move.item.id === '1051' && move.to === 'bench-2') return 'Bench 2 has no truing stand.';
        setBenches((lists) => moveIn(lists, move));
    };
    const [steps, setSteps] = useState(STEPS);
    const [keyboardOnly, setKeyboardOnly] = useState(STEPS);
    const [columnOrder, setColumnOrder] = useState(COLUMNS.map((column) => column.id));
    const [visible, setVisible] = useState<Record<string, boolean>>({
        job: true,
        customer: true,
        status: false,
        bike: true,
        due: true,
        mechanic: true,
    });
    const [menuOpen, setMenuOpen] = useState(false);
    const [cardSteps, setCardSteps] = useState(CARD_STEPS);
    // A hidden column keeps its place: the list only says so in the handle's name.
    const columns = columnOrder.map((id) => {
        const column = COLUMNS.find((entry) => entry.id === id)!;
        return visible[id] ? column : { ...column, note: 'hidden' };
    });

    return (
        <FamilyPage
            family="sortable-list"
            crumb="Data · Sortable list"
            title="Sortable list"
            lead="A list a person puts in order. Each row has a handle: Space or Enter picks the item up,
              the arrow keys move it, Space or Enter drops it and Escape puts it back. Optional move
              buttons do the same one place at a time. The order is the caller's: items in, the new
              order out. A pointer drags a row by its handle the same way: a drop line shows where it
              lands, and Escape puts it back."
            variants={
                <>
                    <DemoBlock
                        title="Repair checklist"
                        note="On a card, rows are divided by a `--border` rule. A picked-up row takes a 2px
                      `--primary` edge and a shadow and no wash, and the hint bar shows under the
                      list while it is carried. The move buttons are disabled at the ends."
                    >
                        <Card className="max-w-md">
                            <CardContent>
                                <SortableList
                                    items={steps}
                                    label="Repair checklist"
                                    moveButtons
                                    onReorder={setSteps}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="By the handle only"
                        note="Without `moveButtons` the handle is the one control of a row. Tab to a handle,
                      press Space, move with the arrows, Home or End, and press Space again. Or drag
                      the handle: the row stays as a ghost at 40%, a copy follows the pointer, and a
                      2px `--primary` line marks where it lands."
                    >
                        <Card className="max-w-md">
                            <CardContent>
                                <SortableList
                                    items={keyboardOnly}
                                    label="Repair checklist, by the handle"
                                    onReorder={setKeyboardOnly}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Connected lists"
                        note="Two benches in one `SortableGroup`: a job moves between them by its handle or
                      by the keys. ArrowLeft and ArrowRight go to the other bench, and ArrowUp or
                      ArrowDown crosses at a bench's end. Every drop asks `onMove`; moving #1051 Wheel
                      build to Bench 2 is refused, and the reason is drawn under that bench."
                    >
                        <SortableGroup label="Workshop benches" onMove={moveJob}>
                            <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
                                {Object.entries(BENCH_NAMES).map(([id, name]) => (
                                    <Card key={id}>
                                        <CardContent>
                                            <SortableList
                                                listId={id}
                                                label={name}
                                                items={benches[id]!}
                                            />
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </SortableGroup>
                    </DemoBlock>

                    <DemoBlock
                        title="Sections"
                        note="An outer list of sections, each with its steps in a nested list through
                      `renderList`. The steps join one group, so a step moves into another section,
                      an empty one included; Before handover is fixed, its Test ride stays last, and
                      `accepts` keeps other sections' steps out of it."
                    >
                        <Card className="max-w-md">
                            <CardContent>
                                <SortableGroup
                                    label="Service steps"
                                    accepts={(_item, to) => to !== 'handover'}
                                    onMove={(move) =>
                                        setSectionSteps((lists) => moveIn(lists, move))
                                    }
                                >
                                    <SortableList
                                        items={sections}
                                        label="Service sections"
                                        onReorder={setSections}
                                        renderList={(item) => (
                                            <SortableList
                                                listId={item.id}
                                                label={`${item.label} steps`}
                                                items={sectionSteps[item.id] ?? []}
                                                emptyText="No steps yet."
                                            />
                                        )}
                                    />
                                </SortableGroup>
                            </CardContent>
                        </Card>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="In a popover panel: the column menu"
                    note="`surface='popover'` draws no rules. Job is fixed: a lock instead of a handle, no
                      move buttons, and nothing passes it. Status is hidden and keeps its place; its
                      name is drawn in `--muted-foreground`. The checkboxes keep working, and a drop
                      or an Escape while carrying leaves the panel open."
                >
                    <PopoverPanel
                        open={menuOpen}
                        onOpenChange={setMenuOpen}
                        trigger={<Button variant="outline">Columns</Button>}
                        panel={
                            <SortableList
                                className="w-72"
                                items={columns}
                                label="Column order"
                                surface="popover"
                                moveButtons
                                onReorder={(next) =>
                                    setColumnOrder(next.map((column) => column.id))
                                }
                                renderItem={(item) => (
                                    <>
                                        <Checkbox
                                            value={visible[item.id] ?? false}
                                            disabled={item.fixed}
                                            aria-label={`Show ${item.label}`}
                                            onValueChange={(value) =>
                                                setVisible((was) => ({ ...was, [item.id]: value }))
                                            }
                                        />
                                        <span
                                            className={
                                                visible[item.id]
                                                    ? undefined
                                                    : 'text-muted-foreground'
                                            }
                                        >
                                            {item.label}
                                        </span>
                                    </>
                                )}
                            />
                        }
                    />
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="In a form"
                    note="A field's label names the list through `label`, the way a radio group takes its
                      `groupLabel`: a list is not a labelable element."
                >
                    <div className="max-w-md">
                        <FormField
                            label="Order of the job card"
                            note="The job card prints the steps in this order."
                        >
                            {() => (
                                <SortableList
                                    items={cardSteps}
                                    label="Order of the job card"
                                    onReorder={setCardSteps}
                                />
                            )}
                        </FormField>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<SortableList
    items={steps}
    label="Repair checklist"
    moveButtons
    onReorder={setSteps}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
