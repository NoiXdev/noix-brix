import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import FileUpload from './FileUpload.vue';

const MB = 1024 * 1024;

function makeFile(name = 'a.png', type = 'image/png'): File {
    return new File(['x'], name, { type });
}

function fileOfSize(bytes: number, name: string): File {
    const file = makeFile(name, 'application/pdf');
    Object.defineProperty(file, 'size', { value: bytes });
    return file;
}

async function drop(wrapper: VueWrapper, files: File[]): Promise<void> {
    await wrapper.get('[role="button"]').trigger('drop', { dataTransfer: { files } });
}

async function pick(wrapper: VueWrapper, files: File[]): Promise<HTMLInputElement> {
    const input = wrapper.get('input[type="file"]');
    Object.defineProperty(input.element, 'files', { value: files, configurable: true });
    await input.trigger('change');
    return input.element as HTMLInputElement;
}

describe('FileUpload', () => {
    it('emits nothing on mount', () => {
        const wrapper = mount(FileUpload);
        expect(wrapper.emitted('select')).toBeUndefined();
    });

    it('emits select with the chosen file on input change', async () => {
        const wrapper = mount(FileUpload);
        const file = makeFile();
        await pick(wrapper, [file]);
        expect(wrapper.emitted('select')?.[0]).toEqual([file]);
    });

    it('clears the input value after emitting so the same file re-fires', async () => {
        const wrapper = mount(FileUpload);
        const input = wrapper.get('input[type="file"]').element as HTMLInputElement;
        // jsdom's file input reports '' whatever was assigned, so reading the value back
        // cannot tell a reset from none; the assignment itself is what has to be observed.
        const assigned = vi.fn();
        Object.defineProperty(input, 'value', { get: () => '', set: assigned, configurable: true });
        await pick(wrapper, [makeFile()]);
        expect(wrapper.emitted('select')).toHaveLength(1);
        expect(assigned).toHaveBeenCalledWith('');
    });

    it('emits select with the dropped file on drop', async () => {
        const wrapper = mount(FileUpload);
        const file = makeFile('b.pdf', 'application/pdf');
        await drop(wrapper, [file]);
        expect(wrapper.emitted('select')?.[0]).toEqual([file]);
    });

    it('renders a multiple input only when multiple is set', () => {
        const single = mount(FileUpload);
        expect(single.get('input[type="file"]').attributes('multiple')).toBeUndefined();
        const multi = mount(FileUpload, { props: { multiple: true } });
        expect(multi.get('input[type="file"]').attributes('multiple')).toBeDefined();
    });

    it('emits select once per file for a multi-file pick when multiple is set', async () => {
        const wrapper = mount(FileUpload, { props: { multiple: true } });
        const first = makeFile('a.png');
        const second = makeFile('b.pdf', 'application/pdf');
        await pick(wrapper, [first, second]);
        expect(wrapper.emitted('select')).toEqual([[first], [second]]);
    });

    it('emits select once per dropped file when multiple is set', async () => {
        const wrapper = mount(FileUpload, { props: { multiple: true } });
        const first = makeFile('a.png');
        const second = makeFile('b.pdf', 'application/pdf');
        await drop(wrapper, [first, second]);
        expect(wrapper.emitted('select')).toEqual([[first], [second]]);
    });

    it('keeps emitting only the first file when multiple is not set', async () => {
        const wrapper = mount(FileUpload);
        const first = makeFile('a.png');
        await drop(wrapper, [first, makeFile('b.pdf', 'application/pdf')]);
        expect(wrapper.emitted('select')).toEqual([[first]]);
    });

    it('does not emit on drop when disabled', async () => {
        const wrapper = mount(FileUpload, { props: { disabled: true } });
        await drop(wrapper, [makeFile()]);
        expect(wrapper.emitted('select')).toBeUndefined();
    });

    it('does not emit on input change when disabled', async () => {
        const wrapper = mount(FileUpload, { props: { disabled: true } });
        await pick(wrapper, [makeFile()]);
        expect(wrapper.emitted('select')).toBeUndefined();
    });

    it('opens the file picker on click, and not while loading', async () => {
        const open = mount(FileUpload);
        const loading = mount(FileUpload, { props: { loading: true } });
        const clicks: string[] = [];
        for (const [name, wrapper] of [
            ['open', open],
            ['loading', loading],
        ] as const) {
            (wrapper.get('input[type="file"]').element as HTMLInputElement).click = (): void => {
                clicks.push(name);
            };
            await wrapper.get('[role="button"]').trigger('click');
        }
        expect(clicks).toEqual(['open']);
    });

    it('takes the contract wording for the label and fills the limit into the hint', () => {
        const wrapper = mount(FileUpload);
        expect(wrapper.text()).toContain(DEFAULT_UI_LABELS.uploadDropzone);
        expect(wrapper.text()).toContain('JPG, PNG or PDF · max. 100 MB');
        expect(wrapper.text()).not.toContain('{max}');
    });

    it('states its own limit in the hint, so the hint never promises more than it enforces', () => {
        const wrapper = mount(FileUpload, { props: { maxBytes: 2 * MB } });
        expect(wrapper.text()).toContain('max. 2 MB');
        expect(wrapper.text()).not.toContain('100 MB');
    });

    it('renders a caller-supplied label and hint in place of the contract wording', () => {
        const wrapper = mount(FileUpload, { props: { label: 'Choose a file', hint: 'PNG only' } });
        expect(wrapper.text()).toContain('Choose a file');
        expect(wrapper.text()).toContain('PNG only');
        expect(wrapper.text()).not.toContain(DEFAULT_UI_LABELS.uploadDropzone);
        expect(wrapper.text()).not.toContain('max.');
    });

    it('forwards data-testid to the dropzone', () => {
        const wrapper = mount(FileUpload, { attrs: { 'data-testid': 'logo-upload' } });
        expect(wrapper.get('[data-testid="logo-upload"]').attributes('role')).toBe('button');
    });

    it('opens the picker from the keyboard', async () => {
        const wrapper = mount(FileUpload);
        let clicked = false;
        (wrapper.get('input[type="file"]').element as HTMLInputElement).click = (): void => {
            clicked = true;
        };
        await wrapper.get('[role="button"]').trigger('keydown', { key: 'Enter' });
        expect(clicked).toBe(true);
    });

    describe('size check', () => {
        it('does not hand on a file over the limit and names it, with both sizes, under the dropzone', async () => {
            const wrapper = mount(FileUpload);
            await drop(wrapper, [fileOfSize(230 * MB, 'report.pdf')]);

            expect(wrapper.emitted('select')).toBeUndefined();
            const message = wrapper.get('[data-testid="file-upload-too-large"]');
            expect(message.text()).toBe(
                '“report.pdf” is too large (230 MB) – the maximum is 100 MB.',
            );
            expect(message.attributes('role')).toBe('alert');
            expect(wrapper.get('[role="button"]').attributes('aria-invalid')).toBe('true');
        });

        it('checks a picked file the same way', async () => {
            const wrapper = mount(FileUpload);
            await pick(wrapper, [fileOfSize(101 * MB, 'scan.pdf')]);

            expect(wrapper.emitted('select')).toBeUndefined();
            expect(wrapper.text()).toContain('“scan.pdf” is too large (101 MB)');
        });

        it('lets a file of exactly the limit through', async () => {
            const wrapper = mount(FileUpload);
            const file = fileOfSize(100 * MB, 'exact.pdf');
            await drop(wrapper, [file]);

            expect(wrapper.emitted('select')?.[0]).toEqual([file]);
            expect(wrapper.find('[data-testid="file-upload-too-large"]').exists()).toBe(false);
        });

        it('hands on the fitting files of a multi-drop and lists each one too large', async () => {
            const wrapper = mount(FileUpload, { props: { multiple: true } });
            const fits = fileOfSize(5 * MB, 'pass.pdf');
            await drop(wrapper, [
                fileOfSize(150 * MB, 'a.pdf'),
                fits,
                fileOfSize(120 * MB, 'b.pdf'),
            ]);

            expect(wrapper.emitted('select')).toEqual([[fits]]);
            const lines = wrapper.findAll('[data-testid="file-upload-too-large"]');
            expect(lines.map((l) => l.text())).toEqual([
                '“a.pdf” is too large (150 MB) – the maximum is 100 MB.',
                '“b.pdf” is too large (120 MB) – the maximum is 100 MB.',
            ]);
        });

        it('clears the message with the next pick', async () => {
            const wrapper = mount(FileUpload);
            await drop(wrapper, [fileOfSize(230 * MB, 'big.pdf')]);
            expect(wrapper.find('[data-testid="file-upload-too-large"]').exists()).toBe(true);
            await drop(wrapper, [fileOfSize(1 * MB, 'small.pdf')]);

            expect(wrapper.find('[data-testid="file-upload-too-large"]').exists()).toBe(false);
            expect(wrapper.get('[role="button"]').attributes('aria-invalid')).toBeUndefined();
        });

        it('takes a smaller limit through maxBytes', async () => {
            const wrapper = mount(FileUpload, { props: { maxBytes: 2 * MB } });
            await drop(wrapper, [fileOfSize(3 * MB, 'logo.png')]);

            expect(wrapper.emitted('select')).toBeUndefined();
            expect(wrapper.text()).toContain('the maximum is 2 MB');
        });

        it('words the message with the provided labels', async () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({
                        uploadTooLarge: '“{name}” is over the limit ({size}, allowed {max}).',
                    });
                    return () => h(FileUpload);
                },
            });
            const wrapper = mount(Host);
            await drop(wrapper, [fileOfSize(230 * MB, 'cv.pdf')]);

            expect(wrapper.get('[data-testid="file-upload-too-large"]').text()).toBe(
                '“cv.pdf” is over the limit (230 MB, allowed 100 MB).',
            );
        });
    });

    describe('colour', () => {
        // The drawn markup is checked for the fixed palette: a role is what a theme can restate.
        it('draws in roles only, never a fixed palette colour', async () => {
            const wrapper = mount(FileUpload);
            await drop(wrapper, [fileOfSize(230 * MB, 'big.pdf')]);
            expect(wrapper.html()).not.toMatch(
                /\b(?:[a-z-]+:)*(?:bg|text|border|ring)-(?:red|gray|white|black|blue|slate)\b/,
            );
        });

        it('edges the dropzone with the destructive role while a file is refused', async () => {
            const wrapper = mount(FileUpload);
            const zone = wrapper.get('[role="button"]');
            expect(zone.attributes('aria-invalid')).toBeUndefined();
            await drop(wrapper, [fileOfSize(230 * MB, 'big.pdf')]);
            // The edge is drawn by the variant, so what a refusal has to do is set the attribute.
            expect(zone.attributes('aria-invalid')).toBe('true');
            expect(zone.classes()).toContain('aria-invalid:border-destructive');
            expect(wrapper.get('[data-testid="file-upload-too-large"]').classes()).toContain(
                'text-destructive',
            );
        });

        it('draws the focus ring at full strength on a background gap', () => {
            const classes = mount(FileUpload).get('[role="button"]').classes();
            expect(classes).toContain('focus-visible:ring-2');
            expect(classes).toContain('focus-visible:ring-ring');
            expect(classes).toContain('focus-visible:ring-offset-2');
            expect(classes).toContain('focus-visible:ring-offset-background');
        });
    });

    describe('slots', () => {
        it('lets a caller replace the dropzone glyph through the icon slot', () => {
            const wrapper = mount(FileUpload, { slots: { icon: '<i data-testid="own-icon" />' } });
            expect(wrapper.find('[data-testid="own-icon"]').exists()).toBe(true);
            expect(wrapper.find('svg').exists()).toBe(false);
        });

        it('lets a caller replace the refusal glyph through the warning-icon slot', async () => {
            const wrapper = mount(FileUpload, {
                slots: { 'warning-icon': '<i data-testid="own-warning" />' },
            });
            await drop(wrapper, [fileOfSize(230 * MB, 'big.pdf')]);
            const message = wrapper.get('[data-testid="file-upload-too-large"]');
            expect(message.find('[data-testid="own-warning"]').exists()).toBe(true);
            expect(message.find('svg').exists()).toBe(false);
        });
    });

    it('draws the default glyphs when no slot is given', async () => {
        const wrapper = mount(FileUpload);
        expect(wrapper.find('[role="button"] svg').exists()).toBe(true);
        await drop(wrapper, [fileOfSize(230 * MB, 'big.pdf')]);
        expect(wrapper.find('[data-testid="file-upload-too-large"] svg').exists()).toBe(true);
    });

    it('keeps the hover accent off a dropzone that has just refused a file', async () => {
        const wrapper = mount(FileUpload);
        const zone = wrapper.get('[role="button"]');
        expect(zone.classes()).toContain('hover:border-primary');
        await drop(wrapper, [fileOfSize(230 * MB, 'big.pdf')]);
        expect(zone.classes()).not.toContain('hover:border-primary');
        expect(zone.attributes('aria-invalid')).toBe('true');
    });

    describe('invalid, as the package draws it', () => {
        it('carries the edge and both halves of the halo as aria-invalid variants', () => {
            const classes = mount(FileUpload).get('[role="button"]').classes();
            expect(classes).toContain('aria-invalid:border-destructive');
            expect(classes).toContain('aria-invalid:ring-3');
            expect(classes).toContain('aria-invalid:ring-destructive/20');
            expect(classes).toContain('dark:aria-invalid:ring-destructive/40');
        });

        it("keeps a host's aria-invalid on the dropzone when nothing has been refused", () => {
            const wrapper = mount(FileUpload, { attrs: { 'aria-invalid': 'true' } });
            expect(wrapper.get('[role="button"]').attributes('aria-invalid')).toBe('true');
        });

        it('keeps the hover accent off a dropzone the host marked invalid', () => {
            const wrapper = mount(FileUpload, { attrs: { 'aria-invalid': 'true' } });
            expect(wrapper.get('[role="button"]').classes()).not.toContain('hover:border-primary');
        });

        it('stays invalid after a clean pick when the host still says so', async () => {
            const wrapper = mount(FileUpload, { attrs: { 'aria-invalid': 'true' } });
            await drop(wrapper, [fileOfSize(1, 'small.pdf')]);
            expect(wrapper.get('[role="button"]').attributes('aria-invalid')).toBe('true');
        });
    });

    describe('the hint over the primary wash', () => {
        const hintOf = (wrapper: ReturnType<typeof mount>) =>
            wrapper.get('[role="button"] .text-xs');

        it('rests in the caption ink and turns to the on-wash ink under a hover', () => {
            const wrapper = mount(FileUpload);
            const hint = hintOf(wrapper);
            // The group the hint's hover variant answers to is declared on the dropzone itself.
            expect(wrapper.get('[role="button"]').classes()).toContain('group/dropzone');
            expect(hint.classes()).toContain('text-muted-foreground');
            expect(hint.classes()).toContain('group-hover/dropzone:text-primary-on-wash');
        });

        it('takes the on-wash ink, and drops the caption ink, while a file is dragged over', async () => {
            const wrapper = mount(FileUpload);
            await wrapper.get('[role="button"]').trigger('dragover');
            const classes = hintOf(wrapper).classes();
            expect(classes).toContain('text-primary-on-wash');
            expect(classes).not.toContain('text-muted-foreground');
        });

        it('goes back to the caption ink when the drag leaves', async () => {
            const wrapper = mount(FileUpload);
            await wrapper.get('[role="button"]').trigger('dragover');
            await wrapper.get('[role="button"]').trigger('dragleave');
            expect(hintOf(wrapper).classes()).toContain('text-muted-foreground');
        });

        it('keeps the hover ink off a dropzone that has just refused a file', async () => {
            const wrapper = mount(FileUpload);
            await drop(wrapper, [fileOfSize(230 * MB, 'big.pdf')]);
            expect(hintOf(wrapper).classes()).not.toContain(
                'group-hover/dropzone:text-primary-on-wash',
            );
        });
    });

    it('lists two refused files of the same name and size without a duplicate-key warning', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const wrapper = mount(FileUpload, { props: { multiple: true } });
        // Vue checks keys when a list is patched, and only in its unmatched middle, so the
        // first pick and the second differ at both ends.
        const big = (name: string): File => fileOfSize(230 * MB, name);
        await drop(wrapper, [big('p.pdf'), big('same.pdf'), big('q.pdf')]);
        await drop(wrapper, [big('r.pdf'), big('same.pdf'), big('same.pdf'), big('s.pdf')]);
        expect(wrapper.findAll('[data-testid="file-upload-too-large"]')).toHaveLength(4);
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });

    // `uploading` blocks the dropzone as `loading` does, words the headline and announces it.
    describe('uploading', () => {
        const headline = (w: VueWrapper): string => w.get('[role="button"] .font-semibold').text();
        const hintText = (w: VueWrapper): string => w.get('[role="button"] .text-xs').text();
        const status = (w: VueWrapper) => w.get('[data-slot="file-upload-status"]');

        it('shows the uploading words in the headline', () => {
            const w = mount(FileUpload, { props: { uploading: true } });
            expect(headline(w)).toBe('Uploading…');
            expect(hintText(w)).toBe('JPG, PNG or PDF · max. 100 MB');
        });

        it('takes its own uploading words', () => {
            const w = mount(FileUpload, {
                props: { uploading: true, uploadingLabel: 'Sending the invoice scan…' },
            });
            expect(headline(w)).toBe('Sending the invoice scan…');
            expect(status(w).text()).toBe('Sending the invoice scan…');
        });

        it('refuses a pick, a drop and Enter while uploading', async () => {
            const w = mount(FileUpload, { props: { uploading: true } });
            let clicked = false;
            (w.get('input[type="file"]').element as HTMLInputElement).click = (): void => {
                clicked = true;
            };
            await w.get('[role="button"]').trigger('keydown', { key: 'Enter' });
            await w.get('[role="button"]').trigger('click');
            await drop(w, [makeFile()]);
            await pick(w, [makeFile()]);
            expect(clicked).toBe(false);
            expect(w.emitted('select')).toBeUndefined();
            expect(w.get('[role="button"]').attributes('aria-disabled')).toBe('true');
        });

        it('is busy while uploading', async () => {
            const w = mount(FileUpload, { props: { uploading: true } });
            expect(w.get('[role="button"]').attributes('aria-busy')).toBe('true');
            await w.setProps({ uploading: false });
            expect(w.get('[role="button"]').attributes('aria-busy')).toBeUndefined();
        });

        it("keeps a host's aria-busy when it is not uploading", () => {
            const w = mount(FileUpload, { attrs: { 'aria-busy': 'true' } });
            expect(w.get('[role="button"]').attributes('aria-busy')).toBe('true');
        });

        it('announces the upload once', async () => {
            const w = mount(FileUpload);
            expect(status(w).attributes('role')).toBe('status');
            expect(status(w).classes()).toEqual(['sr-only']);
            expect(status(w).text()).toBe('');
            await w.setProps({ uploading: true });
            expect(status(w).text()).toBe('Uploading…');
            await w.setProps({ uploading: false });
            expect(status(w).text()).toBe('');
            expect(headline(w)).toBe(DEFAULT_UI_LABELS.uploadDropzone);
        });

        it('keeps loading as it was', () => {
            const w = mount(FileUpload, { props: { loading: true } });
            expect(w.get('[role="button"]').attributes('aria-busy')).toBeUndefined();
            expect(headline(w)).toBe(DEFAULT_UI_LABELS.uploadDropzone);
            expect(status(w).text()).toBe('');
        });

        it('words it in German', async () => {
            const de = (await import('@noix-dev/brix-core/catalogues/de.json')).default;
            const Host = defineComponent({
                setup() {
                    provideUiLabels(de);
                    return () => h(FileUpload, { uploading: true });
                },
            });
            const w = mount(Host);
            expect(w.get('[role="button"] .font-semibold').text()).toBe('Wird hochgeladen…');
            expect(w.get('[data-slot="file-upload-status"]').text()).toBe('Wird hochgeladen…');
        });
    });
});
