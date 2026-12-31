import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { createUiLanguage } from '../../language';
import CommentAttachment from './CommentAttachment.vue';
import CommentAttachments from './CommentAttachments.vue';

afterEach(() => {
    vi.restoreAllMocks();
});

const list = (items: Record<string, unknown>[]) =>
    mount(CommentAttachments, {
        slots: { default: () => items.map((props) => h(CommentAttachment, props as never)) },
        attachTo: document.body,
    });

describe('CommentAttachments and CommentAttachment', () => {
    it('names the list and each link with its size', () => {
        const wrapper = list([
            { name: 'quote-freehub.pdf', href: '/files/quote-freehub.pdf', size: 84_000 },
        ]);
        const ul = wrapper.get('ul');
        expect(ul.attributes('aria-label')).toBe('Attachments');
        expect(ul.attributes('data-slot')).toBe('comment-attachment-list');
        const link = wrapper.get('a');
        expect(link.attributes('aria-label')).toBe('quote-freehub.pdf, 84 kB');
        expect(link.attributes('href')).toBe('/files/quote-freehub.pdf');
        expect(link.text()).toBe('quote-freehub.pdf');
        expect(wrapper.get('li').text()).toContain('84 kB');
        wrapper.unmount();
    });

    it('draws the box, a glyph without a picture and a 28px picture with one', () => {
        const wrapper = list([
            { name: 'quote.pdf', href: '/q.pdf' },
            { name: 'rear-hub-crack.jpg', href: '/h.jpg', previewUrl: 'https://cdn.test/h.jpg' },
        ]);
        const [file, picture] = wrapper.findAll('li');
        expect(file!.classes()).toEqual(
            expect.arrayContaining(['border', 'border-border', 'rounded-lg', 'max-w-[280px]']),
        );
        expect(file!.find('svg').classes()).toEqual(
            expect.arrayContaining(['size-4', 'text-muted-foreground']),
        );
        expect(file!.find('a').attributes('aria-label')).toBe('quote.pdf');
        const img = picture!.get('img');
        expect(img.attributes('alt')).toBe('');
        expect(img.classes()).toContain('size-7');
        expect(picture!.find('a').classes()).toEqual(
            expect.arrayContaining(['text-primary-on-wash', 'truncate', 'focus-visible:ring-2']),
        );
        wrapper.unmount();
    });

    it('draws no link and no picture for an address it does not take', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = list([
            { name: 'a.pdf', href: 'javascript:alert(1)', previewUrl: 'javascript:alert(2)' },
            { name: 'b.pdf', href: ' java\tscript:alert(1)' },
            {
                name: 'c.pdf',
                href: 'data:text/html,<b>x</b>',
                previewUrl: 'data:image/png;base64,AA',
            },
        ]);
        expect(wrapper.findAll('a')).toHaveLength(0);
        expect(wrapper.findAll('img')).toHaveLength(1);
        expect(wrapper.get('img').attributes('src')).toBe('data:image/png;base64,AA');
        expect(wrapper.text()).toContain('a.pdf');
        expect(warn).toHaveBeenCalled();
        wrapper.unmount();
    });

    it('takes http, https, relative and blob addresses', () => {
        const wrapper = list([
            { name: 'a', href: 'https://cdn.test/a' },
            { name: 'b', href: 'http://cdn.test/b' },
            { name: 'c', href: 'files/c.pdf', previewUrl: 'blob:https://app.test/1' },
        ]);
        expect(wrapper.findAll('a')).toHaveLength(3);
        expect(wrapper.findAll('img')).toHaveLength(1);
        wrapper.unmount();
    });

    it('opens in a target with rel noopener noreferrer, and marks a download', () => {
        const wrapper = list([
            { name: 'a.pdf', href: '/a.pdf', target: '_blank', download: 'a.pdf' },
            { name: 'b.pdf', href: '/b.pdf' },
        ]);
        const [opened, plain] = wrapper.findAll('a');
        expect(opened!.attributes('target')).toBe('_blank');
        expect(opened!.attributes('rel')).toBe('noopener noreferrer');
        expect(opened!.attributes('download')).toBe('a.pdf');
        expect(plain!.attributes('target')).toBeUndefined();
        expect(plain!.attributes('rel')).toBeUndefined();
        expect(plain!.attributes('download')).toBeUndefined();
        wrapper.unmount();
    });

    it('reads the size once, in the link, and takes a null size as unknown', () => {
        const wrapper = list([
            { name: 'a.pdf', href: '/a.pdf', size: 84_000 },
            { name: 'b.pdf', href: 'javascript:void 0', size: 2_000 },
            { name: 'c.pdf', href: '/c.pdf', size: null },
        ]);
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const [linked, unlinked, unknown] = wrapper.findAll('li');
        // The link's name already says the size, so the drawn size is not read again.
        expect(linked!.get('a').attributes('aria-label')).toBe('a.pdf, 84 kB');
        expect(linked!.findAll('span').at(-1)!.attributes('aria-hidden')).toBe('true');
        // With no link the drawn size is the only place it is said.
        expect(unlinked!.findAll('span').at(-1)!.attributes('aria-hidden')).toBeUndefined();
        expect(unknown!.text()).toBe('c.pdf');
        expect(unknown!.get('a').attributes('aria-label')).toBe('c.pdf');
        wrapper.unmount();
    });
});

describe('the attachment address rule', () => {
    const drawsLink = (href: unknown, download?: string): boolean => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mount(CommentAttachment, {
            props: { name: 'a.pdf', href: href as string, download },
        });
        const drawn = wrapper.find('a').exists();
        wrapper.unmount();
        return drawn;
    };
    const drawsPicture = (previewUrl: unknown): boolean => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mount(CommentAttachment, {
            props: { name: 'a.png', href: '/a.png', previewUrl: previewUrl as string },
        });
        const drawn = wrapper.find('img').exists();
        wrapper.unmount();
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
        const text = async (locale?: string, provided?: string) => {
            const wrapper = mount(CommentAttachment, {
                props: { name: 'a.pdf', href: '/a.pdf', size: 1_200_000, locale },
                global: { plugins: provided ? [createUiLanguage(provided)] : [] },
            });
            await nextTick();
            const drawn = wrapper.text();
            wrapper.unmount();
            return drawn;
        };

        it('takes its own locale, then the provided language, then the page', async () => {
            expect(await text()).toContain('1.2 MB');
            document.documentElement.lang = 'de';
            expect(await text()).toContain('1,2 MB');
            expect(await text(undefined, 'en')).toContain('1.2 MB');
            expect(await text('fr', 'en')).toContain('1,2 MB');
        });

        it('keeps a point for a tag no runtime knows', async () => {
            document.documentElement.lang = 'de_DE';
            expect(await text()).toContain('1.2 MB');
            expect(await text('de_DE')).toContain('1.2 MB');
        });
    });
});
