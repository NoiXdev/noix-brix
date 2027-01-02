import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, reactive } from 'vue';
import { createUiLanguage } from '../../language';
import { FormField } from '../form-field';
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
        expect(wrapper.text()).toContain('JPG, PNG or PDF · max. 104.9 MB');
        expect(wrapper.text()).not.toContain('{max}');
    });

    it('states its own limit in the hint, so the hint never promises more than it enforces', () => {
        const wrapper = mount(FileUpload, { props: { maxBytes: 2 * MB } });
        expect(wrapper.text()).toContain('max. 2.1 MB');
        expect(wrapper.text()).not.toContain('104.9 MB');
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
                '“report.pdf” is too large (241.2 MB) – the maximum is 104.9 MB.',
            );
            expect(message.attributes('role')).toBe('alert');
            expect(wrapper.get('[role="button"]').attributes('aria-invalid')).toBe('true');
        });

        it('checks a picked file the same way', async () => {
            const wrapper = mount(FileUpload);
            await pick(wrapper, [fileOfSize(101 * MB, 'scan.pdf')]);

            expect(wrapper.emitted('select')).toBeUndefined();
            expect(wrapper.text()).toContain('“scan.pdf” is too large (105.9 MB)');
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
                '“a.pdf” is too large (157.3 MB) – the maximum is 104.9 MB.',
                '“b.pdf” is too large (125.8 MB) – the maximum is 104.9 MB.',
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
            expect(wrapper.text()).toContain('the maximum is 2.1 MB');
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
                '“cv.pdf” is over the limit (241.2 MB, allowed 104.9 MB).',
            );
        });
    });

    describe('the limits on all files together', () => {
        const stored = (name: string, size?: number) => ({ name, size, type: 'application/pdf' });
        const handed = (wrapper: VueWrapper) =>
            (wrapper.emitted('select') ?? []).map(([file]) => (file as File).name);
        const refusals = (wrapper: VueWrapper) =>
            wrapper.findAll('[data-testid="file-upload-too-large"]').map((line) => line.text());

        it('counts the stored files with the new ones for maxFiles and names each file past it', async () => {
            const wrapper = mount(FileUpload, {
                props: { multiple: true, maxFiles: 3, files: [stored('quote.pdf', 10)] },
            });
            await drop(
                wrapper,
                ['a.pdf', 'b.pdf', 'c.pdf', 'd.pdf'].map((name) => fileOfSize(10, name)),
            );
            expect(handed(wrapper)).toEqual(['a.pdf', 'b.pdf']);
            expect(refusals(wrapper)).toEqual([
                '“c.pdf” was not added – maximum number of files: 3.',
                '“d.pdf” was not added – maximum number of files: 3.',
            ]);
            expect(wrapper.get('[role="button"]').attributes('aria-invalid')).toBe('true');
        });

        it('adds the stored sizes for maxTotalBytes, and takes a later file that still fits', async () => {
            const wrapper = mount(FileUpload, {
                props: {
                    multiple: true,
                    maxTotalBytes: 5_000_000,
                    // One with no size counts as nothing.
                    files: [stored('quote.pdf', 2_000_000), stored('note.pdf')],
                },
            });
            await pick(wrapper, [
                fileOfSize(2_000_000, 'frame.pdf'),
                fileOfSize(1_500_000, 'wheel.pdf'),
                fileOfSize(1_000_000, 'hub.pdf'),
            ]);
            expect(handed(wrapper)).toEqual(['frame.pdf', 'hub.pdf']);
            expect(refusals(wrapper)).toEqual([
                '“wheel.pdf” was not added – all files together would be 5.5 MB, the maximum is 5 MB.',
            ]);
        });

        it('counts what it held before the pick once, though the caller stores as it goes', async () => {
            const files = reactive([stored('quote.pdf', 10)]);
            const wrapper = mount(FileUpload, {
                props: {
                    multiple: true,
                    maxFiles: 3,
                    files,
                    onSelect: (file: File) => void files.push(stored(file.name, file.size)),
                },
            });
            await drop(wrapper, [fileOfSize(10, 'a.pdf'), fileOfSize(10, 'b.pdf')]);
            expect(files.map((file) => file.name)).toEqual(['quote.pdf', 'a.pdf', 'b.pdf']);
            expect(refusals(wrapper)).toEqual([]);
        });

        it('counts a file that replaces the stored one alone', async () => {
            const wrapper = mount(FileUpload, {
                props: {
                    file: stored('old.pdf', 4_000_000),
                    maxFiles: 1,
                    maxTotalBytes: 5_000_000,
                },
            });
            await drop(wrapper, [fileOfSize(4_500_000, 'new.pdf')]);
            expect(handed(wrapper)).toEqual(['new.pdf']);
            await drop(wrapper, [fileOfSize(6_000_000, 'huge.pdf')]);
            expect(handed(wrapper)).toEqual(['new.pdf']);
            expect(refusals(wrapper)).toHaveLength(1);
        });

        it('writes one limit one way: in the hint, the refusal and in the language', async () => {
            const wrapper = mount(FileUpload, { props: { maxBytes: 50 * MB, locale: 'de' } });
            expect(wrapper.text()).toContain('max. 52,4 MB');
            await drop(wrapper, [fileOfSize(50 * MB + 1, 'scan.pdf')]);
            expect(refusals(wrapper)).toEqual([
                '“scan.pdf” is too large (52,5 MB) – the maximum is 52,4 MB.',
            ]);
        });

        it('names the total in the hint where it is the smaller limit', () => {
            const wrapper = mount(FileUpload, { props: { maxTotalBytes: 25_000_000 } });
            expect(wrapper.text()).toContain('max. 25 MB');
        });

        // Fails if: one of the texts keeps the other unit, or a file one byte over reads as the limit.
        it('writes the limit and a refusal in units of 1024 with byteUnit', async () => {
            const wrapper = mount(FileUpload, {
                props: { maxBytes: 5 * MB, byteUnit: 'binary', locale: 'de' },
            });
            expect(wrapper.text()).toContain('max. 5 MB');
            await drop(wrapper, [fileOfSize(5 * MB + 1, 'scan.pdf')]);
            expect(refusals(wrapper)).toEqual([
                '“scan.pdf” is too large (5,1 MB) – the maximum is 5 MB.',
            ]);
        });

        // Fails if: the default limit, the stored file's size or the total is written in 1000s.
        it('writes the default limit, a stored size and the total in units of 1024', async () => {
            const plain = mount(FileUpload, { props: { byteUnit: 'binary' } });
            expect(plain.text()).toContain('max. 100 MB');
            const wrapper = mount(FileUpload, {
                props: {
                    multiple: true,
                    maxTotalBytes: 8 * MB,
                    byteUnit: 'binary',
                    locale: 'de',
                    files: [{ name: 'quote.pdf', size: 1.5 * MB, type: 'application/pdf' }],
                },
            });
            expect(wrapper.text()).toContain('PDF · 1,5 MB');
            expect(wrapper.text()).toContain('max. 8 MB');
            await drop(wrapper, [fileOfSize(8 * MB, 'scan.pdf')]);
            expect(refusals(wrapper)).toEqual([
                '“scan.pdf” was not added – all files together would be 9,5 MB, the maximum is 8 MB.',
            ]);
        });
    });

    describe('type check', () => {
        // Fails if: a file whose type `accept` does not name is handed on because it was dropped
        // or picked rather than offered: `accept` is the field's rule, not only the picker's hint.
        it('refuses a dropped file whose type accept does not name', async () => {
            const wrapper = mount(FileUpload, { props: { accept: 'application/pdf' } });
            await drop(wrapper, [makeFile('notes.txt', 'text/plain')]);

            expect(wrapper.emitted('select')).toBeUndefined();
            const lines = wrapper.findAll('[data-testid="file-upload-too-large"]');
            expect(lines.map((line) => line.text())).toEqual([
                '“notes.txt” is not a file type this field takes.',
            ]);
            expect(lines[0]!.attributes('role')).toBe('alert');
            expect(wrapper.get('[role="button"]').attributes('aria-invalid')).toBe('true');
        });

        it('refuses a picked file whose type accept does not name', async () => {
            const wrapper = mount(FileUpload, { props: { accept: 'application/pdf' } });
            await pick(wrapper, [makeFile('notes.txt', 'text/plain')]);

            expect(wrapper.emitted('select')).toBeUndefined();
            const lines = wrapper.findAll('[data-testid="file-upload-too-large"]');
            expect(lines.map((line) => line.text())).toEqual([
                '“notes.txt” is not a file type this field takes.',
            ]);
            expect(wrapper.get('[role="button"]').attributes('aria-invalid')).toBe('true');
        });

        it('hands on a dropped file accept names, by extension and by type', async () => {
            const wrapper = mount(FileUpload, {
                props: { accept: '.pdf, image/*', multiple: true },
            });
            const invoice = makeFile('Invoice 1042.PDF', '');
            const photo = makeFile('front-wheel.jpg', 'image/jpeg');
            await drop(wrapper, [invoice, photo]);

            expect(wrapper.emitted('select')).toEqual([[invoice], [photo]]);
            expect(wrapper.find('[data-testid="file-upload-too-large"]').exists()).toBe(false);
        });

        it('hands on the accepted files of a mixed drop and names the refused one', async () => {
            const wrapper = mount(FileUpload, {
                props: { accept: 'application/pdf', multiple: true },
            });
            const invoice = makeFile('invoice.pdf', 'application/pdf');
            await drop(wrapper, [makeFile('notes.txt', 'text/plain'), invoice]);

            expect(wrapper.emitted('select')).toEqual([[invoice]]);
            expect(
                wrapper.findAll('[data-testid="file-upload-too-large"]').map((line) => line.text()),
            ).toEqual(['“notes.txt” is not a file type this field takes.']);
        });

        it('takes the first accepted file of a mixed drop without multiple', async () => {
            const wrapper = mount(FileUpload, { props: { accept: 'application/pdf' } });
            const invoice = makeFile('invoice.pdf', 'application/pdf');
            await drop(wrapper, [makeFile('notes.txt', 'text/plain'), invoice]);

            expect(wrapper.emitted('select')).toEqual([[invoice]]);
            expect(wrapper.find('[data-testid="file-upload-too-large"]').exists()).toBe(false);
        });

        it('names the first file without multiple when none is accepted', async () => {
            const wrapper = mount(FileUpload, { props: { accept: 'application/pdf' } });
            await drop(wrapper, [
                makeFile('notes.txt', 'text/plain'),
                makeFile('ride.mov', 'video/quicktime'),
            ]);

            expect(wrapper.emitted('select')).toBeUndefined();
            expect(
                wrapper.findAll('[data-testid="file-upload-too-large"]').map((line) => line.text()),
            ).toEqual(['“notes.txt” is not a file type this field takes.']);
        });

        it('without accept every file is handed on', async () => {
            const wrapper = mount(FileUpload, { props: { multiple: true } });
            const notes = makeFile('notes.txt', 'text/plain');
            const clip = makeFile('ride.mov', 'video/quicktime');
            await drop(wrapper, [notes, clip]);

            expect(wrapper.emitted('select')).toEqual([[notes], [clip]]);
        });

        it('a file over maxBytes and of a wrong type is named once, for its type', async () => {
            const wrapper = mount(FileUpload, { props: { accept: 'image/*' } });
            await drop(wrapper, [fileOfSize(230 * MB, 'report.pdf')]);

            expect(wrapper.emitted('select')).toBeUndefined();
            const lines = wrapper.findAll('[data-testid="file-upload-too-large"]');
            expect(lines.map((line) => line.text())).toEqual([
                '“report.pdf” is not a file type this field takes.',
            ]);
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
            expect(hintText(w)).toBe('JPG, PNG or PDF · max. 104.9 MB');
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

    // Stage 3d: the stored file above the dropzone, and uploading at full strength.
    describe("required and the field's label", () => {
        const zone = (w: VueWrapper): HTMLElement =>
            w.get('[role="button"]').element as HTMLElement;
        const byId = (id: string): HTMLElement | null => document.getElementById(id);
        const ids = (value: string | null): string[] => (value ?? '').split(' ').filter(Boolean);

        afterEach(() => {
            document.body.innerHTML = '';
        });

        it('says Required in the description and puts no aria-required on the dropzone', () => {
            const byProp = mount(FileUpload, {
                props: { required: true },
                attachTo: document.body,
            });
            const own = zone(byProp);
            expect(own.hasAttribute('aria-required')).toBe(false);
            const [wordId] = ids(own.getAttribute('aria-describedby'));
            const word = byId(wordId!)!;
            expect(word.textContent).toBe('Required');
            // Hidden, not visually hidden: read as the description and not again as page text.
            expect(word.hidden).toBe(true);
            expect(word.classList.contains('sr-only')).toBe(false);
            expect(own.contains(word)).toBe(false);
            expect(word.parentElement).toBe(own.parentElement);

            const byAttr = mount(FileUpload, {
                attrs: { 'aria-required': 'true', 'aria-describedby': 'sheet-hint' },
                attachTo: document.body,
            });
            const host = zone(byAttr);
            expect(host.hasAttribute('aria-required')).toBe(false);
            const joined = ids(host.getAttribute('aria-describedby'));
            expect(joined).toHaveLength(2);
            expect(joined[0]).toBe('sheet-hint');
            expect(byId(joined[1]!)!.textContent).toBe('Required');

            const declined = mount(FileUpload, {
                props: { required: true },
                attrs: { 'aria-required': 'false' },
                attachTo: document.body,
            });
            expect(zone(declined).hasAttribute('aria-required')).toBe(false);
            expect(zone(declined).hasAttribute('aria-describedby')).toBe(false);
            expect(declined.text()).not.toContain('Required');
        });

        it('joins a host label in front of its own name', () => {
            const w = mount(FileUpload, {
                attrs: { 'aria-labelledby': 'sheet-label' },
                attachTo: document.body,
            });
            const own = zone(w);
            const joined = ids(own.getAttribute('aria-labelledby'));
            expect(joined).toHaveLength(2);
            expect(joined[0]).toBe('sheet-label');
            const words = byId(joined[1]!)!;
            expect(own.contains(words)).toBe(true);
            expect(words.textContent).toContain('Choose a file or drag it here');
            expect(own.hasAttribute('aria-label')).toBe(false);
        });

        it("takes a FormField's wiring", () => {
            const Host = defineComponent({
                setup: () => () =>
                    h(
                        FormField,
                        {
                            id: 'sheet',
                            label: 'Service sheet',
                            required: true,
                            hint: 'PDF only',
                            error: 'Add the service sheet.',
                        },
                        {
                            default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                                h(FileUpload, attrs),
                        },
                    ),
            });
            const w = mount(Host, { attachTo: document.body });
            const own = zone(w);
            expect(own.id).toBe('sheet');
            const named = ids(own.getAttribute('aria-labelledby'));
            expect(named[0]).toBe('sheet-label');
            expect(byId(named[0]!)!.textContent).toContain('Service sheet');
            expect(own.contains(byId(named[1]!))).toBe(true);
            const described = ids(own.getAttribute('aria-describedby'));
            expect(described.slice(0, 2)).toEqual(['sheet-hint', 'sheet-error']);
            expect(byId(described[2]!)!.textContent).toBe('Required');
            expect(own.getAttribute('aria-invalid')).toBe('true');
            expect(own.hasAttribute('aria-required')).toBe(false);
        });

        it('follows required after mount: the word and its join come and go', async () => {
            const w = mount(FileUpload, { attachTo: document.body });
            const own = zone(w);
            expect(own.hasAttribute('aria-describedby')).toBe(false);
            expect(w.find('[data-slot="file-upload-required"]').exists()).toBe(false);

            await w.setProps({ required: true });
            const [wordId] = ids(own.getAttribute('aria-describedby'));
            expect(byId(wordId!)!.textContent).toBe('Required');

            await w.setProps({ required: false });
            expect(own.hasAttribute('aria-describedby')).toBe(false);
            expect(w.find('[data-slot="file-upload-required"]').exists()).toBe(false);
        });

        it('draws no aria-labelledby and no words id without a host label', () => {
            const w = mount(FileUpload, { attachTo: document.body });
            const own = zone(w);
            expect(own.hasAttribute('aria-labelledby')).toBe(false);
            expect([...own.querySelectorAll('[id]')].some((el) => el.id.endsWith('-words'))).toBe(
                false,
            );
        });

        it('keeps the required word while uploading and while disabled', () => {
            for (const props of [{ uploading: true }, { disabled: true }]) {
                const w = mount(FileUpload, {
                    props: { required: true, ...props },
                    attachTo: document.body,
                });
                const [wordId] = ids(zone(w).getAttribute('aria-describedby'));
                expect(byId(wordId!)!.textContent).toBe('Required');
                w.unmount();
            }
        });
    });

    describe('the stored file', () => {
        const stored = {
            name: 'rear-hub-crack.jpg',
            size: 1_200_000,
            type: 'image/jpeg',
            url: '/files/7',
            previewUrl: '/thumbs/7',
        };
        const zone = (w: VueWrapper) => w.get('[role="button"]');
        const status = (w: VueWrapper) => w.get('[data-slot="file-upload-status"]');
        const headline = (w: VueWrapper): string => zone(w).get('.font-semibold').text();

        it('draws what it drew without the new props', () => {
            const html = (props: Record<string, unknown>) => mount(FileUpload, { props }).html();
            expect(html({})).toMatchInlineSnapshot(`
              "<div>
                <div role="button" tabindex="0" aria-disabled="false" class="group/dropzone bg-muted/50 text-muted-foreground flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary-on-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background border-border aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 cursor-pointer"><input type="file" class="hidden"><span class="bg-primary/10 text-primary-on-wash flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-5"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg></span>
                  <div class="min-w-0">
                    <div class="text-foreground text-sm font-semibold">Choose a file or drag it here</div>
                    <div class="text-muted-foreground text-xs group-hover/dropzone:text-primary-on-wash">JPG, PNG or PDF · max. 104.9 MB</div>
                  </div>
                </div>
                <p role="status" data-slot="file-upload-status" class="sr-only"></p>
              </div>"
            `);
            expect(html({ disabled: true })).toMatchInlineSnapshot(`
              "<div>
                <div role="button" tabindex="0" aria-disabled="true" class="group/dropzone bg-muted/50 text-muted-foreground flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary-on-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background border-border aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 pointer-events-none cursor-not-allowed opacity-50"><input type="file" class="hidden" disabled=""><span class="bg-primary/10 text-primary-on-wash flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-5"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg></span>
                  <div class="min-w-0">
                    <div class="text-foreground text-sm font-semibold">Choose a file or drag it here</div>
                    <div class="text-muted-foreground text-xs group-hover/dropzone:text-primary-on-wash">JPG, PNG or PDF · max. 104.9 MB</div>
                  </div>
                </div>
                <p role="status" data-slot="file-upload-status" class="sr-only"></p>
              </div>"
            `);
            expect(html({ loading: true })).toMatchInlineSnapshot(`
              "<div>
                <div role="button" tabindex="0" aria-disabled="true" class="group/dropzone bg-muted/50 text-muted-foreground flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary-on-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background border-border aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 pointer-events-none cursor-not-allowed opacity-50"><input type="file" class="hidden" disabled=""><span class="bg-primary/10 text-primary-on-wash flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-5"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg></span>
                  <div class="min-w-0">
                    <div class="text-foreground text-sm font-semibold">Choose a file or drag it here</div>
                    <div class="text-muted-foreground text-xs group-hover/dropzone:text-primary-on-wash">JPG, PNG or PDF · max. 104.9 MB</div>
                  </div>
                </div>
                <p role="status" data-slot="file-upload-status" class="sr-only"></p>
              </div>"
            `);
            expect(html({ file: null, files: [] })).toBe(html({}));
        });

        it('opens the file in a new tab and downloads it, named with the file', () => {
            const w = mount(FileUpload, { props: { file: stored }, attachTo: document.body });
            const open = w.get('a[aria-label="Open rear-hub-crack.jpg, in a new tab"]');
            expect(open.text()).toBe('Open');
            expect(open.attributes('href')).toBe('/files/7');
            expect(open.attributes('target')).toBe('_blank');
            expect(open.attributes('rel')).toBe('noopener noreferrer');
            const download = w.get('a[aria-label="Download rear-hub-crack.jpg"]');
            expect(download.attributes('href')).toBe('/files/7');
            expect(download.attributes()).toHaveProperty('download');
            w.unmount();
        });

        it('downloads from downloadUrl when it is given, and draws no link without an address', () => {
            const w = mount(FileUpload, {
                props: { file: { ...stored, downloadUrl: '/files/7?download' } },
            });
            expect(w.get('a[download]').attributes('href')).toBe('/files/7?download');
            const bare = mount(FileUpload, { props: { file: { name: 'notes.txt' } } });
            expect(bare.findAll('a')).toHaveLength(0);
        });

        it('says the type and the size, and cuts a long name', () => {
            const w = mount(FileUpload, { props: { file: stored } });
            expect(w.text()).toContain('JPG · 1.2 MB');
            expect(w.find('.truncate').text()).toBe('rear-hub-crack.jpg');
        });

        it('draws the readout before the dropzone, with a small decorative preview', () => {
            const w = mount(FileUpload, { props: { file: stored } });
            const row = w.get('li');
            expect(
                row.element.compareDocumentPosition(zone(w).element) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
            const preview = row.get('img');
            expect(preview.attributes('alt')).toBe('');
            expect(preview.attributes('src')).toBe('/thumbs/7');
            expect(preview.element.parentElement!.className).toContain('size-10');
            expect(preview.element.parentElement!.getAttribute('aria-hidden')).toBe('true');
        });

        it('emits remove with the file and deletes nothing itself', async () => {
            const w = mount(FileUpload, { props: { file: stored } });
            await w.get('button[aria-label="Remove rear-hub-crack.jpg"]').trigger('click');
            expect(w.emitted('remove')).toEqual([[expect.objectContaining({ name: stored.name })]]);
            expect(w.find('li').exists()).toBe(true);
            expect(status(w).text()).toBe('');
        });

        it('moves focus to the dropzone and says so once the caller drops the file', async () => {
            const w = mount(FileUpload, { props: { file: stored }, attachTo: document.body });
            await w.get('button[aria-label="Remove rear-hub-crack.jpg"]').trigger('click');
            await w.setProps({ file: null });
            await w.vm.$nextTick();
            expect(document.activeElement).toBe(zone(w).element);
            expect(status(w).text()).toBe('rear-hub-crack.jpg removed');
            w.unmount();
        });

        it('slims the dropzone and words it as a replacement', () => {
            const w = mount(FileUpload, { props: { file: stored } });
            expect(headline(w)).toBe('Replace the file');
            expect(zone(w).classes()).toContain('py-2.5');
            expect(zone(w).classes()).not.toContain('py-3.5');
            const own = mount(FileUpload, {
                props: { file: stored, replaceLabel: 'Replace the photo' },
            });
            expect(headline(own)).toBe('Replace the photo');
        });

        it('lists every stored file with multiple, and keeps the label', () => {
            const w = mount(FileUpload, {
                props: {
                    multiple: true,
                    label: 'Add photos of the damage',
                    files: [stored, { name: 'quote-job-1042.pdf', type: 'application/pdf' }],
                },
            });
            expect(w.findAll('li')).toHaveLength(2);
            expect(headline(w)).toBe('Add photos of the damage');
            expect(w.findAll('li')[1]!.text()).toContain('PDF');
        });

        it('takes the actions slot for each file', () => {
            const w = mount(FileUpload, {
                props: { file: stored },
                slots: {
                    actions: ({ file }: { file: { name: string } }) =>
                        h('button', `Crop ${file.name}`),
                },
            });
            expect(w.get('li').text()).toContain('Crop rear-hub-crack.jpg');
        });

        it('draws no remove button when removable is false, and keeps the actions slot', () => {
            const slots = {
                actions: ({ file }: { file: { name: string } }) => h('button', `Crop ${file.name}`),
            };
            const kept = mount(FileUpload, { props: { file: stored }, slots });
            const left = mount(FileUpload, { props: { file: stored, removable: false }, slots });
            expect(kept.find('button[aria-label="Remove rear-hub-crack.jpg"]').exists()).toBe(true);
            expect(left.find('button[aria-label="Remove rear-hub-crack.jpg"]').exists()).toBe(
                false,
            );
            expect(left.get('li').text()).toContain('Crop rear-hub-crack.jpg');
            expect(left.get('li').findAll('button')).toHaveLength(1);
            expect(left.get('li').text()).toContain('Open');
        });

        it('words the readout in German', async () => {
            const de = (await import('@noix-dev/brix-core/catalogues/de.json')).default;
            const Host = defineComponent({
                setup() {
                    provideUiLabels(de);
                    return () => h(FileUpload, { file: stored });
                },
            });
            const w = mount(Host);
            expect(
                w.find('a[aria-label="rear-hub-crack.jpg in einem neuen Tab öffnen"]').exists(),
            ).toBe(true);
            expect(w.find('button[aria-label="rear-hub-crack.jpg entfernen"]').exists()).toBe(true);
            expect(w.get('[role="button"] .font-semibold').text()).toBe('Datei ersetzen');
        });
    });

    describe('uploading at full strength', () => {
        const zone = (w: VueWrapper) => w.get('[role="button"]');
        const status = (w: VueWrapper) => w.get('[data-slot="file-upload-status"]');

        it('does not fade, is busy and unavailable, and shows progress', () => {
            const w = mount(FileUpload, { props: { uploading: true } });
            expect(zone(w).classes()).not.toContain('opacity-50');
            expect(zone(w).classes()).not.toContain('pointer-events-none');
            expect(zone(w).classes()).toContain('cursor-progress');
            expect(zone(w).attributes('aria-busy')).toBe('true');
            expect(zone(w).attributes('aria-disabled')).toBe('true');
            expect(zone(w).attributes('tabindex')).toBe('0');
        });

        it('draws the spinner in the tile in place of the plus', () => {
            const w = mount(FileUpload, { props: { uploading: true } });
            const spinner = zone(w).get('.animate-spin');
            expect(spinner.classes()).toEqual(
                expect.arrayContaining([
                    'border-border',
                    'border-t-primary',
                    'motion-reduce:animate-none',
                ]),
            );
            expect(zone(w).find('svg').exists()).toBe(false);
        });

        it('keeps the fade for loading, and for loading while uploading', () => {
            for (const props of [{ loading: true }, { loading: true, uploading: true }]) {
                const w = mount(FileUpload, { props });
                expect(zone(w).classes()).toContain('opacity-50');
                expect(zone(w).classes()).not.toContain('cursor-progress');
            }
        });

        it('says Uploaded when a stored file arrives after uploading', async () => {
            const w = mount(FileUpload, { props: { uploading: true } });
            expect(status(w).text()).toBe('Uploading…');
            await w.setProps({ uploading: false, file: { name: 'rear-hub-crack.jpg' } });
            expect(status(w).text()).toBe('Uploaded');
        });

        it('says nothing when an upload ends without a file', async () => {
            const w = mount(FileUpload, { props: { uploading: true } });
            await w.setProps({ uploading: false });
            expect(status(w).text()).toBe('');
        });
    });

    describe('the stored file, after the review', () => {
        const stored = {
            name: 'rear-hub-crack.jpg',
            size: 1_200_000,
            type: 'image/jpeg',
            url: '/files/7',
            previewUrl: '/thumbs/7',
        };
        const other = { name: 'quote-job-1042.pdf', type: 'application/pdf', url: '/files/8' };
        const zone = (w: VueWrapper) => w.get('[role="button"]');
        const status = (w: VueWrapper): string => w.get('[data-slot="file-upload-status"]').text();
        const removeButton = (w: VueWrapper, name = stored.name) =>
            w.get(`button[aria-label="Remove ${name}"]`);
        const settle = async (w: VueWrapper): Promise<void> => {
            await w.vm.$nextTick();
            await w.vm.$nextTick();
        };

        it('announces nothing for a file stored at mount, or one replaced without uploading', async () => {
            const w = mount(FileUpload, { props: { file: stored } });
            expect(status(w)).toBe('');
            await w.setProps({ file: other });
            expect(status(w)).toBe('');
        });

        it('says nothing of a removal when the caller keeps the file and later replaces it', async () => {
            const w = mount(FileUpload, { props: { file: stored }, attachTo: document.body });
            await removeButton(w).trigger('click');
            await w.setProps({ file: other });
            await settle(w);
            expect(status(w)).toBe('');
            expect(document.activeElement).not.toBe(zone(w).element);
            w.unmount();
        });

        it('forgets the press once the caller keeps the file past the next change', async () => {
            const w = mount(FileUpload, { props: { file: stored } });
            await removeButton(w).trigger('click');
            await w.setProps({ file: stored, uploading: true });
            await w.setProps({ file: other, uploading: false });
            expect(status(w)).toBe('Uploaded');
            await w.setProps({ file: null });
            expect(status(w)).toBe('Uploaded');
        });

        it('keeps the press when the parent re-renders with a fresh object for the same file', async () => {
            const w = mount(FileUpload, { props: { file: stored }, attachTo: document.body });
            (removeButton(w).element as HTMLElement).focus();
            await removeButton(w).trigger('click');
            await w.setProps({ file: { ...stored } });
            await settle(w);
            expect(status(w)).toBe('');
            await w.setProps({ file: null });
            await settle(w);
            expect(status(w)).toBe('rear-hub-crack.jpg removed');
            expect(document.activeElement).toBe(zone(w).element);
            w.unmount();
        });

        it('leaves focus where the person put it while a slow delete runs', async () => {
            const note = document.createElement('input');
            document.body.appendChild(note);
            const w = mount(FileUpload, { props: { file: stored }, attachTo: document.body });
            await removeButton(w).trigger('click');
            note.focus();
            await w.setProps({ file: null });
            await settle(w);
            expect(document.activeElement).toBe(note);
            expect(status(w)).toBe('rear-hub-crack.jpg removed');
            w.unmount();
            note.remove();
        });

        it('moves focus to the dropzone when focus was still in the field', async () => {
            const w = mount(FileUpload, {
                props: { multiple: true, files: [stored, other] },
                attachTo: document.body,
            });
            await removeButton(w).trigger('click');
            (removeButton(w, other.name).element as HTMLElement).focus();
            await w.setProps({ files: [other] });
            await settle(w);
            expect(document.activeElement).toBe(zone(w).element);
            w.unmount();
        });

        it('opens and downloads beside the form, and downloads under the stored name', () => {
            const w = mount(FileUpload, { props: { file: stored } });
            const download = w.get('a[download]');
            expect(download.attributes('download')).toBe('rear-hub-crack.jpg');
            expect(download.attributes('target')).toBe('_blank');
            expect(download.attributes('rel')).toBe('noopener noreferrer');
        });

        it('names a file whose name is empty once its controls are dropped through the labels', async () => {
            const nameless = { name: '\u202E\u200F', url: '/files/9' };
            const w = mount(FileUpload, { props: { file: nameless } });
            expect(w.get('li').text()).toContain('File');
            expect(w.get('a[download]').attributes('download')).toBe('File');
            await w.get('button[aria-label="Remove File"]').trigger('click');
            await w.setProps({ file: null });
            expect(status(w)).toBe('File removed');
        });

        it('says a name without the direction controls the row leaves out', async () => {
            const turned = { name: 'rear-hub\u202Egpj.exe', url: '/files/8' };
            const w = mount(FileUpload, { props: { file: turned } });
            const named = w.findAll('[aria-label]').map((el) => el.attributes('aria-label')!);
            expect(named.filter((name) => name.includes('rear-hub'))).not.toHaveLength(0);
            expect(named.some((name) => name.includes('\u202E'))).toBe(false);
            await w.get('button[aria-label="Remove rear-hubgpj.exe"]').trigger('click');
            await w.setProps({ file: null });
            expect(status(w)).toBe('rear-hubgpj.exe removed');
        });

        it('draws no link and no picture for an address it does not trust, and warns', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const w = mount(FileUpload, {
                props: {
                    file: {
                        name: 'rear-hub-crack.jpg',
                        url: 'javascript:alert(1)',
                        downloadUrl: 'data:text/html,<p>x</p>',
                        previewUrl: 'javascript:alert(2)',
                    },
                },
            });
            expect(w.findAll('a')).toHaveLength(0);
            expect(w.find('img').exists()).toBe(false);
            expect(w.get('li').text()).toContain('rear-hub-crack.jpg');
            expect(warn).toHaveBeenCalled();
            warn.mockRestore();
        });

        it('downloads a blob address and shows a data picture, but opens neither', () => {
            const w = mount(FileUpload, {
                props: {
                    file: {
                        name: 'rear-hub-crack.jpg',
                        url: 'blob:https://app.example/1',
                        previewUrl: 'data:image/png;base64,AAAA',
                    },
                },
            });
            const links = w.findAll('a');
            expect(links).toHaveLength(1);
            expect(links[0]!.attributes()).toHaveProperty('download');
            expect(w.get('img').attributes('src')).toBe('data:image/png;base64,AAAA');
        });

        it('never spins for a stored picture with no thumbnail, or one that fails', async () => {
            const w = mount(FileUpload, {
                props: { file: { name: 'rear-hub-crack.jpg', url: '/files/7' } },
            });
            const row = () => w.get('li');
            expect(row().find('.animate-spin').exists()).toBe(false);
            expect(row().element.firstElementChild!.textContent!.trim()).toBe('JPG');
            await w.setProps({ file: { name: 'backup', type: 'application/octet-stream' } });
            expect(row().find('.animate-spin').exists()).toBe(false);
            await w.setProps({ file: stored });
            await row().get('img').trigger('error');
            expect(row().find('.animate-spin').exists()).toBe(false);
            expect(row().element.firstElementChild!.textContent!.trim()).toBe('JPG');
        });

        it('says the picture is on its way in the second line while previewUrl is null', () => {
            const w = mount(FileUpload, { props: { file: { ...stored, previewUrl: null } } });
            expect(w.get('li').find('.animate-spin').exists()).toBe(true);
            expect(w.get('li').text()).toContain('Creating preview…');
        });

        it('refuses Remove while disabled, loading or uploading, and keeps Open and Download', async () => {
            for (const flag of ['disabled', 'loading', 'uploading'] as const) {
                const w = mount(FileUpload, { props: { file: stored, [flag]: true } });
                const button = removeButton(w);
                expect((button.element as HTMLButtonElement).disabled).toBe(true);
                expect(button.classes()).toContain('disabled:opacity-50');
                await button.trigger('click');
                expect(w.emitted('remove')).toBeUndefined();
                expect(w.findAll('a')).toHaveLength(2);
            }
        });

        it('says the size in decimal units, as the page does', () => {
            const w = mount(FileUpload, {
                props: { file: { name: 'quote-job-1042.pdf', size: 84_000 } },
            });
            expect(w.text()).toContain('PDF · 84 kB');
        });

        it('isolates the name, keeps its extension in place, and shows it whole on hover', () => {
            const w = mount(FileUpload, {
                props: { file: { name: 'photo‮gpj.exe', url: '/files/9' } },
            });
            const name = w.get('.truncate');
            expect(name.get('bdi').text()).toBe('photogpj.exe');
            expect(name.attributes('title')).toBe('photogpj.exe');
            expect(name.text()).not.toContain('‮');
        });

        it('says a second removal of the same name again', async () => {
            const w = mount(FileUpload, { props: { file: stored } });
            await removeButton(w).trigger('click');
            await w.setProps({ file: null });
            expect(status(w)).toBe('rear-hub-crack.jpg removed');
            await w.setProps({ file: stored });
            await removeButton(w).trigger('click');
            expect(status(w)).toBe('');
            await w.setProps({ file: null });
            expect(status(w)).toBe('rear-hub-crack.jpg removed');
        });

        it('keeps the rows below when the first one is dropped', async () => {
            const w = mount(FileUpload, { props: { multiple: true, files: [stored, other] } });
            const second = w.findAll('li')[1]!.element;
            await w.setProps({ files: [other] });
            expect(w.findAll('li')[0]!.element).toBe(second);
        });

        it('emits one press of a double press on Remove', async () => {
            const w = mount(FileUpload, { props: { file: stored } });
            await removeButton(w).trigger('click');
            await removeButton(w).trigger('click');
            expect(w.emitted('remove')).toHaveLength(1);
        });
    });
    describe('the local preview of a picked image', () => {
        const pending = { name: 'front-wheel.png', type: 'image/png', previewUrl: null };

        function stubUrls() {
            let next = 0;
            const created: string[] = [];
            const create = vi.fn(() => {
                const url = `blob:local/${(next += 1)}`;
                created.push(url);
                return url;
            });
            const revoke = vi.fn();
            URL.createObjectURL = create;
            URL.revokeObjectURL = revoke;
            return { created, create, revoke };
        }

        const { createObjectURL, revokeObjectURL } = URL;
        afterEach(() => {
            URL.createObjectURL = createObjectURL;
            URL.revokeObjectURL = revokeObjectURL;
        });

        const thumb = (w: VueWrapper) => w.find('li img');

        // Pinned before the local preview: a stored file whose picture is on its way, with no
        // pick, draws exactly this.
        it('draws a pending row with no pick as it did', () => {
            const w = mount(FileUpload, { props: { file: pending } });
            expect(w.get('li').html()).toMatchInlineSnapshot(`
              "<li class="ring-foreground/10 bg-card text-card-foreground flex items-center gap-3 rounded-xl px-3 py-2.5 ring-1">
                <div class="bg-muted relative shrink-0 overflow-hidden size-10 rounded-[6px]" aria-hidden="true">
                  <div role="img" aria-label="Creating preview…" class="flex h-full w-full items-center justify-center"><span class="border-border border-t-primary h-4 w-4 animate-spin rounded-full border-2 motion-reduce:animate-none"></span></div>
                </div>
                <div class="grid min-w-0 flex-1 gap-0.5"><span class="truncate text-sm font-semibold" title="front-wheel.png"><bdi>front-wheel.png</bdi></span><span class="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"><span>Creating preview…</span><span>PNG</span>
                  <!--v-if-->
                  <!--v-if--></span>
                </div>
                <div class="flex shrink-0 items-center gap-1"><button data-slot="button" data-variant="ghost" data-size="icon-sm" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg" type="button" aria-label="Remove front-wheel.png"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4">
                      <path d="M3 6h18"></path>
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                      <line x1="10" x2="10" y1="11" y2="17"></line>
                      <line x1="14" x2="14" y1="11" y2="17"></line>
                    </svg></button></div>
              </li>"
            `);
        });

        // Fails if: a picked image is not shown at once in its stored row's thumbnail.
        it('shows a picked image at once in the row of its stored file', async () => {
            const urls = stubUrls();
            const w = mount(FileUpload);
            await pick(w, [makeFile('front-wheel.png')]);
            await w.setProps({ file: pending });
            expect(thumb(w).attributes('src')).toBe(urls.created[0]);
            expect(w.get('li').text()).not.toContain('Creating preview…');
        });

        // Fails if: the caller's own picture stops winning over the local one.
        it("lets the caller's previewUrl win", async () => {
            stubUrls();
            const w = mount(FileUpload);
            await pick(w, [makeFile('front-wheel.png')]);
            await w.setProps({ file: { ...pending, previewUrl: '/thumbs/8' } });
            expect(thumb(w).attributes('src')).toBe('/thumbs/8');
        });

        // Fails if: a file that is no image, or a row of another name, gets a local picture.
        it('makes no object URL for a file that is no image or a row it does not belong to', async () => {
            const urls = stubUrls();
            const w = mount(FileUpload);
            await pick(w, [makeFile('quote.pdf', 'application/pdf')]);
            await w.setProps({ file: { name: 'quote.pdf', type: 'application/pdf' } });
            await pick(w, [makeFile('front-wheel.png')]);
            await w.setProps({ file: { ...pending, name: 'rear-wheel.png' } });
            expect(urls.create).not.toHaveBeenCalled();
            expect(thumb(w).exists()).toBe(false);
        });

        // Fails if: the object URL outlives the file it shows: replaced, removed, unmounted.
        it('revokes the object URL when the file is replaced, removed and on unmount', async () => {
            const urls = stubUrls();
            const w = mount(FileUpload);
            await pick(w, [makeFile('front-wheel.png')]);
            await w.setProps({ file: pending });
            const first = urls.created[0];
            await pick(w, [makeFile('front-wheel.png')]);
            expect(urls.revoke).toHaveBeenCalledWith(first);
            expect(thumb(w).attributes('src')).toBe(urls.created[1]);
            await w.setProps({ file: null });
            expect(urls.revoke).toHaveBeenCalledWith(urls.created[1]);
            await w.setProps({ file: pending });
            expect(urls.create).toHaveBeenCalledTimes(2);
            await pick(w, [makeFile('front-wheel.png')]);
            const third = urls.created[2];
            w.unmount();
            expect(urls.revoke).toHaveBeenCalledWith(third);
            expect(urls.revoke).toHaveBeenCalledTimes(3);
        });
    });

    describe('previewSize', () => {
        const photo = {
            name: 'frame-crack-1042.jpg',
            size: 2_400_000,
            type: 'image/jpeg',
            url: '/files/1042',
            previewUrl: '/thumbs/1042',
        };
        const estimate = { name: 'estimate-1042.pdf', size: 84_000, type: 'application/pdf' };
        const frameOf = (w: VueWrapper) => w.get('li').get('[aria-hidden="true"]');

        // Fails if: the default row moves at all, so a field that never names the size changes.
        it('draws sm and no previewSize identically, and an unknown size as sm', () => {
            const html = (props: Record<string, unknown>) =>
                mount(FileUpload, { props: { multiple: true, files: [photo, estimate], ...props } })
                    .html()
                    .replaceAll(/v-\d+/g, 'v');
            expect(html({ previewSize: 'sm' })).toBe(html({}));
            expect(html({ previewSize: 'xl' })).toBe(html({}));
        });

        it('keeps the sm row centred, and aligns an md or lg row to the top', () => {
            const row = (previewSize?: 'sm' | 'md' | 'lg') =>
                mount(FileUpload, { props: { file: photo, previewSize } })
                    .get('li')
                    .classes();
            expect(row()).toContain('items-center');
            for (const size of ['md', 'lg'] as const) {
                expect(row(size)).toContain('items-start');
                expect(row(size)).not.toContain('items-center');
            }
        });

        it("draws a picture in FilePreview's md and lg frames", () => {
            const md = frameOf(mount(FileUpload, { props: { file: photo, previewSize: 'md' } }));
            expect(md.classes()).toEqual(
                expect.arrayContaining(['h-40', 'w-[120px]', 'rounded-lg']),
            );
            expect(md.find('img').attributes('src')).toBe('/thumbs/1042');
            const lg = frameOf(mount(FileUpload, { props: { file: photo, previewSize: 'lg' } }));
            expect(lg.classes()).toEqual(
                expect.arrayContaining(['h-[240px]', 'w-[180px]', 'rounded-[10px]']),
            );
        });

        it('draws a file with no picture as its type and glyph at the frame size', () => {
            const md = frameOf(mount(FileUpload, { props: { file: estimate, previewSize: 'md' } }));
            expect(md.classes()).toContain('h-40');
            const mdWord = md.get('.text-foreground');
            expect(mdWord.text()).toBe('PDF');
            expect(mdWord.classes()).toEqual(expect.arrayContaining(['text-[11px]', 'font-bold']));
            expect(mdWord.get('svg').classes()).toContain('size-[22px]');
            const lg = frameOf(mount(FileUpload, { props: { file: estimate, previewSize: 'lg' } }));
            const lgWord = lg.get('.text-foreground');
            expect(lgWord.classes()).toContain('text-[13px]');
            expect(lgWord.get('svg').classes()).toContain('size-8');
        });

        it("draws a picture on its way as FilePreview's pending frame at the size", () => {
            const w = mount(FileUpload, {
                props: { file: { ...photo, previewUrl: null }, previewSize: 'md' },
            });
            const frame = frameOf(w);
            expect(frame.classes()).toContain('h-40');
            expect(frame.find('.border-dashed').exists()).toBe(true);
        });

        it('keeps an md row with actions to the top, and cuts a long name', () => {
            const long = { ...photo, name: `${'rear-wheel-rim-crack-'.repeat(8)}1042.jpg` };
            const w = mount(FileUpload, {
                props: { file: long, previewSize: 'md' },
                slots: { actions: () => h('button', { type: 'button' }, 'Crop') },
            });
            const row = w.get('li');
            expect(row.classes()).toContain('items-start');
            expect(row.classes()).not.toContain('items-center');
            const name = row.get(`[title="${long.name}"]`);
            expect(name.classes()).toContain('truncate');
            expect(name.element.parentElement!.classList.contains('min-w-0')).toBe(true);
            const crop = row.get('button');
            expect(crop.text()).toBe('Crop');
            expect(crop.element.parentElement!.classList.contains('shrink-0')).toBe(true);
        });

        it('follows a change of the prop', async () => {
            const w = mount(FileUpload, { props: { file: photo } });
            expect(frameOf(w).classes()).toContain('size-10');
            await w.setProps({ previewSize: 'lg' });
            expect(frameOf(w).classes()).toContain('h-[240px]');
            expect(w.get('li').classes()).toContain('items-start');
            await w.setProps({ previewSize: 'sm' });
            expect(frameOf(w).classes()).toContain('size-10');
            expect(w.get('li').classes()).toContain('items-center');
        });
    });
});

describe('FileUpload types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no role or tabindex, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof FileUpload>['$props']>[] = [
            // @ts-expect-error — the dropzone writes its own `role`
            { role: 'textbox' },
            // @ts-expect-error — the dropzone writes its own `tabindex`
            { tabindex: 0 },
        ];
        expect(written).toHaveLength(2);
    });

    describe('the size language', () => {
        afterEach(() => document.documentElement.removeAttribute('lang'));
        const text = async (locale?: string, provided?: string) => {
            const wrapper = mount(FileUpload, {
                props: { file: { name: 'hub.jpg', type: 'image/jpeg', size: 1_200_000 }, locale },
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
