import { useState } from 'react';
import {
    ChatStream,
    ConversationList,
    FrameListDetail,
    MenuItem,
    type ChatKey,
    type ChatMessageItem,
    type ChatQuote,
} from '@noix-dev/brix-react';
import { ChatComposer } from '@noix-dev/brix-react/chat-composer';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    CHAT_ME,
    CHAT_NOW,
    chatConversations,
    chatMessages,
    chatStateMessages,
    olderChatMessages,
} from '../../../playground/src/fixtures/chat';

const FRAME = 'ring-foreground/10 overflow-hidden rounded-xl ring-1';
const PAGE = 6;
const NORA = { id: CHAT_ME, name: 'Nora Albers' };
const MENTIONS = {
    items: async (query: string) =>
        ['Jonas Brecht', 'Ingrid Sorokin', 'Pavel Idris', 'Mara Linden']
            .filter((name) => name.toLowerCase().includes(query.toLowerCase()))
            .map((label) => ({ id: label.toLowerCase().replace(' ', '-'), label })),
};

/**
 * The approved page of stage 13 (`docs/design/stage-13-chat.html`), as the Vue playground draws
 * it: the list and the stream in a list–detail frame, the stream's states, older messages that
 * load and fail once, arrivals while scrolled up, the list's states, and the composer, which is
 * behind its own door, under the stream and in its own states. Every day and time is read
 * against one fixed present.
 */
