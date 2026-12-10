import { useState } from 'react';
import {
    Button,
    Card,
    CardContent,
    Checkbox,
    FormField,
    PopoverPanel,
    SortableList,
    type SortableItem,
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

export function SortableListView() {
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
