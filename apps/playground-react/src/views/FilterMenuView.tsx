import { useState } from 'react';
import { Button, FilterCheckMenu, Input, Label } from '@noix-dev/brix-react';
import type { FilterCheckOption } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { appears, byTestId, goes, need, until } from '../../../playground/src/lib/mediaDrive';
import { type JobStage, repairJobs, stageLabels } from '../../../playground/src/fixtures/workshop';

/**
 * The job stages as a filter menu's options: one group (the jobs on the bench, which are two
 * stages), three leaves ahead of the fold and two behind it. The counts are counted from the
 * jobs, not written, so they follow the fixtures. It restates the Vue page's
 * `apps/playground/src/fixtures/stageFilter.ts`, whose option type is the Vue package's.
 */
const countOf = (stage: JobStage): number => repairJobs.filter((job) => job.stage === stage).length;

const leaf = (stage: JobStage): FilterCheckOption => ({
    key: stage,
    label: stageLabels[stage],
    values: [stage],
    count: countOf(stage),
});

const onTheBench: JobStage[] = ['in-workshop', 'waiting-for-part'];

const stageOptions: FilterCheckOption[] = [
    {
        key: 'on-the-bench',
        label: 'On the bench',
        values: onTheBench,
        count: onTheBench.reduce((sum, stage) => sum + countOf(stage), 0),
        children: onTheBench.map(leaf),
    },
    leaf('intake'),
    leaf('ready'),
    leaf('collected'),
    leaf('cancelled'),
];

/** Everything from this index on sits behind the reveal. */
const STAGE_FOLD = 3;

const flatOptions = stageOptions.filter((option) => option.children === undefined);
const uncounted = flatOptions.map(({ key, label, values }): FilterCheckOption => ({
    key,
    label,
    values,
}));

/**
 * The menu the open states drive is the full one: a group, a search field, a tail behind the
 * reveal, counts, and a selection so the reset, the count badge and the trigger's own wash are
 * on screen. The selection is a group's one child and a leaf, so the group is indeterminate and
 * the badge counts one entry.
 */
const DRIVEN = 'filter-driven-trigger';
const PANEL = 'filter-check-panel';

/** Throws, naming `selector` and the state, unless something in `scope` matches it. */
function within(scope: ParentNode, selector: string, what: string): HTMLElement {
    const el = scope.querySelector<HTMLElement>(selector);
    if (el === null) throw new Error(`no ${what} (${selector}) in the open surface`);

    return el;
}

async function openPanel(): Promise<HTMLElement> {
    if (byTestId(PANEL) !== null) {
        throw new Error(`the panel "${PANEL}" was already open: a state was left open`);
    }
    need(DRIVEN).click();

    return appears(PANEL, `a click on "${DRIVEN}"`);
}

async function closePanel(): Promise<void> {
    if (byTestId(PANEL) === null) return;
    need(DRIVEN).click();
    await goes(PANEL, `a second click on "${DRIVEN}"`);
}

/**
 * A row of the panel is keyed on `data-row`, which the component states from what it knows,
 * and not on the classes that happen to draw it; `~=` because a child row in the tail carries
 * both tokens. The Vue page's drive (`apps/playground/src/lib/dataDrive.ts`) keys them alike.
 */
const ROW = '[data-testid^="filter-check-row-"]';
const TAIL_ROWS = `${ROW}[data-row~="tail"]`;
const CHILD_ROWS = `${ROW}[data-row~="child"]`;

const rowsOf = (selector: string): number => document.querySelectorAll(selector).length;

/**
 * Clicks `el` only if it says it is collapsed, and waits for the rows it is named for to land.
 * Already expanded is a valid state, but only with those rows on the page.
 */
async function expand(el: HTMLElement, what: string, rows: string): Promise<void> {
    if (el.getAttribute('aria-expanded') === 'true') {
        if (rowsOf(rows) === 0) {
            throw new Error(`${what} says it is expanded but no row of ${rows} is on the page`);
        }

        return;
    }
    const before = rowsOf(rows);
    el.click();
    if (!(await until(() => rowsOf(rows) > before))) {
        throw new Error(
            `${what} gave no new row: ${before} rows before the click, ${rowsOf(rows)} after`,
        );
    }
}

/**
 * Types into the search field the way the field's own `onChange` sees it: through the element's
 * own value setter, because React tracks the value it last wrote and ignores an event that
 * arrives with nothing changed.
 */
