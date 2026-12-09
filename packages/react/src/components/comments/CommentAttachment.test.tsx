import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommentAttachment } from './CommentAttachment';
import { CommentAttachments } from './CommentAttachments';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

type Item = Parameters<typeof CommentAttachment>[0];
const list = (items: Item[]): HTMLElement =>
    render(
        <CommentAttachments>
            {items.map((props) => (
                <CommentAttachment key={props.name} {...props} />
            ))}
        </CommentAttachments>,
    ).container;

describe('CommentAttachments and CommentAttachment', () => {
    it('names the list and each link with its size', () => {
        const root = list([
            { name: 'quote-freehub.pdf', href: '/files/quote-freehub.pdf', size: 84_000 },
        ]);
        expect(screen.getByRole('list', { name: 'Attachments' })).toBeTruthy();
        expect(root.querySelector('ul')!.getAttribute('data-slot')).toBe('comment-attachment-list');
        const link = screen.getByRole('link', { name: 'quote-freehub.pdf, 84 kB' });
        expect(link.getAttribute('href')).toBe('/files/quote-freehub.pdf');
        expect(link.textContent).toBe('quote-freehub.pdf');
        expect(root.querySelector('li')!.textContent).toContain('84 kB');
    });

    it('draws the box, a glyph without a picture and a 28px picture with one', () => {
        const root = list([
            { name: 'quote.pdf', href: '/q.pdf' },
            { name: 'rear-hub-crack.jpg', href: '/h.jpg', previewUrl: 'https://cdn.test/h.jpg' },
        ]);
        const [file, picture] = [...root.querySelectorAll('li')];
        expect([...file!.classList]).toEqual(
            expect.arrayContaining(['border', 'border-border', 'rounded-lg', 'max-w-[280px]']),
        );
        expect([...file!.querySelector('svg')!.classList]).toEqual(
            expect.arrayContaining(['size-4', 'text-muted-foreground']),
        );
        expect(file!.querySelector('a')!.getAttribute('aria-label')).toBe('quote.pdf');
        const img = picture!.querySelector('img')!;
        expect(img.getAttribute('alt')).toBe('');
        expect(img.classList).toContain('size-7');
        expect([...picture!.querySelector('a')!.classList]).toEqual(
            expect.arrayContaining(['text-primary-on-wash', 'truncate', 'focus-visible:ring-2']),
        );
    });

    it('draws no link and no picture for an address it does not take', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const root = list([
            { name: 'a.pdf', href: 'javascript:alert(1)', previewUrl: 'javascript:alert(2)' },
            { name: 'b.pdf', href: ' java\tscript:alert(1)' },
            {
                name: 'c.pdf',
                href: 'data:text/html,<b>x</b>',
                previewUrl: 'data:image/png;base64,AA',
            },
        ]);
        expect(root.querySelectorAll('a')).toHaveLength(0);
        expect(root.querySelectorAll('img')).toHaveLength(1);
        expect(root.querySelector('img')!.getAttribute('src')).toBe('data:image/png;base64,AA');
        expect(root.textContent).toContain('a.pdf');
        expect(warn).toHaveBeenCalled();
    });

    it('takes http, https, relative and blob addresses', () => {
        const root = list([
            { name: 'a', href: 'https://cdn.test/a' },
            { name: 'b', href: 'http://cdn.test/b' },
            { name: 'c', href: 'files/c.pdf', previewUrl: 'blob:https://app.test/1' },
        ]);
        expect(root.querySelectorAll('a')).toHaveLength(3);
        expect(root.querySelectorAll('img')).toHaveLength(1);
    });
});
