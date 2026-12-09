import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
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
});
