import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLanguageProvider } from '../../language';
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

    it('opens in a target with rel noopener noreferrer, and marks a download', () => {
        const root = list([
            { name: 'a.pdf', href: '/a.pdf', target: '_blank', download: 'a.pdf' },
            { name: 'b.pdf', href: '/b.pdf' },
        ]);
        const [opened, plain] = [...root.querySelectorAll('a')];
        expect(opened!.getAttribute('target')).toBe('_blank');
        expect(opened!.getAttribute('rel')).toBe('noopener noreferrer');
        expect(opened!.getAttribute('download')).toBe('a.pdf');
        expect(opened!.closest('li')!.getAttribute('target')).toBeNull();
        expect(plain!.getAttribute('target')).toBeNull();
        expect(plain!.getAttribute('rel')).toBeNull();
        expect(plain!.getAttribute('download')).toBeNull();
    });

    it('reads the size once, in the link, and takes a null size as unknown', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const root = list([
            { name: 'a.pdf', href: '/a.pdf', size: 84_000 },
            { name: 'b.pdf', href: 'javascript:void 0', size: 2_000 },
            { name: 'c.pdf', href: '/c.pdf', size: null },
        ]);
        const [linked, unlinked, unknown] = [...root.querySelectorAll('li')];
        // The link's name already says the size, so the drawn size is not read again.
        expect(linked!.querySelector('a')!.getAttribute('aria-label')).toBe('a.pdf, 84 kB');
        expect([...linked!.querySelectorAll('span')].at(-1)!.getAttribute('aria-hidden')).toBe(
            'true',
        );
        // With no link the drawn size is the only place it is said.
        expect(
            [...unlinked!.querySelectorAll('span')].at(-1)!.getAttribute('aria-hidden'),
        ).toBeNull();
        expect(unknown!.textContent).toBe('c.pdf');
        expect(unknown!.querySelector('a')!.getAttribute('aria-label')).toBe('c.pdf');
    });
});

describe('the attachment address rule', () => {
    const drawsLink = (href: unknown, download?: string): boolean => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { container, unmount } = render(
            <CommentAttachment name="a.pdf" href={href as string} download={download} />,
        );
        const drawn = container.querySelector('a') !== null;
        unmount();
        return drawn;
    };
    const drawsPicture = (previewUrl: unknown): boolean => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { container, unmount } = render(
            <CommentAttachment name="a.png" href="/a.png" previewUrl={previewUrl as string} />,
        );
        const drawn = container.querySelector('img') !== null;
        unmount();
        return drawn;
    };

    it.each([
        ['JavaScript:alert(1)', false],
        ['\u0001javascript:alert(1)', false],
        ['  javascript:alert(1)', false],
        ['jav\tascript:alert(1)', false],
        ['java\nscript:alert(1)', false],
        ['vbscript:x', false],
        ['HTTPS://cdn.test/a', true],
        ['/files/a.pdf', true],
        ['files/a.pdf', true],
    ])('a link to %j is drawn: %s', (written, drawn) => {
        expect(drawsLink(written)).toBe(drawn);
    });

    it('takes a picture from blob: and data:image/, never from data:text/html', () => {
        expect(drawsPicture('BLOB:https://app.test/1')).toBe(true);
        expect(drawsPicture('data:image/png;base64,AA')).toBe(true);
        expect(drawsPicture('data:text/html,<b>x</b>')).toBe(false);
    });

    // The rule is core's `safeHref`; these are the three places where the family reads it its
    // own way, kept as the family drew them before the rule moved to core.
    it('draws an empty or blank address as a link and as a picture, as before', () => {
        expect(drawsLink('')).toBe(true);
        expect(drawsLink('  ')).toBe(true);
        expect(drawsPicture('  ')).toBe(true);
    });

    it('never draws a blob: address as a link, even as a download', () => {
        expect(drawsLink('blob:https://app.test/1')).toBe(false);
        expect(drawsLink('blob:https://app.test/1', '')).toBe(false);
        expect(drawsLink('blob:https://app.test/1', 'hub.jpg')).toBe(false);
    });

    it('draws no link and no picture for a value that is not a string, and does not throw', () => {
        expect(drawsLink(42)).toBe(false);
        expect(drawsLink(new URL('https://cdn.test/a'))).toBe(false);
        expect(drawsPicture(42)).toBe(false);
    });

    describe('the size language', () => {
        afterEach(() => document.documentElement.removeAttribute('lang'));
        const text = (locale?: string, provided?: string) => {
            const field = (
                <CommentAttachment name="a.pdf" href="/a.pdf" size={1_200_000} locale={locale} />
            );
            const { container, unmount } = render(
                provided ? (
                    <UiLanguageProvider language={provided}>{field}</UiLanguageProvider>
                ) : (
                    field
                ),
            );
            const drawn = container.textContent;
            unmount();
            return drawn;
        };

        it('takes its own locale, then the provided language, then the page', () => {
            expect(text()).toContain('1.2 MB');
            document.documentElement.lang = 'de';
            expect(text()).toContain('1,2 MB');
            expect(text(undefined, 'en')).toContain('1.2 MB');
            expect(text('fr', 'en')).toContain('1,2 MB');
        });

        it('keeps a point for a tag no runtime knows', () => {
            document.documentElement.lang = 'de_DE';
            expect(text()).toContain('1.2 MB');
            expect(text('de_DE')).toContain('1.2 MB');
        });
    });
});
