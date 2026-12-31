import { useMemo, useRef, useState } from 'react';
import { Button, FormField, Input, SearchSelect } from '@noix-dev/brix-react';
import type { SearchSelectOption } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { pointerHighlight } from '../lib/pointerHighlight';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

const customers: SearchSelectOption[] = [
    { value: 1, label: 'Ines Carvalho' },
    { value: 2, label: 'Tomas Weber' },
    { value: 3, label: 'Priya Nair' },
    { value: 4, label: 'Jonas Lindqvist' },
    { value: 5, label: 'Marta Okafor' },
    { value: 6, label: 'Dev Patel' },
    { value: 7, label: 'Lena Fischer', disabled: true },
    { value: 8, label: 'Sam Brooks' },
    { value: 9, label: 'Noor Haddad' },
    { value: 10, label: 'Ola Berg' },
];

const NONE: SearchSelectOption[] = [];

// What a first page lists at the most, and the action under it.
const PAGE = 4;
const pagedActions = [{ id: 'new', label: 'New customer…', onSelect: () => {} }];

// The compact size's filter bar: the mechanics on the bench.
const benchMechanics: SearchSelectOption[] = [
    { value: 'jonas', label: 'Jonas Weber' },
    { value: 'marta', label: 'Marta Okafor' },
    { value: 'dev', label: 'Dev Patel' },
];

// Parts on the shelf: a sentence under the label, a part number at the row's end, a group.
const shelf: SearchSelectOption[] = [
    {
        value: 'bp-204',
        label: 'Brake pads, disc',
        description: 'Fits two-piston hydraulic calipers',
        hint: 'BP-204',
        group: 'Brakes',
    },
    {
        value: 'rt-160',
        label: 'Rotor, 160 mm',
        description: 'Six-bolt mount',
        hint: 'RT-160',
        group: 'Brakes',
    },
    { value: 'bc-150', label: 'Brake cable', hint: 'BC-150', group: 'Brakes' },
    {
        value: 'ch-110',
        label: 'Chain, 11-speed',
        description: 'Comes with a quick link',
        hint: 'CH-110',
        group: 'Drivetrain',
    },
    { value: 'cs-132', label: 'Cassette, 11 to 32', hint: 'CS-132', group: 'Drivetrain' },
    {
        value: 'it-28',
        label: 'Inner tube, 28 inch',
        description: 'Presta valve',
        hint: 'IT-28',
        group: 'Wheels',
    },
    { value: 'sp-292', label: 'Spoke, 292 mm', hint: 'SP-292', group: 'Wheels', disabled: true },
];
const ungroupedShelf: SearchSelectOption[] = shelf.map((item) => ({ ...item, group: undefined }));

// A tree of places, drawn flat in its own order: the depth indents, the path names.
const places: SearchSelectOption[] = [
    { value: 'workshop', label: 'Workshop', depth: 0, path: 'Workshop' },
    { value: 'bench-1', label: 'Bench 1', depth: 1, path: 'Workshop / Bench 1' },
    { value: 'bench-2', label: 'Bench 2', depth: 1, path: 'Workshop / Bench 2' },
    { value: 'drawer-a', label: 'Drawer A', depth: 2, path: 'Workshop / Bench 2 / Drawer A' },
    { value: 'drawer-b', label: 'Drawer B', depth: 2, path: 'Workshop / Bench 2 / Drawer B' },
    { value: 'store', label: 'Storeroom', depth: 0, path: 'Storeroom' },
    { value: 'shelf-1', label: 'Shelf 1', depth: 1, path: 'Storeroom / Shelf 1' },
    { value: 'rack', label: 'Wall rack', depth: 2, path: 'Storeroom / Shelf 1 / Wall rack' },
    { value: 'crate', label: 'Crate', depth: 3, path: 'Storeroom / Shelf 1 / Wall rack / Crate' },
    {
        value: 'tray',
        label: 'Tray',
        depth: 4,
        path: 'Storeroom / Shelf 1 / Wall rack / Crate / Tray',
    },
    {
        value: 'bag',
        label: 'Bag of spokes',
        depth: 5,
        path: 'Storeroom / Shelf 1 / Wall rack / Crate / Tray / Bag of spokes',
    },
];

