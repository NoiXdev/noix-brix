import type { ReactNode } from 'react';
import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { FileUpload } from './FileUpload';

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
        expect(container.textContent).toContain('JPG, PNG or PDF · max. 100 MB');
        expect(container.textContent).not.toContain('{max}');
    });

    it('states its own limit in the hint, so the hint never promises more than it enforces', () => {
        const { container } = render(<FileUpload maxBytes={2 * MB} />);
        expect(container.textContent).toContain('max. 2 MB');
        expect(container.textContent).not.toContain('100 MB');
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
        const { container } = render(<FileUpload role="link" tabIndex={-1} aria-disabled="true" />);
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
                '“report.pdf” is too large (230 MB) – the maximum is 100 MB.',
            );
            expect(message!.getAttribute('role')).toBe('alert');
            expect(zoneOf(container).getAttribute('aria-invalid')).toBe('true');
        });

        it('checks a picked file the same way', () => {
            const onSelect = vi.fn();
            const { container } = render(<FileUpload onSelect={onSelect} />);
            pick(container, [fileOfSize(101 * MB, 'scan.pdf')]);

            expect(onSelect).not.toHaveBeenCalled();
            expect(container.textContent).toContain('“scan.pdf” is too large (101 MB)');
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
                '“a.pdf” is too large (150 MB) – the maximum is 100 MB.',
                '“b.pdf” is too large (120 MB) – the maximum is 100 MB.',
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
            expect(container.textContent).toContain('the maximum is 2 MB');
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
                '“cv.pdf” is over the limit (230 MB, allowed 100 MB).',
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
            expect(hintText(container)).toBe('JPG, PNG or PDF · max. 100 MB');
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
});
