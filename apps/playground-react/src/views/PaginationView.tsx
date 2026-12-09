import { useState } from 'react';
import {
    Button,
    FormField,
    Input,
    Pagination,
    Table,
    TableBody,
    TableCell,
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-react';
import { SHOW_ALL_LIMIT, type PerPageChoice } from '@noix-dev/brix-core';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { spareParts } from '../../../playground/src/fixtures/workshop';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

// The first demo: a controlled pager over a made-up total, the way a list view holds one. The
// pager reports what was asked for; this page applies it, and a pick of "all" becomes the
// server's cap rather than a stored size.
const total = 312;

// The stress case: a list a filter narrows while this page still holds the page it was on.
// It does NOT clamp its own page, on purpose: the pager is the thing shown, and a parent that
// is slow to correct itself is exactly the case it must not lie in.
const PART_PAGE_SIZE = 5;

// Your own sizes: a list view that offers its own steps and words its own range.
const ownSizes = [10, 25, 50, 100] as const;
const ownTotal = 412;
function jobsRange(from: number, to: number, count: number): string {
    return count === 0 ? 'No jobs' : `${from}–${to} of ${count} jobs`;
}

/**
 * What the page hands the contrast instrument on top of the resting page. The page-size menu
 * and the show-all prompt draw nothing until they are open, and both are portalled to
 * `document.body`, so without these states the menu panel and the dialog panel (`--popover`, a
 * different ground from the page and in dark a lighter one) would be measured as a page with
 * neither on it.
 *
 * Both are driven the way a person drives them, through the first pager of "Variants": the
 * menu is opened by a key on its button (the menu engine opens a pointer on `pointerdown` and a
 * keyboard on `keydown`, and a key is the same event in a browser and in jsdom), and the prompt
 * is that menu's "show all" row chosen with Enter, which is the only route the component has
 * to it.
 *
 * Every lookup happens when the state is **driven**, not when it is declared. Each throws,
 * naming the identifier it looked for, when it is absent: a state that quietly does nothing is
 * measured as a clean surface under its own name, and the walk prints a throw as "Not
 * measured".
 */
const MEASURED = 'pager-measured';
const triggerId = 'page-size-select';
const menuRowId = 'page-size-option-all';
const promptId = 'page-show-all-dialog';

const byId = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const triggerOfMeasured = (): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${MEASURED}"] [data-testid="${triggerId}"]`);

/** The engine mounts its content a tick or two after the key; wait for it, briefly. */
async function until(find: () => HTMLElement | null, present: boolean): Promise<void> {
    for (let tries = 0; tries < 30 && (find() !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

const key = (target: HTMLElement, name: string): void => {
    target.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    );
};

async function openMenu(): Promise<HTMLElement> {
    const button = triggerOfMeasured();
    if (button === null) {
        throw new Error(
            `no size button with data-testid "${triggerId}" inside "${MEASURED}" on the page`,
        );
    }
    button.focus({ preventScroll: true });
    key(button, 'ArrowDown');
    await until(() => byId(menuRowId), true);
    const row = byId(menuRowId);
    if (row === null) {
        throw new Error(`no menu row with data-testid "${menuRowId}" on the page after open`);
    }
    return row;
}

const openStates: OpenState[] = [
    {
        name: 'the page-size menu open',
        open: async () => {
            await openMenu();
        },
        close: async () => {
            const row = byId(menuRowId);
            if (row === null) {
                return;
            }
            key(row, 'Escape');
            await until(() => byId(menuRowId), false);
        },
    },
    {
        name: 'the show-all prompt open',
        open: async () => {
            const row = await openMenu();
            // Focus the row, then choose it: Enter is what chooses a row from a keyboard.
            row.focus({ preventScroll: true });
            key(row, 'Enter');
            await until(() => byId(promptId), true);
            if (byId(promptId) === null) {
                throw new Error(`no prompt with data-testid "${promptId}" on the page after open`);
            }
        },
        close: async () => {
            const prompt = byId(promptId);
            if (prompt === null) {
                return;
            }
            key(prompt, 'Escape');
            await until(() => byId(promptId), false);
        },
    },
];

export function PaginationView() {
    const [page, setPage] = useState(2);
    const [perPage, setPerPageValue] = useState(25);
    const [showAll, setShowAll] = useState(false);
    const lastPage = Math.max(1, Math.ceil(total / perPage));

    function setPerPage(choice: PerPageChoice): void {
        setShowAll(choice === 'all');
        setPerPageValue(choice === 'all' ? SHOW_ALL_LIMIT : choice);
        // The list resets to its first page itself; the pager never also says so.
        setPage(1);
    }

    const [ownPage, setOwnPage] = useState(1);
    const [ownPerPage, setOwnPerPage] = useState<number>(100);
    const ownLastPage = Math.max(1, Math.ceil(ownTotal / ownPerPage));

    function pickOwnSize(choice: (typeof ownSizes)[number] | 'all'): void {
        setOwnPerPage(choice === 'all' ? SHOW_ALL_LIMIT : choice);
        setOwnPage(1);
    }

    // Numbered page buttons: the parts on the shelf, 287 of them, twelve pages of 25.
    const [shelfPage, setShelfPage] = useState(7);
    const [filter, setFilter] = useState('');
    const [partsPage, setPartsPage] = useState(3);
    const matching = spareParts.filter((part) =>
        part.name.toLowerCase().includes(filter.trim().toLowerCase()),
    );
    const partsLastPage = Math.max(1, Math.ceil(matching.length / PART_PAGE_SIZE));
    const visibleParts = matching.slice(
        (partsPage - 1) * PART_PAGE_SIZE,
        partsPage * PART_PAGE_SIZE,
    );

    return (
        <FamilyPage
            family="pagination"
            crumb="Structure & overlays · Pagination"
            title="Pagination"
            openStates={openStates}
            lead="The strip under a list: which entries are showing, an optional switch for how many
              per page, and the two arrows. It reports what was asked for and holds nothing: the
              page, the size and the fetching are the list's. It never shows a page that does not
              exist, and picking every entry asks first, because that loads five hundred rows."
            variants={
                <>
                    <DemoBlock
                        title="With the size switch, and without"
                        note="The first has the switch: a button that names the size in use opens a short
                      menu above it, with a tick on the current size and 'show all' set apart below
                      a line. Arrow keys walk the rows and commit nothing; Enter or a click
                      chooses. Choosing 'show all' asks first. The second has no switch."
                    >
                        <div className="grid max-w-xl gap-4">
                            <Pagination
                                data-testid={MEASURED}
                                currentPage={page}
                                lastPage={lastPage}
                                total={total}
                                perPage={perPage}
                                showAll={showAll}
                                pageSizeSwitch
                                onPageChange={setPage}
                                onPerPageChange={setPerPage}
                            />
                            <Pagination currentPage={2} lastPage={4} total={83} perPage={25} />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="With numbered page buttons"
                        note="The page text becomes a row of page buttons: seven places at most, the first
                      and the last page always, the current one with a primary edge, an ellipsis
                      for the pages left out. The arrows stay. The second pager sits in a narrow
                      card: below 30rem of its own width the row folds back to the page text."
                    >
                        <div className="grid max-w-xl gap-4" data-testid="pagination-page-buttons">
                            <Pagination
                                currentPage={shelfPage}
                                lastPage={12}
                                total={287}
                                perPage={25}
                                pageButtons
                                onPageChange={setShelfPage}
                            />
                            <div className="border-border max-w-64 rounded-lg border p-3">
                                <Pagination
                                    currentPage={shelfPage}
                                    lastPage={12}
                                    total={287}
                                    perPage={25}
                                    pageButtons
                                    onPageChange={setShelfPage}
                                />
                            </div>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Nothing, one page, and a page past the end"
                        note="No entries reads as page 1 of 1 and both arrows are off. One page keeps its
                      whole range and has nowhere to go. The third is a pager that was handed page 7
                      of a result that now has 2: it shows page 2, with that page's range, and its
                      arrow steps from there."
                    >
                        <div className="grid max-w-xl gap-4">
                            <Pagination currentPage={1} lastPage={0} total={0} perPage={25} />
                            <Pagination currentPage={1} lastPage={1} total={10} perPage={25} />
                            <Pagination currentPage={7} lastPage={2} total={40} perPage={25} />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Showing everything, past the cap"
                        note="While the list shows all, the switch reads 'All'. With more than the cap
                      behind it a line says so, and the arrows still walk what is left."
                    >
                        <div className="grid max-w-xl gap-4">
                            <Pagination
                                currentPage={1}
                                lastPage={3}
                                total={1234}
                                perPage={500}
                                showAll
                                pageSizeSwitch
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Your own sizes and wording"
                        note="The first offers 10, 25, 50 and 100 and words its own range. The second was handed 200, a size it does not offer: the button names 200 and no row is ticked."
                    >
                        <div className="grid max-w-xl gap-4">
                            <Pagination
                                currentPage={ownPage}
                                lastPage={ownLastPage}
                                total={ownTotal}
                                perPage={ownPerPage}
                                pageSizes={ownSizes}
                                rangeLabel={jobsRange}
                                pageSizeSwitch
                                onPageChange={setOwnPage}
                                onPerPageChange={pickOwnSize}
                            />
                            <Pagination
                                currentPage={1}
                                lastPage={3}
                                total={412}
                                perPage={200}
                                pageSizes={ownSizes}
                                rangeLabel={jobsRange}
                                pageSizeSwitch
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Its own glyphs"
                        note="The arrows and the chevron on the size button are node props. These replace all three."
                    >
                        <div className="grid max-w-xl gap-4">
                            <Pagination
                                currentPage={2}
                                lastPage={4}
                                total={83}
                                perPage={25}
                                pageSizeSwitch
                                previousIcon={<span aria-hidden="true">&larr;</span>}
                                nextIcon={<span aria-hidden="true">&rarr;</span>}
                                triggerIcon={<span aria-hidden="true">+</span>}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Under a list that a filter narrows"
                    note="The list holds page 3 of three. Narrow it with the filter and this page does
                      not correct its own page, so the page it holds is past the end. The pager shows
                      the last page, steps back from there, and asks this page for it once with
                      `onPageChange`; this demo applies that, as a real list does, so the table moves
                      to the last page that has rows. Hold page 3 puts it past the end again, and
                      the pager asks once more."
                >
                    <div className="grid max-w-xl gap-3">
                        <FormField label="Filter the parts">
                            {({ id }) => (
                                <Input
                                    id={id}
                                    value={filter}
                                    onValueChange={setFilter}
                                    placeholder='Try "brake"'
                                />
                            )}
                        </FormField>
                        <Table containerClass="border-border rounded-lg border">
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Shelf</TableHead>
                                    <TableHead>Part</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {visibleParts.length === 0 && (
                                    <TableEmpty colspan={2}>Nothing on this page.</TableEmpty>
                                )}
                                {visibleParts.map((part) => (
                                    <TableRow key={part.sku}>
                                        <TableCell className="font-mono text-xs">
                                            {part.sku}
                                        </TableCell>
                                        <TableCell>{part.name}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        <Pagination
                            currentPage={partsPage}
                            lastPage={partsLastPage}
                            total={matching.length}
                            perPage={PART_PAGE_SIZE}
                            onPageChange={setPartsPage}
                        />
                        <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={() => setPartsPage(3)}>
                                Hold page 3
                            </Button>
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<Pagination
  currentPage={page}
  lastPage={lastPage}
  total={total}
  perPage={perPage}
  showAll={showAll}
  pageSizeSwitch
  onPageChange={setPage}
  onPerPageChange={setPerPage}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