// A job's status, each with a dot in its own colour; the label carries the meaning.
const statuses: SearchSelectOption[] = [
    { value: 'bench', label: 'On the bench', colour: 'var(--primary)' },
    { value: 'parts', label: 'Waiting for parts', colour: 'var(--warning)' },
    { value: 'ready', label: 'Ready for pick-up', colour: 'var(--success)' },
    { value: 'gone', label: 'Picked up', colour: 'var(--muted-foreground)' },
];

// A mechanic's speciality, each with a glyph drawn through `renderMark`.
const GLYPHS: Record<string, string> = {
    wheels: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
    fitting: 'M5 18a3 3 0 1 0 0-6a3 3 0 1 0 0 6M19 18a3 3 0 1 0 0-6a3 3 0 1 0 0 6M5 15l4-7h6l4 7',
    suspension: 'M4 14a8 8 0 0 1 16 0M12 14l4-4',
    frame: 'M3 7h18v12H3zM3 7l3-4h12l3 4',
};
const specialities: SearchSelectOption[] = [
    { value: 'wheels', label: 'Wheels and truing' },
    { value: 'fitting', label: 'Bike fitting' },
    { value: 'suspension', label: 'Suspension service' },
    { value: 'frame', label: 'Frame repair', disabled: true },
];
const glyph = (option: SearchSelectOption) => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-4"
    >
        <path d={GLYPHS[String(option.value)]} />
    </svg>
);

// A mechanic who left: the stored value is kept and marked unavailable.
const mechanics: SearchSelectOption[] = [
    { value: 'ines', label: 'Ines Kowalski' },
    { value: 'tomas', label: 'Tomas Rivera' },
];

/**
 * What the page hands the contrast instrument on top of the resting page. The whole panel is
 * only rendered while the list is open, so until one of these states runs, the search field, the
 * rows, the selected row's weight, the highlighted row's wash and ring, and the quick-create row
 * are all absent from the page — and the create row's ink is the figure slice A had to take by
 * hand.
 *
 * The control owns its open state and exposes no flag for it, so these drive it the way a user
 * does: a click on the trigger opens and closes it, typing into the search field narrows the
 * list, and the **pointer** moves the highlight (`onMouseMove` on the row, which is where a
 * pointer user's highlight comes from). `id` reaches the trigger button, which is how the two
 * controls are addressed here without markers of their own.
 *
 * The pointer rather than ArrowDown, and it matters beyond this family: in a browser pane
 * `document.hasFocus()` is false, so a programmatic `.focus()` raises no event and every
 * keyboard-driven highlight in this catalogue was silently absent from its reading.
 * `pointerHighlight` throws when the row does not light up, so that cannot pass as clean.
 *
 * One surface it still cannot reach is the rows' `hover:bg-muted`, because CSS `:hover` comes
 * from real pointer input and not from a dispatched event. That figure is taken by hand.
 *
 * Every helper below throws rather than returning nothing when what it reaches for is absent.
 * A state that quietly does nothing is measured as a clean surface under its own name, which
 * is a worse answer than no answer: the walk prints a throw as "Not measured", and this is the
 * only place that knows what was being looked for.
 */
const WITH_A_VALUE = 'search-select-with-a-value';
const CREATABLE = 'search-select-creatable';
const SHELF = 'search-select-shelf';
const FIRST_PAGE = 'search-select-first-page';
/** Nothing in the list matches it, so the quick-create row is the only row left. */
const UNKNOWN_NAME = 'Alex Nakamura';

/** Long enough for React to have committed what the last event set. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 8));

function trigger(id: string): HTMLElement {
    const button = document.getElementById(id);
    if (!button) throw new Error(`no search select trigger with id "${id}" on the page`);

    return button;
}

/** Opens the panel and answers with its search field, which only exists while it is open. */
async function openPanel(id: string): Promise<HTMLInputElement> {
    const button = trigger(id);
    if (button.getAttribute('aria-expanded') !== 'true') button.click();
    await settle();
    const input = document.querySelector<HTMLInputElement>('[data-testid="search-select-search"]');
    if (!input) throw new Error(`the panel of "${id}" did not open`);

    return input;
}

async function closePanel(id: string): Promise<void> {
    const button = trigger(id);
    if (button.getAttribute('aria-expanded') === 'true') button.click();
    await settle();
    if (document.querySelector('[data-testid="search-select-panel"]')) {
        throw new Error(`the panel of "${id}" did not close`);
    }
}

