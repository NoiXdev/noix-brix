import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button, Keycap, ResultWindow, type ResultSection } from '@noix-dev/brix-react';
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
type Flag = 'withRows' | 'empty' | 'failed';
let flags: Record<Flag, boolean> = { withRows: false, empty: false, failed: false };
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
];

export function ResultWindowView() {
    const [live, setLive] = useState(false);
    const [query, setQuery] = useState('');
    const [sections, setSections] = useState<ResultSection[]>(() => answer(''));
    const [pending, setPending] = useState(false);
    const [lastOpened, setLastOpened] = useState('nothing yet');
    const [rowsQuery, setRowsQuery] = useState('order 204');
    const open = useSyncExternalStore(subscribeFlags, readFlags, readFlags);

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
            flags = { withRows: false, empty: false, failed: false };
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
                            Last opened: <span data-testid="result-window-log">{lastOpened}</span>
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
