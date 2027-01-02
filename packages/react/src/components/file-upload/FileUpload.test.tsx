import { StrictMode, type ComponentProps, type ReactNode } from 'react';
import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLanguageProvider } from '../../language';
import { UiLabelsProvider } from '../../labels';
import { FormField } from '../form-field';
import { FileUpload, type FileUploadProps } from './FileUpload';

// What draws nothing, and so falls back to the default glyph, as a Vue slot that renders
// nothing does.
const NOTHING: [string, ReactNode][] = [
    ['undefined', undefined],
    ['null', null],
    ['false', false],
    ['true', true],
    ['an empty string', ''],
    ['whitespace', '  '],
    ['an empty fragment', <></>],
];

afterEach(cleanup);

const MB = 1024 * 1024;

function makeFile(name = 'a.png', type = 'image/png'): File {
    return new File(['x'], name, { type });
}

function fileOfSize(bytes: number, name: string): File {
    const file = makeFile(name, 'application/pdf');
    Object.defineProperty(file, 'size', { value: bytes });
    return file;
}

const zoneOf = (container: HTMLElement): HTMLElement =>
    container.querySelector<HTMLElement>('[role="button"]')!;

const inputOf = (container: HTMLElement): HTMLInputElement =>
    container.querySelector<HTMLInputElement>('input[type="file"]')!;

const refusals = (container: HTMLElement): HTMLElement[] =>
    Array.from(container.querySelectorAll<HTMLElement>('[data-testid="file-upload-too-large"]'));

function drop(container: HTMLElement, files: File[]): void {
    fireEvent.drop(zoneOf(container), { dataTransfer: { files } });
}

/**
 * A dragleave as a browser fires it: cancelable, and carrying the element the pointer went to.
 * jsdom has no `DragEvent`, so the init's `relatedTarget` is dropped and is set on the event.
 */
function leave(target: Element, relatedTarget: EventTarget | null = null): boolean {
    const event = new Event('dragleave', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'relatedTarget', { value: relatedTarget });
    return fireEvent(target, event);
}

function pick(container: HTMLElement, files: File[]): HTMLInputElement {
    const input = inputOf(container);
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    fireEvent.change(input);
    return input;
}

