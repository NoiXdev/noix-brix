import { useState } from 'react';
import { rowErrorsFromPaths } from '@noix-dev/brix-core';
import {
    Button,
    FormField,
    Input,
    KeyValueRows,
    RepeatableRows,
    SwitchField,
    type KeyValueRow,
    type RepeatableRowsColumn,
    type RowErrors,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

interface Part {
    name: string;
    qty: string;
}

const SPECS: KeyValueRow[] = [
    { key: 'frame size', value: '56 cm' },
    { key: 'wheel', value: '28 in' },
    { key: 'gears', value: '2 x 11' },
];
const PART_COLUMNS: RepeatableRowsColumn[] = [
    { key: 'name', label: 'Part' },
    { key: 'qty', label: 'Quantity', width: '7rem' },
];
const PARTS: Part[] = [
    { name: 'Brake pads', qty: '2' },
    { name: 'Chain', qty: '1' },
];
interface OrderedPart extends Part {
    order: boolean;
    note: string;
}
const ORDERED: OrderedPart[] = [
    { name: 'Brake pads', qty: '2', order: false, note: '' },
    { name: 'Chain', qty: '3', order: false, note: '' },
    {
        name: 'Inner tube',
        qty: '1',
        order: true,
        note: 'The 700c ones with the long valve, for the rear wheel.',
    },
];
const DUPLICATES: KeyValueRow[] = [
    { key: 'frame size', value: '56 cm' },
    { key: 'frame size', value: '58 cm' },
];
const createPart = (): Part => ({ name: '', qty: '' });
const partEmpty = (part: Part) => part.name.trim() === '' && part.qty.trim() === '';
const checkParts = (rows: Part[]): (RowErrors | undefined)[] =>
    rows.map((part) =>
        part.qty !== '' && !/^\d+$/.test(part.qty)
            ? { fields: { qty: 'Use a whole number.' } }
            : undefined,
    );
const createOrdered = (): OrderedPart => ({ name: '', qty: '', order: false, note: '' });
const orderedEmpty = (part: OrderedPart) => partEmpty(part) && !part.order && part.note === '';
/** The stockroom's answer, read from its flat keys. */
const stockAnswer = () =>
    rowErrorsFromPaths(
        {
            'parts.1.qty': ['Only 2 in stock.'],
            'parts.2.note': ['Keep the note under 40 characters.'],
        },
        'parts',
    );
const FITTED: KeyValueRow[] = [
    { key: 'frame', value: 'steel, 56 cm' },
    { key: 'bell', value: 'brass' },
];
const canRemoveFitting = (row: KeyValueRow) =>
    row.key !== 'frame' || 'The frame comes with the bike.';
const OLD_NOTE = 'saddle height=71 cm\nhandlebar tape, black';
const STACKED_PARTS: Part[] = [
    { name: 'Chain, 11-speed', qty: '1' },
    { name: 'Brake pads', qty: 'two' },
];
const CHECKLIST: KeyValueRow[] = [
    { key: 'brakes', value: 'checked' },
    { key: 'chain', value: 'oiled' },
];
const LOCK_CODES: KeyValueRow[] = [
    { key: 'cargo bike', value: '4711' },
    { key: 'tandem', value: '0815' },
];
const checkNames = (rows: KeyValueRow[]): (RowErrors | undefined)[] =>
    rows.map((row, index) =>
        row.key !== '' && rows.findIndex((other) => other.key === row.key) !== index
            ? { fields: { key: 'Each name is used once.' } }
            : undefined,
    );

export function RepeatableRowsView() {
    const [specs, setSpecs] = useState(SPECS);
    const [parts, setParts] = useState(PARTS);
    const [ordered, setOrdered] = useState(ORDERED);
    // Held in state: a new object shows the stockroom's answer again, the same one does not.
    const [stockErrors, setStockErrors] = useState<Record<number, RowErrors>>({});
    const [duplicates, setDuplicates] = useState(DUPLICATES);
    const [fitted, setFitted] = useState(FITTED);
    const [oldNote, setOldNote] = useState<KeyValueRow[]>([]);
    const [oldNoteView, setOldNoteView] = useState<'rows' | 'text'>('text');
    const [stackedParts, setStackedParts] = useState(STACKED_PARTS);
    const [checklist, setChecklist] = useState(CHECKLIST);
    const [lockCodes, setLockCodes] = useState(LOCK_CODES);
    const [empty, setEmpty] = useState<KeyValueRow[]>([]);
    const [required, setRequired] = useState<KeyValueRow[]>([]);

    return (
        <FamilyPage
            family="repeatable-rows"
            crumb="Controls · Repeatable rows"
            title="Repeatable rows"
            lead="Rows a person adds and removes. RepeatableRows draws the caller's controls on one grid;
              KeyValueRows is the built-in name and value pair, with a text view. Add focuses the new
              row, remove moves the focus to the row that took its place, and both are announced."
            variants={
                <>
                    <DemoBlock
                        title="Bike specs, with a text view"
                        note="`textView` adds the switch: one `name=value` row per line. A line without `=` is
                      refused under the text, the text is kept and the Rows view stays locked until
                      it reads."
                    >
                        <div className="max-w-xl">
                            <FormField label="Bike specs">
                                {({ attrs }) => (
                                    <KeyValueRows
                                        value={specs}
                                        onValueChange={setSpecs}
                                        label="Bike specs"
                                        textView
                                        aria-labelledby={attrs['aria-labelledby']}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Parts on a job"
                        note="The caller's own controls, a handle before each row (`reorder`), at least one row
                      and at most five. A quantity that is not a whole number is refused under its
                      field. Drag a handle, or press Space on it and use the arrows: a dragged row
                      stays as a ghost at 40%, and a 2px `--primary` line in the gap marks where it
                      lands. A move-up and a move-down button before the remove button
                      (`moveButtons`) move a row one place per press. With `?touch` the handle, move
                      and remove tracks grow to their 48px buttons."
                    >
                        <div className="max-w-xl">
                            <FormField label="Parts">
                                {({ attrs }) => (
                                    <RepeatableRows<Part>
                                        value={parts}
                                        onValueChange={setParts}
                                        columns={PART_COLUMNS}
                                        create={createPart}
                                        isEmpty={partEmpty}
                                        rowLabel={(part) => part.name}
                                        validate={checkParts}
                                        min={1}
                                        max={5}
                                        reorder
                                        moveButtons
                                        aria-labelledby={attrs['aria-labelledby']}
                                        renderRow={(row, { update, field }) => (
                                            <>
                                                <Input
                                                    {...field('name')}
                                                    value={row.name}
                                                    onValueChange={(name) =>
                                                        update({ ...row, name })
                                                    }
                                                />
                                                <Input
                                                    {...field('qty')}
                                                    value={row.qty}
                                                    inputMode="numeric"
                                                    onValueChange={(qty) => update({ ...row, qty })}
                                                />
                                            </>
                                        )}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Parts with a note and the stockroom's answer"
                        note="The `details` slot draws a line under each row's cells, as wide as its columns:
                      here a switch and, when it is on, the fitter's note, named by
                      `field('note', 'Fitter’s note')`. Check stock hands the stockroom's answer to
                      `errors`, read from its flat keys by core's `rowErrorsFromPaths`. Each message
                      stays until its row changes."
                    >
                        <div className="grid max-w-xl gap-3">
                            <FormField label="Parts to order">
                                {({ attrs }) => (
                                    <RepeatableRows<OrderedPart>
                                        value={ordered}
                                        onValueChange={setOrdered}
                                        columns={PART_COLUMNS}
                                        create={createOrdered}
                                        isEmpty={orderedEmpty}
                                        rowLabel={(part) => part.name}
                                        errors={stockErrors}
                                        aria-labelledby={attrs['aria-labelledby']}
                                        renderRow={(row, { update, field }) => (
                                            <>
                                                <Input
                                                    {...field('name')}
                                                    value={row.name}
                                                    onValueChange={(name) =>
                                                        update({ ...row, name })
                                                    }
                                                />
                                                <Input
                                                    {...field('qty')}
                                                    value={row.qty}
                                                    inputMode="numeric"
                                                    onValueChange={(qty) => update({ ...row, qty })}
                                                />
                                            </>
                                        )}
                                        renderDetails={(row, { update, field }) => (
                                            <div className="grid gap-2">
                                                <SwitchField
                                                    value={row.order}
                                                    onValueChange={(order) =>
                                                        update({ ...row, order })
                                                    }
                                                    size="sm"
                                                    side="start"
                                                    label={
                                                        field('order', 'Order from the supplier')[
                                                            'aria-label'
                                                        ]
                                                    }
                                                />
                                                {row.order ? (
                                                    <Input
                                                        {...field('note', 'Fitter’s note')}
                                                        value={row.note}
                                                        onValueChange={(note) =>
                                                            update({ ...row, note })
                                                        }
                                                    />
                                                ) : null}
                                            </div>
                                        )}
                                    />
                                )}
                            </FormField>
                            <div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setStockErrors(stockAnswer())}
                                >
                                    Check stock
                                </Button>
                            </div>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="A name used twice"
                        note="Duplicate names are the caller's to refuse: `validate` marks the second one."
                    >
                        <div className="max-w-xl">
                            <KeyValueRows
                                value={duplicates}
                                onValueChange={setDuplicates}
                                label="Shop settings"
                                validate={checkNames}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="No rows yet"
                        note="The empty state's dashed edge holds the add button, the only control."
                    >
                        <div className="max-w-xl">
                            <KeyValueRows
                                value={empty}
                                onValueChange={setEmpty}
                                label="Extra fittings"
                                emptyText="No fittings yet."
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A row that must stay"
                        note="`canRemove` locks single rows. A text disables the remove button with that
                      reason, shown on hover and on focus; `false` disables it without one. `addLabel` says what the add button adds, and
                      `itemLabel` names a row in what is announced (Fitting 3 added)."
                    >
                        <div className="max-w-xl">
                            <KeyValueRows
                                value={fitted}
                                onValueChange={setFitted}
                                label="Fitted parts"
                                addLabel="Add a fitting"
                                itemLabel="Fitting"
                                canRemove={canRemoveFitting}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A stored text that cannot be read"
                        note="`defaultText` hands over a stored text that is not `name=value` lines, and `view` says
                      which view is shown. The text is kept with its message until it reads."
                    >
                        <div className="grid max-w-xl gap-2">
                            <KeyValueRows
                                value={oldNote}
                                onValueChange={setOldNote}
                                view={oldNoteView}
                                onViewChange={setOldNoteView}
                                label="Old workshop note"
                                textView
                                defaultText={OLD_NOTE}
                            />
                            <p className="text-muted-foreground text-xs">
                                Shown as {oldNoteView === 'text' ? 'text' : 'rows'}.
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Values that must not show"
                        note="`maskValues` draws the values as password fields. A row is named by its name alone and
                      there is no text view."
                    >
                        <div className="max-w-xl">
                            <KeyValueRows
                                value={lockCodes}
                                onValueChange={setLockCodes}
                                label="Lock codes"
                                keyLabel="Bike"
                                valueLabel="Code"
                                maskValues
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A visible label"
                        note="`showLabel` draws `label` over the rows, in the look of a form field's label. It names
                      the group, and stays over the text and over an empty list."
                    >
                        <div className="max-w-xl">
                            <KeyValueRows
                                value={checklist}
                                onValueChange={setChecklist}
                                label="Checks before pick-up"
                                showLabel
                                textView
                                keyLabel="Check"
                                valueLabel="Result"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Rows stacked in a narrow field"
                        note="`stackBelow` measures the field, here 343px wide: each row is a block with its number,
                      its fields under their columns' labels, and its buttons at the foot. The caller
                      draws one element per column."
                    >
                        <div className="max-w-[343px]">
                            <RepeatableRows
                                value={stackedParts}
                                onValueChange={setStackedParts}
                                label="Parts for this repair"
                                showLabel
                                stackBelow="sm"
                                columns={PART_COLUMNS}
                                create={createPart}
                                isEmpty={partEmpty}
                                rowLabel={(part) => part.name}
                                validate={checkParts}
                                reorder
                                moveButtons
                                renderRow={(row, { update, field }) => (
                                    <>
                                        <Input
                                            {...field('name')}
                                            value={row.name}
                                            onValueChange={(name) =>
                                                update({ ...row, name: String(name) })
                                            }
                                        />
                                        <Input
                                            {...field('qty')}
                                            value={row.qty}
                                            inputMode="numeric"
                                            onValueChange={(qty) =>
                                                update({ ...row, qty: String(qty) })
                                            }
                                        />
                                    </>
                                )}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="In a form"
                    note="The field's own error (at least one row) is the caller's `FormField` error."
                >
                    <div className="max-w-xl">
                        <FormField
                            label="Measurements"
                            error={
                                required.length === 0 ? 'Add at least one measurement.' : undefined
                            }
                        >
                            {({ attrs }) => (
                                <KeyValueRows
                                    value={required}
                                    onValueChange={setRequired}
                                    label="Measurements"
                                    keyLabel="Measure"
                                    valueLabel="Reading"
                                    aria-labelledby={attrs['aria-labelledby']}
                                />
                            )}
                        </FormField>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<KeyValueRows value={specs} onValueChange={setSpecs} label="Bike specs" textView />`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
