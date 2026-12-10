import {
    ActiveFilters,
    Button,
    Chip,
    ColumnMenu,
    FilterBar,
    FilterCheckMenu,
    ResultCount,
    SearchField,
    type ActiveFilter,
    type DataTableColumn,
    type FilterCheckOption,
} from '@noix-dev/brix-react';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const QUICK = ['Ready', 'Waiting for parts', 'Overdue'];
const MECHANICS: FilterCheckOption[] = [
    { key: 'pavel', label: 'Pavel Idris', values: ['pavel'] },
    { key: 'mara', label: 'Mara Linden', values: ['mara'] },
];
const COLUMNS: DataTableColumn[] = [
    { key: 'job', label: 'Job', alwaysVisible: true },
    { key: 'customer', label: 'Customer' },
    { key: 'work', label: 'Work' },
    { key: 'mechanic', label: 'Mechanic' },
];
/** The page's answer: a fixed figure per number of filters, standing in for a real query. */
const SHOWN = [137, 48, 36, 24, 12];

export function FilterBarView() {
    const [query, setQuery] = useState('brake');
    const [pressed, setPressed] = useState<string[]>(['Ready']);
    const [mechanics, setMechanics] = useState<string[]>([]);
    const [visible, setVisible] = useState(COLUMNS.map((column) => column.key));
    // The folded bar's quick filters are the page's state: the fold unmounts them while it is shut.
    const [foldedPressed, setFoldedPressed] = useState<string[]>(['Ready']);
    const [pills, setPills] = useState<ActiveFilter[]>([
        { id: 'mechanic', label: 'Mechanic: Pavel Idris' },
        { id: 'booked', label: 'Booked: this week' },
    ]);

    const filtered = query !== '' || pressed.length > 0 || pills.length > 0;
    const active = (query !== '' ? 1 : 0) + pressed.length + pills.length;
    const shown = SHOWN[Math.min(active, SHOWN.length - 1)]!;
    const toggle = (name: string, on: boolean) =>
        setPressed(on ? [...pressed, name] : pressed.filter((pressedName) => pressedName !== name));
    const reset = () => {
        setQuery('');
        setPressed([]);
        setPills([]);
    };

    return (
        <FamilyPage
            family="filter-bar"
            crumb="Data · Filter bar"
            title="Filter bar"
            lead="The parts of a table's toolbar: a row for the search field, the quick filters, the
              filter menus and the page's actions, and a second row that is there only while
              something is filtered, with the filters as removable pills and the count. Every part
              reports to the page, which filters."
            variants={
                <DemoBlock
                    title="The bar in a table's toolbar"
                    note="Remove both pills, clear the field and release the quick filter: the second
                      row goes and focus moves to the field. Below the `md` breakpoint the bar
                      folds behind a Filter button."
                >
                    <div className="border-border rounded-xl border">
                        <FilterBar
                            label="Filter jobs"
                            activeCount={active}
                            onReset={reset}
                            search={
                                <SearchField
                                    value={query}
                                    onValueChange={setQuery}
                                    label="Search jobs"
                                />
                            }
                            actions={
                                <>
                                    <Button variant="ghost" size="sm">
                                        Export
                                    </Button>
                                    <Button size="sm">New job</Button>
                                </>
                            }
                            active={
                                filtered ? (
                                    <ActiveFilters
                                        filters={pills}
                                        onRemove={(id) =>
                                            setPills(pills.filter((pill) => pill.id !== id))
                                        }
                                    />
                                ) : null
                            }
                            count={
                                filtered ? (
                                    <ResultCount shown={shown} total={137} noun="jobs" />
                                ) : null
                            }
                        >
                            {QUICK.map((name) => (
                                <Chip
                                    key={name}
                                    kind="toggle"
                                    label={name}
                                    pressed={pressed.includes(name)}
                                    onPressedChange={(on) => toggle(name, on)}
                                />
                            ))}
                            <FilterCheckMenu
                                label="Mechanic"
                                options={MECHANICS}
                                value={mechanics}
                                onValueChange={setMechanics}
                            />
                            <ColumnMenu
                                columns={COLUMNS}
                                visibleKeys={visible}
                                onVisibleKeysChange={setVisible}
                            />
                        </FilterBar>
                    </div>
                </DemoBlock>
            }
            states={
                <DemoBlock
                    title="Nothing filtered"
                    note="With nothing filtered the second row is not drawn; the total is the table's
                      own footer."
                >
                    <div className="border-border rounded-xl border">
                        <FilterBar
                            label="Filter parts"
                            search={<SearchField label="Search parts" placeholder="Search parts" />}
                        >
                            <Chip kind="toggle" label="In stock" />
                        </FilterBar>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Folded, as on a phone"
                    note="`foldBelow` is `2xl` here, so the bar folds on any screen narrower than
                      1536px: the field keeps the first row and Filter carries the count, in its
                      pill and in its name, and the result count and Reset stay under it. Open,
                      the filters and the pills are drawn in the flow between the two."
                >
                    <div className="border-border max-w-sm rounded-xl border">
                        <FilterBar
                            label="Filter jobs, folded"
                            foldBelow="2xl"
                            activeCount={2}
                            search={<SearchField defaultValue="brake" label="Search jobs" />}
                            active={
                                <ActiveFilters
                                    filters={[{ id: 'mechanic', label: 'Mechanic: Pavel Idris' }]}
                                />
                            }
                            count={<ResultCount shown={12} total={137} noun="jobs" />}
                        >
                            {['Ready', 'Overdue'].map((name) => (
                                <Chip
                                    key={name}
                                    kind="toggle"
                                    label={name}
                                    pressed={foldedPressed.includes(name)}
                                    onPressedChange={(on) =>
                                        setFoldedPressed(
                                            on
                                                ? [...foldedPressed, name]
                                                : foldedPressed.filter((other) => other !== name),
                                        )
                                    }
                                />
                            ))}
                        </FilterBar>
                    </div>
                </DemoBlock>
            }
            usage={
                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                    <code>{`<FilterBar
  label="Filter jobs"
  activeCount={2}
  onReset={clear}
  search={<SearchField value={query} onValueChange={setQuery} label="Search jobs" />}
  active={filtered ? <ActiveFilters filters={pills} onRemove={drop} /> : null}
  count={filtered ? <ResultCount shown={12} total={137} noun="jobs" /> : null}
/>`}</code>
                </pre>
            }
        />
    );
}
