import type { ChatConversationItem, ChatMessageItem } from '@noix-dev/brix-core';

/** The present the chat page reads its days and times against, so they never drift. */
export const CHAT_NOW = '2026-12-18T10:00:00Z';

/** The reader: Nora Albers at the workshop's front desk. */
export const CHAT_ME = 'nora';

const nora = { id: 'nora', name: 'Nora Albers' };
const jonas = { id: 'jonas', name: 'Jonas Brecht' };
const pavel = { id: 'pavel', name: 'Pavel Idris' };
const ingrid = { id: 'ingrid', name: 'Ingrid Sorokin' };
const mara = { id: 'mara', name: 'Mara Linden' };

/** The workshop's conversations: a pinned room, people, a group and a room on a repair job. */
export const chatConversations: ChatConversationItem[] = [
    {
        key: 'team',
        name: 'Workshop team',
        kind: 'room',
        icon: 'wrench',
        last: {
            author: 'Jonas',
            text: 'Bring the 5 Nm wrench back, please',
            date: '2026-12-18T08:41:00Z',
        },
        unread: 3,
        mentions: 1,
        pinned: true,
    },
    {
        key: 'mara',
        name: 'Mara Linden',
        kind: 'direct',
        faces: [{ name: 'Mara Linden', presence: 'available' }],
        last: { own: true, text: 'Thursday 9:00 works', date: '2026-12-18T07:58:00Z' },
    },
    {
        key: 'bench',
        name: 'Bench crew',
        kind: 'group',
        faces: [{ name: 'Ivo Pankratz' }, { name: 'Pavel Idris' }],
        last: { author: 'Ivo', text: 'Wheel truing stand is free', date: '2026-12-17T16:20:00Z' },
        unread: 120,
        muted: true,
    },
    {
        key: 'w1043',
        name: 'W-1043 · Gravel bike',
        kind: 'room',
        icon: 'bike',
        record: 'Repair job W-1043',
        last: { author: 'Pavel', text: 'Chain and cassette ordered', date: '2026-12-15T12:00:00Z' },
    },
    {
        key: 'ingrid',
        name: 'Ingrid Sorokin',
        kind: 'direct',
        faces: [{ name: 'Ingrid Sorokin', presence: 'away' }],
        last: {
            author: 'Ingrid',
            text: 'Can you take the 14:00 slot?',
            date: '2026-12-11T09:00:00Z',
        },
    },
];

/** The workshop team's room: two days, a system line, a reply, reactions and a mention. */
export const chatMessages: ChatMessageItem[] = [
    {
        key: 'c1',
        author: ingrid,
        date: '2026-12-17T15:02:00Z',
        text: 'Morning slots are full until Friday.',
    },
    {
        key: 'c2',
        kind: 'system',
        author: ingrid,
        date: '2026-12-17T15:10:00Z',
        text: 'added Pavel Idris',
    },
    {
        key: 'c3',
        author: pavel,
        date: '2026-12-17T15:12:00Z',
        text: 'Thanks. I can take the gravel bike tomorrow.',
        reactions: [{ emoji: '👍', label: 'Thumbs up', count: 2, mine: true }],
    },
    { key: 'c4', author: jonas, date: '2026-12-18T08:30:00Z', text: 'Who has the torque wrench?' },
    {
        key: 'c5',
        author: jonas,
        date: '2026-12-18T08:31:00Z',
        text: 'The 5 Nm one.',
        edited: '2026-12-18T08:32:00Z',
    },
    {
        key: 'c6',
        author: nora,
        date: '2026-12-18T08:33:00Z',
        text: 'It was on the front desk this morning.',
        replyTo: { key: 'c4', author: 'Jonas Brecht', text: 'Who has the torque wrench?' },
        state: 'read',
    },
    {
        key: 'c7',
        author: jonas,
        date: '2026-12-18T08:38:00Z',
        html: '<p>Found it. <span data-type="mention" data-id="nora">@Nora Albers</span> can you log W-1043 as started?</p>',
        mentions: ['nora'],
        reactions: [
            { emoji: '🔧', label: 'Wrench', count: 1 },
            { emoji: '✅', label: 'Check mark', count: 2 },
        ],
    },
    {
        key: 'c8',
        author: jonas,
        date: '2026-12-18T08:41:00Z',
        text: 'Bring the 5 Nm wrench back, please',
    },
];

/** A message of each kind the stream draws, for the states. */
export const chatStateMessages: ChatMessageItem[] = [
    { key: 's1', author: mara, date: '2026-12-18T07:50:00Z', text: 'Is Thursday still fine?' },
    {
        key: 's2',
        author: nora,
        date: '2026-12-18T07:55:00Z',
        text: 'Thursday 9:00 works',
        state: 'delivered',
    },
    { key: 's3', author: mara, date: '2026-12-18T07:57:00Z', deleted: true },
    {
        key: 's4',
        author: mara,
        date: '2026-12-18T07:58:00Z',
        text: 'Here is the slip from last time.',
        attachments: [{ name: 'job-slip-W-0981.pdf', href: '#job-slip', size: 86_016 }],
    },
    {
        key: 's5',
        author: nora,
        date: '2026-12-18T08:01:00Z',
        text: 'Got it, thanks.',
        state: 'sending',
    },
    {
        key: 's6',
        author: nora,
        date: '2026-12-18T08:02:00Z',
        text: 'See you then.',
        state: 'failed',
    },
];

/** Older messages for the room, loaded `size` at a time, page 0 the newest. */
export function olderChatMessages(page: number, size: number): ChatMessageItem[] {
    const people = [jonas, pavel, ingrid];
    return Array.from({ length: size }, (_, index) => {
        const n = page * size + index;
        const minutes = (page + 1) * size * 7 - index * 7;
        return {
            key: `old-${n}`,
            author: people[n % people.length]!,
            date: new Date(Date.parse('2026-12-17T14:00:00Z') - minutes * 60_000).toISOString(),
            text: `Bench note ${size * 10 - n}: parts checked and shelved.`,
        };
    });
}