describe('FileUpload', () => {
    it('calls onSelect with nothing on mount', () => {
        const onSelect = vi.fn();
        render(<FileUpload onSelect={onSelect} />);
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('calls onSelect with the chosen file on input change', () => {
        const onSelect = vi.fn();
        const { container } = render(<FileUpload onSelect={onSelect} />);
        const file = makeFile();
        pick(container, [file]);
        expect(onSelect.mock.calls[0]).toEqual([file]);
    });

    it('clears the input value after handing on so the same file re-fires', () => {
        const onSelect = vi.fn();
        const { container } = render(<FileUpload onSelect={onSelect} />);
        const input = inputOf(container);
        // jsdom's file input reports '' whatever was assigned, so reading the value back
        // cannot tell a reset from none; the assignment itself is what has to be observed.
        const assigned = vi.fn();
        Object.defineProperty(input, 'value', { get: () => '', set: assigned, configurable: true });
        pick(container, [makeFile()]);
        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(assigned).toHaveBeenCalledWith('');
    });

    // Review Focus 3: the same file picked twice is two selections, not one.
    it('calls onSelect again when the very same file is picked a second time', () => {
        const onSelect = vi.fn();
        const { container } = render(<FileUpload onSelect={onSelect} />);
        const file = makeFile();
        const input = inputOf(container);
        const assigned = vi.fn();
        Object.defineProperty(input, 'value', { get: () => '', set: assigned, configurable: true });
        pick(container, [file]);
        pick(container, [file]);
        expect(onSelect.mock.calls).toEqual([[file], [file]]);
        expect(assigned).toHaveBeenCalledTimes(2);
    });

    it('calls onSelect with the dropped file on drop', () => {
        const onSelect = vi.fn();
        const { container } = render(<FileUpload onSelect={onSelect} />);
        const file = makeFile('b.pdf', 'application/pdf');
        drop(container, [file]);
        expect(onSelect.mock.calls[0]).toEqual([file]);
    });

    it('renders a multiple input only when multiple is set', () => {
        const single = render(<FileUpload />);
        expect(inputOf(single.container).hasAttribute('multiple')).toBe(false);
        const multi = render(<FileUpload multiple />);
        expect(inputOf(multi.container).hasAttribute('multiple')).toBe(true);
    });

    it('passes accept on to the input', () => {
        const { container } = render(<FileUpload accept="application/pdf" />);
        expect(inputOf(container).getAttribute('accept')).toBe('application/pdf');
    });

    it('calls onSelect once per file for a multi-file pick when multiple is set', () => {
        const onSelect = vi.fn();
        const { container } = render(<FileUpload multiple onSelect={onSelect} />);
        const first = makeFile('a.png');
        const second = makeFile('b.pdf', 'application/pdf');
        pick(container, [first, second]);
        expect(onSelect.mock.calls).toEqual([[first], [second]]);
    });

    it('calls onSelect once per dropped file when multiple is set', () => {
        const onSelect = vi.fn();
        const { container } = render(<FileUpload multiple onSelect={onSelect} />);
        const first = makeFile('a.png');
        const second = makeFile('b.pdf', 'application/pdf');
        drop(container, [first, second]);
        expect(onSelect.mock.calls).toEqual([[first], [second]]);
    });

    it('keeps handing on only the first file when multiple is not set', () => {
        const onSelect = vi.fn();
        const { container } = render(<FileUpload onSelect={onSelect} />);
        const first = makeFile('a.png');
        drop(container, [first, makeFile('b.pdf', 'application/pdf')]);
        expect(onSelect.mock.calls).toEqual([[first]]);
    });

    // Review Focus 3: a drop while the zone is out of use does nothing at all.
    it('does nothing on drop when disabled', () => {
        const onSelect = vi.fn();
        const { container } = render(<FileUpload disabled onSelect={onSelect} />);
        drop(container, [makeFile(), fileOfSize(230 * MB, 'big.pdf')]);
        expect(onSelect).not.toHaveBeenCalled();
        expect(refusals(container)).toHaveLength(0);
        expect(zoneOf(container).className).not.toContain('border-primary bg-primary/5');
    });

    it('does nothing on drop while loading', () => {
        const onSelect = vi.fn();
        const { container } = render(<FileUpload loading onSelect={onSelect} />);
        drop(container, [makeFile(), fileOfSize(230 * MB, 'big.pdf')]);
        expect(onSelect).not.toHaveBeenCalled();
        expect(refusals(container)).toHaveLength(0);
    });

    it('does not light the drag state while disabled or loading', () => {
        for (const props of [{ disabled: true }, { loading: true }]) {
            const { container } = render(<FileUpload {...props} />);
            fireEvent.dragOver(zoneOf(container));
            expect(zoneOf(container).classList.contains('border-primary')).toBe(false);
            cleanup();
        }
    });

    it('does not hand on on input change when disabled', () => {
        const onSelect = vi.fn();
        const { container } = render(<FileUpload disabled onSelect={onSelect} />);
        pick(container, [makeFile()]);
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('marks the zone and the input as unavailable while disabled or loading', () => {
        const { container } = render(<FileUpload disabled />);
        expect(zoneOf(container).getAttribute('aria-disabled')).toBe('true');
        expect(inputOf(container).disabled).toBe(true);
        expect(zoneOf(container).classList.contains('opacity-50')).toBe(true);
        expect(zoneOf(container).classList.contains('cursor-not-allowed')).toBe(true);
        const idle = render(<FileUpload />);
        expect(zoneOf(idle.container).getAttribute('aria-disabled')).toBe('false');
        expect(zoneOf(idle.container).classList.contains('cursor-pointer')).toBe(true);
        const busy = render(<FileUpload loading />);
        expect(zoneOf(busy.container).getAttribute('aria-disabled')).toBe('true');
    });

    it('opens the file picker on click, and not while loading', () => {
        const clicks: string[] = [];
        const open = render(<FileUpload />);
        const loading = render(<FileUpload loading />);
        for (const [name, view] of [
            ['open', open],
            ['loading', loading],
        ] as const) {
            inputOf(view.container).click = (): void => {
                clicks.push(name);
            };
            fireEvent.click(zoneOf(view.container));
        }
        expect(clicks).toEqual(['open']);
    });

    it('does not open the picker twice when the click reaches the input itself', () => {
        const onClick = vi.fn();
        const { container } = render(<FileUpload onClick={onClick} />);
        fireEvent.click(inputOf(container));
        // The input stops its own click, so it never reaches the zone's handler.
        expect(onClick).not.toHaveBeenCalled();
    });

    it('takes the contract wording for the label and fills the limit into the hint', () => {
        const { container } = render(<FileUpload />);
        expect(container.textContent).toContain(DEFAULT_UI_LABELS.uploadDropzone);
        expect(container.textContent).toContain('JPG, PNG or PDF · max. 104.9 MB');
        expect(container.textContent).not.toContain('{max}');
    });

    it('states its own limit in the hint, so the hint never promises more than it enforces', () => {
        const { container } = render(<FileUpload maxBytes={2 * MB} />);
        expect(container.textContent).toContain('max. 2.1 MB');
        expect(container.textContent).not.toContain('104.9 MB');
    });

    it('renders a caller-supplied label and hint in place of the contract wording', () => {
        const { container } = render(<FileUpload label="Choose a file" hint="PNG only" />);
        expect(container.textContent).toContain('Choose a file');
        expect(container.textContent).toContain('PNG only');
        expect(container.textContent).not.toContain(DEFAULT_UI_LABELS.uploadDropzone);
        expect(container.textContent).not.toContain('max.');
    });

    it('forwards data-testid to the dropzone', () => {
        const { container } = render(<FileUpload data-testid="logo-upload" />);
        expect(container.querySelector('[data-testid="logo-upload"]')!.getAttribute('role')).toBe(
            'button',
        );
    });

    it('puts the consumer className on the dropzone and lets it win a conflict', () => {
        const { container } = render(<FileUpload className="rounded-none px-8" />);
        const classes = zoneOf(container).classList;
        expect(classes.contains('rounded-none')).toBe(true);
        expect(classes.contains('rounded-xl')).toBe(false);
        expect(classes.contains('px-8')).toBe(true);
        expect(classes.contains('px-4')).toBe(false);
        // The wrapper that also holds the refusals stays bare.
        expect(container.firstElementChild!.hasAttribute('class')).toBe(false);
    });

    it('keeps the attributes a consumer must not overwrite', () => {
        // The type takes neither `role` nor `tabIndex` (below), so they arrive untyped, as from
        // JavaScript.
        const foreign: Record<string, unknown> = { role: 'link', tabIndex: -1 };
        const { container } = render(<FileUpload {...foreign} aria-disabled="true" />);
        const zone = zoneOf(container);
        expect(zone.getAttribute('role')).toBe('button');
        expect(zone.getAttribute('tabindex')).toBe('0');
        expect(zone.getAttribute('aria-disabled')).toBe('false');
    });

    it('runs a consumer handler first and its own always after it', () => {
        const order: string[] = [];
        const onSelect = vi.fn(() => order.push('own'));
        const { container } = render(
            <FileUpload
                onSelect={onSelect}
                onClick={() => order.push('click')}
                onDrop={() => order.push('drop')}
            />,
        );
        inputOf(container).click = (): void => {
            order.push('picker');
        };
        fireEvent.click(zoneOf(container));
        drop(container, [makeFile()]);
        expect(order).toEqual(['click', 'picker', 'drop', 'own']);
    });

    it('opens the picker from the keyboard, with Enter and with Space', () => {
        const { container } = render(<FileUpload />);
        let clicks = 0;
        inputOf(container).click = (): void => {
            clicks += 1;
        };
        expect(fireEvent.keyDown(zoneOf(container), { key: 'Enter' })).toBe(false);
        expect(fireEvent.keyDown(zoneOf(container), { key: ' ' })).toBe(false);
        expect(clicks).toBe(2);
        // Any other key is left alone.
        expect(fireEvent.keyDown(zoneOf(container), { key: 'a' })).toBe(true);
        expect(clicks).toBe(2);
    });

    it('does not open the picker from the keyboard while disabled', () => {
        const { container } = render(<FileUpload disabled />);
        let clicks = 0;
        inputOf(container).click = (): void => {
            clicks += 1;
        };
        fireEvent.keyDown(zoneOf(container), { key: 'Enter' });
        expect(clicks).toBe(0);
    });

    it('is reachable by keyboard: a button role with tabindex 0', () => {
        const { container } = render(<FileUpload />);
        expect(zoneOf(container).getAttribute('tabindex')).toBe('0');
    });

    describe('size check', () => {
        // Review Focus 3: a file over the limit shows the warning and is never handed on.
        it('does not hand on a file over the limit and names it, with both sizes, under the dropzone', () => {
            const onSelect = vi.fn();
            const { container } = render(<FileUpload onSelect={onSelect} />);
            drop(container, [fileOfSize(230 * MB, 'report.pdf')]);

            expect(onSelect).not.toHaveBeenCalled();
            const [message] = refusals(container);
            expect(message!.textContent).toBe(
                '“report.pdf” is too large (241.2 MB) – the maximum is 104.9 MB.',
            );
            expect(message!.getAttribute('role')).toBe('alert');
            expect(zoneOf(container).getAttribute('aria-invalid')).toBe('true');
        });

        it('checks a picked file the same way', () => {
            const onSelect = vi.fn();
            const { container } = render(<FileUpload onSelect={onSelect} />);
            pick(container, [fileOfSize(101 * MB, 'scan.pdf')]);

            expect(onSelect).not.toHaveBeenCalled();
            expect(container.textContent).toContain('“scan.pdf” is too large (105.9 MB)');
        });

        it('lets a file of exactly the limit through', () => {
            const onSelect = vi.fn();
            const { container } = render(<FileUpload onSelect={onSelect} />);
            const file = fileOfSize(100 * MB, 'exact.pdf');
            drop(container, [file]);

            expect(onSelect.mock.calls[0]).toEqual([file]);
            expect(refusals(container)).toHaveLength(0);
        });

        it('hands on the fitting files of a multi-drop and lists each one too large', () => {
            const onSelect = vi.fn();
            const { container } = render(<FileUpload multiple onSelect={onSelect} />);
            const fits = fileOfSize(5 * MB, 'pass.pdf');
            drop(container, [fileOfSize(150 * MB, 'a.pdf'), fits, fileOfSize(120 * MB, 'b.pdf')]);

            expect(onSelect.mock.calls).toEqual([[fits]]);
            expect(refusals(container).map((line) => line.textContent)).toEqual([
                '“a.pdf” is too large (157.3 MB) – the maximum is 104.9 MB.',
                '“b.pdf” is too large (125.8 MB) – the maximum is 104.9 MB.',
            ]);
        });

        it('clears the message with the next pick', () => {
            const { container } = render(<FileUpload />);
            drop(container, [fileOfSize(230 * MB, 'big.pdf')]);
            expect(refusals(container)).toHaveLength(1);
            drop(container, [fileOfSize(1 * MB, 'small.pdf')]);

            expect(refusals(container)).toHaveLength(0);
            expect(zoneOf(container).hasAttribute('aria-invalid')).toBe(false);
        });

        it('takes a smaller limit through maxBytes', () => {
            const onSelect = vi.fn();
            const { container } = render(<FileUpload maxBytes={2 * MB} onSelect={onSelect} />);
            drop(container, [fileOfSize(3 * MB, 'logo.png')]);

            expect(onSelect).not.toHaveBeenCalled();
            expect(container.textContent).toContain('the maximum is 2.1 MB');
        });

        it('words the message with the provided labels', () => {
            const { container } = render(
                <UiLabelsProvider
                    labels={{
                        uploadTooLarge: '“{name}” is over the limit ({size}, allowed {max}).',
                    }}
                >
                    <FileUpload />
                </UiLabelsProvider>,
            );
            drop(container, [fileOfSize(230 * MB, 'cv.pdf')]);

            expect(refusals(container)[0]!.textContent).toBe(
                '“cv.pdf” is over the limit (241.2 MB, allowed 104.9 MB).',
            );
        });
    });

    // Review Focus 3: the drag state belongs to the whole zone, children included.
    describe('the drag state', () => {
        it('lights on dragover and goes out on dragleave', () => {
            const { container } = render(<FileUpload />);
            const zone = zoneOf(container);
            fireEvent.dragOver(zone);
            expect(zone.classList.contains('border-primary')).toBe(true);
            expect(zone.classList.contains('text-primary-on-wash')).toBe(true);
            leave(zone);
            expect(zone.classList.contains('border-primary')).toBe(false);
        });

        it('does not end when the drag passes from the zone onto one of its children', () => {
            const { container } = render(<FileUpload />);
            const zone = zoneOf(container);
            const child = zone.querySelector<HTMLElement>('.text-foreground')!;
            const icon = zone.querySelector<HTMLElement>('svg')!;
            fireEvent.dragOver(zone);
            // Leaving the zone's own box for the label inside it, and leaving one child for another.
            leave(zone, child);
            expect(zone.classList.contains('border-primary')).toBe(true);
            leave(child, icon);
            expect(zone.classList.contains('border-primary')).toBe(true);
        });

        it('ends when the drag leaves for something outside the zone, or for nothing', () => {
            const { container } = render(<FileUpload />);
            const zone = zoneOf(container);
            fireEvent.dragOver(zone);
            leave(zone, document.body);
            expect(zone.classList.contains('border-primary')).toBe(false);
            fireEvent.dragOver(zone);
            leave(zone.querySelector('.text-foreground')!, null);
            expect(zone.classList.contains('border-primary')).toBe(false);
        });

        it('ends with a drop', () => {
            const { container } = render(<FileUpload />);
            const zone = zoneOf(container);
            fireEvent.dragOver(zone);
            drop(container, [makeFile()]);
            expect(zone.classList.contains('border-primary')).toBe(false);
        });

        it('takes over the browser default for all three drag events, even while inactive', () => {
            const { container } = render(<FileUpload disabled />);
            const zone = zoneOf(container);
            expect(fireEvent.dragOver(zone)).toBe(false);
            expect(leave(zone)).toBe(false);
            expect(fireEvent.drop(zone, { dataTransfer: { files: [] } })).toBe(false);
        });
    });

    describe('the limits on all files together', () => {
        const stored = (name: string, size?: number) => ({ name, size, type: 'application/pdf' });
        const show = (props: FileUploadProps) => {
            const handed: string[] = [];
            const { container } = render(
                <FileUpload {...props} onSelect={(file) => handed.push(file.name)} />,
            );
            return {
                container,
                handed,
                said: () => refusals(container).map((one) => one.textContent),
            };
        };

        it('counts the stored files with the new ones for maxFiles and names each file past it', () => {
            const { container, handed, said } = show({
                multiple: true,
                maxFiles: 3,
                files: [stored('quote.pdf', 10)],
            });
            drop(
                container,
                ['a.pdf', 'b.pdf', 'c.pdf', 'd.pdf'].map((name) => fileOfSize(10, name)),
            );
            expect(handed).toEqual(['a.pdf', 'b.pdf']);
            expect(said()).toEqual([
                '“c.pdf” was not added – maximum number of files: 3.',
                '“d.pdf” was not added – maximum number of files: 3.',
            ]);
            expect(zoneOf(container).getAttribute('aria-invalid')).toBe('true');
        });

        it('adds the stored sizes for maxTotalBytes, and takes a later file that still fits', () => {
            const { container, handed, said } = show({
                multiple: true,
                maxTotalBytes: 5_000_000,
                // One with no size counts as nothing.
                files: [stored('quote.pdf', 2_000_000), stored('note.pdf')],
            });
            pick(container, [
                fileOfSize(2_000_000, 'frame.pdf'),
                fileOfSize(1_500_000, 'wheel.pdf'),
                fileOfSize(1_000_000, 'hub.pdf'),
            ]);
            expect(handed).toEqual(['frame.pdf', 'hub.pdf']);
            expect(said()).toEqual([
                '“wheel.pdf” was not added – all files together would be 5.5 MB, the maximum is 5 MB.',
            ]);
        });

        it('counts a file that replaces the stored one alone', () => {
            const { container, handed, said } = show({
                file: stored('old.pdf', 4_000_000),
                maxFiles: 1,
                maxTotalBytes: 5_000_000,
            });
            drop(container, [fileOfSize(4_500_000, 'new.pdf')]);
            expect(handed).toEqual(['new.pdf']);
            drop(container, [fileOfSize(6_000_000, 'huge.pdf')]);
            expect(handed).toEqual(['new.pdf']);
            expect(said()).toHaveLength(1);
        });

        it('writes one limit one way: in the hint, the refusal and in the language', () => {
            const { container, said } = show({ maxBytes: 50 * MB, locale: 'de' });
            expect(container.textContent).toContain('max. 52,4 MB');
            drop(container, [fileOfSize(50 * MB + 1, 'scan.pdf')]);
            expect(said()).toEqual(['“scan.pdf” is too large (52,5 MB) – the maximum is 52,4 MB.']);
        });

        it('names the total in the hint where it is the smaller limit', () => {
            const { container } = show({ maxTotalBytes: 25_000_000 });
            expect(container.textContent).toContain('max. 25 MB');
        });

        // Fails if: one of the texts keeps the other unit, or a file one byte over reads as the limit.
        it('writes the limit and a refusal in units of 1024 with byteUnit', () => {
            const { container, said } = show({
                maxBytes: 5 * MB,
                byteUnit: 'binary',
                locale: 'de',
            });
            expect(container.textContent).toContain('max. 5 MB');
            drop(container, [fileOfSize(5 * MB + 1, 'scan.pdf')]);
            expect(said()).toEqual(['“scan.pdf” is too large (5,1 MB) – the maximum is 5 MB.']);
        });

        // Fails if: the default limit, the stored file's size or the total is written in 1000s.
        it('writes the default limit, a stored size and the total in units of 1024', () => {
            expect(show({ byteUnit: 'binary' }).container.textContent).toContain('max. 100 MB');
            const { container, said } = show({
                multiple: true,
                maxTotalBytes: 8 * MB,
                byteUnit: 'binary',
                locale: 'de',
                files: [stored('quote.pdf', 1.5 * MB)],
            });
            expect(container.textContent).toContain('PDF · 1,5 MB');
            expect(container.textContent).toContain('max. 8 MB');
            drop(container, [fileOfSize(8 * MB, 'scan.pdf')]);
            expect(said()).toEqual([
                '“scan.pdf” was not added – all files together would be 9,5 MB, the maximum is 8 MB.',
            ]);
        });
    });

    describe('type check', () => {
        // Fails if: a file whose type `accept` does not name is handed on because it was dropped
        // or picked rather than offered: `accept` is the field's rule, not only the picker's hint.
        it('refuses a dropped file whose type accept does not name', () => {
            const onSelect = vi.fn();
            const { container } = render(
                <FileUpload accept="application/pdf" onSelect={onSelect} />,
            );
            drop(container, [makeFile('notes.txt', 'text/plain')]);

            expect(onSelect).not.toHaveBeenCalled();
            expect(refusals(container).map((line) => line.textContent)).toEqual([
                '“notes.txt” is not a file type this field takes.',
            ]);
            expect(refusals(container)[0]!.getAttribute('role')).toBe('alert');
            expect(zoneOf(container).getAttribute('aria-invalid')).toBe('true');
        });

        it('refuses a picked file whose type accept does not name', () => {
            const onSelect = vi.fn();
            const { container } = render(
                <FileUpload accept="application/pdf" onSelect={onSelect} />,
            );
            pick(container, [makeFile('notes.txt', 'text/plain')]);

            expect(onSelect).not.toHaveBeenCalled();
            expect(refusals(container).map((line) => line.textContent)).toEqual([
                '“notes.txt” is not a file type this field takes.',
            ]);
            expect(zoneOf(container).getAttribute('aria-invalid')).toBe('true');
        });

        it('hands on a dropped file accept names, by extension and by type', () => {
            const onSelect = vi.fn();
            const { container } = render(
                <FileUpload accept=".pdf, image/*" multiple onSelect={onSelect} />,
            );
            const invoice = makeFile('Invoice 1042.PDF', '');
            const photo = makeFile('front-wheel.jpg', 'image/jpeg');
            drop(container, [invoice, photo]);

            expect(onSelect.mock.calls).toEqual([[invoice], [photo]]);
            expect(refusals(container)).toEqual([]);
        });

        it('hands on the accepted files of a mixed drop and names the refused one', () => {
            const onSelect = vi.fn();
            const { container } = render(
                <FileUpload accept="application/pdf" multiple onSelect={onSelect} />,
            );
            const invoice = makeFile('invoice.pdf', 'application/pdf');
            drop(container, [makeFile('notes.txt', 'text/plain'), invoice]);

            expect(onSelect.mock.calls).toEqual([[invoice]]);
            expect(refusals(container).map((line) => line.textContent)).toEqual([
                '“notes.txt” is not a file type this field takes.',
            ]);
        });

        it('takes the first accepted file of a mixed drop without multiple', () => {
            const onSelect = vi.fn();
            const { container } = render(
                <FileUpload accept="application/pdf" onSelect={onSelect} />,
            );
            const invoice = makeFile('invoice.pdf', 'application/pdf');
            drop(container, [makeFile('notes.txt', 'text/plain'), invoice]);

            expect(onSelect.mock.calls).toEqual([[invoice]]);
            expect(refusals(container)).toEqual([]);
        });

        it('names the first file without multiple when none is accepted', () => {
            const onSelect = vi.fn();
            const { container } = render(
                <FileUpload accept="application/pdf" onSelect={onSelect} />,
            );
            drop(container, [
                makeFile('notes.txt', 'text/plain'),
                makeFile('ride.mov', 'video/quicktime'),
            ]);

            expect(onSelect).not.toHaveBeenCalled();
            expect(refusals(container).map((line) => line.textContent)).toEqual([
                '“notes.txt” is not a file type this field takes.',
            ]);
        });

        it('without accept every file is handed on', () => {
            const onSelect = vi.fn();
            const { container } = render(<FileUpload multiple onSelect={onSelect} />);
            const notes = makeFile('notes.txt', 'text/plain');
            const clip = makeFile('ride.mov', 'video/quicktime');
            drop(container, [notes, clip]);

            expect(onSelect.mock.calls).toEqual([[notes], [clip]]);
        });

        it('a file over maxBytes and of a wrong type is named once, for its type', () => {
            const onSelect = vi.fn();
            const { container } = render(<FileUpload accept="image/*" onSelect={onSelect} />);
            drop(container, [fileOfSize(230 * MB, 'report.pdf')]);

            expect(onSelect).not.toHaveBeenCalled();
            expect(refusals(container).map((line) => line.textContent)).toEqual([
                '“report.pdf” is not a file type this field takes.',
            ]);
        });
    });

    describe('colour', () => {
        // The drawn markup is checked for the fixed palette: a role is what a theme can restate.
        it('draws in roles only, never a fixed palette colour', () => {
            const { container } = render(<FileUpload />);
            drop(container, [fileOfSize(230 * MB, 'big.pdf')]);
            expect(container.innerHTML).not.toMatch(
                /\b(?:[a-z-]+:)*(?:bg|text|border|ring)-(?:red|gray|white|black|blue|slate)\b/,
            );
        });

        it('edges the dropzone with the destructive role while a file is refused', () => {
            const { container } = render(<FileUpload />);
            const zone = zoneOf(container);
            expect(zone.hasAttribute('aria-invalid')).toBe(false);
            drop(container, [fileOfSize(230 * MB, 'big.pdf')]);
            // The edge is drawn by the variant, so what a refusal has to do is set the attribute.
            expect(zone.getAttribute('aria-invalid')).toBe('true');
            expect(zone.classList.contains('aria-invalid:border-destructive')).toBe(true);
            expect(refusals(container)[0]!.classList.contains('text-destructive')).toBe(true);
        });

        it('draws the focus ring at full strength on a background gap', () => {
            const { container } = render(<FileUpload />);
            const classes = zoneOf(container).classList;
            expect(classes.contains('focus-visible:ring-2')).toBe(true);
            expect(classes.contains('focus-visible:ring-ring')).toBe(true);
            expect(classes.contains('focus-visible:ring-offset-2')).toBe(true);
            expect(classes.contains('focus-visible:ring-offset-background')).toBe(true);
        });
    });

    describe('icons', () => {
        it('lets a caller replace the dropzone glyph through the icon prop', () => {
            const { container } = render(<FileUpload icon={<i data-testid="own-icon" />} />);
            expect(container.querySelector('[data-testid="own-icon"]')).not.toBeNull();
            expect(container.querySelector('svg')).toBeNull();
        });

        it('lets a caller replace the refusal glyph through the warningIcon prop', () => {
            const { container } = render(
                <FileUpload warningIcon={<i data-testid="own-warning" />} />,
            );
            drop(container, [fileOfSize(230 * MB, 'big.pdf')]);
            const message = refusals(container)[0]!;
            expect(message.querySelector('[data-testid="own-warning"]')).not.toBeNull();
            expect(message.querySelector('svg')).toBeNull();
        });

        it('draws the default glyphs when no icon is given', () => {
            const { container } = render(<FileUpload />);
            expect(zoneOf(container).querySelector('svg')).not.toBeNull();
            drop(container, [fileOfSize(230 * MB, 'big.pdf')]);
            expect(refusals(container)[0]!.querySelector('svg')).not.toBeNull();
        });

        it.each(NOTHING)('draws the default glyphs for icons of %s', (_name, empty) => {
            const { container } = render(<FileUpload icon={empty} warningIcon={empty} />);
            expect(zoneOf(container).querySelector('svg')).not.toBeNull();
            drop(container, [fileOfSize(230 * MB, 'big.pdf')]);
            expect(refusals(container)[0]!.querySelector('svg')).not.toBeNull();
        });

        it('draws an icon of 0, because React draws it', () => {
            const { container } = render(<FileUpload icon={0} />);
            const zone = zoneOf(container);
            expect(zone.querySelector('svg')).toBeNull();
            // The glyph's own box holds the 0 and nothing else.
            expect(zone.querySelector('.rounded-lg')!.textContent).toBe('0');
        });
    });

    it('keeps the hover accent off a dropzone that has just refused a file', () => {
        const { container } = render(<FileUpload />);
        const zone = zoneOf(container);
        expect(zone.classList.contains('hover:border-primary')).toBe(true);
        drop(container, [fileOfSize(230 * MB, 'big.pdf')]);
        expect(zone.classList.contains('hover:border-primary')).toBe(false);
        expect(zone.getAttribute('aria-invalid')).toBe('true');
    });

    describe('invalid, as the package draws it', () => {
        it('carries the edge and both halves of the halo as aria-invalid variants', () => {
            const { container } = render(<FileUpload />);
            const classes = zoneOf(container).classList;
            expect(classes.contains('aria-invalid:border-destructive')).toBe(true);
            expect(classes.contains('aria-invalid:ring-3')).toBe(true);
            expect(classes.contains('aria-invalid:ring-destructive/20')).toBe(true);
            expect(classes.contains('dark:aria-invalid:ring-destructive/40')).toBe(true);
        });

        it("keeps a host's aria-invalid on the dropzone when nothing has been refused", () => {
            const { container } = render(<FileUpload aria-invalid="true" />);
            expect(zoneOf(container).getAttribute('aria-invalid')).toBe('true');
        });

        it('keeps the hover accent off a dropzone the host marked invalid', () => {
            const { container } = render(<FileUpload aria-invalid />);
            expect(zoneOf(container).classList.contains('hover:border-primary')).toBe(false);
        });

        it('passes a host\'s "false" through and keeps the hover accent', () => {
            const { container } = render(<FileUpload aria-invalid="false" />);
            expect(zoneOf(container).getAttribute('aria-invalid')).toBe('false');
            expect(zoneOf(container).classList.contains('hover:border-primary')).toBe(true);
        });

        it('stays invalid after a clean pick when the host still says so', () => {
            const { container } = render(<FileUpload aria-invalid="true" />);
            drop(container, [fileOfSize(1, 'small.pdf')]);
            expect(zoneOf(container).getAttribute('aria-invalid')).toBe('true');
        });
    });

    describe('the hint over the primary wash', () => {
        const hintOf = (container: HTMLElement): HTMLElement =>
            container.querySelector<HTMLElement>('[role="button"] .text-xs')!;

        it('rests in the caption ink and turns to the on-wash ink under a hover', () => {
            const { container } = render(<FileUpload />);
            const hint = hintOf(container);
            // The group the hint's hover variant answers to is declared on the dropzone itself.
            expect(zoneOf(container).classList.contains('group/dropzone')).toBe(true);
            expect(hint.classList.contains('text-muted-foreground')).toBe(true);
            expect(hint.classList.contains('group-hover/dropzone:text-primary-on-wash')).toBe(true);
        });

        it('takes the on-wash ink, and drops the caption ink, while a file is dragged over', () => {
            const { container } = render(<FileUpload />);
            fireEvent.dragOver(zoneOf(container));
            const classes = hintOf(container).classList;
            expect(classes.contains('text-primary-on-wash')).toBe(true);
            expect(classes.contains('text-muted-foreground')).toBe(false);
        });

        it('goes back to the caption ink when the drag leaves', () => {
            const { container } = render(<FileUpload />);
            fireEvent.dragOver(zoneOf(container));
            leave(zoneOf(container));
            expect(hintOf(container).classList.contains('text-muted-foreground')).toBe(true);
        });

        it('keeps the hover ink off a dropzone that has just refused a file', () => {
            const { container } = render(<FileUpload />);
            drop(container, [fileOfSize(230 * MB, 'big.pdf')]);
            expect(
                hintOf(container).classList.contains('group-hover/dropzone:text-primary-on-wash'),
            ).toBe(false);
        });
    });

    it('lists two refused files of the same name and size without a duplicate-key warning', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const { container } = render(<FileUpload multiple />);
        const big = (name: string): File => fileOfSize(230 * MB, name);
        drop(container, [big('p.pdf'), big('same.pdf'), big('q.pdf')]);
        drop(container, [big('r.pdf'), big('same.pdf'), big('same.pdf'), big('s.pdf')]);
        expect(refusals(container)).toHaveLength(4);
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });

    // `uploading` blocks the dropzone as `loading` does, words the headline and announces it.
    describe('uploading', () => {
        const headline = (c: HTMLElement): string =>
            zoneOf(c).querySelector('.font-semibold')!.textContent ?? '';
        const hintText = (c: HTMLElement): string =>
            zoneOf(c).querySelector('.text-xs')!.textContent ?? '';
        const status = (c: HTMLElement): HTMLElement =>
            c.querySelector<HTMLElement>('[data-slot="file-upload-status"]')!;

        it('shows the uploading words in the headline', () => {
            const { container } = render(<FileUpload uploading />);
            expect(headline(container)).toBe('Uploading…');
            expect(hintText(container)).toBe('JPG, PNG or PDF · max. 104.9 MB');
        });

        it('takes its own uploading words', () => {
            const { container } = render(
                <FileUpload uploading uploadingLabel="Sending the invoice scan…" />,
            );
            expect(headline(container)).toBe('Sending the invoice scan…');
            expect(status(container).textContent).toBe('Sending the invoice scan…');
        });

        it('refuses a pick, a drop and Enter while uploading', () => {
            const onSelect = vi.fn();
            const { container } = render(<FileUpload uploading onSelect={onSelect} />);
            const click = vi.fn();
            inputOf(container).click = click;
            fireEvent.keyDown(zoneOf(container), { key: 'Enter' });
            fireEvent.click(zoneOf(container));
            drop(container, [makeFile()]);
            fireEvent.change(inputOf(container), { target: { files: [makeFile()] } });
            expect(click).not.toHaveBeenCalled();
            expect(onSelect).not.toHaveBeenCalled();
            expect(zoneOf(container).getAttribute('aria-disabled')).toBe('true');
        });

        it('is busy while uploading', () => {
            const { container, rerender } = render(<FileUpload uploading />);
            expect(zoneOf(container).getAttribute('aria-busy')).toBe('true');
            rerender(<FileUpload uploading={false} />);
            expect(zoneOf(container).hasAttribute('aria-busy')).toBe(false);
        });

        it("keeps a host's aria-busy when it is not uploading", () => {
            const { container } = render(<FileUpload aria-busy="true" />);
            expect(zoneOf(container).getAttribute('aria-busy')).toBe('true');
        });

        it('announces the upload once', () => {
            const { container, rerender } = render(<FileUpload />);
            expect(status(container).getAttribute('role')).toBe('status');
            expect([...status(container).classList]).toEqual(['sr-only']);
            expect(status(container).textContent).toBe('');
            rerender(<FileUpload uploading />);
            expect(status(container).textContent).toBe('Uploading…');
            rerender(<FileUpload uploading={false} />);
            expect(status(container).textContent).toBe('');
            expect(headline(container)).toBe(DEFAULT_UI_LABELS.uploadDropzone);
        });

        it('keeps loading as it was', () => {
            const { container } = render(<FileUpload loading />);
            expect(zoneOf(container).hasAttribute('aria-busy')).toBe(false);
            expect(headline(container)).toBe(DEFAULT_UI_LABELS.uploadDropzone);
            expect(status(container).textContent).toBe('');
        });

        it('words it in German', () => {
            const { container } = render(
                <UiLabelsProvider labels={de}>
                    <FileUpload uploading />
                </UiLabelsProvider>,
            );
            expect(headline(container)).toBe('Wird hochgeladen…');
            expect(status(container).textContent).toBe('Wird hochgeladen…');
        });
    });

    // Stage 3d: the stored file above the dropzone, and uploading at full strength.
    describe("required and the field's label", () => {
        const byId = (id: string): HTMLElement | null => document.getElementById(id);
        const ids = (value: string | null): string[] => (value ?? '').split(' ').filter(Boolean);

        it('says Required in the description and puts no aria-required on the dropzone', () => {
            const own = zoneOf(render(<FileUpload required />).container);
            expect(own.hasAttribute('aria-required')).toBe(false);
            const [wordId] = ids(own.getAttribute('aria-describedby'));
            const word = byId(wordId!)!;
            expect(word.textContent).toBe('Required');
            // Hidden, not visually hidden: read as the description and not again as page text.
            expect(word.hidden).toBe(true);
            expect(word.classList.contains('sr-only')).toBe(false);
            expect(own.contains(word)).toBe(false);
            expect(word.parentElement).toBe(own.parentElement);

            const host = zoneOf(
                render(<FileUpload aria-required="true" aria-describedby="sheet-hint" />).container,
            );
            expect(host.hasAttribute('aria-required')).toBe(false);
            const joined = ids(host.getAttribute('aria-describedby'));
            expect(joined).toHaveLength(2);
            expect(joined[0]).toBe('sheet-hint');
            expect(byId(joined[1]!)!.textContent).toBe('Required');

            const declinedView = render(<FileUpload required aria-required="false" />).container;
            const declined = zoneOf(declinedView);
            expect(declined.hasAttribute('aria-required')).toBe(false);
            expect(declined.hasAttribute('aria-describedby')).toBe(false);
            expect(declinedView.textContent).not.toContain('Required');
        });

        it('joins a host label in front of its own name', () => {
            const own = zoneOf(render(<FileUpload aria-labelledby="sheet-label" />).container);
            const joined = ids(own.getAttribute('aria-labelledby'));
            expect(joined).toHaveLength(2);
            expect(joined[0]).toBe('sheet-label');
            const words = byId(joined[1]!)!;
            expect(own.contains(words)).toBe(true);
            expect(words.textContent).toContain('Choose a file or drag it here');
            expect(own.hasAttribute('aria-label')).toBe(false);
        });

        it("takes a FormField's wiring", () => {
            const { container } = render(
                <FormField
                    id="sheet"
                    label="Service sheet"
                    required
                    hint="PDF only"
                    error="Add the service sheet."
                >
                    {(field) => <FileUpload {...field.attrs} />}
                </FormField>,
            );
            const own = zoneOf(container);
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

        it('follows required after mount: the word and its join come and go', () => {
            const { container, rerender } = render(<FileUpload />);
            const own = zoneOf(container);
            const word = () => container.querySelector('[data-slot="file-upload-required"]');
            expect(own.hasAttribute('aria-describedby')).toBe(false);
            expect(word()).toBeNull();

            rerender(<FileUpload required />);
            const [wordId] = ids(own.getAttribute('aria-describedby'));
            expect(byId(wordId!)!.textContent).toBe('Required');

            rerender(<FileUpload required={false} />);
            expect(own.hasAttribute('aria-describedby')).toBe(false);
            expect(word()).toBeNull();
        });

        it('draws no aria-labelledby and no words id without a host label', () => {
            const own = zoneOf(render(<FileUpload />).container);
            expect(own.hasAttribute('aria-labelledby')).toBe(false);
            expect([...own.querySelectorAll('[id]')].some((el) => el.id.endsWith('-words'))).toBe(
                false,
            );
        });

        it('keeps the required word while uploading and while disabled', () => {
            for (const props of [{ uploading: true }, { disabled: true }]) {
                const { container, unmount } = render(<FileUpload required {...props} />);
                const [wordId] = ids(zoneOf(container).getAttribute('aria-describedby'));
                expect(byId(wordId!)!.textContent).toBe('Required');
                unmount();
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
        const status = (c: HTMLElement): HTMLElement =>
            c.querySelector<HTMLElement>('[data-slot="file-upload-status"]')!;
        const headline = (c: HTMLElement): string =>
            zoneOf(c).querySelector('.font-semibold')!.textContent ?? '';

        it('draws what it drew without the new props', () => {
            const html = (props: ComponentProps<typeof FileUpload>) => {
                const { container, unmount } = render(<FileUpload {...props} />);
                const out = container.innerHTML;
                unmount();
                return out;
            };
            expect(html({})).toMatchInlineSnapshot(
                `"<div><div role="button" tabindex="0" aria-disabled="false" class="group/dropzone bg-muted/50 text-muted-foreground flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary-on-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background border-border aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 cursor-pointer"><input class="hidden" type="file"><span class="bg-primary/10 text-primary-on-wash flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-5"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg></span><div class="min-w-0"><div class="text-foreground text-sm font-semibold">Choose a file or drag it here</div><div class="text-muted-foreground text-xs group-hover/dropzone:text-primary-on-wash">JPG, PNG or PDF · max. 104.9 MB</div></div></div><p role="status" data-slot="file-upload-status" class="sr-only"></p></div>"`,
            );
            expect(html({ disabled: true })).toMatchInlineSnapshot(
                `"<div><div role="button" tabindex="0" aria-disabled="true" class="group/dropzone bg-muted/50 text-muted-foreground flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary-on-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background border-border aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 pointer-events-none cursor-not-allowed opacity-50"><input class="hidden" disabled="" type="file"><span class="bg-primary/10 text-primary-on-wash flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-5"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg></span><div class="min-w-0"><div class="text-foreground text-sm font-semibold">Choose a file or drag it here</div><div class="text-muted-foreground text-xs group-hover/dropzone:text-primary-on-wash">JPG, PNG or PDF · max. 104.9 MB</div></div></div><p role="status" data-slot="file-upload-status" class="sr-only"></p></div>"`,
            );
            expect(html({ loading: true })).toMatchInlineSnapshot(
                `"<div><div role="button" tabindex="0" aria-disabled="true" class="group/dropzone bg-muted/50 text-muted-foreground flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary-on-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background border-border aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 pointer-events-none cursor-not-allowed opacity-50"><input class="hidden" disabled="" type="file"><span class="bg-primary/10 text-primary-on-wash flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-5"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg></span><div class="min-w-0"><div class="text-foreground text-sm font-semibold">Choose a file or drag it here</div><div class="text-muted-foreground text-xs group-hover/dropzone:text-primary-on-wash">JPG, PNG or PDF · max. 104.9 MB</div></div></div><p role="status" data-slot="file-upload-status" class="sr-only"></p></div>"`,
            );
            expect(html({ file: null, files: [] })).toBe(html({}));
        });

        it('opens the file in a new tab and downloads it, named with the file', () => {
            const { getByRole } = render(<FileUpload file={stored} />);
            const open = getByRole('link', { name: 'Open rear-hub-crack.jpg, in a new tab' });
            expect(open.textContent).toBe('Open');
            expect(open.getAttribute('href')).toBe('/files/7');
            expect(open.getAttribute('target')).toBe('_blank');
            expect(open.getAttribute('rel')).toBe('noopener noreferrer');
            const download = getByRole('link', { name: 'Download rear-hub-crack.jpg' });
            expect(download.getAttribute('href')).toBe('/files/7');
            expect(download.hasAttribute('download')).toBe(true);
        });

        it('downloads from downloadUrl when it is given, and draws no link without an address', () => {
            const { container } = render(
                <FileUpload file={{ ...stored, downloadUrl: '/files/7?download' }} />,
            );
            expect(container.querySelector('a[download]')!.getAttribute('href')).toBe(
                '/files/7?download',
            );
            cleanup();
            const bare = render(<FileUpload file={{ name: 'notes.txt' }} />);
            expect(bare.container.querySelectorAll('a')).toHaveLength(0);
        });

        it('says the type and the size, and cuts a long name', () => {
            const { container } = render(<FileUpload file={stored} />);
            expect(container.textContent).toContain('JPG · 1.2 MB');
            expect(container.querySelector('.truncate')!.textContent).toBe('rear-hub-crack.jpg');
        });

        it('draws the readout before the dropzone, with a small decorative preview', () => {
            const { container } = render(<FileUpload file={stored} />);
            const row = container.querySelector('li')!;
            expect(
                row.compareDocumentPosition(zoneOf(container)) & Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
            const preview = row.querySelector('img')!;
            expect(preview.getAttribute('alt')).toBe('');
            expect(preview.getAttribute('src')).toBe('/thumbs/7');
            expect(preview.parentElement!.className).toContain('size-10');
            expect(preview.parentElement!.getAttribute('aria-hidden')).toBe('true');
        });

        it('calls onRemove with the file and deletes nothing itself', () => {
            const onRemove = vi.fn();
            const { container, getByRole } = render(
                <FileUpload file={stored} onRemove={onRemove} />,
            );
            fireEvent.click(getByRole('button', { name: 'Remove rear-hub-crack.jpg' }));
            expect(onRemove.mock.calls).toEqual([[expect.objectContaining({ name: stored.name })]]);
            expect(container.querySelector('li')).not.toBeNull();
            expect(status(container).textContent).toBe('');
        });

        it('moves focus to the dropzone and says so once the caller drops the file', () => {
            const { container, getByRole, rerender } = render(<FileUpload file={stored} />);
            fireEvent.click(getByRole('button', { name: 'Remove rear-hub-crack.jpg' }));
            rerender(<FileUpload file={null} />);
            expect(document.activeElement).toBe(zoneOf(container));
            expect(status(container).textContent).toBe('rear-hub-crack.jpg removed');
        });

        it('slims the dropzone and words it as a replacement', () => {
            const { container } = render(<FileUpload file={stored} />);
            expect(headline(container)).toBe('Replace the file');
            expect(zoneOf(container).classList).toContain('py-2.5');
            expect(zoneOf(container).classList).not.toContain('py-3.5');
            cleanup();
            const own = render(<FileUpload file={stored} replaceLabel="Replace the photo" />);
            expect(headline(own.container)).toBe('Replace the photo');
        });

        it('lists every stored file with multiple, and keeps the label', () => {
            const { container } = render(
                <FileUpload
                    multiple
                    label="Add photos of the damage"
                    files={[stored, { name: 'quote-job-1042.pdf', type: 'application/pdf' }]}
                />,
            );
            expect(container.querySelectorAll('li')).toHaveLength(2);
            expect(headline(container)).toBe('Add photos of the damage');
            expect(container.querySelectorAll('li')[1]!.textContent).toContain('PDF');
        });

        it('takes the actions render prop for each file', () => {
            const { container } = render(
                <FileUpload
                    file={stored}
                    actions={(file) => <button type="button">Crop {file.name}</button>}
                />,
            );
            expect(container.querySelector('li')!.textContent).toContain('Crop rear-hub-crack.jpg');
        });

        it('draws no remove button when removable is false, and keeps the actions slot', () => {
            const actions = (file: { name: string }) => (
                <button type="button">Crop {file.name}</button>
            );
            const kept = render(<FileUpload file={stored} actions={actions} />).container;
            const left = render(
                <FileUpload file={stored} removable={false} actions={actions} />,
            ).container;
            const remove = 'button[aria-label="Remove rear-hub-crack.jpg"]';
            expect(kept.querySelector(remove)).not.toBeNull();
            expect(left.querySelector(remove)).toBeNull();
            const row = left.querySelector('li')!;
            expect(row.textContent).toContain('Crop rear-hub-crack.jpg');
            expect(row.querySelectorAll('button')).toHaveLength(1);
            expect(row.textContent).toContain('Open');
        });

        it('words the readout in German', () => {
            const { container, getByRole } = render(
                <UiLabelsProvider labels={de}>
                    <FileUpload file={stored} />
                </UiLabelsProvider>,
            );
            getByRole('link', { name: 'rear-hub-crack.jpg in einem neuen Tab öffnen' });
            getByRole('button', { name: 'rear-hub-crack.jpg entfernen' });
            expect(headline(container)).toBe('Datei ersetzen');
        });
    });

    describe('uploading at full strength', () => {
        const status = (c: HTMLElement): HTMLElement =>
            c.querySelector<HTMLElement>('[data-slot="file-upload-status"]')!;

        it('does not fade, is busy and unavailable, and shows progress', () => {
            const { container } = render(<FileUpload uploading />);
            const zone = zoneOf(container);
            expect(zone.classList).not.toContain('opacity-50');
            expect(zone.classList).not.toContain('pointer-events-none');
            expect(zone.classList).toContain('cursor-progress');
            expect(zone.getAttribute('aria-busy')).toBe('true');
            expect(zone.getAttribute('aria-disabled')).toBe('true');
            expect(zone.getAttribute('tabindex')).toBe('0');
        });

        it('draws the spinner in the tile in place of the plus', () => {
            const { container } = render(<FileUpload uploading />);
            const spinner = zoneOf(container).querySelector('.animate-spin')!;
            expect([...spinner.classList]).toEqual(
                expect.arrayContaining([
                    'border-border',
                    'border-t-primary',
                    'motion-reduce:animate-none',
                ]),
            );
            expect(zoneOf(container).querySelector('svg')).toBeNull();
        });

        it('keeps the fade for loading, and for loading while uploading', () => {
            for (const props of [{ loading: true }, { loading: true, uploading: true }]) {
                const { container, unmount } = render(<FileUpload {...props} />);
                expect(zoneOf(container).classList).toContain('opacity-50');
                expect(zoneOf(container).classList).not.toContain('cursor-progress');
                unmount();
            }
        });

        it('says Uploaded when a stored file arrives after uploading', () => {
            const { container, rerender } = render(<FileUpload uploading />);
            expect(status(container).textContent).toBe('Uploading…');
            rerender(<FileUpload uploading={false} file={{ name: 'rear-hub-crack.jpg' }} />);
            expect(status(container).textContent).toBe('Uploaded');
        });

        it('says nothing when an upload ends without a file', () => {
            const { container, rerender } = render(<FileUpload uploading />);
            rerender(<FileUpload uploading={false} />);
            expect(status(container).textContent).toBe('');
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
        const status = (c: HTMLElement): string =>
            c.querySelector<HTMLElement>('[data-slot="file-upload-status"]')!.textContent ?? '';
        const removeButton = (c: HTMLElement, name = stored.name): HTMLButtonElement =>
            c.querySelector<HTMLButtonElement>(`button[aria-label="Remove ${name}"]`)!;

        it("keeps a consumer's object ref and callback ref on the dropzone", () => {
            const object = { current: null as HTMLDivElement | null };
            const { container, unmount } = render(<FileUpload ref={object} />);
            expect(object.current).toBe(zoneOf(container));
            unmount();
            const seen: (HTMLDivElement | null)[] = [];
            const second = render(<FileUpload ref={(el) => void seen.push(el)} />);
            expect(seen[0]).toBe(zoneOf(second.container));
        });

        describe("the consumer's ref, as React treats a plain one", () => {
            it('keeps the cleanup a ref returns and calls it on detach, never with null', () => {
                const calls: (HTMLDivElement | null | 'cleanup')[] = [];
                const ref = (el: HTMLDivElement | null) => {
                    calls.push(el);
                    return () => void calls.push('cleanup');
                };
                const { container, unmount } = render(<FileUpload ref={ref} />);
                const zone = zoneOf(container);
                unmount();
                expect(calls).toEqual([zone, 'cleanup']);
            });

            it('sets an object ref and clears it on unmount', () => {
                const object = { current: null as HTMLDivElement | null };
                const { container, unmount } = render(<FileUpload ref={object} />);
                expect(object.current).toBe(zoneOf(container));
                unmount();
                expect(object.current).toBeNull();
            });

            it('calls a ref without a return with the element, then with null', () => {
                const calls: (HTMLDivElement | null)[] = [];
                const { container, unmount } = render(
                    <FileUpload ref={(el) => void calls.push(el)} />,
                );
                const zone = zoneOf(container);
                unmount();
                expect(calls).toEqual([zone, null]);
            });

            it('detaches the old ref and attaches the new one when the ref is swapped', () => {
                const first: (HTMLDivElement | null | 'cleanup')[] = [];
                const second: (HTMLDivElement | null)[] = [];
                const one = (el: HTMLDivElement | null) => {
                    first.push(el);
                    return () => void first.push('cleanup');
                };
                const two = (el: HTMLDivElement | null) => void second.push(el);
                const { container, rerender, unmount } = render(<FileUpload ref={one} />);
                const zone = zoneOf(container);
                rerender(<FileUpload ref={two} />);
                expect(first).toEqual([zone, 'cleanup']);
                expect(second).toEqual([zone]);
                unmount();
                expect(second).toEqual([zone, null]);
            });

            it('leaves exactly one attachment under StrictMode, and none after unmount', () => {
                let live = 0;
                let last: HTMLDivElement | null = null;
                const ref = (el: HTMLDivElement | null) => {
                    expect(el).not.toBeNull();
                    live += 1;
                    last = el;
                    return () => void (live -= 1);
                };
                const { container, unmount } = render(
                    <StrictMode>
                        <FileUpload ref={ref} />
                    </StrictMode>,
                );
                expect(live).toBe(1);
                expect(last).toBe(zoneOf(container));
                unmount();
                expect(live).toBe(0);
            });
        });

        it('keeps the press when the parent re-renders with a fresh object for the same file', () => {
            const { container, rerender } = render(<FileUpload file={stored} />);
            removeButton(container).focus();
            fireEvent.click(removeButton(container));
            rerender(<FileUpload file={{ ...stored }} />);
            expect(status(container)).toBe('');
            rerender(<FileUpload file={null} />);
            expect(status(container)).toBe('rear-hub-crack.jpg removed');
            expect(document.activeElement).toBe(zoneOf(container));
        });

        it('still moves focus to its dropzone with a consumer ref', () => {
            const object = { current: null as HTMLDivElement | null };
            const { container, rerender } = render(<FileUpload ref={object} file={stored} />);
            fireEvent.click(removeButton(container));
            rerender(<FileUpload ref={object} file={null} />);
            expect(document.activeElement).toBe(zoneOf(container));
        });

        it('announces nothing for a file stored at mount, or one replaced without uploading', () => {
            const { container, rerender } = render(<FileUpload file={stored} />);
            expect(status(container)).toBe('');
            rerender(<FileUpload file={other} />);
            expect(status(container)).toBe('');
        });

        it('says nothing of a removal when the caller keeps the file and later replaces it', () => {
            const { container, rerender } = render(<FileUpload file={stored} />);
            fireEvent.click(removeButton(container));
            rerender(<FileUpload file={other} />);
            expect(status(container)).toBe('');
            expect(document.activeElement).not.toBe(zoneOf(container));
        });

        it('forgets the press once the caller keeps the file past the next change', () => {
            const { container, rerender } = render(<FileUpload file={stored} />);
            fireEvent.click(removeButton(container));
            rerender(<FileUpload file={stored} uploading />);
            rerender(<FileUpload file={other} />);
            expect(status(container)).toBe('Uploaded');
            rerender(<FileUpload file={null} />);
            expect(status(container)).toBe('Uploaded');
        });

        it('leaves focus where the person put it while a slow delete runs', () => {
            const { container, rerender } = render(
                <>
                    <FileUpload file={stored} />
                    <input aria-label="Note" />
                </>,
            );
            fireEvent.click(removeButton(container));
            const note = container.querySelector<HTMLInputElement>('input[aria-label="Note"]')!;
            note.focus();
            rerender(
                <>
                    <FileUpload file={null} />
                    <input aria-label="Note" />
                </>,
            );
            expect(document.activeElement).toBe(note);
            expect(status(container)).toBe('rear-hub-crack.jpg removed');
        });

        it('moves focus to the dropzone when focus was still in the field', () => {
            const { container, rerender } = render(<FileUpload multiple files={[stored, other]} />);
            fireEvent.click(removeButton(container));
            removeButton(container, other.name).focus();
            rerender(<FileUpload multiple files={[other]} />);
            expect(document.activeElement).toBe(zoneOf(container));
        });

        it('opens and downloads beside the form, and downloads under the stored name', () => {
            const { container } = render(<FileUpload file={stored} />);
            const download = container.querySelector('a[download]')!;
            expect(download.getAttribute('download')).toBe('rear-hub-crack.jpg');
            expect(download.getAttribute('target')).toBe('_blank');
            expect(download.getAttribute('rel')).toBe('noopener noreferrer');
        });

        it('names a file whose name is empty once its controls are dropped through the labels', () => {
            const nameless = { name: '\u202E\u200F', url: '/files/9' };
            const { container, rerender } = render(<FileUpload file={nameless} />);
            expect(container.querySelector('li')!.textContent).toContain('File');
            expect(container.querySelector('a[download]')!.getAttribute('download')).toBe('File');
            fireEvent.click(removeButton(container, 'File'));
            rerender(<FileUpload file={null} />);
            expect(status(container)).toBe('File removed');
        });

        it('says a name without the direction controls the row leaves out', () => {
            const turned = { name: 'rear-hub\u202Egpj.exe', url: '/files/8' };
            const { container, rerender } = render(<FileUpload file={turned} />);
            const named = [...container.querySelectorAll('[aria-label]')].map((el) =>
                el.getAttribute('aria-label')!,
            );
            expect(named.filter((name) => name.includes('rear-hub'))).not.toHaveLength(0);
            expect(named.some((name) => name.includes('\u202E'))).toBe(false);
            fireEvent.click(removeButton(container, 'rear-hubgpj.exe'));
            rerender(<FileUpload file={null} />);
            expect(status(container)).toBe('rear-hubgpj.exe removed');
        });

        it('draws no link and no picture for an address it does not trust, and warns', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { container } = render(
                <FileUpload
                    file={{
                        name: 'rear-hub-crack.jpg',
                        url: 'javascript:alert(1)',
                        downloadUrl: 'data:text/html,<p>x</p>',
                        previewUrl: 'javascript:alert(2)',
                    }}
                />,
            );
            expect(container.querySelectorAll('a')).toHaveLength(0);
            expect(container.querySelector('img')).toBeNull();
            expect(container.querySelector('li')!.textContent).toContain('rear-hub-crack.jpg');
            expect(warn).toHaveBeenCalled();
            warn.mockRestore();
        });

        it('downloads a blob address and shows a data picture, but opens neither', () => {
            const { container } = render(
                <FileUpload
                    file={{
                        name: 'rear-hub-crack.jpg',
                        url: 'blob:https://app.example/1',
                        previewUrl: 'data:image/png;base64,AAAA',
                    }}
                />,
            );
            const links = container.querySelectorAll('a');
            expect(links).toHaveLength(1);
            expect(links[0]!.hasAttribute('download')).toBe(true);
            expect(container.querySelector('img')!.getAttribute('src')).toBe(
                'data:image/png;base64,AAAA',
            );
        });

        it('never spins for a stored picture with no thumbnail, or one that fails', () => {
            const { container, rerender } = render(
                <FileUpload file={{ name: 'rear-hub-crack.jpg', url: '/files/7' }} />,
            );
            const row = (): HTMLElement => container.querySelector('li')!;
            expect(row().querySelector('.animate-spin')).toBeNull();
            expect(row().firstElementChild!.textContent).toBe('JPG');
            rerender(<FileUpload file={{ name: 'backup', type: 'application/octet-stream' }} />);
            expect(row().querySelector('.animate-spin')).toBeNull();
            rerender(<FileUpload file={stored} />);
            fireEvent.error(row().querySelector('img')!);
            expect(row().querySelector('.animate-spin')).toBeNull();
            expect(row().firstElementChild!.textContent).toBe('JPG');
        });

        it('says the picture is on its way in the second line while previewUrl is null', () => {
            const { container } = render(<FileUpload file={{ ...stored, previewUrl: null }} />);
            const row = container.querySelector('li')!;
            expect(row.querySelector('.animate-spin')).not.toBeNull();
            expect(row.textContent).toContain('Creating preview…');
        });

        it('refuses Remove while disabled, loading or uploading, and keeps Open and Download', () => {
            for (const flag of ['disabled', 'loading', 'uploading'] as const) {
                const onRemove = vi.fn();
                const { container, unmount } = render(
                    <FileUpload file={stored} onRemove={onRemove} {...{ [flag]: true }} />,
                );
                const button = removeButton(container);
                expect(button.disabled).toBe(true);
                expect(button.className).toContain('disabled:opacity-50');
                fireEvent.click(button);
                expect(onRemove).not.toHaveBeenCalled();
                expect(container.querySelectorAll('a')).toHaveLength(2);
                unmount();
            }
        });

        it('says the size in decimal units, as the page does', () => {
            const { container } = render(
                <FileUpload file={{ name: 'quote-job-1042.pdf', size: 84_000 }} />,
            );
            expect(container.textContent).toContain('PDF · 84 kB');
        });

        it('isolates the name, keeps its extension in place, and shows it whole on hover', () => {
            const { container } = render(
                <FileUpload file={{ name: 'photo‮gpj.exe', url: '/files/9' }} />,
            );
            const name = container.querySelector('.truncate')!;
            expect(name.querySelector('bdi')!.textContent).toBe('photogpj.exe');
            expect(name.getAttribute('title')).toBe('photogpj.exe');
            expect(name.textContent).not.toContain('‮');
        });

        it('says a second removal of the same name again', () => {
            const { container, rerender } = render(<FileUpload file={stored} />);
            fireEvent.click(removeButton(container));
            rerender(<FileUpload file={null} />);
            expect(status(container)).toBe('rear-hub-crack.jpg removed');
            rerender(<FileUpload file={stored} />);
            fireEvent.click(removeButton(container));
            expect(status(container)).toBe('');
            rerender(<FileUpload file={null} />);
            expect(status(container)).toBe('rear-hub-crack.jpg removed');
        });

        it('keeps the rows below when the first one is dropped', () => {
            const { container, rerender } = render(<FileUpload multiple files={[stored, other]} />);
            const second = container.querySelectorAll('li')[1];
            rerender(<FileUpload multiple files={[other]} />);
            expect(container.querySelectorAll('li')[0]).toBe(second);
        });

        it('hands on one press of a double press on Remove', () => {
            const onRemove = vi.fn();
            const { container } = render(<FileUpload file={stored} onRemove={onRemove} />);
            fireEvent.click(removeButton(container));
            fireEvent.click(removeButton(container));
            expect(onRemove).toHaveBeenCalledTimes(1);
        });
    });
    describe('the local preview of a picked image', () => {
        const pending = { name: 'front-wheel.png', type: 'image/png', previewUrl: null };

        const { createObjectURL, revokeObjectURL } = URL;
        afterEach(() => {
            URL.createObjectURL = createObjectURL;
            URL.revokeObjectURL = revokeObjectURL;
        });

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

        const thumb = (container: HTMLElement) => container.querySelector('li img');

        // Pinned before the local preview: a stored file whose picture is on its way, with no
        // pick, draws exactly this.
        it('draws a pending row with no pick as it did', () => {
            const { container } = render(<FileUpload file={pending} />);
            expect(container.querySelector('li')!.outerHTML).toMatchInlineSnapshot(
                `"<li class="ring-foreground/10 bg-card text-card-foreground flex items-center gap-3 rounded-xl px-3 py-2.5 ring-1"><div aria-hidden="true" class="bg-muted relative shrink-0 overflow-hidden size-10 rounded-[6px]"><div role="img" aria-label="Creating preview…" class="flex h-full w-full items-center justify-center"><span class="border-border border-t-primary h-4 w-4 animate-spin rounded-full border-2 motion-reduce:animate-none"></span></div></div><div class="grid min-w-0 flex-1 gap-0.5"><span class="truncate text-sm font-semibold" title="front-wheel.png"><bdi>front-wheel.png</bdi></span><span class="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"><span>Creating preview…</span><span>PNG</span></span></div><div class="flex shrink-0 items-center gap-1"><button type="button" aria-label="Remove front-wheel.png" data-slot="button" data-variant="ghost" data-size="icon-sm" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path><line x1="10" x2="10" y1="11" y2="17"></line><line x1="14" x2="14" y1="11" y2="17"></line></svg></button></div></li>"`,
            );
        });

        // Fails if: a picked image is not shown at once in its stored row's thumbnail.
        it('shows a picked image at once in the row of its stored file', () => {
            const urls = stubUrls();
            const { container, rerender } = render(<FileUpload />);
            pick(container, [makeFile('front-wheel.png')]);
            rerender(<FileUpload file={pending} />);
            expect(thumb(container)?.getAttribute('src')).toBe(urls.created[0]);
            expect(container.querySelector('li')!.textContent).not.toContain('Creating preview…');
        });

        // Fails if: the caller's own picture stops winning over the local one.
        it("lets the caller's previewUrl win", () => {
            stubUrls();
            const { container, rerender } = render(<FileUpload />);
            pick(container, [makeFile('front-wheel.png')]);
            rerender(<FileUpload file={{ ...pending, previewUrl: '/thumbs/8' }} />);
            expect(thumb(container)?.getAttribute('src')).toBe('/thumbs/8');
        });

        // Fails if: a file that is no image, or a row of another name, gets a local picture.
        it('makes no object URL for a file that is no image or a row it does not belong to', () => {
            const urls = stubUrls();
            const { container, rerender } = render(<FileUpload />);
            pick(container, [makeFile('quote.pdf', 'application/pdf')]);
            rerender(<FileUpload file={{ name: 'quote.pdf', type: 'application/pdf' }} />);
            pick(container, [makeFile('front-wheel.png')]);
            rerender(<FileUpload file={{ ...pending, name: 'rear-wheel.png' }} />);
            expect(urls.create).not.toHaveBeenCalled();
            expect(thumb(container)).toBeNull();
        });

        // Fails if: the object URL outlives the file it shows: replaced, removed, unmounted.
        it('revokes the object URL when the file is replaced, removed and on unmount', () => {
            const urls = stubUrls();
            const { container, rerender, unmount } = render(<FileUpload />);
            pick(container, [makeFile('front-wheel.png')]);
            rerender(<FileUpload file={pending} />);
            const first = urls.created[0];
            pick(container, [makeFile('front-wheel.png')]);
            expect(urls.revoke).toHaveBeenCalledWith(first);
            expect(thumb(container)?.getAttribute('src')).toBe(urls.created[1]);
            rerender(<FileUpload file={null} />);
            expect(urls.revoke).toHaveBeenCalledWith(urls.created[1]);
            rerender(<FileUpload file={pending} />);
            expect(urls.create).toHaveBeenCalledTimes(2);
            pick(container, [makeFile('front-wheel.png')]);
            const third = urls.created[2];
            unmount();
            expect(urls.revoke).toHaveBeenCalledWith(third);
            expect(urls.revoke).toHaveBeenCalledTimes(3);
        });

        // Fails if: StrictMode's double effects leave a second object URL alive.
        it('keeps one live object URL under StrictMode', () => {
            const urls = stubUrls();
            const { container, rerender, unmount } = render(
                <StrictMode>
                    <FileUpload />
                </StrictMode>,
            );
            pick(container, [makeFile('front-wheel.png')]);
            rerender(
                <StrictMode>
                    <FileUpload file={pending} />
                </StrictMode>,
            );
            unmount();
            expect(urls.revoke).toHaveBeenCalledTimes(urls.create.mock.calls.length);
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
        const rowOf = (c: HTMLElement): HTMLElement => c.querySelector<HTMLElement>('li')!;
        const frameOf = (c: HTMLElement): HTMLElement =>
            rowOf(c).querySelector<HTMLElement>('[aria-hidden="true"]')!;
        type Size = ComponentProps<typeof FileUpload>['previewSize'];

        // Fails if: the default row moves at all, so a field that never names the size changes.
        it('draws sm and no previewSize identically, and an unknown size as sm', () => {
            const html = (previewSize?: Size) => {
                const { container, unmount } = render(
                    <FileUpload multiple files={[photo, estimate]} previewSize={previewSize} />,
                );
                const out = container.innerHTML.replaceAll(/_r_[\w]+_/g, 'id');
                unmount();
                return out;
            };
            expect(html('sm')).toBe(html());
            expect(html('xl' as Size)).toBe(html());
        });

        it('keeps the sm row centred, and aligns an md or lg row to the top', () => {
            const row = (previewSize?: Size) => {
                const { container, unmount } = render(
                    <FileUpload file={photo} previewSize={previewSize} />,
                );
                const classes = [...rowOf(container).classList];
                unmount();
                return classes;
            };
            expect(row()).toContain('items-center');
            for (const size of ['md', 'lg'] as const) {
                expect(row(size)).toContain('items-start');
                expect(row(size)).not.toContain('items-center');
            }
        });

        it("draws a picture in FilePreview's md and lg frames", () => {
            const md = render(<FileUpload file={photo} previewSize="md" />);
            const mdFrame = frameOf(md.container);
            expect([...mdFrame.classList]).toEqual(
                expect.arrayContaining(['h-40', 'w-[120px]', 'rounded-lg']),
            );
            expect(mdFrame.querySelector('img')!.getAttribute('src')).toBe('/thumbs/1042');
            md.unmount();
            const lg = render(<FileUpload file={photo} previewSize="lg" />);
            expect([...frameOf(lg.container).classList]).toEqual(
                expect.arrayContaining(['h-[240px]', 'w-[180px]', 'rounded-[10px]']),
            );
        });

        it('draws a file with no picture as its type and glyph at the frame size', () => {
            const md = render(<FileUpload file={estimate} previewSize="md" />);
            const mdFrame = frameOf(md.container);
            expect(mdFrame.classList).toContain('h-40');
            const mdWord = mdFrame.querySelector<HTMLElement>('.text-foreground')!;
            expect(mdWord.textContent).toBe('PDF');
            expect([...mdWord.classList]).toEqual(
                expect.arrayContaining(['text-[11px]', 'font-bold']),
            );
            expect(mdWord.querySelector('svg')!.classList).toContain('size-[22px]');
            md.unmount();
            const lg = render(<FileUpload file={estimate} previewSize="lg" />);
            const lgWord = frameOf(lg.container).querySelector<HTMLElement>('.text-foreground')!;
            expect(lgWord.classList).toContain('text-[13px]');
            expect(lgWord.querySelector('svg')!.classList).toContain('size-8');
        });

        it("draws a picture on its way as FilePreview's pending frame at the size", () => {
            const { container } = render(
                <FileUpload file={{ ...photo, previewUrl: null }} previewSize="md" />,
            );
            const frame = frameOf(container);
            expect(frame.classList).toContain('h-40');
            expect(frame.querySelector('.border-dashed')).not.toBeNull();
        });

        it('keeps an md row with actions to the top, and cuts a long name', () => {
            const long = { ...photo, name: `${'rear-wheel-rim-crack-'.repeat(8)}1042.jpg` };
            const { container } = render(
                <FileUpload
                    file={long}
                    previewSize="md"
                    actions={() => <button type="button">Crop</button>}
                />,
            );
            const row = rowOf(container);
            expect([...row.classList]).toContain('items-start');
            expect([...row.classList]).not.toContain('items-center');
            const name = row.querySelector<HTMLElement>(`[title="${long.name}"]`)!;
            expect(name.classList.contains('truncate')).toBe(true);
            expect(name.parentElement!.classList.contains('min-w-0')).toBe(true);
            const crop = row.querySelector('button')!;
            expect(crop.textContent).toBe('Crop');
            expect(crop.parentElement!.classList.contains('shrink-0')).toBe(true);
        });

        it('follows a change of the prop', () => {
            const { container, rerender } = render(<FileUpload file={photo} />);
            expect(frameOf(container).classList).toContain('size-10');
            rerender(<FileUpload file={photo} previewSize="lg" />);
            expect(frameOf(container).classList).toContain('h-[240px]');
            expect(rowOf(container).classList).toContain('items-start');
            rerender(<FileUpload file={photo} previewSize="sm" />);
            expect(frameOf(container).classList).toContain('size-10');
            expect(rowOf(container).classList).toContain('items-center');
        });
    });
});

describe('FileUpload types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no role or tabIndex, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof FileUpload>[0]>[] = [
            // @ts-expect-error — the dropzone writes its own `role`
            { role: 'textbox' },
            // @ts-expect-error — the dropzone writes its own `tabIndex`
            { tabIndex: 0 },
        ];
        expect(written).toHaveLength(2);
    });

    describe('the size language', () => {
        afterEach(() => document.documentElement.removeAttribute('lang'));
        const text = (locale?: string, provided?: string) => {
            const field = (
                <FileUpload
                    file={{ name: 'hub.jpg', type: 'image/jpeg', size: 1_200_000 }}
                    locale={locale}
                />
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
