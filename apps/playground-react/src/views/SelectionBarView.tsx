import {
    Button,
    CheckboxField,
    FormField,
    SearchField,
    SegmentedChoice,
    SelectionBar,
    type RowMenuAction,
} from '@noix-dev/brix-react';
import { CopyIcon, DownloadIcon, FileTextIcon, Trash2Icon } from '@noix-dev/brix-react/icons';
import { useRef, useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const parts = ['Brake lever', 'Chain, 11-speed', 'Inner tube, 28 inch', 'Rim tape', 'Bell'];
const widths = [
    { value: 'full', label: 'Full' },
    { value: '640px', label: '640' },
    { value: '420px', label: '420' },
];
const idle = (): void => {};
const states: RowMenuAction[] = [
    { label: 'Print labels', icon: FileTextIcon, busy: true, handler: idle },
    { label: 'Order again', disabled: true, hint: 'A closed order cannot change', handler: idle },
    { label: 'Copy', icon: CopyIcon, hint: 'Copies the part numbers', handler: idle },
    { label: 'Delete', icon: Trash2Icon, danger: true, handler: idle },
];

export function SelectionBarView() {
    const [chosen, setChosen] = useState<string[]>([]);
    const [term, setTerm] = useState('');
    const [width, setWidth] = useState('full');
    const [busy, setBusy] = useState(false);
    const [said, setSaid] = useState('');
    const list = useRef<HTMLDivElement>(null);
    const many = chosen.length > 2;

    const actions: RowMenuAction[] = [
        {
            label: 'Print labels',
            icon: FileTextIcon,
            busy,
            testid: 'print',
            handler: () => {
                setBusy(true);
                setTimeout(() => setBusy(false), 3000);
            },
        },
        {
            label: 'Move to shelf',
            icon: CopyIcon,
            testid: 'move',
            children: [
                { label: 'Shelf A', handler: () => setSaid('Moved to shelf A') },
                { label: 'Shelf B', handler: () => setSaid('Moved to shelf B') },
            ],
        },
        {
            label: 'Order again',
            testid: 'order',
            disabled: many,
            hint: many ? 'Order two parts at a time' : undefined,
            handler: () => setSaid('Ordered'),
        },
        { label: 'Stock list', icon: DownloadIcon, href: '/table', testid: 'stock' },
        {
            label: 'Delete',
            icon: Trash2Icon,
            danger: true,
            testid: 'delete',
            handler: () => {
                setSaid(`Deleted ${chosen.length}`);
                setChosen([]);
            },
        },
    ];

    return (
        <FamilyPage
            family="selection-bar"
            crumb="Controls · Selection bar"
            title="Selection bar"
            lead="A bar for what is selected, in any view: the count, clear and the actions that fit. It stands in the toolbar's place at the same height, and on a phone at the foot of the window."
            variants={
                <DemoBlock
                    title="In the toolbar's place"
                    note="Tick a part: the bar takes the toolbar's place and nothing below it moves. Narrow the box and the last actions fold into the menu. Below 640px the bar stands at the foot of the window and the toolbar stays."
                >
                    <div className="mb-3">
                        <SegmentedChoice
                            value={width}
                            onValueChange={(next) => setWidth(String(next))}
                            options={widths}
                            groupLabel="Width of the box"
                        />
                    </div>
                    <div
                        data-testid="selection-demo"
                        style={{ maxWidth: width === 'full' ? undefined : width }}
                    >
                        <SelectionBar
                            count={chosen.length}
                            total={parts.length}
                            actions={actions}
                            returnFocus={list}
                            onClear={() => setChosen([])}
                            onSelectAll={() => setChosen(parts)}
                        >
                            <div className="flex items-center gap-2">
                                <SearchField
                                    value={term}
                                    onValueChange={setTerm}
                                    aria-label="Search parts"
                                    className="w-56"
                                />
                                <Button className="ms-auto">New part</Button>
                            </div>
                        </SelectionBar>
                        <div ref={list} className="mt-3 grid gap-2">
                            {parts.map((part) => (
                                <CheckboxField
                                    key={part}
                                    label={part}
                                    value={chosen.includes(part)}
                                    onValueChange={(on) =>
                                        setChosen((now) =>
                                            on
                                                ? [...now, part]
                                                : now.filter((name) => name !== part),
                                        )
                                    }
                                />
                            ))}
                        </div>
                        <p className="text-muted-foreground mt-3 text-xs">{said}</p>
                    </div>
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="Busy, disabled with a reason, a note, danger"
                        note="A busy action keeps its strength and refuses presses. A reason and a note are tooltips."
                    >
                        <SelectionBar
                            count={3}
                            total={214}
                            actions={states}
                            dockBelow={false}
                            onClear={idle}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Folded"
                        note="In the menu a running row shows its spinner and a reason is the second line."
                    >
                        <div className="max-w-96">
                            <SelectionBar
                                count={12}
                                total={214}
                                actions={states}
                                dockBelow={false}
                                onClear={idle}
                                onSelectAll={idle}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock title="No total" note="The count alone.">
                        <SelectionBar
                            count={3}
                            actions={states.slice(2)}
                            dockBelow={false}
                            onClear={idle}
                        />
                    </DemoBlock>
                </>
            }
            form={
                <>
                    <FormField
                        label="Search parts"
                        hint="The bar stands beside a field, never in one."
                    >
                        {({ id, describedBy }) => (
                            <SearchField
                                id={id}
                                aria-describedby={describedBy}
                                value={term}
                                onValueChange={setTerm}
                            />
                        )}
                    </FormField>
                    <SelectionBar
                        count={2}
                        actions={states.slice(2)}
                        dockBelow={false}
                        onClear={idle}
                    />
                </>
            }
            usage={
                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                    <code>
                        {
                            '<SelectionBar count={chosen.length} actions={actions} returnFocus={list} onClear={clear}>\n    <Toolbar />\n</SelectionBar>'
                        }
                    </code>
                </pre>
            }
        />
    );
}