function typeInto(input: HTMLInputElement, text: string): void {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (!set) throw new Error('the input value setter is missing');
    set.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * The two states the Vue page declares, with the same names and the same steps: the menu open
 * with its search field, its collapsed tail revealed and a group expanded (the rows, the tail's
 * muted text, the counts and the child rows' own ground), and the menu open on a query that
 * matches nothing (the empty sentence's own ink).
 */
const openStates: OpenState[] = [
    {
        name: 'the filter menu open, tail revealed, a group expanded',
        open: async () => {
            const panel = await openPanel();
            within(panel, '[data-testid="filter-check-search"]', 'search field');
            within(panel, '[data-testid="filter-check-divider"]', 'divider above the tail');
            await expand(
                within(panel, '[data-testid="filter-check-reveal"]', 'reveal button'),
                'the reveal',
                TAIL_ROWS,
            );
            await expand(
                within(panel, '[data-testid^="filter-check-group-toggle-"]', 'group toggle'),
                'the group toggle',
                CHILD_ROWS,
            );
        },
        close: closePanel,
    },
    {
        name: 'the filter menu open, a search with no match',
        open: async () => {
            const panel = await openPanel();
            const field = within(
                panel,
                '[data-testid="filter-check-search"]',
                'search field',
            ) as HTMLInputElement;
            typeInto(field, 'no such status');
            await appears('filter-check-empty', 'a query that matches nothing');
        },
        close: closePanel,
    },
];

export function FilterMenuView() {
    const [full, setFull] = useState<string[]>(['in-workshop', 'ready']);
    const [unfiltered, setUnfiltered] = useState<string[]>([]);
    const [summary, setSummary] = useState<string[]>(['intake', 'ready']);
    const [flat, setFlat] = useState<string[]>([]);
    const [query, setQuery] = useState('');

    return (
        <FamilyPage
            family="filter-check-menu"
            crumb="Data · Filter menu"
            title="Filter menu"
            openStates={openStates}
            lead="A filter dropdown of checkboxes: one level of grouping, a count beside each entry, an
              optional search field, an optional tail behind a reveal, and a reset. The model is the
              flat list of selected values, and an empty selection means unfiltered."
            variants={
                <DemoBlock
                    title="With a group, a search field and a tail"
                    note="Open it: the first group expands to its two stages, the reveal brings in the
                      finished jobs under their divider, and typing narrows every entry, the tail
                      included. The selection is one child and one leaf, so the group's box is
                      indeterminate and the badge counts one entry."
                >
                    <div className="flex items-center gap-3">
                        <FilterCheckMenu
                            value={full}
                            onValueChange={setFull}
                            label="Job stage"
                            options={stageOptions}
                            collapseAfter={STAGE_FOLD}
                            collapseLabel="Finished jobs from here"
                            searchable
                            data-testid={DRIVEN}
                        />
                        <p className="text-muted-foreground text-sm">
                            Selected:{' '}
                            <b className="text-foreground">{full.join(', ') || 'nothing'}</b>
                        </p>
                    </div>
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="Nothing selected, and a trigger that says what is"
                        note="With nothing selected the menu is unfiltered and the trigger is plain. A trigger
                      label can summarise the selection instead of repeating the heading."
                    >
                        <div className="flex flex-wrap items-center gap-3">
                            <FilterCheckMenu
                                value={unfiltered}
                                onValueChange={setUnfiltered}
                                label="Job stage"
                                options={stageOptions}
                            />
                            <FilterCheckMenu
                                value={summary}
                                onValueChange={setSummary}
                                label="Job stage"
                                triggerLabel={`Only: ${summary.length} stages`}
                                options={flatOptions}
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Flat, without counts"
                        note="Entries with no `count` draw none, and a menu with no `collapseAfter` has no
                      reveal."
                    >
                        <FilterCheckMenu
                            value={flat}
                            onValueChange={setFlat}
                            label="Stage"
                            options={uncounted}
                        />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="In a filter bar"
                    note="Beside a search field and a button, which is where the trigger's height and
                      border are judged."
                >
                    <div className="flex flex-wrap items-end gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="filter-bar-query">Search jobs</Label>
                            <Input
                                id="filter-bar-query"
                                value={query}
                                onValueChange={setQuery}
                                className="w-56"
                                placeholder="Tag, bike or customer"
                            />
                        </div>
                        <FilterCheckMenu
                            value={unfiltered}
                            onValueChange={setUnfiltered}
                            label="Job stage"
                            options={stageOptions}
                        />
                        <Button variant="outline" size="sm" onClick={() => setQuery('')}>
                            Clear
                        </Button>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { FilterCheckMenu } from '@noix-dev/brix-react';

<FilterCheckMenu
  value={stages}
  onValueChange={setStages}
  label="Job stage"
  options={options}
  collapseAfter={3}
  searchable
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