/**
 * Types into the open panel's search field, the way the control's own `onChange` handler sees
 * it: through the element's own value setter, because React tracks the value it last wrote and
 * ignores an event that arrives with nothing changed.
 */
async function searchFor(input: HTMLInputElement, text: string): Promise<void> {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (!set) throw new Error('the input value setter is missing');
    set.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
}

function row(selector: string, what: string): HTMLElement {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) throw new Error(`no ${what} (${selector}) on the page after the open`);

    return el;
}

const openStates: OpenState[] = [
    {
        name: 'the list open over a first page, with the line that says more match',
        open: async () => {
            await openPanel(FIRST_PAGE);
            row('[data-slot="search-select-more"]', 'line that says more match');
        },
        close: () => closePanel(FIRST_PAGE),
    },
    {
        // Opening over a value starts the highlight on that value; the pointer then takes it
        // to a row of its own, so this one state covers the plain row, the chosen row and the
        // highlighted row at once.
        name: 'the list open, one row highlighted',
        open: async () => {
            await openPanel(WITH_A_VALUE);
            await pointerHighlight(
                row('[data-testid^="search-select-option-"]', 'option row'),
                'data-active',
                'the first option row',
            );
        },
        close: () => closePanel(WITH_A_VALUE),
    },
    {
        name: 'the create row showing',
        open: async () => {
            await searchFor(await openPanel(CREATABLE), UNKNOWN_NAME);
        },
        close: () => closePanel(CREATABLE),
    },
    {
        name: 'the create row highlighted',
        open: async () => {
            await searchFor(await openPanel(CREATABLE), UNKNOWN_NAME);
            // Nothing matches, so the create row is the only row the pointer can land on.
            await pointerHighlight(
                row('[data-testid="search-select-create"]', 'quick-create row'),
                'data-active',
                'the quick-create row',
            );
        },
        close: () => closePanel(CREATABLE),
    },
    {
        // The grouped shelf over a chosen chain: the headings, the resting second lines and
        // hints, the chosen row's, and the highlighted row's on its accent fill.
        name: 'the grouped list open, a described row highlighted',
        open: async () => {
            await openPanel(SHELF);
            await pointerHighlight(
                row('[data-testid="search-select-option-bp-204"]', 'described row'),
                'data-active',
                'the brake pads row',
            );
        },
        close: () => closePanel(SHELF),
    },
];

