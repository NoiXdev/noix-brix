import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import RecordAvatar from './RecordAvatar.vue';

function mountAvatar(props?: { src?: string | null; initials: string; alt?: string }) {
    return mount(RecordAvatar, { props: props ?? { initials: 'NH' } });
}

const root = (wrapper: ReturnType<typeof mountAvatar>) =>
    wrapper.get('[data-testid="record-avatar"]');

describe('RecordAvatar', () => {
    it('marks its root so the page-density styles can find it', () => {
        expect(root(mountAvatar({ initials: 'NH' })).attributes('data-slot')).toBe('record-avatar');
    });

    it('shows the initials when the record has no picture', () => {
        const wrapper = mountAvatar({ initials: 'NH' });

        expect(root(wrapper).text()).toBe('NH');
        expect(wrapper.find('img').exists()).toBe(false);
    });

    it('shows the picture instead of the initials when the record has one', () => {
        const wrapper = mountAvatar({ src: 'https://cdn.test/noelia.jpg', initials: 'NH' });

        expect(wrapper.get('img').attributes('src')).toBe('https://cdn.test/noelia.jpg');
        expect(root(wrapper).text()).toBe('');
    });

    it('labels the picture with the given alt text', () => {
        const wrapper = mountAvatar({
            src: 'https://cdn.test/noelia.jpg',
            initials: 'NH',
            alt: 'Photo of Noelia Hermann',
        });

        expect(wrapper.get('img').attributes('alt')).toBe('Photo of Noelia Hermann');
    });

    it('leaves the picture unnamed when no alt is given, as the name sits beside it', () => {
        const wrapper = mountAvatar({ src: 'https://cdn.test/noelia.jpg', initials: 'NH' });

        expect(wrapper.get('img').attributes('alt')).toBe('');
    });

    // A record whose picture field is present but empty is a record without a picture.
    // Rendering `<img src="">` would re-request the page itself in some browsers.
    it.each([null, undefined, ''])('falls back to the initials for src %p', (src) => {
        const wrapper = mountAvatar({ src, initials: 'NH' });

        expect(wrapper.find('img').exists()).toBe(false);
        expect(root(wrapper).text()).toBe('NH');
    });

    // The gradient is what makes the square read as this design system's rather than as a
    // broken image, so it stays behind a picture that fails to load.
    it('keeps the gradient behind the picture', () => {
        const wrapper = mountAvatar({ src: 'https://cdn.test/noelia.jpg', initials: 'NH' });

        expect(root(wrapper).attributes('style')).toContain('linear-gradient');
    });

    it('lets the caller override the default size', () => {
        const wrapper = mount(RecordAvatar, { props: { initials: 'NH', class: 'h-8 w-8' } });

        const classes = root(wrapper).classes();
        expect(classes).toContain('h-8');
        expect(classes).not.toContain('h-11');
    });

    describe('shape', () => {
        it('is a rounded square unless asked otherwise', () => {
            const classes = root(mountAvatar({ initials: 'NH' })).classes();

            expect(classes).toContain('rounded-xl');
            expect(classes).not.toContain('rounded-full');
        });

        it('is a circle when the shape is round, and only then', () => {
            const classes = root(
                mount(RecordAvatar, { props: { initials: 'NH', shape: 'round' } }),
            ).classes();

            expect(classes).toContain('rounded-full');
            expect(classes).not.toContain('rounded-xl');
        });

        it('keeps the shape on the frame, so a picture is clipped to it', () => {
            const wrapper = mount(RecordAvatar, {
                props: { initials: 'NH', shape: 'round', src: 'https://cdn.test/noelia.jpg' },
            });

            expect(root(wrapper).classes()).toContain('overflow-hidden');
            expect(root(wrapper).classes()).toContain('rounded-full');
        });
    });

    describe('colour', () => {
        it('is made of the theme roles: the gradient from the primary, the ink on it', () => {
            const wrapper = mountAvatar({ initials: 'NH' });

            const style = root(wrapper).attributes('style') ?? '';
            expect(style).toContain('var(--primary)');
            expect(style).toContain('var(--brand-alt)');
            // The 65% is what keeps the initials at 4.5:1 in the dark themes; the full run to the
            // accent does not (3.59:1 in the violet theme's dark mode).
            expect(style.replace(/\s+/g, ' ')).toMatch(
                /color-mix\(in oklab, var\(--primary\) 65%, var\(--brand-alt\)\)/,
            );
            expect(root(wrapper).classes()).toContain('text-primary-foreground');
        });

        it('names no fixed palette colour and carries no dark: variant', () => {
            const wrapper = mountAvatar({ initials: 'NH' });

            const classes = root(wrapper).classes();
            expect(classes).not.toContain('text-white');
            expect(classes.filter((c) => c.startsWith('dark:'))).toEqual([]);
            expect(root(wrapper).attributes('style')).not.toMatch(/#[0-9a-f]{3,6}|rgb/i);
        });
    });
});
