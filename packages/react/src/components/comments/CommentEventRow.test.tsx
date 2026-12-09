import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CommentEventRow } from './CommentEventRow';

afterEach(() => {
    cleanup();
});

describe('CommentEventRow', () => {
    it('draws the actor at 600, the text and a plain time without a datetime', () => {
        const { container } = render(
            <CommentEventRow
                event={{
                    kind: 'event',
                    id: 1,
                    actor: 'Front desk',
                    text: 'added Hannah Voss',
                    timestamp: '11:05',
                }}
            />,
        );
        expect(container.querySelector('.font-semibold')!.textContent).toBe('Front desk');
        expect(container.querySelector('time')).toBeNull();
        expect(container.textContent).toContain('11:05');
        expect(container.querySelector('[data-slot="comment-event-text"]')!.classList).toContain(
            'text-[12.5px]',
        );
    });

    it('draws a dot in the marker when no icon is given', () => {
        const { container } = render(
            <CommentEventRow
                event={{ kind: 'event', id: 1, text: 'Quote accepted', tone: 'success' }}
            />,
        );
        const marker = container.querySelector('[data-slot="comment-event-marker"]')!;
        expect(marker.classList).toContain('w-[34px]');
        expect(marker.querySelector('.size-1\\.5')).not.toBeNull();
        expect([...marker.querySelector('span')!.classList]).toEqual(
            expect.arrayContaining(['bg-success/10', 'text-success-on-wash']),
        );
    });
});