export function SearchSelectView() {
    const [empty, setEmpty] = useState<string | number | null>(null);
    const [chosen, setChosen] = useState<string | number | null>(3);
    const [focus, setFocus] = useState<string | number | null>(null);
    const [locked, setLocked] = useState<string | number | null>(null);
    const [lockedWithValue, setLockedWithValue] = useState<string | number | null>(2);

    // Quick-create: the page owns the list, so a created entry is appended to it.
    const [created, setCreated] = useState<SearchSelectOption[]>(customers);
    const [creating, setCreating] = useState<string | number | null>(null);
    function onCreate(name: string): void {
        const value = created.length + 1;
        setCreated([...created, { value, label: name }]);
        setCreating(value);
    }

    // Server filtering: the control reports the term after a quarter of a second, the page answers.
    const [term, setTerm] = useState('');
    const served = useMemo(
        () => customers.filter((c) => c.label.toLowerCase().includes(term.trim().toLowerCase())),
        [term],
    );
    const [remote, setRemote] = useState<string | number | null>(null);

    // A first page: the page answers with four matches at the most and says when there are more.
    const [pageTerm, setPageTerm] = useState('');
    const matches = useMemo(
        () =>
            customers.filter((c) => c.label.toLowerCase().includes(pageTerm.trim().toLowerCase())),
        [pageTerm],
    );
    const firstPage = useMemo(() => matches.slice(0, PAGE), [matches]);
    const [paged, setPaged] = useState<string | number | null>(null);

    const [part, setPart] = useState<string | number | null>(null);
    const [groupedPart, setGroupedPart] = useState<string | number | null>('ch-110');
    // A job's mechanic is optional: the list offers no mechanic as its first row.
    const [mechanicOrNone, setMechanicOrNone] = useState<string | number | null>(null);
    const [place, setPlace] = useState<string | number | null>('drawer-a');
    const [status, setStatus] = useState<string | number | null>('parts');
    const [speciality, setSpeciality] = useState<string | number | null>('wheels');
    const [keptMechanic, setKeptMechanic] = useState<string | number | null>('jonas');
    // A job whose customer was removed: the stored value is kept and shown, never rewritten.
    const [keptCustomer, setKeptCustomer] = useState<string | number | null>(42);

    // Search from open: the page answers every term after a short wait, the empty one included.
    const [opened, setOpened] = useState<SearchSelectOption[]>(NONE);
    const [openedLoading, setOpenedLoading] = useState(false);
    const [openedValue, setOpenedValue] = useState<string | number | null>(null);
    const answer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    function onOpenedSearch(text: string): void {
        setOpenedLoading(true);
        clearTimeout(answer.current);
        answer.current = setTimeout(() => {
            const needle = text.trim().toLowerCase();
            setOpened(customers.filter((c) => c.label.toLowerCase().includes(needle)));
            setOpenedLoading(false);
        }, 400);
    }

    // The compact size: a filter bar above the jobs list, and the trigger's states at `sm`.
    const [filterQuery, setFilterQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState<string | number | null>('bench');
    const [filterMechanic, setFilterMechanic] = useState<string | number | null>(null);
    const [filterCustomer, setFilterCustomer] = useState<string | number | null>(null);
    function resetFilters(): void {
        setFilterQuery('');
        setFilterStatus(null);
        setFilterMechanic(null);
        setFilterCustomer(null);
    }
    const [compactChosen, setCompactChosen] = useState<string | number | null>('jonas');
    const [compactEmpty, setCompactEmpty] = useState<string | number | null>(null);

    const [customer, setCustomer] = useState<string | number | null>(null);
    const [bike, setBike] = useState('');
    const [submitted, setSubmitted] = useState(false);
    const customerError =
        submitted && customer === null ? 'Choose whose bicycle this is.' : undefined;

    return (
        <FamilyPage
            family="search-select"
            crumb="Controls · Search select"
            title="Search select"
            openStates={openStates}
            lead="A button that opens a searchable list and picks one entry from it. Open it and focus
              is in the search field: the down and up arrows move, Home and End jump,
              Enter chooses, Escape closes, and Tab closes and carries on. Focus always lands back
              on the button. A chosen value has its own clear button, a real button in the tab
              order, and the search can offer to create what it did not find."
            variants={
                <>
                    <DemoBlock
                        title="Empty, with a value, and creatable"
                        note="With a value set, a clear button sits beside the arrow. Type a name that is not
                      in the list into the creatable one and a dashed row offers to create it; the
                      page appends it and selects it."
                    >
                        <div className="grid max-w-md gap-3">
                            <SearchSelect
                                value={empty}
                                onValueChange={setEmpty}
                                options={customers}
                                placeholder="Pick a customer"
                                searchPlaceholder="Search customers…"
                            />
                            {/* These two carry the page's open states, so the contrast instrument can
                                put their panels on the page and read them. */}
                            <SearchSelect
                                id={WITH_A_VALUE}
                                value={chosen}
                                onValueChange={setChosen}
                                options={customers}
                            />
                            <SearchSelect
                                id={CREATABLE}
                                value={creating}
                                onValueChange={setCreating}
                                options={created}
                                creatable
                                placeholder="Pick or create a customer"
                                onCreate={onCreate}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Filtered by the caller"
                        note="With `serverFilter` the control stops filtering and reports the term; the page
                      answers with a shorter list. Here the page filters the same ten customers."
                    >
                        <div className="grid max-w-md gap-3">
                            <SearchSelect
                                value={remote}
                                onValueChange={setRemote}
                                options={served}
                                serverFilter
                                placeholder="Search the customer book"
                                onSearch={setTerm}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="More match than are listed"
                        note="The page answers a term with the first four of its matches, and while there are more it gives `moreText`. The line stays under the scrolling options and above the action, wraps where it has to, and is read with the number of options listed; the arrow keys pass it by."
                    >
                        <div className="grid max-w-xs gap-3">
                            <SearchSelect
                                id={FIRST_PAGE}
                                value={paged}
                                onValueChange={setPaged}
                                options={firstPage}
                                serverFilter
                                searchOnOpen
                                moreText={
                                    matches.length > PAGE
                                        ? 'More match than are listed. Type on to narrow the search.'
                                        : undefined
                                }
                                actions={pagedActions}
                                placeholder="Search the first page"
                                onSearch={setPageTerm}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Descriptions and hints"
                        note="A sentence under the label and a part number at the row's end; the search
                      matches both, so typing BP-204 finds the pads. The row is named by its label
                      and described by the other two."
                    >
                        <div className="grid max-w-md gap-3">
                            <SearchSelect
                                value={part}
                                onValueChange={setPart}
                                options={ungroupedShelf}
                                placeholder="Pick a part"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Groups"
                        note="The same parts under Brakes, Drivetrain and Wheels. The keyboard walks the rows
                      in the order they are drawn and passes over the disabled spoke; a group whose
                      parts are all filtered out loses its heading."
                    >
                        <div className="grid max-w-md gap-3">
                            <SearchSelect
                                id={SHELF}
                                value={groupedPart}
                                onValueChange={setGroupedPart}
                                options={shelf}
                                placeholder="Pick a part"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A none row"
                        note="A first row that chooses no value, shown with or without a choice and marked chosen
                      while nothing is chosen. The keyboard reaches it like any row; it is not drawn
                      while a term is typed, so the first row after typing is the first match."
                    >
                        <div className="grid max-w-md gap-3">
                            <SearchSelect
                                id="search-select-none-row"
                                value={mechanicOrNone}
                                onValueChange={setMechanicOrNone}
                                options={customers}
                                noneOption="No mechanic yet"
                                placeholder="Assign a mechanic"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A tree of places"
                        note="A flat list in tree order: each level indents one step, up to four, and each
                      row is named by its path; a deeper row starts with a muted marker. Type a
                      term and the matches are shown flat, by their path, the ancestors muted."
                    >
                        <div className="grid max-w-md gap-3">
                            <SearchSelect
                                value={place}
                                onValueChange={setPlace}
                                options={places}
                                placeholder="Pick a place"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A mark before the label"
                        note="An option's `colour` draws a dot, and `renderMark` a glyph, in the rows
                      and in the closed trigger. A mark is decoration: the label says what it means."
                    >
                        <div className="grid max-w-md gap-3">
                            <SearchSelect
                                value={status}
                                onValueChange={setStatus}
                                options={statuses}
                                placeholder="Job status"
                            />
                            <SearchSelect
                                value={speciality}
                                onValueChange={setSpeciality}
                                options={specialities}
                                placeholder="Speciality"
                                renderMark={glyph}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="An unavailable value"
                        note="A mechanic who left the workshop is no longer offered. With
                      `selectedUnavailable` the kept value is drawn in italic with a neutral tag."
                    >
                        <div className="grid max-w-md gap-3">
                            <SearchSelect
                                value={keptMechanic}
                                onValueChange={setKeptMechanic}
                                options={mechanics}
                                selectedLabel="Jonas Brandt"
                                selectedUnavailable
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A kept value"
                        note="This job's customer was removed from the book. The stored value is kept and
                      shown with the caller's own text; nothing changes until a customer is picked."
                    >
                        <div className="grid max-w-md gap-3">
                            <SearchSelect
                                value={keptCustomer}
                                onValueChange={setKeptCustomer}
                                options={customers}
                                selectedLabel="Former customer (removed)"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Search from open"
                        note="With `serverFilter` and `searchOnOpen`, opening the list asks the page for the
                      empty term at once, so the first page loads without typing. The page answers
                      after a short wait."
                    >
                        <div className="grid max-w-md gap-3">
                            <SearchSelect
                                value={openedValue}
                                onValueChange={setOpenedValue}
                                options={opened}
                                loading={openedLoading}
                                serverFilter
                                searchOnOpen
                                placeholder="Open to load the customer book"
                                onSearch={onOpenedSearch}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="The compact size, for a filter bar"
                        note='`size="sm"` draws the trigger 28px tall, the height of `Button size="sm"`, with
                      14px glyphs and the clear button moved in with them. The text, the edge, the
                      ring, the invalid edge and the fade are those of the default size, and the
                      list it opens is the same list. The bar is drawn by the page, `flex flex-wrap
                      gap-2`: 8px is the room of two rings, and on a phone it wraps.'
                    >
                        <div
                            data-testid="compact-filter-bar"
                            className="flex flex-wrap items-center gap-2"
                        >
                            <Input
                                value={filterQuery}
                                onValueChange={setFilterQuery}
                                size="sm"
                                type="search"
                                placeholder="Search jobs"
                                aria-label="Search jobs"
                                className="w-[200px]"
                            />
                            <SearchSelect
                                value={filterStatus}
                                onValueChange={setFilterStatus}
                                size="sm"
                                options={statuses}
                                placeholder="Any status"
                                aria-label="Status"
                                className="w-[150px]"
                            />
                            <SearchSelect
                                value={filterMechanic}
                                onValueChange={setFilterMechanic}
                                size="sm"
                                options={benchMechanics}
                                placeholder="Any mechanic"
                                aria-label="Mechanic"
                                className="w-[150px]"
                            />
                            <SearchSelect
                                value={filterCustomer}
                                onValueChange={setFilterCustomer}
                                size="sm"
                                options={customers}
                                placeholder="Any customer"
                                aria-label="Customer"
                                className="w-[150px]"
                            />
                            <Button size="sm" variant="outline" onClick={resetFilters}>
                                Reset
                            </Button>
                            <Button size="sm">Save view</Button>
                        </div>
                        <div
                            data-testid="compact-trigger-states"
                            className="mt-4 grid max-w-[180px] gap-3"
                        >
                            <SearchSelect
                                value={compactChosen}
                                onValueChange={setCompactChosen}
                                size="sm"
                                options={benchMechanics}
                                aria-label="Mechanic, chosen"
                            />
                            <SearchSelect
                                value={compactEmpty}
                                onValueChange={setCompactEmpty}
                                size="sm"
                                options={benchMechanics}
                                placeholder="Any mechanic"
                                aria-label="Mechanic, empty"
                            />
                            <SearchSelect
                                value={compactEmpty}
                                onValueChange={setCompactEmpty}
                                size="sm"
                                options={benchMechanics}
                                placeholder="Pick a mechanic"
                                aria-invalid="true"
                                aria-label="Mechanic, invalid"
                            />
                            <SearchSelect
                                value="jonas"
                                size="sm"
                                options={benchMechanics}
                                disabled
                                aria-label="Mechanic, disabled"
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Focus, loading, no matches and disabled"
                    note="Tab to the first control for the ring: `--ring` is the same colour as `--primary`
                      in most themes, so it stands 2px off the edge on a gap of `--background`, and
                      the resting edge is `--muted-foreground`. Press the down arrow to open it; the
                      highlighted entry carries a ring as well as a wash, because the wash alone is
                      barely there. One entry (Lena Fischer) is disabled, and the keyboard passes
                      over it."
                >
                    <div className="grid max-w-md gap-3">
                        <SearchSelect
                            value={focus}
                            onValueChange={setFocus}
                            options={customers}
                            placeholder="Focus me"
                        />
                        <SearchSelect
                            value={null}
                            options={NONE}
                            loading
                            placeholder="Click to see the loading row"
                        />
                        <SearchSelect
                            value={null}
                            options={NONE}
                            placeholder="Click to see the empty row"
                        />
                        <SearchSelect
                            value={locked}
                            onValueChange={setLocked}
                            options={customers}
                            disabled
                            placeholder="Disabled"
                        />
                        <SearchSelect
                            value={lockedWithValue}
                            onValueChange={setLockedWithValue}
                            options={customers}
                            disabled
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Among its neighbours, with an error"
                    note="A form field hands the control its `id` and the id of its message, and both land
                      on the button, so the label names it and the error is read with it. Press Save
                      with nothing chosen to see the message."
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
                        <FormField label="Customer" error={customerError}>
                            {({ id, describedBy }) => (
                                <SearchSelect
                                    id={id}
                                    value={customer}
                                    onValueChange={setCustomer}
                                    options={customers}
                                    aria-describedby={describedBy}
                                    aria-invalid={customerError ? 'true' : undefined}
                                    placeholder="Pick a customer"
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
                        <code>{`<SearchSelect
    value={customer}
    onValueChange={setCustomer}
    options={[{ value: 1, label: 'Ines Carvalho' }]}
    creatable
    onCreate={(name) => addCustomer(name)}
    chevronIcon={…}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
