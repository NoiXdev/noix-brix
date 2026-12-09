import { Timeline, type TimelineItem } from '@noix-dev/brix-react';

const items: TimelineItem[] = [
    { id: 3, at: '2026-12-09T14:12:00Z', actor: 'Mara Linden', text: 'commented on Job #1042' },
    {
        id: 2,
        at: '2026-12-09T10:40:00Z',
        actor: 'Jonas',
        text: 'changed the status',
        tone: 'info',
        transition: {
            from: { label: 'Waiting for parts', tone: 'warning' },
            to: { label: 'Ready', tone: 'success' },
        },
    },
    { id: 1, at: '2026-12-08T09:05:00Z', actor: 'Parts desk', text: 'received a freehub body' },
];

export function Example() {
    return (
        <Timeline
            items={items}
            icon={() => (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="8" />
                </svg>
            )}
        />
    );
}
