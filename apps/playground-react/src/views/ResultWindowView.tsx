import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
    Button,
    Keycap,
    ResultWindow,
    ResultWindowTrigger,
    type ResultRow,
    type ResultSection,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

interface Entry {
    id: string;
    label: string;
    secondary: string;
    opens: string;
    kind: 'orders' | 'customers' | 'pages';
}

const records: Entry[] = [
    {
        id: 'o1',
        label: 'Frame ready for pickup',
        secondary: 'Order 2041',
        opens: '/orders/2041',
        kind: 'orders',
    },
    {
        id: 'o2',
        label: 'Rear wheel delivered',
        secondary: 'Order 2042',
        opens: '/orders/2042',
        kind: 'orders',
    },
    {
        id: 'o3',
        label: 'Brake pads running low',
        secondary: 'Order 2043',
        opens: '/orders/2043',
        kind: 'orders',
    },
    {
        id: 'c1',
        label: 'Ines Frame',
        secondary: 'ines@example.test',
        opens: '/customers/7',
        kind: 'customers',
    },
    {
        id: 'p1',
        label: 'Settings',
        secondary: 'Workshop preferences',
        opens: '/settings',
        kind: 'pages',
    },
    {
        id: 'p2',
        label: 'Order list',
        secondary: 'All open orders',
        opens: '/orders',
        kind: 'pages',
    },
];

const groups: { key: Entry['kind']; heading: string }[] = [
    { key: 'orders', heading: 'Orders' },
    { key: 'customers', heading: 'Customers' },
    { key: 'pages', heading: 'Pages' },
];

/**
 * This page does the matching the family refuses to: a row matches when every term of the query
 * is in its label or its secondary line. A group with no match is handed over empty on purpose,
 * so the window's no-heading rule is on screen.
 */
function answer(query: string): ResultSection[] {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    return groups.map(({ key, heading }) => ({
        key,
        heading,
        rows: records
            .filter((record) => record.kind === key)
            .filter((record) =>
                terms.every((term) =>
                    `${record.label} ${record.secondary}`.toLowerCase().includes(term),
                ),
            )
            .map(({ id, label, secondary, opens }) => ({ id, label, secondary, opens })),
    }));
}

/**
 * The three windows the open states drive, as flags outside the component: a state is declared
 * beside the page, not inside it, so it flips a flag the page reads (the Vue page sets its own
 * refs). A small store, read with `useSyncExternalStore`.
 */
