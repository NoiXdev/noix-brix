import type { MessageListItem } from '@noix-dev/brix-core';

/** The present the message list page reads its dates against, so they never drift. */
export const MESSAGES_NOW = '2026-12-18T10:00:00Z';

/** The workshop's folder: customers writing about their bikes, the suppliers about parts. */
export const workshopMessages: MessageListItem[] = [
    {
        key: 'm1',
        sender: 'Mara Linden',
        subject: 'Gravel bike: chain still skipping',
        preview: 'Picked it up on Tuesday and on the first climb the chain jumped twice.',
        date: '2026-12-18T08:42:00Z',
        unread: true,
        attachments: 1,
        threadCount: 3,
        face: { initials: 'ML' },
    },
    {
        key: 'm2',
        sender: 'Tomás Oyelaran',
        subject: 'Re: Rear derailleur on back order',
        preview: 'Thursday works for me. Can you fit new bar tape while it is in?',
        date: '2026-12-18T07:15:00Z',
        unread: true,
        reply: 'answered',
        threadCount: 4,
    },
    {
        key: 'm3',
        sender: 'Hannah Voss',
        subject: 'Cargo bike collection on Tuesday',
        preview: 'My partner will collect it after work, around half past five.',
        date: '2026-12-17T12:00:00Z',
        flagged: true,
        reply: 'answered',
    },
    {
        key: 'm4',
        sender: 'Spoke & Rim Supplies',
        subject: 'Your order of hub bearing sets has shipped',
        preview: 'Two parcels, expected on Monday. The tracking numbers are below.',
        date: '2026-12-16T15:30:00Z',
        attachments: 2,
    },
    {
        key: 'm5',
        sender: 'Samuel Okonkwo',
        subject: 'Lights and cables: the bill, itemised',
        preview: 'Thanks for the breakdown, I have forwarded it to the club treasurer.',
        date: '2026-12-15T09:05:00Z',
        reply: 'forwarded',
    },
    {
        key: 'm6',
        sender: 'Lena Hartwig',
        subject: 'Tandem wheel build',
        preview: 'Any news on the hub? We would like to ride it over the holidays.',
        date: '2026-12-12T18:20:00Z',
        unread: true,
    },
    {
        key: 'm7',
        sender: 'Jonas Brandt',
        subject: 'Brake bleed booked for Saturday',
        preview: 'See you at nine. I will bring the spare levers.',
        date: '2026-11-28T11:00:00Z',
    },
    {
        key: 'm8',
        sender: 'Ines Kowalski',
        subject: 'Winter service for three bikes',
        preview: 'The children’s bikes need new tyres as well, if you have the sizes.',
        date: '2025-12-30T16:45:00Z',
        flagged: true,
    },
];

const SENDERS = ['Mara Linden', 'Pavel Idris', 'Finn Weber', 'Nadia Kraus', 'Jonas Brandt'];
const SUBJECTS = [
    'Puncture on the commute',
    'Quote for a new chainset',
    'Saddle height after the fitting',
    'Mudguards for the touring bike',
    'Tubeless conversion',
];

/** Page `page` of the long folder: older messages, one per day back from the folder above. */
export function olderMessages(page: number, size: number): MessageListItem[] {
    const out: MessageListItem[] = [];
    for (let i = 0; i < size; i += 1) {
        const n = page * size + i;
        out.push({
            key: `older-${n}`,
            sender: SENDERS[n % SENDERS.length]!,
            subject: SUBJECTS[n % SUBJECTS.length]!,
            preview: 'A message further down the folder, loaded with the next page.',
            date: new Date(Date.parse('2025-12-01T09:00:00Z') - n * 86_400_000).toISOString(),
            attachments: n % 4 === 0 ? 1 : 0,
        });
    }
    return out;
}
