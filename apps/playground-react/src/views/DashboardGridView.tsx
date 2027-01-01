import { firstFreePlace, normaliseLayout, type DashboardItem } from '@noix-dev/brix-core';
import { useState } from 'react';
import {
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    DashboardGrid,
    Sparkline,
    StatTile,
    SwitchField,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { need, until } from '../../../playground/src/lib/mediaDrive';

type Widget = DashboardItem & { kind: 'tile' | 'trend' | 'due'; value?: string };

/** The workshop overview of the approved page: four tiles, a trend and the jobs due today. */
const OVERVIEW: Widget[] = [
    { id: 'bench', label: 'On the bench', kind: 'tile', value: '12', x: 0, y: 0, w: 3, h: 2 },
    { id: 'ready', label: 'Ready for pick-up', kind: 'tile', value: '5', x: 3, y: 0, w: 3, h: 2 },
    {
        id: 'parts',
        label: 'Parts below reorder level',
        kind: 'tile',
        value: '3',
        x: 6,
        y: 0,
        w: 3,
        h: 2,
    },
    {
        id: 'turnaround',
        label: 'Average turnaround',
        kind: 'tile',
        value: '2.4 days',
        x: 9,
        y: 0,
        w: 3,
        h: 2,
    },
    {
        id: 'trend',
        label: 'Jobs in, last 8 weeks',
        kind: 'trend',
        x: 0,
        y: 2,
        w: 8,
        h: 4,
        minW: 4,
        minH: 3,
    },
    { id: 'due', label: 'Due today', kind: 'due', x: 8, y: 2, w: 4, h: 4, minW: 3, minH: 3 },
];

/** What "Add a widget" offers once the overview's own widgets are all on it. */
const SPARE: Widget[] = [
    { id: 'waiting', label: 'Waiting for parts', kind: 'tile', value: '7', x: 0, y: 0, w: 3, h: 2 },
    { id: 'collected', label: 'Collected today', kind: 'tile', value: '4', x: 0, y: 0, w: 3, h: 2 },
];

const JOBS_IN = [18, 22, 19, 25, 21, 27, 24, 29];
const DUE = [
    '#1042 · Mara Linden · brake service',
    '#1043 · Tomás Oyelaran · motor check',
    '#1044 · Pavel Idris · bar tape',
    '#1048 · Jonas Brandt · new chain',
];

/** 24×24 stroke glyphs, as the `d` of each path. */
const PLUS = ['M12 5v14', 'M5 12h14'];
const CLOSE = ['M18 6 6 18', 'm6 6 12 12'];
const PEN = ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'];

function Glyph({ paths }: { paths: string[] }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {paths.map((d) => (
                <path key={d} d={d} />
            ))}
        </svg>
    );
}

/** Three widgets above one another; without the first, the two below it leave a gap. */
const STACKED: Widget[] = [
    { ...OVERVIEW[2]!, x: 0, y: 0, w: 6, h: 2 },
    { ...OVERVIEW[4]!, value: '29', x: 0, y: 2, w: 6, h: 3 },
    { ...OVERVIEW[5]!, value: '2', x: 6, y: 0, w: 6, h: 3 },
    { ...OVERVIEW[3]!, x: 6, y: 5, w: 6, h: 2 },
];

/** Four tiles, each one row high, in a grid of 80px rows. */
const LOW: Widget[] = OVERVIEW.slice(0, 4).map((widget, index) => ({
    ...widget,
    x: index * 3,
    y: 0,
    w: 3,
    h: 1,
    minH: 1,
}));

const copy = (widgets: Widget[]) => widgets.map((widget) => ({ ...widget }));

const strips = (): number =>
    need('dg-overview').querySelectorAll('[data-slot="dashboard-grid-strip"]').length;
const arrange = (): HTMLElement => {
    const found = need('dg-controls').querySelector<HTMLElement>('[role="switch"]');
    if (found === null) throw new Error('the overview has no Arrange switch');
    return found;
};

/**
 * Edit mode at rest: the guides, the strips and the handles, which the plain view does not draw.
 * A carry by the keys is not declared: it needs a focused document, which a browser pane does not
 * have, and a pointer drag ends at its release; both draw on the grounds edit mode at rest draws,
 * with the carried widget's `--primary` ring, an entry against a card.
 */
const openStates: OpenState[] = [
    {
        name: 'edit mode at rest: guides, strips and handles',
        open: async () => {
            if (strips() > 0) throw new Error('edit mode was already on: a state was left open');
            arrange().click();
            if (!(await until(() => strips() > 0))) {
                throw new Error('the Arrange switch did not draw the strips');
            }
        },
        close: async () => {
            if (strips() > 0) arrange().click();
            await until(() => strips() === 0);
        },
    },
];

