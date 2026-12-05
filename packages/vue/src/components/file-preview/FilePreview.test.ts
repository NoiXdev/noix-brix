import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import FilePreview from './FilePreview.vue';

/** Every class on every element of the mounted tree, as one flat list. */
function allClasses(wrapper: VueWrapper): string[] {
    return [wrapper.element, ...wrapper.element.querySelectorAll('*')].flatMap((el) => [
        ...el.classList,
    ]);
}

describe('FilePreview', () => {
    it('renders an img with the preview URL when one is set', () => {
        const wrapper = mount(FilePreview, {
            props: { previewUrl: 'https://example.test/preview.jpg', hasFile: true },
        });
        expect(wrapper.get('img').attributes('src')).toBe('https://example.test/preview.jpg');
    });

    it('renders the pending placeholder when a file exists but has no preview yet', () => {
        const wrapper = mount(FilePreview, { props: { previewUrl: null, hasFile: true } });
        expect(wrapper.find('img').exists()).toBe(false);
        expect(wrapper.text()).toContain('Preview is being created');
    });

    it('keeps the pending copy verbatim when no label is passed', () => {
        const wrapper = mount(FilePreview, { props: { previewUrl: null, hasFile: true } });
        expect(wrapper.text()).toBe('Preview is being created…');
    });

    it('renders a caller-supplied pending label', () => {
        const wrapper = mount(FilePreview, {
            props: { previewUrl: null, hasFile: true, label: 'Thumbnail on its way…' },
        });
        expect(wrapper.text()).toBe('Thumbnail on its way…');
        expect(wrapper.text()).not.toContain('Preview is being created');
    });

    it('renders nothing when there is no file', () => {
        const wrapper = mount(FilePreview, { props: { previewUrl: null, hasFile: false } });
        expect(wrapper.find('img').exists()).toBe(false);
        expect(wrapper.text().trim()).toBe('');
    });

    it('falls back to the pending placeholder when the image fails to load', async () => {
        const wrapper = mount(FilePreview, {
            props: { previewUrl: 'https://example.test/broken.jpg', hasFile: true },
        });
        await wrapper.get('img').trigger('error');
        expect(wrapper.find('img').exists()).toBe(false);
        expect(wrapper.text()).toContain('Preview is being created');
    });

    // A fresh URL for the same file gets a fresh chance: the thumbnail job may have
    // written it by now.
    it('tries the image again when the preview URL changes after a failure', async () => {
        const wrapper = mount(FilePreview, {
            props: { previewUrl: 'https://example.test/broken.jpg', hasFile: true },
        });
        await wrapper.get('img').trigger('error');
        await wrapper.setProps({ previewUrl: 'https://example.test/fixed.jpg' });
        expect(wrapper.get('img').attributes('src')).toBe('https://example.test/fixed.jpg');
    });

    it('labels the picture with the given alt text', () => {
        const wrapper = mount(FilePreview, {
            props: { previewUrl: 'https://example.test/p.jpg', hasFile: true, alt: 'Frame, front' },
        });
        expect(wrapper.get('img').attributes('alt')).toBe('Frame, front');
    });

    it('renders a circular container when round is true', () => {
        const wrapper = mount(FilePreview, {
            props: { previewUrl: 'https://example.test/preview.jpg', hasFile: true, round: true },
        });
        expect(wrapper.classes()).toContain('rounded-full');
        expect(wrapper.classes()).not.toContain('rounded-lg');
    });

    it('keeps the rectangular container when round is absent', () => {
        const wrapper = mount(FilePreview, {
            props: { previewUrl: 'https://example.test/preview.jpg', hasFile: true },
        });
        expect(wrapper.classes()).toContain('rounded-lg');
        expect(wrapper.classes()).not.toContain('rounded-full');
    });

    describe('colour', () => {
        const cases = [
            ['a picture', { previewUrl: 'https://example.test/p.jpg', hasFile: true }],
            ['a pending file', { previewUrl: null, hasFile: true }],
            [
                'a round picture',
                { previewUrl: 'https://example.test/p.jpg', hasFile: true, round: true },
            ],
            ['a round pending file', { previewUrl: null, hasFile: true, round: true }],
        ] as const;

        it.each(cases)('uses no fixed palette colour for %s', (_name, props) => {
            const classes = allClasses(mount(FilePreview, { props }));
            expect(
                classes.filter((c) =>
                    /(^|:)(bg|text|border|border-t|ring)-(white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)/.test(
                        c,
                    ),
                ),
            ).toEqual([]);
        });

        // Every role flips between light and dark by itself, so a `dark:` twin restates one.
        it.each(cases)('carries no dark: variant for %s', (_name, props) => {
            const classes = allClasses(mount(FilePreview, { props }));
            expect(classes.filter((c) => c.startsWith('dark:'))).toEqual([]);
        });

        it('sits the picture on a muted well, which shows through a transparent image', () => {
            const wrapper = mount(FilePreview, {
                props: { previewUrl: 'https://example.test/p.jpg', hasFile: true },
            });
            expect(wrapper.classes()).toContain('bg-muted');
        });

        it('draws the pending frame and its words in the roles, and the spinner in the primary', () => {
            const wrapper = mount(FilePreview, { props: { previewUrl: null, hasFile: true } });
            const frame = wrapper.findAll('div')[1]!;
            expect(frame.classes()).toContain('border-muted-foreground');
            expect(frame.classes()).toContain('text-muted-foreground');
            const spinner = wrapper.get('span');
            expect(spinner.classes()).toContain('border-t-primary');
            expect(spinner.classes()).toContain('border-border');
        });
    });
});