export function ChatView() {
    const now = CHAT_NOW;
    const me = CHAT_ME;
    const [log, setLog] = useState('nothing yet');

    // The frame: the list beside the conversation a reader opened.
    const [active, setActive] = useState<ChatKey | null>('team');
    const [opened, setOpened] = useState<ChatKey | null>('team');
    const [query, setQuery] = useState('');
    const term = query.trim().toLowerCase();
    const shown =
        term === ''
            ? chatConversations
            : chatConversations.filter((c) => c.name.toLowerCase().includes(term));
    const conversation = chatConversations.find((c) => c.key === opened) ?? null;
    const [messages, setMessages] = useState<ChatMessageItem[]>(() => [...chatMessages]);
    const [arrived, setArrived] = useState(0);
    const [sent, setSent] = useState(0);

    function react(key: ChatKey, emoji: string): void {
        setMessages((list) =>
            list.map((message) => {
                if (message.key !== key) return message;
                const reactions = [...(message.reactions ?? [])];
                const at = reactions.findIndex((reaction) => reaction.emoji === emoji);
                if (at < 0) return message;
                const one = reactions[at]!;
                const count = one.count + (one.mine ? -1 : 1);
                if (count === 0) reactions.splice(at, 1);
                else reactions[at] = { ...one, count, mine: !one.mine };
                return { ...message, reactions };
            }),
        );
        setLog(`react ${String(key)} ${emoji}`);
    }

    // Arrivals: a button that adds a message from someone else, as if it came in.
    function arrive(): void {
        const next = arrived + 1;
        setArrived(next);
        setMessages((list) => [
            ...list,
            {
                key: `in-${next}`,
                author: { id: 'pavel', name: 'Pavel Idris' },
                date: new Date(Date.parse(now) - 60_000 + next * 1000).toISOString(),
                text: `Arrival ${next}: the next bike is on the stand.`,
            },
        ]);
    }

    // The composer under the stream: a reply, an edit of the reader's own message, and a send.
    const [draft, setDraft] = useState('');
    const [replyTo, setReplyTo] = useState<ChatQuote | null>(null);
    const [editing, setEditing] = useState<ChatMessageItem | null>(null);
    function startReply(key: ChatKey): void {
        const message = messages.find((m) => m.key === key);
        if (message === undefined) return;
        setEditing(null);
        setReplyTo({ key, author: message.author?.name ?? '', text: message.text ?? '' });
        setLog(`reply ${String(key)}`);
    }
    function startEdit(key: ChatKey): void {
        setReplyTo(null);
        setEditing(messages.find((m) => m.key === key) ?? null);
        setLog(`edit ${String(key)}`);
    }
    function editLast(): void {
        const last = messages.filter((m) => m.author?.id === me && !m.deleted).at(-1);
        if (last !== undefined) startEdit(last.key);
    }
    function cancelComposer(): void {
        setReplyTo(null);
        setEditing(null);
        setDraft('');
        setLog('cancel');
    }
    function submit(payload: { body: string; replyTo?: ChatKey; editing?: ChatKey }): void {
        const text = payload.body
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        if (payload.editing !== undefined) {
            setMessages((list) =>
                list.map((m) =>
                    m.key === payload.editing ? { ...m, html: payload.body, text, edited: now } : m,
                ),
            );
        } else {
            const next = sent + 1;
            setSent(next);
            const quoted = replyTo;
            setMessages((list) => [
                ...list,
                {
                    key: `mine-${next}`,
                    author: NORA,
                    date: new Date(Date.parse(now) + next * 1000).toISOString(),
                    html: payload.body,
                    text,
                    state: 'sent',
                    ...(quoted ? { replyTo: quoted } : {}),
                },
            ]);
        }
        setLog(payload.editing !== undefined ? `save ${String(payload.editing)}` : 'send');
        setReplyTo(null);
        setEditing(null);
        setDraft('');
    }
    const [overDraft, setOverDraft] = useState(
        '<p>The rear hub needs new bearings, and the chain is worn past 0.75.</p>',
    );

    // Older messages: six at a time, the second page failing once.
    const [older, setOlder] = useState<ChatMessageItem[]>(() => chatStateMessages.slice(0, 2));
    const [olderPage, setOlderPage] = useState(0);
    const [olderBusy, setOlderBusy] = useState(false);
    const [olderFailed, setOlderFailed] = useState(false);
    const [failedOnce, setFailedOnce] = useState(false);
    function loadOlder(): void {
        if (olderBusy) return;
        setOlderFailed(false);
        setOlderBusy(true);
        setTimeout(() => {
            setOlderBusy(false);
            if (olderPage === 1 && !failedOnce) {
                setFailedOnce(true);
                setOlderFailed(true);
                return;
            }
            setOlder((list) => [...olderChatMessages(olderPage, PAGE), ...list]);
            setOlderPage(olderPage + 1);
        }, 600);
    }

    return (
        <FamilyPage
            family="chat"
            crumb="Application · Chat"
            title="Chat"
            lead="Conversations between people: a list of them, and the messages of one as rows with
              the face and the name once per group, never bubbles. The stream follows new messages
              only at the bottom, keeps its place when older ones load, and says what arrived in a
              status of its own. The composer, behind its own door, sends on Enter."
            variants={
                <DemoBlock
                    title="The conversation list"
                    note="The pinned room above the rest; unread is weight, ink and a count, a
                      mention is the @ pill, a muted conversation's count is outlined, a direct row
                      names its person's presence. Arrows move the active row, Enter opens it, a
                      letter jumps by name."
                >
                    <div data-testid="list-frame" className={`${FRAME} h-[440px] max-w-sm`}>
                        <ConversationList
                            className="h-full"
                            label="Chats, every row"
                            conversations={chatConversations}
                            now={now}
                            onOpen={(key) => setLog(`open ${String(key)}`)}
                        />
                    </div>
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="A message in every state"
                        note="Delivered, deleted, a file, sending and failed with Try again and
                          Delete. Only the latest own message and any still sending or failed draw a
                          state."
                    >
                        <div className={`${FRAME} h-[440px] max-w-2xl`}>
                            <ChatStream
                                className="h-full"
                                label="Messages with Mara Linden"
                                messages={chatStateMessages}
                                me={me}
                                now={now}
                                onResend={(key) => setLog(`resend ${String(key)}`)}
                                onDiscard={(key) => setLog(`discard ${String(key)}`)}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Older messages"
                        note="Six at a time. The second page fails once: the top says so and offers
                          Try again. The first message in view stays where it was."
                    >
                        <div data-testid="older-frame" className={`${FRAME} h-80 max-w-2xl`}>
                            <ChatStream
                                className="h-full"
                                label="Older messages"
                                messages={older}
                                me={me}
                                now={now}
                                hasOlder={olderPage < 3}
                                loadingOlder={olderBusy}
                                olderError={olderFailed}
                                onLoadOlder={loadOlder}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="The composer's states"
                        note="Over its limit the box takes the invalid edge and Send is off; with a
                          reason the editor stays a tab stop, read-only, and the reason is printed
                          under it; disabled fades the box whole."
                    >
                        <div className="grid max-w-2xl gap-4">
                            <ChatComposer
                                value={overDraft}
                                onValueChange={setOverDraft}
                                data-testid="composer-over"
                                label="Message Mara Linden"
                                limit={40}
                            />
                            <ChatComposer
                                data-testid="composer-reason"
                                value=""
                                label="Message Old stock room"
                                disabledReason="You left this room. Ask Jonas to add you again."
                            />
                            <ChatComposer
                                data-testid="composer-disabled"
                                value=""
                                label="Message Workshop team"
                                disabled
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="First load, empty and failed"
                        note="Skeleton messages and rows while the first page loads, the start of a
                          conversation, and the failed states with Try again."
                    >
                        <div className="grid max-w-4xl gap-3 md:grid-cols-3">
                            <div className={`${FRAME} h-64`}>
                                <ChatStream
                                    className="h-full"
                                    label="Loading"
                                    messages={[]}
                                    loading
                                />
                            </div>
                            <div className={`${FRAME} h-64`}>
                                <ChatStream
                                    className="h-full"
                                    label="New conversation"
                                    messages={[]}
                                />
                            </div>
                            <div className={`${FRAME} h-64`}>
                                <ChatStream
                                    className="h-full"
                                    label="Failed"
                                    messages={[]}
                                    error="The conversation could not be read."
                                    onRetry={() => setLog('retry')}
                                />
                            </div>
                            <div className={`${FRAME} h-64`}>
                                <ConversationList
                                    className="h-full"
                                    label="Loading"
                                    conversations={[]}
                                    loading
                                />
                            </div>
                            <div className={`${FRAME} h-64`}>
                                <ConversationList
                                    className="h-full"
                                    label="Empty"
                                    conversations={[]}
                                />
                            </div>
                            <div className={`${FRAME} h-64`}>
                                <ConversationList
                                    className="h-full"
                                    label="Failed"
                                    conversations={[]}
                                    error="The conversations could not be read."
                                    onRetry={() => setLog('retry list')}
                                />
                            </div>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="In a list and detail frame"
                    note="The pinned room above the rest; unread is weight, ink and a count, a
                      mention is the @ pill, a muted conversation's count is outlined. The stream's
                      own messages carry the primary edge, and only the latest one its state.
                      Arrows move between messages, Enter goes into one, Escape comes back."
                >
                    <div data-testid="chat-frame" className={`${FRAME} h-[560px]`}>
                        <FrameListDetail
                            open={conversation !== null}
                            listLabel="Chats"
                            detailLabel={conversation?.name}
                            backLabel="Chats"
                            onBack={() => setOpened(null)}
                            list={
                                <ConversationList
                                    className="h-full"
                                    label="Chats"
                                    conversations={shown}
                                    now={now}
                                    active={active}
                                    onActiveChange={setActive}
                                    query={query}
                                    onQueryChange={setQuery}
                                    onOpen={setOpened}
                                />
                            }
                            detailHead={
                                <h2 className="font-heading min-w-0 truncate text-sm font-bold">
                                    {conversation?.name}
                                </h2>
                            }
                            detail={
                                <div className="flex h-full flex-col">
                                    <ChatStream
                                        className="min-h-0 flex-1"
                                        label={`Messages in ${conversation?.name ?? ''}`}
                                        messages={messages}
                                        me={me}
                                        lastSeen="c6"
                                        typing={['Ingrid Sorokin']}
                                        now={now}
                                        onReact={react}
                                        onReply={startReply}
                                        onEdit={startEdit}
                                        onDelete={(key) => setLog(`delete ${String(key)}`)}
                                        onJump={(key) => setLog(`jump ${String(key)}`)}
                                        messageMenu={(message) => (
                                            <MenuItem
                                                onSelect={() =>
                                                    setLog(`pin ${String(message.key)}`)
                                                }
                                            >
                                                Pin message
                                            </MenuItem>
                                        )}
                                    />
                                    <ChatComposer
                                        value={draft}
                                        onValueChange={setDraft}
                                        data-testid="frame-composer"
                                        className="p-3"
                                        label={`Message ${conversation?.name ?? ''}`}
                                        mentions={MENTIONS}
                                        replyTo={replyTo}
                                        editing={editing}
                                        onSubmit={submit}
                                        onCancel={cancelComposer}
                                        onEditLast={editLast}
                                        onAttach={() => setLog('attach')}
                                    />
                                </div>
                            }
                        />
                    </div>
                    <div className="mt-2 flex items-center gap-3 text-xs">
                        <button
                            type="button"
                            data-testid="arrive"
                            className="ring-foreground/10 rounded-md px-2 py-1 ring-1"
                            onClick={arrive}
                        >
                            A message arrives
                        </button>
                        <p className="text-muted-foreground" data-testid="chat-log">
                            Last action: {log}
                        </p>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<ConversationList label="Chats" conversations={conversations} active={active} onActiveChange={setActive} onOpen={open} />
<ChatStream
    label="Messages in Workshop team"
    messages={messages}
    me={me}
    hasOlder={hasOlder}
    onLoadOlder={loadOlder}
    onSeen={markSeen}
/>
// import { ChatComposer } from '@noix-dev/brix-react/chat-composer'
<ChatComposer value={draft} onValueChange={setDraft} label="Message Workshop team" replyTo={replyTo} onSubmit={send} />`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