function Content({ item }: { item: Widget }) {
    if (item.kind === 'tile') return <StatTile label={item.label} value={item.value ?? null} />;
    return (
        <Card className="h-full">
            <CardHeader>
                <CardTitle>{item.label}</CardTitle>
            </CardHeader>
            <CardContent>
                {item.kind === 'trend' ? (
                    <Sparkline label="Jobs in per week, last 8 weeks" values={JOBS_IN} />
                ) : (
                    <ul className="grid gap-1.5 text-sm">
                        {DUE.map((job) => (
                            <li key={job}>{job}</li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
    );
}

export function DashboardGridView() {
    const [editing, setEditing] = useState(false);
    const [layout, setLayout] = useState<Widget[]>(() => copy(OVERVIEW));
    const [said, setSaid] = useState('');
    const [narrow, setNarrow] = useState<Widget[]>(() => copy(OVERVIEW.slice(0, 4)));
    const [empty, setEmpty] = useState<Widget[]>([]);
    const [arrangeable, setArrangeable] = useState(true);
    const [formLayout, setFormLayout] = useState<Widget[]>(() =>
        copy(OVERVIEW.slice(0, 3)).map((widget, at) => ({ ...widget, x: at * 4, w: 4 })),
    );

    const [stacked, setStacked] = useState<Widget[]>(() => copy(STACKED));
    const [closeGaps, setCloseGaps] = useState(true);
    const [low, setLow] = useState<Widget[]>(() => copy(LOW));
    const [stripOver, setStripOver] = useState(true);
    const compact = closeGaps ? 'vertical' : undefined;
    const hasParts = stacked.some((widget) => widget.id === 'parts');

    /** Removes the parts tile, or puts it in the first free place of the layout as it is drawn. */
    const toggleParts = () => {
        const [parts] = STACKED;
        if (hasParts) {
            setStacked(stacked.filter((widget) => widget.id !== parts!.id));
            return;
        }
        const drawn = normaliseLayout(stacked, 12, compact);
        setStacked([...drawn, { ...parts!, ...firstFreePlace(drawn, parts!, 12) }]);
    };

    const add = () => {
        const next = [...OVERVIEW, ...SPARE].find(
            (widget) => !layout.some((placed) => placed.id === widget.id),
        );
        if (next === undefined) {
            setSaid('Every widget is on the overview.');
            return;
        }
        const at = firstFreePlace(layout, { w: next.w, h: next.h }, 12);
        setLayout([...layout, { ...next, ...at }]);
        setSaid(`${next.label} added.`);
    };
    const remove = (widget: Widget) => {
        setLayout(layout.filter((placed) => placed.id !== widget.id));
        setSaid(`${widget.label} removed.`);
    };

    return (
        <FamilyPage
            family="dashboard-grid"
            crumb="Data · Dashboard grid"
            title="Dashboard grid"
            openStates={openStates}
            lead="Widgets placed on a column grid with a fixed row height. The plain view draws nothing of its own. Edit mode draws a guide per column and a strip above each widget with a move handle and the caller's controls, and a resize handle in its corner. Space picks a widget up, the arrow keys move it or change its size, what is in the way is pushed down, and Space drops it. A pointer drags either handle the same way."
            variants={
                <>
                    <DemoBlock
                        title="The workshop overview"
                        note="Four stat tiles, a trend and the jobs due today, on 12 columns of 56px rows. Arrange turns edit mode on: each widget takes a 32px strip on `--popover` with the grip, a settings and a remove button, and a resize handle in its corner; the guides are the board tray's 40% `--muted` wash."
                    >
                        <div className="grid gap-3">
                            <div
                                data-testid="dg-controls"
                                className="flex flex-wrap items-center gap-3"
                            >
                                <SwitchField
                                    value={editing}
                                    onValueChange={setEditing}
                                    label="Arrange"
                                />
                                <Button variant="outline" size="sm" onClick={add}>
                                    <Glyph paths={PLUS} />
                                    Add a widget
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        setLayout([]);
                                        setSaid('The overview is empty.');
                                    }}
                                >
                                    Clear
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        setLayout(copy(OVERVIEW));
                                        setSaid('');
                                    }}
                                >
                                    Reset
                                </Button>
                                <span
                                    data-testid="dg-said"
                                    className="text-muted-foreground text-sm"
                                    role="status"
                                >
                                    {said}
                                </span>
                            </div>
                            <div data-testid="dg-overview">
                                <DashboardGrid
                                    value={layout}
                                    onValueChange={setLayout}
                                    editing={editing}
                                    label="Workshop overview"
                                    item={(item) => <Content item={item} />}
                                    chrome={(item) => (
                                        <>
                                            <Button
                                                variant="ghost"
                                                size="icon-xs"
                                                aria-label={`Settings for ${item.label}`}
                                                onClick={() =>
                                                    setSaid(
                                                        `${item.label} has no settings in this demo.`,
                                                    )
                                                }
                                            >
                                                <Glyph paths={PEN} />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon-xs"
                                                aria-label={`Remove ${item.label}`}
                                                onClick={() => remove(item)}
                                            >
                                                <Glyph paths={CLOSE} />
                                            </Button>
                                        </>
                                    )}
                                    empty={() => (
                                        <div className="grid justify-items-center gap-2">
                                            <span>Nothing on the overview yet.</span>
                                            <Button variant="outline" size="sm" onClick={add}>
                                                Add a widget
                                            </Button>
                                        </div>
                                    )}
                                />
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="No gaps"
                        note="With `compact` set to `vertical` every widget rises until it touches the top or a widget above it: the caller's layout here has a gap on the right, and removing the parts tile leaves one on the left. With the switch off both stay. A carry goes to the row the widget ends in."
                    >
                        <div className="grid gap-3" data-testid="dg-compact">
                            <div className="flex flex-wrap items-center gap-3">
                                <SwitchField
                                    value={closeGaps}
                                    onValueChange={setCloseGaps}
                                    label="Close the gaps"
                                />
                                <Button variant="outline" size="sm" onClick={toggleParts}>
                                    {hasParts ? 'Remove the parts tile' : 'Put the parts tile back'}
                                </Button>
                            </div>
                            <DashboardGrid
                                value={stacked}
                                onValueChange={setStacked}
                                editing
                                compact={compact}
                                label="An overview without gaps"
                                item={(item) => (
                                    <StatTile label={item.label} value={item.value ?? null} />
                                )}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Tiles one row high"
                        note="`strip` set to `over` lays the edit strip over the first 32px of a widget, where a tile prints its label, and the strip prints that label instead: a tile one row of 80px high keeps its number whole. Switched off, the strip takes its 36px from the tile."
                    >
                        <div className="grid gap-3" data-testid="dg-low">
                            <div className="flex flex-wrap items-center gap-3">
                                <SwitchField
                                    value={stripOver}
                                    onValueChange={setStripOver}
                                    label="The strip over the tile"
                                />
                                <Button variant="ghost" size="sm" onClick={() => setLow(copy(LOW))}>
                                    Reset
                                </Button>
                            </div>
                            <DashboardGrid
                                value={low}
                                onValueChange={setLow}
                                editing
                                strip={stripOver ? 'over' : 'above'}
                                rowHeight={80}
                                label="An overview of low tiles"
                                item={(item) => (
                                    <StatTile label={item.label} value={item.value ?? null} />
                                )}
                                chrome={(item) => (
                                    <>
                                        <Button
                                            variant="ghost"
                                            size="icon-xs"
                                            aria-label={`Settings for ${item.label}`}
                                            onClick={() =>
                                                setSaid(
                                                    `${item.label} has no settings in this demo.`,
                                                )
                                            }
                                        >
                                            <Glyph paths={PEN} />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon-xs"
                                            aria-label={`Remove ${item.label}`}
                                            onClick={() =>
                                                setLow(
                                                    low.filter((widget) => widget.id !== item.id),
                                                )
                                            }
                                        >
                                            <Glyph paths={CLOSE} />
                                        </Button>
                                    </>
                                )}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Moving and resizing"
                        note="Tab to a widget's grip above, after Arrange, and press Space: the widget takes a 2px `--primary` ring, a hint bar names the keys, and each step is said with the widgets it pushed down. On the corner handle the arrows change the size, with a readout, and stop at the widget's limits. Or drag a grip: the widget stays as a ghost at 40%, a copy follows the pointer and a dashed slot marks its cell."
                    >
                        <p className="text-muted-foreground text-sm">
                            The overview above is the live example; its announcements are read in a
                            polite live region inside the grid. The control size picker in the top
                            bar makes the handles 44px for touch.
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Empty"
                        note="With no widgets the grid says so inside its box; in edit mode the box is dashed, and the `empty` slot can offer a way to add one."
                    >
                        <DashboardGrid
                            value={empty}
                            onValueChange={setEmpty}
                            editing
                            label="An empty overview"
                            empty={() => 'Nothing on this overview yet.'}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="A narrow frame"
                        note="Below `collapseBelow` (md) of its own width the grid is one column in reading order, each widget its own height, and edit mode says that arranging needs a wider screen instead of drawing the handles."
                    >
                        <div data-testid="dg-narrow" className="max-w-[390px]">
                            <DashboardGrid
                                value={narrow}
                                onValueChange={setNarrow}
                                editing
                                label="The overview on a phone"
                                item={(item) => (
                                    <StatTile label={item.label} value={item.value ?? null} />
                                )}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a setting"
                    note="A dashboard grid is not a form control; a setting beside it decides whether its widgets can be arranged."
                >
                    <div className="grid gap-3">
                        <SwitchField
                            value={arrangeable}
                            onValueChange={setArrangeable}
                            label="Widgets can be arranged"
                        />
                        <DashboardGrid
                            value={formLayout}
                            onValueChange={setFormLayout}
                            editing={arrangeable}
                            label="A smaller overview"
                            item={(item) => (
                                <StatTile label={item.label} value={item.value ?? null} />
                            )}
                        />
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<DashboardGrid
    value={layout}
    onValueChange={setLayout}
    editing={editing}
    label="Workshop overview"
    item={(item) => <StatTile label={item.label} value={item.value} />}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
