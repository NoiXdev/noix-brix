import { useState } from 'react';
import {
    Button,
    Chip,
    Dropdown,
    FrameListDetail,
    MessageList,
    MessageListHead,
    type DropdownItem,
    type MessageListItem,
    type SelectionKey,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    MESSAGES_NOW,
    olderMessages,
    workshopMessages,
} from '../../../playground/src/fixtures/messages';

const FRAME = 'ring-foreground/10 overflow-hidden rounded-xl ring-1';
const PAGE = 8;
const TOTAL = 64;

/**
 * The approved page of stage 11, as the Vue playground draws it: the rows in every state, the
 * head and the selection bar with a caller's actions, the end that loads more, the loading, empty
 * and failed states, and the list in a list–detail frame with its head drawn apart.
 */
export function MessageListView() {
    const now = MESSAGES_NOW;
    const [log, setLog] = useState('nothing yet');
    const [stateActive, setStateActive] = useState<SelectionKey | null>('m2');
    const [stateSelected, setStateSelected] = useState<SelectionKey[]>(['m4', 'm5']);
    const [unreadOnly, setUnreadOnly] = useState(false);
    const [headSelected, setHeadSelected] = useState<SelectionKey[]>(['m1', 'm3', 'm6']);
    const [headActive, setHeadActive] = useState<SelectionKey | null>(null);
    const headMessages = unreadOnly
        ? workshopMessages.filter((message) => message.unread)
        : workshopMessages;
    const [paged, setPaged] = useState<MessageListItem[]>(() => [...workshopMessages]);
    const [pagedBusy, setPagedBusy] = useState(false);
    const [pagedFailed, setPagedFailed] = useState(false);
    const [failedOnce, setFailedOnce] = useState(false);
    const [frameActive, setFrameActive] = useState<SelectionKey | null>('m1');
    const [frameSelected, setFrameSelected] = useState<SelectionKey[]>([]);
    const chosen = workshopMessages.find((message) => message.key === frameActive) ?? null;

    const act = (action: string, keys: SelectionKey[]) => setLog(`${action} ${keys.length}`);
    const moreActions = (keys: SelectionKey[]): DropdownItem[] => [
        { kind: 'action', label: 'Mark as read', handler: () => act('read', keys) },
        { kind: 'action', label: 'Move to Done', handler: () => act('move', keys) },
        { kind: 'action', label: 'Delete', handler: () => act('delete', keys) },
    ];

    // Eight at a time out of 64, the third page failing once.
    function loadMore(): void {
        if (pagedBusy) return;
        setPagedFailed(false);
        setPagedBusy(true);
        setTimeout(() => {
            setPagedBusy(false);
            const page = paged.length / PAGE - 1;
            if (page === 1 && !failedOnce) {
                setFailedOnce(true);
                setPagedFailed(true);
                return;
            }
            setPaged((all) => [...all, ...olderMessages(page, PAGE)]);
        }, 600);
    }

    return (
        <FamilyPage
            family="message-list"
            crumb="Data · Message list"
            title="Message list"
            lead="A dense list of messages: sender, subject, a preview and a date on each row, with
              markers for unread, flagged, attachments, answered or forwarded and a thread count.
              One row is active, the one a reader beside it shows; several can be checked for a
              bulk action, which a bar in place of the head offers. The end loads more. The
              density and the touch size are the playground's appearance switches."
            variants={
                <>
                    <DemoBlock
                        title="Every row state"
                        note="Unread rows carry the dot, the bold sender and subject and a date in
                          the full ink. The second row is active (opaque muted and the bar), the
                          fourth and fifth are checked (the row wash and a ticked box). Arrows move
                          the active row, Space checks it, Shift extends, Ctrl or Cmd+A checks every
                          loaded row."
                    >
                        <div data-testid="states-frame" className={`${FRAME} h-[480px] max-w-2xl`}>
                            <MessageList
                                className="h-full"
                                label="Workshop"
                                messages={workshopMessages}
                                now={now}
                                total={workshopMessages.length}
                                active={stateActive}
                                onActiveChange={setStateActive}
                                selected={stateSelected}
                                onSelectedChange={setStateSelected}
                                onOpen={(key) => setLog(`open ${key}`)}
                            />
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs" data-testid="message-log">
                            Last action: {log}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Two lines, with faces"
                        note="The preview follows the subject behind a dash. Faces are opt-in;
                          every row then draws one, so the senders stay aligned."
                    >
                        <div className={`${FRAME} h-80 max-w-2xl`}>
                            <MessageList
                                className="h-full"
                                label="Workshop, two lines"
                                messages={workshopMessages}
                                lines={2}
                                faces
                                now={now}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Narrow"
                        note="Under 400px of the list's own width the preview wraps to two lines and
                          the caller folds its bulk actions into icons and a menu."
                    >
                        <div data-testid="narrow-frame" className={`${FRAME} h-96 w-[360px]`}>
                            <MessageList
                                className="h-full"
                                label="Workshop, narrow"
                                messages={workshopMessages}
                                now={now}
                                selected={headSelected}
                                onSelectedChange={setHeadSelected}
                                selectionActions={({ selected, narrow }) =>
                                    narrow ? (
                                        <>
                                            <Button
                                                variant="outline"
                                                size="icon-sm"
                                                aria-label="Delete"
                                                onClick={() => act('delete', selected)}
                                            >
                                                <svg
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    aria-hidden="true"
                                                >
                                                    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                                                </svg>
                                            </Button>
                                            <Dropdown
                                                label="More actions"
                                                items={moreActions(selected)}
                                            />
                                        </>
                                    ) : (
                                        <Button variant="outline" size="sm">
                                            Archive
                                        </Button>
                                    )
                                }
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="The head and the selection bar"
                        note="The caller's head (a filter chip, a count and a sort) gives way to the
                          bar while rows are checked: the count, the caller's actions and a button
                          that clears. Delete is an outline button here, never the destructive
                          variant."
                    >
                        <div className={`${FRAME} h-96 max-w-2xl`}>
                            <MessageList
                                className="h-full"
                                label="Workshop with a head"
                                messages={headMessages}
                                now={now}
                                active={headActive}
                                onActiveChange={setHeadActive}
                                selected={headSelected}
                                onSelectedChange={setHeadSelected}
                                head={
                                    <>
                                        <Chip
                                            label="Unread only"
                                            kind="toggle"
                                            pressed={unreadOnly}
                                            onPressedChange={setUnreadOnly}
                                        />
                                        <span className="text-muted-foreground text-[12.5px]">
                                            {headMessages.length} messages
                                        </span>
                                        <span className="text-muted-foreground ms-auto text-[12.5px]">
                                            Newest first
                                        </span>
                                    </>
                                }
                                selectionActions={({ selected, narrow }) =>
                                    narrow ? (
                                        <Dropdown
                                            label="More actions"
                                            items={moreActions(selected)}
                                        />
                                    ) : (
                                        <>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => act('archive', selected)}
                                            >
                                                Archive
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => act('delete', selected)}
                                            >
                                                Delete
                                            </Button>
                                        </>
                                    )
                                }
                                selectionNote="Every loaded message is checked; the folder holds more."
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Load more"
                        note="Eight at a time out of 64. The third page fails once: the end says so
                          and offers Try again. Appending rows moves nothing."
                    >
                        <div data-testid="paged-frame" className={`${FRAME} h-96 max-w-2xl`}>
                            <MessageList
                                className="h-full"
                                label="Workshop archive"
                                messages={paged}
                                now={now}
                                total={TOTAL}
                                pageSize={PAGE}
                                hasMore={paged.length < TOTAL}
                                loadingMore={pagedBusy}
                                loadMoreError={pagedFailed}
                                onLoadMore={loadMore}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="First load, empty and failed"
                        note="Skeleton rows while the first page loads, the empty state, and the
                          failed state with Try again."
                    >
                        <div className="grid max-w-4xl gap-3 md:grid-cols-3">
                            <div className={`${FRAME} h-64`}>
                                <MessageList
                                    className="h-full"
                                    label="Loading"
                                    messages={[]}
                                    loading
                                />
                            </div>
                            <div className={`${FRAME} h-64`}>
                                <MessageList
                                    className="h-full"
                                    label="Empty"
                                    messages={[]}
                                    emptyText="New messages from customers land here."
                                />
                            </div>
                            <div className={`${FRAME} h-64`}>
                                <MessageList
                                    className="h-full"
                                    label="Failed"
                                    messages={[]}
                                    error="The folder could not be read."
                                    onRetry={() => setLog('retry')}
                                />
                            </div>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="In a list and detail frame"
                    note="The list draws no head of its own (externalHead); the page puts
                      MessageListHead in the frame's list head, with the same messages and
                      selection."
                >
                    <div className={`${FRAME} h-[480px]`}>
                        <FrameListDetail
                            open={chosen !== null}
                            listLabel="Workshop"
                            detailLabel={chosen?.subject}
                            backLabel="Workshop"
                            onBack={() => setFrameActive(null)}
                            listHead={
                                <MessageListHead
                                    className="min-w-0 flex-1 border-b-0"
                                    messages={workshopMessages}
                                    selected={frameSelected}
                                    onSelectedChange={setFrameSelected}
                                    head={
                                        <span className="text-[12.5px] font-semibold">
                                            Workshop
                                        </span>
                                    }
                                />
                            }
                            list={
                                <MessageList
                                    className="h-full"
                                    label="Workshop"
                                    externalHead
                                    messages={workshopMessages}
                                    now={now}
                                    active={frameActive}
                                    onActiveChange={setFrameActive}
                                    selected={frameSelected}
                                    onSelectedChange={setFrameSelected}
                                />
                            }
                            detailHead={
                                <h2 className="font-heading min-w-0 truncate text-sm font-bold">
                                    {chosen?.subject}
                                </h2>
                            }
                            detail={
                                chosen ? (
                                    <p className="max-w-[70ch] text-sm">
                                        <strong>{chosen.sender}</strong> wrote: {chosen.preview}
                                    </p>
                                ) : null
                            }
                        />
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<MessageList
    label="Workshop"
    messages={messages}
    active={active}
    onActiveChange={setActive}
    selected={selected}
    onSelectedChange={setSelected}
    total={total}
    hasMore={messages.length < total}
    loadingMore={busy}
    onLoadMore={loadMore}
    onOpen={openMessage}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
