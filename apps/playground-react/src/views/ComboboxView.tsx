import { useMemo, useState } from 'react';
import { Button, Combobox, FormField, Input } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { pointerHighlight } from '../lib/pointerHighlight';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

// Customers keyed by string ids, as a store that hands out its own keys would.
const customers = [
    { id: 'cus_7f3a', label: 'Ines Carvalho' },
    { id: 'cus_9b21', label: 'Tomas Weber' },
    { id: 'cus_c04d', label: 'Priya Nair' },
    { id: 'cus_e15f', label: 'Marta Okafor' },
];

const mechanics = [
    { id: 1, label: 'Ines Carvalho' },
    { id: 2, label: 'Tomas Weber' },
    { id: 3, label: 'Priya Nair' },
    { id: 4, label: 'Jonas Lindqvist' },
    { id: 5, label: 'Marta Okafor' },
    { id: 6, label: 'Dev Patel' },
    { id: 7, label: 'Lena Fischer' },
    { id: 8, label: 'Sam Brooks' },
];

const NONE: { id: number; label: string }[] = [];

// The customers the quick-create block starts with; the page appends what is created.
const regulars = [
    { id: 1, label: 'Ines Carvalho' },
    { id: 2, label: 'Tomas Weber' },
    { id: 3, label: 'Priya Nair' },
];

/**
 * What the page hands the contrast instrument on top of the resting page. The list is drawn
 * only while the field is open, so none of what it draws — the rows, the chosen row's weight,
 * the highlighted row's wash and ring — is in the DOM until then.
 *
 * The control owns its open state and exposes no flag for it, so this drives the control the way
 * a user does: focus and ArrowDown open the list, and the **pointer** then takes the highlight to
 * a row, which is where a pointer user's highlight comes from (`onMouseMove` on the row). `id`
 * reaches the control's `<input>`, which is how the field is addressed here without a marker of
 * its own.
 *
 * The pointer rather than the key for the highlight, and it matters beyond this family: in a
 * browser pane `document.hasFocus()` is false, so a programmatic `.focus()` raises no event and a
 * keyboard-driven highlight would be silently absent from its reading. `pointerHighlight` throws
 * when the row does not light up, so that cannot pass as clean.
 *
 * `field()` throws rather than returning nothing when that id misses. A state that quietly does
 * nothing is measured as a clean surface under its own name, which is a worse answer than no
 * answer: the walk prints a throw as "Not measured", and this is the only place that knows what
 * was being looked for.
 */
const MEASURED = 'combobox-with-a-value';

function field(): HTMLInputElement {
    const el = document.getElementById(MEASURED);
    if (!(el instanceof HTMLInputElement)) {
        throw new Error(`no combobox input with id "${MEASURED}" on the page`);
    }

    return el;
}

function press(el: Element, key: string): void {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
}

const CREATABLE = 'combobox-creatable';
/** Nothing in the list matches it, so the quick-create row is the only row left. */
const UNKNOWN_NAME = 'Alex Nakamura';

/** Types into a field the way React's own change handler sees it, which opens the list. */
async function typeInto(id: string, text: string): Promise<HTMLInputElement> {
    const el = document.getElementById(id);
    if (!(el instanceof HTMLInputElement)) {
        throw new Error(`no combobox input with id "${id}" on the page`);
    }
    el.focus({ preventScroll: true });
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (!set) throw new Error('the input value setter is missing');
    set.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    return el;
}

function createRow(): HTMLElement {
    const el = document.querySelector<HTMLElement>('[data-testid="combobox-create"]');
    if (!el) throw new Error('no quick-create row (data-testid "combobox-create") after typing');

    return el;
}

async function closeCreatable(): Promise<void> {
    const el = document.getElementById(CREATABLE);
    if (!(el instanceof HTMLInputElement)) {
        throw new Error(`no combobox input with id "${CREATABLE}" on the page`);
    }
    press(el, 'Escape');
    el.blur();
    await settle();
}