type Flag = 'withRows' | 'empty' | 'failed' | 'palette';
let flags: Record<Flag, boolean> = { withRows: false, empty: false, failed: false, palette: false };
const listeners = new Set<() => void>();
function setFlag(flag: Flag, value: boolean): void {
    flags = { ...flags, [flag]: value };
    listeners.forEach((listener) => listener());
}
function subscribeFlags(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
const readFlags = (): Record<Flag, boolean> => flags;

const byTestid = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

async function until(present: boolean, id: string): Promise<void> {
    for (let tries = 0; tries < 30 && (byTestid(id) !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

/** Opens the real window by its own flag, and throws, naming the test id, when it never shows. */
function drive(flag: Flag, id: string, name: string): OpenState {
    return {
        name,
        open: async () => {
            setFlag(flag, true);
            await until(true, id);
            if (byTestid(id) === null) {
                throw new Error(`no result window with data-testid "${id}" on the page after open`);
            }
        },
        close: async () => {
            setFlag(flag, false);
            await until(false, id);
        },
    };
}

/**
 * The window draws nothing until it is open and is portalled to `document.body`. Three states,
 * because three different surfaces appear: rows with a selected row and marked matches, the
 * empty line, and the failure line.
 */
const openStates: OpenState[] = [
    drive('withRows', 'result-window-rows', 'the result window open, with rows and a match'),
    drive('empty', 'result-window-empty', 'the result window open, empty'),
    drive('failed', 'result-window-failed', 'the result window open, failed'),
    drive('palette', 'result-palette', 'the command palette open, with its recent list'),
];

/** A 24px line glyph, as the page's own icons: the package keeps its icons private. */
function glyph(d: string) {
    return function Glyph({ className }: { className?: string }) {
        return (
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className={className}
            >
                <path d={d} />
            </svg>
        );
    };
}
const WrenchGlyph = glyph(
    'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z',
);
const BoxGlyph = glyph('M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8');
const UserGlyph = glyph(
    'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
);
const ClockGlyph = glyph('M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z');

const workshop: { key: string; heading: string; icon: typeof WrenchGlyph; rows: ResultRow[] }[] = [
    {
        key: 'customers',
        heading: 'Customers',
        icon: UserGlyph,
        rows: [
            {
                id: 'c-mara',
                label: 'Linden, Mara',
                secondary: 'mara@example.org · 4 bikes',
                trailing: 'Customer',
                leading: { kind: 'avatar', initials: 'ML' },
                opens: '/customers/mara',
            },
            {
                id: 'c-elin',
                label: 'Lindqvist, Elin',
                secondary: 'elin@example.org · 1 bike',
                leading: { kind: 'avatar', initials: 'EL' },
                opens: '/customers/elin',
            },
        ],
    },
    {
        key: 'jobs',
        heading: 'Jobs',
        icon: WrenchGlyph,
        rows: [
            {
                id: 'j-1042',
                label: '#1042 Brake service',
                secondary: 'Mara Linden · on the bench',
                leading: { kind: 'icon', icon: WrenchGlyph },
                opens: '/jobs/1042',
            },
        ],
    },
    {
        key: 'parts',
        heading: 'Parts',
        icon: BoxGlyph,
        rows: [
            {
                id: 'p-cable',
                label: 'Cable, brake, linear-pull',
                secondary: 'Shelf C4 · 12 in stock',
                leading: { kind: 'icon', icon: BoxGlyph },
                opens: '/parts/cable',
            },
        ],
    },
];
/** What the empty query shows: a section of the page's own, the window stores nothing. */
const recent: ResultSection = {
    key: 'recent',
    heading: 'Recent',
    icon: ClockGlyph,
    rows: [
        {
            id: 'r-1046',
            label: '#1046 Wheel true, rear',
            secondary: 'Hannah Voss',
            leading: { kind: 'icon', icon: WrenchGlyph },
            opens: '/jobs/1046',
        },
        {
            id: 'r-tomas',
            label: 'Oyelaran, Tomás',
            secondary: 'tomas@example.org',
            leading: { kind: 'avatar', initials: 'TO' },
            opens: '/customers/tomas',
        },
        {
            id: 'r-chain',
            label: 'Chain, 11-speed, nickel plated',
            secondary: 'Shelf A2',
            leading: { kind: 'icon', icon: BoxGlyph },
            opens: '/parts/chain',
        },
    ],
};

function paletteAnswer(query: string): ResultSection[] {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length === 0) return [recent];
    return workshop.map((section) => ({
        ...section,
        rows: section.rows.filter((row) =>
            terms.every((term) => `${row.label} ${row.secondary}`.toLowerCase().includes(term)),
        ),
    }));
}

/** The demo header's widths: room for the full field, room for less of it, and none. */
const HEADER_WIDTHS = { wide: 640, tight: 400, narrow: 280 } as const;
type HeaderWidth = keyof typeof HEADER_WIDTHS;

export function ResultWindowView() {
    const [live, setLive] = useState(false);
    const [query, setQuery] = useState('');
    const [sections, setSections] = useState<ResultSection[]>(() => answer(''));
    const [pending, setPending] = useState(false);
    const [lastOpened, setLastOpened] = useState('nothing yet');
    const [rowsQuery, setRowsQuery] = useState('order 204');
    const open = useSyncExternalStore(subscribeFlags, readFlags, readFlags);
    const [headerWidth, setHeaderWidth] = useState<HeaderWidth>('wide');
    const [paletteQuery, setPaletteQuery] = useState('');
    const [palettePending, setPalettePending] = useState(false);
    const [paletteFailed, setPaletteFailed] = useState(false);

    // The shortcut is the page's to bind: the family exports no global listener.
    useEffect(() => {
        const onShortcut = (event: KeyboardEvent) => {
            if (
                event.key.toLowerCase() === 'k' &&
                (event.metaKey || event.ctrlKey) &&
                !event.repeat
            ) {
                event.preventDefault();
                setFlag('palette', true);
            }
        };
        window.addEventListener('keydown', onShortcut);
        return () => window.removeEventListener('keydown', onShortcut);
    }, []);

    // The answer arrives a moment after the query changes, as a request would. The pending timer
    // is cleared when the page goes, so nothing updates after unmount.
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    function onQuery(next: string): void {
        setQuery(next);
        setPending(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
            setSections(answer(next));
            setPending(false);
        }, 250);
    }

    // The flags outlive the page: put them back when it goes, so a return starts closed.
    useEffect(
        () => () => {
            flags = { withRows: false, empty: false, failed: false, palette: false };
        },
        [],
    );

    // Choosing a row also asks the window to close (`onOpenChange`), which `setLive` follows, so
    // this handler only does what the page does with the selection.
    function opened(opens: string): void {
        setLastOpened(opens);
    }

    return (
        <FamilyPage
            family="result-window"
            crumb="Application · Result window"
            title="Result window"
            openStates={openStates}
            lead="The overlay a product opens to search and jump: a field, grouped rows with the match
              marked in both lines, an empty state, a failure state and a keyboard contract. It
              does not search. It takes sections and reports what the chosen row opens; the page
              does the matching. While an answer is pending, Enter is held and the row is opened
              once the answer lands."
            variants={
                <>
                    <DemoBlock
                        title="Search and jump"
                        note="Type a word that is in one group only, such as 'ines': the other groups arrive
                      empty and draw no heading. A word that is only in a secondary line, such as
                      '2042', is marked there. Press Enter straight after typing: the window waits
                      for the answer, then opens the first row of it."
                    >
                        <div className="flex items-center gap-3">
                            <Button
                                variant="outline"
                                data-testid="result-window-open"
                                onClick={() => setLive(true)}
                            >
                                Search
                                <Keycap keys={['Ctrl', 'K']} />
                            </Button>
                            <span className="text-muted-foreground text-xs">
                                Last opened:{' '}
                                <span data-testid="result-window-log">{lastOpened}</span>
                            </span>
                        </div>
                        <ResultWindow
                            open={live}
                            onOpenChange={setLive}
                            query={query}
                            onQueryChange={onQuery}
                            sections={sections}
                            pending={pending}
                            onSelect={opened}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="In a narrow header"
                        note="The header can be narrowed: the search field gives way from 240px down to 160px, and at
                      the narrow width `compact` draws the square. The second trigger follows the
                      window instead (`compactBelow`): narrow the browser under 1024px. The
                      square shows its name and its shortcut in a tooltip on hover and focus."
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            {(Object.keys(HEADER_WIDTHS) as HeaderWidth[]).map((name) => (
                                <Button
                                    key={name}
                                    variant="outline"
                                    size="sm"
                                    aria-pressed={headerWidth === name ? 'true' : 'false'}
                                    data-testid={`result-header-${name}`}
                                    onClick={() => setHeaderWidth(name)}
                                >
                                    {HEADER_WIDTHS[name]}px
                                </Button>
                            ))}
                        </div>
                        <div
                            data-testid="result-header"
                            className="border-border bg-background mt-3 flex max-w-full items-center gap-3 rounded-lg border p-3"
                            style={{ width: HEADER_WIDTHS[headerWidth] }}
                        >
                            <span className="me-auto shrink-0 text-sm font-medium">
                                Repair jobs
                            </span>
                            <ResultWindowTrigger
                                label="Search"
                                keys={['Ctrl', 'K']}
                                compact={headerWidth === 'narrow'}
                                aria-keyshortcuts="Control+K"
                                data-testid="result-header-search"
                                onClick={() => setFlag('palette', true)}
                            />
                            <Button size="sm" className="shrink-0">
                                New job
                            </Button>
                        </div>
                        <div className="mt-3">
                            <ResultWindowTrigger
                                label="Search the workshop"
                                keys={['Ctrl', 'K']}
                                compactBelow="lg"
                                aria-keyshortcuts="Control+K"
                                data-testid="result-below-search"
                                onClick={() => setFlag('palette', true)}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="As the command palette"
                        note="Leading avatars and icon tiles, a glyph per section, a trailing word. Under two
                      characters the window asks for more; the empty query shows a recent list the
                      page hands over. Ctrl+K or Cmd+K opens it from anywhere on this page. Hold
                      the answer to see the loading row above the rows; fail it to see the retry."
                    >
                        <div className="flex flex-wrap items-center gap-3">
                            <ResultWindowTrigger
                                label="Search"
                                keys={['Ctrl', 'K']}
                                data-testid="result-palette-open"
                                onClick={() => setFlag('palette', true)}
                            />
                            <Button
                                variant="outline"
                                size="sm"
                                aria-pressed={palettePending ? 'true' : 'false'}
                                onClick={() => setPalettePending(!palettePending)}
                            >
                                Hold the answer
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                aria-pressed={paletteFailed ? 'true' : 'false'}
                                onClick={() => setPaletteFailed(!paletteFailed)}
                            >
                                Fail the answer
                            </Button>
                        </div>
                        <ResultWindow
                            open={open.palette}
                            onOpenChange={(next) => setFlag('palette', next)}
                            query={paletteQuery}
                            onQueryChange={setPaletteQuery}
                            data-testid="result-palette"
                            sections={paletteAnswer(paletteQuery)}
                            minQuery={2}
                            pending={palettePending}
                            failed={paletteFailed}
                            onSelect={opened}
                            onRetry={() => setPaletteFailed(false)}
                        />
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="With rows, empty, and failed"
                    note="Each is the same window with a different answer. The failure replaces the rows
                      and is announced; so is the empty answer."
                >
                    <div className="flex flex-wrap gap-3">
                        <Button variant="outline" onClick={() => setFlag('withRows', true)}>
                            With rows
                        </Button>
                        <Button variant="outline" onClick={() => setFlag('empty', true)}>
                            Empty
                        </Button>
                        <Button variant="outline" onClick={() => setFlag('failed', true)}>
                            Failed
                        </Button>
                    </div>
                    <ResultWindow
                        open={open.withRows}
                        onOpenChange={(next) => setFlag('withRows', next)}
                        query={rowsQuery}
                        onQueryChange={setRowsQuery}
                        data-testid="result-window-rows"
                        sections={answer(rowsQuery)}
                    />
                    <ResultWindow
                        open={open.empty}
                        onOpenChange={(next) => setFlag('empty', next)}
                        data-testid="result-window-empty"
                        query="zzz"
                        sections={answer('zzz')}
                    />
                    <ResultWindow
                        open={open.failed}
                        onOpenChange={(next) => setFlag('failed', next)}
                        data-testid="result-window-failed"
                        query="frame"
                        failed
                        sections={[]}
                    />
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Beside a header"
                    note="The usual opener: a quiet button that names the shortcut. The window is the
                      centred dialog at its default width."
                >
                    <div className="border-border flex items-center justify-between rounded-lg border p-3">
                        <span className="text-sm font-semibold">Workshop</span>
                        <Button variant="outline" size="sm" onClick={() => setLive(true)}>
                            Search
                            <Keycap keys={['Ctrl', 'K']} />
                        </Button>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<ResultWindow
    open={open}
    onOpenChange={setOpen}
    query={query}
    onQueryChange={setQuery}
    sections={sections}
    pending={loading}
    failed={failed}
    onSelect={go}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
