import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
            // The words are --foreground on the --muted well, the gated neutral pair: the
            // muted ink read 4.35 there in kingfisher light.
            expect(frame.classes()).toContain('text-foreground');
            expect(frame.classes()).not.toContain('text-muted-foreground');
            const spinner = wrapper.get('span');
            expect(spinner.classes()).toContain('border-t-primary');
            expect(spinner.classes()).toContain('border-border');
        });
    });

    // A just-picked file shows at once, from an object URL the component makes and revokes.
    describe('a just-picked file', () => {
        const realCreate = URL.createObjectURL;
        const realRevoke = URL.revokeObjectURL;
        let made = 0;
        const png = (name: string): File => new File(['x'], name, { type: 'image/png' });
        const stored = 'https://workshop.example.test/thumbs/wheel.jpg';

        beforeEach(() => {
            made = 0;
            URL.createObjectURL = vi.fn(() => `blob:${++made}`);
            URL.revokeObjectURL = vi.fn();
        });

        afterEach(() => {
            URL.createObjectURL = realCreate;
            URL.revokeObjectURL = realRevoke;
        });

        it('shows a just-picked image at once', () => {
            const w = mount(FilePreview, { props: { previewUrl: null, file: png('wheel.png') } });
            expect(w.get('img').attributes('src')).toBe('blob:1');
            expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
        });

        it('gives the local picture the same classes and alt as the stored one', () => {
            const local = mount(FilePreview, {
                props: { previewUrl: null, file: png('wheel.png'), alt: 'Front wheel' },
            }).get('img');
            const remote = mount(FilePreview, {
                props: { previewUrl: stored, hasFile: true, alt: 'Front wheel' },
            }).get('img');
            expect(local.classes()).toEqual(remote.classes());
            expect(local.attributes('alt')).toBe('Front wheel');
        });

        it('switches to the stored picture when it arrives', async () => {
            const w = mount(FilePreview, { props: { previewUrl: null, file: png('wheel.png') } });
            await w.setProps({ previewUrl: stored });
            expect(w.get('img').attributes('src')).toBe(stored);
        });

        it('falls back to the local picture while the stored one fails', async () => {
            const w = mount(FilePreview, { props: { previewUrl: stored, file: png('wheel.png') } });
            expect(w.get('img').attributes('src')).toBe(stored);
            await w.get('img').trigger('error');
            expect(w.get('img').attributes('src')).toBe('blob:1');
        });

        it('draws the pending frame when the local picture fails as well', async () => {
            const w = mount(FilePreview, { props: { previewUrl: stored, file: png('wheel.png') } });
            await w.get('img').trigger('error');
            await w.get('img').trigger('error');
            expect(w.find('img').exists()).toBe(false);
            expect(w.text()).toContain('Preview is being created');
        });

        it('revokes the object URL on a new file, on null and on unmount', async () => {
            const w = mount(FilePreview, { props: { previewUrl: null, file: png('wheel.png') } });
            await w.setProps({ file: png('saddle.png') });
            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
            expect(w.get('img').attributes('src')).toBe('blob:2');
            await w.setProps({ file: null });
            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:2');
            await w.setProps({ file: png('tyre.png') });
            w.unmount();
            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:3');
            expect(URL.revokeObjectURL).toHaveBeenCalledTimes(3);
        });

        it('never revokes the URL it is showing', async () => {
            const w = mount(FilePreview, { props: { previewUrl: null, file: png('wheel.png') } });
            await w.setProps({ label: 'Thumbnail on its way…' });
            expect(URL.revokeObjectURL).not.toHaveBeenCalled();
            expect(w.get('img').attributes('src')).toBe('blob:1');
        });

        it('draws the pending frame for a file that is no image', () => {
            const pdf = new File(['x'], 'invoice.pdf', { type: 'application/pdf' });
            const w = mount(FilePreview, { props: { previewUrl: null, file: pdf } });
            expect(w.find('img').exists()).toBe(false);
            expect(w.text()).toBe('Preview is being created…');
            expect(URL.createObjectURL).not.toHaveBeenCalled();
        });

        it('draws nothing without a file, as before', () => {
            const w = mount(FilePreview, { props: { previewUrl: null, file: null } });
            expect(w.find('div').exists()).toBe(false);
            expect(URL.createObjectURL).not.toHaveBeenCalled();
        });
    });
});