function firstRow(): HTMLElement {
    const el = document.querySelector<HTMLElement>('[data-testid^="combobox-option-"]');
    if (!el) throw new Error('no option row (data-testid "combobox-option-…") after the open');

    return el;
}

/** Long enough for React to have committed what the last event set. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 8));

const openStates: OpenState[] = [
    {
        name: 'the list open, one row highlighted',
        open: async () => {
            const input = field();
            input.focus({ preventScroll: true });
            press(input, 'ArrowDown');
            await settle();
            await pointerHighlight(firstRow(), 'data-active', 'the first option row');
        },
        close: async () => {
            const input = field();
            press(input, 'Escape');
            input.blur();
            await settle();
        },
    },
    {
        name: 'the create row showing',
        open: async () => {
            await typeInto(CREATABLE, UNKNOWN_NAME);
            createRow();
        },
        close: closeCreatable,
    },
    {
        name: 'the create row highlighted',
        open: async () => {
            await typeInto(CREATABLE, UNKNOWN_NAME);
            // Nothing matches, so the create row is the only row the pointer can land on.
            await pointerHighlight(createRow(), 'data-active', 'the quick-create row');
        },
        close: closeCreatable,
    },
];

export function ComboboxView() {
    // The list is the caller's: the combobox only reports what was typed, and shows what it is given.
    const [term, setTerm] = useState('');
    const found = useMemo(
        () => mechanics.filter((m) => m.label.toLowerCase().includes(term.trim().toLowerCase())),
        [term],
    );

    const [customerTerm, setCustomerTerm] = useState('');
    const foundCustomers = useMemo(
        () =>
            customers.filter((c) =>
                c.label.toLowerCase().includes(customerTerm.trim().toLowerCase()),
            ),
        [customerTerm],
    );
    const [customerId, setCustomerId] = useState<string | null>('cus_9b21');

    // Quick-create: the page owns the list, so a created customer is appended to it and chosen.
    const [owners, setOwners] = useState(regulars);
    const [ownerTerm, setOwnerTerm] = useState('');
    const foundOwners = useMemo(
        () => owners.filter((o) => o.label.toLowerCase().includes(ownerTerm.trim().toLowerCase())),
        [owners, ownerTerm],
    );
    const [owner, setOwner] = useState<number | null>(null);
    function addOwner(name: string): void {
        const id = owners.length + 1;
        setOwners([...owners, { id, label: name }]);
        setOwnerTerm('');
        setOwner(id);
    }

    const [empty, setEmpty] = useState<number | null>(null);
    const [chosen, setChosen] = useState<number | null>(3);
    const [focus, setFocus] = useState<number | null>(null);
    const [locked, setLocked] = useState<number | null>(null);
    const [lockedWithValue, setLockedWithValue] = useState<number | null>(2);

    const [assignee, setAssignee] = useState<number | null>(null);
    const [bike, setBike] = useState('');
    const [submitted, setSubmitted] = useState(false);
    const assigneeError = submitted && assignee === null ? 'Choose who takes this job.' : undefined;

    return (
        <FamilyPage
            family="combobox"
            crumb="Controls · Combobox"
            title="Combobox"
            openStates={openStates}
            lead="A text field that searches a list and picks one entry from it. The package draws the
              list itself, so the keyboard is written out rather than inherited: the down arrow
              opens it and moves down, the up arrow moves up, Home and End jump, Enter chooses the
              highlighted entry, and Escape closes. The list is the caller's; the field only
              reports what was typed."
            variants={
                <>
                    <DemoBlock
                        title="Empty, and with a value chosen"
                        note="Typing narrows the list (the page filters it locally and the field reports the
                      term after a quarter of a second). A short caption can sit inside the field.
                      With a value set the field shows its label and a clear button; click or focus
                      it to search again, no need to clear first."
                    >
                        <div className="grid max-w-md gap-3">
                            <Combobox
                                value={empty}
                                onValueChange={setEmpty}
                                options={found}
                                label="Mechanic"
                                placeholder="Search the bench…"
                                onSearch={setTerm}
                            />
                            {/* This one carries the page's open state, so the contrast instrument can
                            put its list on the page and read it. */}
                            <Combobox
                                id={MEASURED}
                                value={chosen}
                                onValueChange={setChosen}
                                options={found}
                                label="Mechanic"
                                onSearch={setTerm}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Add a new customer"
                        note="With creatable, a name the list does not hold is offered as a last, dashed
                      row. Choosing it, by Enter or a click, reports the trimmed name; the field
                      adds nothing itself. This page appends the new customer to its list and
                      chooses it."
                    >
                        <div className="grid max-w-md gap-3">
                            {/* This one carries the page's create-row states. */}
                            <Combobox
                                id={CREATABLE}
                                value={owner}
                                onValueChange={setOwner}
                                options={foundOwners}
                                label="Customer"
                                placeholder="Pick or add a customer"
                                creatable
                                onSearch={setOwnerTerm}
                                onCreate={addOwner}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="String ids"
                        note="The ids may be strings. The field reports the id it was given, here a key such
                      as cus_9b21, and compares ids exactly, so 1 and '1' are two values."
                    >
                        <div className="grid max-w-md gap-3">
                            <Combobox
                                value={customerId}
                                onValueChange={setCustomerId}
                                options={foundCustomers}
                                label="Customer"
                                onSearch={setCustomerTerm}
                            />
                            <p className="text-sm text-muted-foreground">
                                Chosen id: {customerId ?? 'none'}
                            </p>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Focus, loading, no matches and disabled"
                    note="Tab to the first field for the ring: `--ring` is the same colour as `--primary`
                      in most themes, so it stands 2px off the edge on a gap of `--background`, and
                      the resting edge is `--muted-foreground`. Press the down arrow to open it, the
                      down and up arrows to move, Enter to choose. The highlighted entry is
                      announced to a screen reader through `aria-activedescendant`."
                >
                    <div className="grid max-w-md gap-3">
                        <Combobox
                            value={focus}
                            onValueChange={setFocus}
                            options={found}
                            label="Focus me"
                            onSearch={setTerm}
                        />
                        <Combobox
                            value={null}
                            options={NONE}
                            loading
                            label="Loading"
                            placeholder="Click to see the loading row"
                        />
                        <Combobox
                            value={null}
                            options={NONE}
                            label="No matches"
                            placeholder="Click to see the empty row"
                        />
                        <Combobox
                            value={locked}
                            onValueChange={setLocked}
                            options={found}
                            disabled
                            label="Disabled"
                        />
                        <Combobox
                            value={lockedWithValue}
                            onValueChange={setLockedWithValue}
                            options={found}
                            disabled
                            label="Disabled with a value"
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Among its neighbours, with an error"
                    note="A form field hands the combobox its `id` and the id of its message, so the label
                      names the input and the error is read with it. Press Save with nothing chosen
                      to see the message."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSubmitted(true);
                        }}
                    >
                        <FormField label="Bicycle">
                            {({ id }) => (
                                <Input
                                    id={id}
                                    value={bike}
                                    onValueChange={setBike}
                                    placeholder="Make and frame size"
                                />
                            )}
                        </FormField>
                        <FormField label="Assigned mechanic" error={assigneeError}>
                            {({ id, describedBy }) => (
                                <Combobox
                                    id={id}
                                    value={assignee}
                                    onValueChange={setAssignee}
                                    options={found}
                                    aria-describedby={describedBy}
                                    aria-invalid={assigneeError ? 'true' : undefined}
                                    placeholder="Search the bench…"
                                    onSearch={setTerm}
                                />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <Button type="submit">Save</Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setSubmitted(false)}
                            >
                                Cancel
                            </Button>
                        </div>
                    </form>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<Combobox
    value={assignee}
    onValueChange={setAssignee}
    options={found}
    loading={loading}
    onSearch={(term) => load(term)}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
