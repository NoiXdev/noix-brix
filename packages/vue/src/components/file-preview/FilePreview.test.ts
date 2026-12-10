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

    // Stage 3d: three sizes and a file's type. Without the new props the frame is BASE's.
    describe('sizes and a type label', () => {
        const stored = 'https://example.test/p.jpg';
        const frame = (props: { size?: 'sm' | 'md' | 'lg'; round?: boolean; type?: string }) =>
            mount(FilePreview, { props: { previewUrl: stored, hasFile: true, ...props } });

        it('draws what it drew without the new props', () => {
            const html = (props: { previewUrl: string | null; round?: boolean }) =>
                mount(FilePreview, { props: { hasFile: true, ...props } }).html();
            expect(html({ previewUrl: stored })).toMatchInlineSnapshot(
                `"<div class="bg-muted relative shrink-0 overflow-hidden h-40 w-[120px] rounded-lg"><img src="https://example.test/p.jpg" alt="" class="h-full w-full object-cover"></div>"`,
            );
            expect(html({ previewUrl: stored, round: true })).toMatchInlineSnapshot(
                `"<div class="bg-muted relative shrink-0 overflow-hidden h-20 w-20 rounded-full"><img src="https://example.test/p.jpg" alt="" class="h-full w-full object-cover"></div>"`,
            );
            expect(html({ previewUrl: null })).toMatchInlineSnapshot(`
              "<div class="bg-muted relative shrink-0 overflow-hidden h-40 w-[120px] rounded-lg">
                <div class="text-foreground border-muted-foreground flex h-full w-full flex-col items-center justify-center gap-2.5 border border-dashed px-2 text-center text-[11px]"><span class="border-border border-t-primary h-6 w-6 animate-spin rounded-full border-2 motion-reduce:animate-none"></span><span>Preview is being created…</span></div>
              </div>"
            `);
            expect(html({ previewUrl: null, round: true })).toMatchInlineSnapshot(`
              "<div class="bg-muted relative shrink-0 overflow-hidden h-20 w-20 rounded-full">
                <div class="text-foreground border-muted-foreground flex h-full w-full flex-col items-center justify-center gap-2.5 border border-dashed px-2 text-center text-[11px]"><span class="border-border border-t-primary h-6 w-6 animate-spin rounded-full border-2 motion-reduce:animate-none"></span><span>Preview is being created…</span></div>
              </div>"
            `);
        });

        it('draws md as today when the size is given', () => {
            expect(frame({ size: 'md' }).classes()).toEqual(frame({}).classes());
            expect(frame({ size: 'md', round: true }).classes()).toEqual(
                frame({ round: true }).classes(),
            );
        });

        it('draws sm at 40 by 40 with a 6px radius, and round at 32', () => {
            expect(frame({ size: 'sm' }).classes()).toContain('size-10');
            expect(frame({ size: 'sm' }).classes()).toContain('rounded-[6px]');
            expect(frame({ size: 'sm', round: true }).classes()).toContain('size-8');
            expect(frame({ size: 'sm', round: true }).classes()).toContain('rounded-full');
        });

        it('draws lg at 180 by 240 with a 10px radius, and round at 120', () => {
            const lg = frame({ size: 'lg' }).classes().join(' ');
            expect(lg).toMatch(/w-\[180px\].*h-\[240px\]|h-\[240px\].*w-\[180px\]/);
            expect(lg).toContain('rounded-[10px]');
            expect(frame({ size: 'lg', round: true }).classes()).toContain('size-[120px]');
        });

        it("draws the spinner alone at sm, the words as the frame's name", () => {
            const w = mount(FilePreview, {
                props: { previewUrl: null, hasFile: true, size: 'sm', label: 'Preparing…' },
            });
            const pending = w.get('[role="img"]');
            expect(pending.attributes('aria-label')).toBe('Preparing…');
            expect(w.text()).toBe('');
            expect(pending.find('span').classes()).toContain('animate-spin');
        });

        it("draws a document's type from its MIME type in place of the spinner", () => {
            const w = mount(FilePreview, {
                props: { previewUrl: null, hasFile: true, type: 'application/pdf' },
            });
            expect(w.text()).toBe('PDF');
            expect(w.find('.animate-spin').exists()).toBe(false);
            const label = w.findAll('div')[1]!;
            expect(label.classes()).toContain('text-foreground');
            expect(label.classes()).toContain('text-[11px]');
            expect(label.classes()).toContain('font-bold');
        });

        it("draws the type from the name's extension, 12px at sm", () => {
            const w = mount(FilePreview, {
                props: { previewUrl: null, hasFile: true, name: 'quote-job-1042.pdf', size: 'sm' },
            });
            expect(w.text()).toBe('PDF');
            expect(w.findAll('div')[1]!.classes()).toContain('text-xs');
        });

        it('keeps the pending frame for an image whose picture is not there yet', () => {
            for (const props of [
                { type: 'image/jpeg' },
                { name: 'rear-hub-crack.jpg' },
                { name: 'notes' },
            ]) {
                const w = mount(FilePreview, {
                    props: { previewUrl: null, hasFile: true, ...props },
                });
                expect(w.text()).toBe('Preview is being created…');
            }
        });

        it('shows a stored picture of a document rather than its type', () => {
            const w = frame({ type: 'application/pdf' });
            expect(w.get('img').attributes('src')).toBe(stored);
        });
    });

    describe('the type in the frame, as the page draws it', () => {
        const typed = (props: Record<string, unknown>) =>
            mount(FilePreview, { props: { previewUrl: null, hasFile: true, ...props } });

        it('draws a file glyph above the word at md and lg, at the page sizes', () => {
            const mdLabel = typed({ type: 'application/pdf' }).findAll('div')[1]!;
            expect(mdLabel.classes()).toEqual(
                expect.arrayContaining(['text-[11px]', 'font-bold', 'tracking-[.04em]']),
            );
            expect(mdLabel.get('svg').classes()).toContain('size-[22px]');
            expect(mdLabel.get('svg').classes()).toContain('text-muted-foreground');
            expect(mdLabel.text()).toBe('PDF');
            const lgLabel = typed({ type: 'application/pdf', size: 'lg' }).findAll('div')[1]!;
            expect(lgLabel.classes()).toContain('text-[13px]');
            expect(lgLabel.get('svg').classes()).toContain('size-8');
        });

        it('draws the word alone at sm, 12px semibold, while it fits the frame', () => {
            const label = typed({ name: 'parts.docx', size: 'sm' }).findAll('div')[1]!;
            expect(label.text()).toBe('DOCX');
            expect(label.classes()).toContain('text-xs');
            expect(label.classes()).toContain('font-semibold');
            expect(label.find('svg').exists()).toBe(false);
        });

        it('draws the glyph alone at sm for a word of five letters', () => {
            const w = typed({ name: 'wheel.woff2', size: 'sm' });
            expect(w.text()).toBe('');
            expect(w.find('svg').exists()).toBe(true);
            expect(w.find('.animate-spin').exists()).toBe(false);
        });

        it('draws the glyph, not the spinner, for a document no short word names', () => {
            const w = typed({ name: 'backup', type: 'application/octet-stream' });
            expect(w.text()).toBe('');
            expect(w.find('svg').exists()).toBe(true);
            expect(w.find('.animate-spin').exists()).toBe(false);
        });
    });

    describe('settled: no picture is on its way', () => {
        it('draws an image with no picture as its type, never the spinner', () => {
            const w = mount(FilePreview, {
                props: {
                    previewUrl: null,
                    hasFile: true,
                    settled: true,
                    name: 'rear-hub-crack.jpg',
                },
            });
            expect(w.text()).toBe('JPG');
            expect(w.find('.animate-spin').exists()).toBe(false);
        });

        it('draws the glyph for a file nothing names', () => {
            const w = mount(FilePreview, {
                props: { previewUrl: null, hasFile: true, settled: true, size: 'sm' },
            });
            expect(w.find('svg').exists()).toBe(true);
            expect(w.find('.animate-spin').exists()).toBe(false);
            expect(w.find('[role="img"]').exists()).toBe(false);
        });

        it('falls to the type at once when the picture fails to load', async () => {
            const w = mount(FilePreview, {
                props: {
                    previewUrl: '/thumbs/7',
                    hasFile: true,
                    settled: true,
                    name: 'rear-hub-crack.jpg',
                },
            });
            await w.get('img').trigger('error');
            expect(w.find('img').exists()).toBe(false);
            expect(w.text()).toBe('JPG');
            expect(w.find('.animate-spin').exists()).toBe(false);
        });

        it('still shows the picture it is given', () => {
            const w = mount(FilePreview, {
                props: {
                    previewUrl: '/thumbs/7',
                    hasFile: true,
                    settled: true,
                    name: 'rear-hub-crack.jpg',
                },
            });
            expect(w.get('img').attributes('src')).toBe('/thumbs/7');
        });
    });
});
