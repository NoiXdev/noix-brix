import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import {
    Button,
    Checkbox,
    FormField,
    Label,
    Select,
    SelectContent,
    SelectField,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { pointerHighlight } from '../lib/pointerHighlight';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

const mechanics = ['Ines Carvalho', 'Tomas Weber', 'Priya Nair', 'Jonas Lindqvist'];
const frameSizes = [
    { value: 's', label: 'Small' },
    { value: 'm', label: 'Medium' },
    { value: 'l', label: 'Large' },
    { value: 'xl', label: 'XL', disabled: true },
];
const jobKinds = [
    { value: 'service', label: 'Full service', group: 'Workshop' },
    { value: 'repair', label: 'Repair', group: 'Workshop' },
    { value: 'warranty', label: 'Warranty repair', group: 'Workshop' },
    { value: 'sale', label: 'Part sale', group: 'Shop' },
    { value: 'order', label: 'Part order', group: 'Shop' },
    { value: 'note', label: 'Counter note' },
];
const partCategories = [
    { value: 'tyres', label: 'Tyres' },
    { value: 'brakes', label: 'Brakes' },
    { value: 'drivetrain', label: 'Drivetrain' },
];
const parts = Array.from({ length: 30 }, (_, i) => `Spoke ${i + 1}`);

/**
 * What the page hands the contrast instrument on top of the resting page. Everything the
 * dropdown draws, the items, the tick on the chosen one, the group labels and the separator, is
 * the library's portalled content: it is not in the DOM until the list opens, and it lands on
 * `document.body` rather than inside the page, so these two states are the only way the
 * measurement sees it at all.
 *
 * Driven through the two selects' controlled `open` rather than by clicking the trigger: the
 * library opens a trigger on the pointer's press for a mouse and on the click for a touch, and
 * which of the two a script's click counts as depends on the last real press, so a controlled
 * flag is the one way to put the list where we want it and take it back. The page registers the
 * two setters while it is mounted, and a state throws when its setter is missing.
 *
 * **And the pointer goes onto one row**, which is the part that is easy to leave out. Opening
 * the list draws resting rows and nothing else, so `SelectItem`'s highlighted surface, the
 * wash, the inset ring and `--accent-foreground` on it, would never be on the page while the
 * walk ran, and two clean panels here would be evidence about the resting rows alone.
 * `pointerHighlight` drives it and **throws** when the attribute does not appear, which is the
 * only honest answer on this family: the library marks a row `data-highlighted` from its focus
 * event, so it needs a real `focus` event and therefore a document that has focus. A walk taken
 * in an unfocused pane says "Not measured" where it used to report the page clean.
 */
const drive: {
    plain: ((open: boolean) => void) | null;
    grouped: ((open: boolean) => void) | null;
} = { plain: null, grouped: null };

/**
 * Why this family can still fail with the pointer on the row: the library takes a row's
 * highlight from a real `focus` event, so it needs a document that has focus. A menu row does
 * not, which is why only this caller passes it.
 */
const FOCUS_NOTE =
    'the library takes this one from a real focus event, so a document without focus cannot show it';

/** Long enough for React to have committed what the last event set. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

function row(id: string): HTMLElement {
    const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    if (!el) throw new Error(`no option row with data-testid "${id}" on the page after open`);

    return el;
}

function setter(which: 'plain' | 'grouped'): (open: boolean) => void {
    const set = drive[which];
    if (!set) throw new Error(`the ${which} select is not mounted, so its list cannot be opened`);

    return set;
}

const openStates: OpenState[] = [
    {
        name: 'the list open, one row highlighted',
        open: async () => {
            setter('plain')(true);
            await settle();
            await pointerHighlight(
                row('select-measured-item'),
                'data-highlighted',
                'the option row "Normal"',
                FOCUS_NOTE,
            );
        },
        close: async () => {
            setter('plain')(false);
            await settle();
        },
    },
    {
        name: 'the grouped list open, one row highlighted',
        open: async () => {
            setter('grouped')(true);
            await settle();
            await pointerHighlight(
                row('select-measured-group-item'),
                'data-highlighted',
                'the grouped option row "Ines Carvalho"',
                FOCUS_NOTE,
            );
        },
        close: async () => {
            setter('grouped')(false);
            await settle();
        },
    },
];

export function SelectView() {
    const [priority, setPriority] = useState('normal');
    const [mechanic, setMechanic] = useState('');
    const [long, setLong] = useState('');
    const [size, setSize] = useState('default');
    const [frame, setFrame] = useState('');
    const [frameChecked, setFrameChecked] = useState('');
    const [category, setCategory] = useState<string | null>(null);
    const [kind, setKind] = useState<string | null>(null);
    const [chosenBike, setChosenBike] = useState('');
    const [ownScroll, setOwnScroll] = useState('');
    const [keep, setKeep] = useState(true);
    const [plainOpen, setPlainOpen] = useState(false);
    const [groupedOpen, setGroupedOpen] = useState(false);

    useEffect(() => {
        // Committed at once, so the list is on the page when the state looks for a row.
        drive.plain = (next) => flushSync(() => setPlainOpen(next));
        drive.grouped = (next) => flushSync(() => setGroupedOpen(next));
        return () => {
            drive.plain = null;
            drive.grouped = null;
        };
    }, []);

    return (
        <FamilyPage
            family="select"
            crumb="Controls · Select"
            title="Select"
            openStates={openStates}
            lead="Pick one option from a list that opens under the field. The list is a real listbox:
              Enter or the arrow keys open it, the arrows and the first letter of an option move
              through it, Enter chooses and Escape closes. The arrow at the end of the field and
              the tick beside the chosen option are drawn by the package and can be replaced."
            variants={
                <>
                    <DemoBlock
                        title="A plain list, and one with groups"
                        note="The first select starts on a value; the second starts empty and shows its
                      placeholder. Groups carry a small label and are divided by a separator."
                    >
                        <div className="flex flex-wrap items-start gap-4">
                            {/* These two carry the page's open states, so the contrast instrument
                         can put their lists on the page and read them. */}
                            <Select
                                value={priority}
                                onValueChange={setPriority}
                                open={plainOpen}
                                onOpenChange={setPlainOpen}
                            >
                                <SelectTrigger className="w-48" aria-label="Priority">
                                    <SelectValue placeholder="Priority" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="low">Low</SelectItem>
                                    {/* The row the open state puts the pointer on, so the
                                highlighted item is measured and not only the resting rows. */}
                                    <SelectItem value="normal" data-testid="select-measured-item">
                                        Normal
                                    </SelectItem>
                                    <SelectItem value="urgent">Urgent</SelectItem>
                                </SelectContent>
                            </Select>
                            <Select
                                value={mechanic}
                                onValueChange={setMechanic}
                                open={groupedOpen}
                                onOpenChange={setGroupedOpen}
                            >
                                <SelectTrigger className="w-56" aria-label="Mechanic">
                                    <SelectValue placeholder="Assign a mechanic" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectLabel>On the bench today</SelectLabel>
                                        <SelectItem
                                            value="ines"
                                            data-testid="select-measured-group-item"
                                        >
                                            Ines Carvalho
                                        </SelectItem>
                                        <SelectItem value="tomas">Tomas Weber</SelectItem>
                                    </SelectGroup>
                                    <SelectSeparator />
                                    <SelectGroup>
                                        <SelectLabel>Off today</SelectLabel>
                                        <SelectItem value="priya">Priya Nair</SelectItem>
                                        <SelectItem value="jonas">Jonas Lindqvist</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Two heights"
                        note="`default` is the compact field of a dense screen; `sm` is for a toolbar."
                    >
                        <div className="flex items-center gap-4">
                            <Select value={size} onValueChange={setSize}>
                                <SelectTrigger className="w-40" aria-label="Default height">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="default">Default</SelectItem>
                                    <SelectItem value="other">Other</SelectItem>
                                </SelectContent>
                            </Select>
                            <Select value={size} onValueChange={setSize}>
                                <SelectTrigger size="sm" className="w-40" aria-label="Small height">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="default">Default</SelectItem>
                                    <SelectItem value="other">Other</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="One tag"
                        note="`SelectField` draws the same select from an options array, at full width. XL is
                      out of stock and cannot be chosen. The second field is invalid."
                    >
                        <div className="grid max-w-xs gap-4">
                            <FormField
                                label="Frame size"
                                note={
                                    <span className="text-muted-foreground text-xs">
                                        Measured from the seat tube.
                                    </span>
                                }
                            >
                                {({ id, describedBy }) => (
                                    <SelectField
                                        id={id}
                                        value={frame}
                                        onValueChange={setFrame}
                                        aria-describedby={describedBy}
                                        options={frameSizes}
                                    />
                                )}
                            </FormField>
                            <FormField label="Frame size, checked" error="Choose a frame size.">
                                {({ id, describedBy }) => (
                                    <SelectField
                                        id={id}
                                        value={frameChecked}
                                        onValueChange={setFrameChecked}
                                        aria-describedby={describedBy}
                                        aria-invalid="true"
                                        options={frameSizes}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="An empty entry"
                        note="`emptyLabel` puts a leading entry in the list that stands for no value: choosing
                      All gives `null`, and the trigger shows All while nothing is chosen."
                    >
                        <div className="grid max-w-xs gap-4">
                            <FormField label="Category">
                                {({ id, describedBy }) => (
                                    <SelectField
                                        id={id}
                                        value={category}
                                        onValueChange={setCategory}
                                        aria-describedby={describedBy}
                                        emptyLabel="All"
                                        options={partCategories}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Groups"
                        note="An option's `group` puts it under a heading. Counter note belongs to no group and
                      is drawn where it first stands."
                    >
                        <div className="grid max-w-xs gap-4">
                            <FormField label="Kind of job">
                                {({ id, describedBy }) => (
                                    <SelectField
                                        id={id}
                                        value={kind}
                                        onValueChange={setKind}
                                        aria-describedby={describedBy}
                                        emptyLabel="All"
                                        options={jobKinds}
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
                        title="Focus, open, disabled and invalid"
                        note="Tab to the first field for the ring: `--ring` is the same colour as
                      `--primary` in most themes, so it stands 2px off the edge on a gap of
                      `--background`. The resting edge is `--muted-foreground`; `--input` is too
                      faint against the page to be the only boundary a control has. Press Enter
                      or the down arrow to open it."
                    >
                        <div className="flex flex-wrap items-start gap-4">
                            <Select value={priority} onValueChange={setPriority}>
                                <SelectTrigger
                                    className="w-48"
                                    aria-label="Focus me with the Tab key"
                                >
                                    <SelectValue placeholder="Priority" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="low">Low</SelectItem>
                                    <SelectItem value="normal">Normal</SelectItem>
                                    <SelectItem value="urgent">Urgent</SelectItem>
                                </SelectContent>
                            </Select>
                            <Select disabled defaultValue="normal">
                                <SelectTrigger className="w-48" aria-label="Disabled">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="normal">Normal</SelectItem>
                                </SelectContent>
                            </Select>
                            <Select>
                                <SelectTrigger
                                    className="w-48"
                                    aria-label="Invalid"
                                    aria-invalid="true"
                                >
                                    <SelectValue placeholder="Pick a priority" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="normal">Normal</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A long list scrolls"
                        note="Thirty options do not fit under the field. The list keeps to the room the
                      window has, and a chevron appears at its top or bottom edge while there is
                      more to scroll to."
                    >
                        <Select value={long} onValueChange={setLong}>
                            <SelectTrigger className="w-48" aria-label="Spoke">
                                <SelectValue placeholder="Choose a spoke" />
                            </SelectTrigger>
                            <SelectContent>
                                {parts.map((part) => (
                                    <SelectItem key={part} value={part}>
                                        {part}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </DemoBlock>
                    <DemoBlock
                        title="Your own scroll arrows"
                        note="Through `SelectContent` the two scroll arrows are the `scrollUpIcon` and
                      `scrollDownIcon` props. Open the list and press End to see the up arrow,
                      or open it and look at the bottom edge for the down one."
                    >
                        <Select value={ownScroll} onValueChange={setOwnScroll}>
                            <SelectTrigger
                                className="w-48"
                                aria-label="Spoke with its own scroll arrows"
                            >
                                <SelectValue placeholder="Choose a spoke" />
                            </SelectTrigger>
                            <SelectContent
                                scrollUpIcon={<span aria-hidden="true">▲ more above</span>}
                                scrollDownIcon={<span aria-hidden="true">▼ more below</span>}
                            >
                                {parts.map((part) => (
                                    <SelectItem key={part} value={part}>
                                        {part}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </DemoBlock>
                    <DemoBlock
                        title="Your own arrow and tick"
                        note="The trigger's arrow is the `icon` prop and the tick on the chosen option is
                      `indicatorIcon`. A prop replaces the glyph; it does not add a second one."
                    >
                        <Select value={chosenBike} onValueChange={setChosenBike}>
                            <SelectTrigger
                                className="w-56"
                                aria-label="Bike"
                                icon={<span aria-hidden="true">▾</span>}
                            >
                                <SelectValue placeholder="Choose a bike" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem
                                    value="cargo"
                                    indicatorIcon={<span aria-hidden="true">●</span>}
                                >
                                    Cargo bike
                                </SelectItem>
                                <SelectItem
                                    value="road"
                                    indicatorIcon={<span aria-hidden="true">●</span>}
                                >
                                    Road bike
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="A select among its neighbours"
                    note="The field hands the select its id, so a click on the label focuses it and a
                      screen reader reads the pair as one."
                >
                    <div className="grid max-w-xl gap-3">
                        <FormField label="Assigned mechanic">
                            {({ id, describedBy }) => (
                                <Select value={mechanic} onValueChange={setMechanic}>
                                    <SelectTrigger
                                        id={id}
                                        aria-describedby={describedBy}
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Choose a mechanic" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {mechanics.map((name) => (
                                            <SelectItem key={name} value={name}>
                                                {name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        </FormField>
                        <Label>
                            <Checkbox value={keep} onValueChange={setKeep} />
                            Keep the old parts for the customer
                        </Label>
                        <div className="flex items-center gap-2">
                            <Button>Save</Button>
                            <Button variant="outline">Cancel</Button>
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<Select value={priority} onValueChange={setPriority}>
    <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
    <SelectContent>
        <SelectItem value="low">Low</SelectItem>
    </SelectContent>
</Select>

Four glyphs are props: \`icon\` on SelectTrigger, \`indicatorIcon\` on SelectItem, and
\`scrollUpIcon\` and \`scrollDownIcon\` on SelectContent.

An item whose value is '' is the cleared choice: picking it reports '' and puts the
trigger back on its placeholder. (The Vue Select refuses such an item.)`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
