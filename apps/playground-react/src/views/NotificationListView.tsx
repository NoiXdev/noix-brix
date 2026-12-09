import { useState } from 'react';
import { NotificationList } from '@noix-dev/brix-react';
import type { Notification } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { byTestId, goes, need, until } from '../../../playground/src/lib/mediaDrive';

interface Entry extends Notification {
    title: string;
    when: string;
}

const seed = (): Entry[] => [
    { id: 'frame', title: 'Frame ready for pickup', when: '5 min ago', readAt: null },
    { id: 'wheel', title: 'Rear wheel delivered', when: '2 h ago', readAt: '2026-11-30T09:00:00Z' },
    { id: 'pads', title: 'Brake pads are running low', when: 'Yesterday', readAt: null },
    {
        id: 'invoice',
        title: 'Invoice 2041 was paid',
        when: 'Monday',
        readAt: '2026-11-28T09:00:00Z',
    },
];

function triggerIn(wrapper: string): HTMLElement {
    const trigger = byTestId(wrapper)?.querySelector<HTMLElement>(
        '[data-slot="notification-list-trigger"]',
    );
    if (trigger === null || trigger === undefined) {
        throw new Error(`no notification trigger inside "${wrapper}"`);
    }

    return trigger;
}

/** Opens by a click, as a person does, and waits for the panel's own `marker`. */
function drive(wrapper: string, marker: string, name: string): OpenState {
    return {
        name,
        open: async () => {
            need(wrapper);
            triggerIn(wrapper).click();
            if (!(await until(() => byTestId(marker) !== null))) {
                throw new Error(`no "${marker}" on the page after a click on "${wrapper}"`);
            }
        },
        close: async () => {
            if (byTestId(marker) === null) return;
            triggerIn(wrapper).click();
            await goes(marker, `a second click on "${wrapper}"`);
        },
    };
}

/**
 * The panel is drawn only while open and portalled to `document.body`. Three states, because the
 * panel shows three different surfaces: the rows with a pressed chip and its count (primary
 * ink on primary, the quiet time line on `--popover`), the empty state, and the loading line.
 */
const openStates: OpenState[] = [
    drive('notifications-measured', 'notification-status', 'the notification list open, with rows'),
    drive('notifications-empty', 'notification-status', 'the notification list open, empty'),
    drive('notifications-loading', 'notification-status', 'the notification list open, loading'),
];

const fourteen: Notification[] = Array.from({ length: 14 }, (_, index) => ({
    id: `n${index}`,
    readAt: null,
}));

export function NotificationListView() {
    const [entries, setEntries] = useState<Entry[]>(seed);
    const [filter, setFilter] = useState('unread');
    const [log, setLog] = useState('nothing yet');

    const unreadCount = entries.filter((entry) => entry.readAt === null).length;
    const filters = [
        { key: 'all', label: 'All', count: entries.length },
        { key: 'unread', label: 'Unread', count: unreadCount },
    ];

    /** What a filter means is this page's: the family only reports the chip and draws the result. */
    const shown = filter === 'unread' ? entries.filter((entry) => entry.readAt === null) : entries;

    const markRead = (id: string): void =>
        setEntries((current) =>
            current.map((entry) =>
                entry.id === id && entry.readAt === null
                    ? { ...entry, readAt: new Date().toISOString() }
                    : entry,
            ),
        );

    const readAll = (): void =>
        setEntries((current) =>
            current.map((entry) =>
                entry.readAt === null ? { ...entry, readAt: new Date().toISOString() } : entry,
            ),
        );

    return (
        <FamilyPage
            family="notification-list"
            crumb="Application · Notification list"
            title="Notification list"
            openStates={openStates}
            lead="A bell with the unread count on it, and the panel it opens: filter chips, the rows,
              an empty state, a loading state, a way to mark one row read and a way to mark them
              all. The panel is the shared popover shell. Opening an unread row reports the open
              and the read, in that order; a row already read reports only the open. The family
              draws the chips and does not filter: what 'Unread' means is the page's."
            variants={
                <DemoBlock
                    title="With an unread filter and its count"
                    note="The chip carries the pressed state and the count. This page owns the
                      filtering: choosing a chip reports its key, and the page decides what to
                      hand the list back. The trigger counts the unread items it is given, so
                      under 'Unread' it reads the same number it would under 'All' only because
                      every unread row is still in the list."
                >
                    <div className="flex items-center gap-4">
                        <div data-testid="notifications-measured">
                            <NotificationList
                                items={shown}
                                filters={filters}
                                activeFilter={filter}
                                onFilter={setFilter}
                                onOpen={(id) => setLog(`open ${id}`)}
                                onRead={markRead}
                                onReadAll={readAll}
                                row={({ item }) => (
                                    <>
                                        <span className="block text-sm">
                                            {(item as Entry).title}
                                        </span>
                                        <span className="text-muted-foreground block text-xs">
                                            {(item as Entry).when}
                                        </span>
                                    </>
                                )}
                            />
                        </div>
                        <span className="text-muted-foreground text-xs">
                            Last event: <span data-testid="notifications-log">{log}</span>
                        </span>
                    </div>
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="Empty, loading, and a capped count"
                        note="`cap` has no default: without it the count reads in full. Here the third
                      list caps at 9. The loading line is one neither source had, and it keeps
                      any rows it already holds."
                    >
                        <div className="flex items-center gap-6">
                            <div data-testid="notifications-empty">
                                <NotificationList items={[]} filters={filters} activeFilter="all" />
                            </div>
                            <div data-testid="notifications-loading">
                                <NotificationList
                                    items={[]}
                                    filters={filters}
                                    activeFilter="all"
                                    loading
                                />
                            </div>
                            <NotificationList
                                items={fourteen}
                                filters={filters}
                                activeFilter="all"
                                cap={9}
                                row={({ item }) => item.id}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A count the page does not hold"
                        note="The page has loaded three rows, and the workshop's server says 42 are
                      unread. `unreadCount` is then the trigger's number, its cap and its name."
                    >
                        <div data-testid="notifications-server-count">
                            <NotificationList
                                items={fourteen.slice(0, 3)}
                                filters={filters}
                                activeFilter="all"
                                unreadCount={42}
                                cap={9}
                                row={({ item }) => item.id}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="At the end of a header"
                    note="The panel opens aligned to the bell's end, so it stays on screen at the edge."
                >
                    <div className="border-border flex items-center justify-between rounded-lg border p-3">
                        <span className="text-sm font-semibold">Workshop</span>
                        <NotificationList
                            items={entries}
                            filters={filters}
                            activeFilter="all"
                            onRead={markRead}
                            onReadAll={readAll}
                            row={({ item }) => (item as Entry).title}
                        />
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { NotificationList } from '@noix-dev/brix-react';

<NotificationList
  items={visible}
  filters={[{ key: 'all', label: 'All' }, { key: 'unread', label: 'Unread', count: unread }]}
  activeFilter={filter}
  cap={99}
  onOpen={go}
  onRead={markRead}
  onReadAll={markAllRead}
  onFilter={setFilter}
  row={({ item }) => item.title}
/>

onOpen(id) is a row being opened; onOpenChange is the panel's own state.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
