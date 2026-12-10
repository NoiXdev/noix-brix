import { useState } from 'react';
import {
    FormField,
    Input,
    KeyValueRows,
    RepeatableRows,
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
const checkNames = (rows: KeyValueRow[]): (RowErrors | undefined)[] =>
    rows.map((row, index) =>
        row.key !== '' && rows.findIndex((other) => other.key === row.key) !== index
            ? { fields: { key: 'Each name is used once.' } }
            : undefined,
    );

export function RepeatableRowsView() {
    const [specs, setSpecs] = useState(SPECS);
    const [parts, setParts] = useState(PARTS);
    const [duplicates, setDuplicates] = useState(DUPLICATES);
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
                      lands."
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
