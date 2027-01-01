import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FileUpload, type FileUploadProps } from './FileUpload';

afterEach(cleanup);

function fileOfSize(bytes: number, name: string): File {
    const file = new File(['x'], name);
    Object.defineProperty(file, 'size', { value: bytes });
    return file;
}
const stored = (name: string, url?: string) => ({ name, size: 10, url });

function show(props: FileUploadProps) {
    const base: FileUploadProps = {
        multiple: true,
        files: [stored('a.pdf'), stored('b.pdf')],
        ...props,
    };
    const { container, rerender } = render(<FileUpload {...base} />);
    const zone = () => container.querySelector<HTMLElement>('[role="button"]')!;
    return {
        zone,
        drop: (files: File[]) => fireEvent.drop(zone(), { dataTransfer: { files } }),
        hold: (files: FileUploadProps['files']) => rerender(<FileUpload {...base} files={files} />),
        lines: () => [
            ...container.querySelectorAll<HTMLElement>('[data-testid="file-upload-too-large"]'),
        ],
        described: () => (zone().getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean),
    };
}

describe('FileUpload standing refusals', () => {
    it.each([
        ['number', { maxFiles: 2 }],
        ['total', { maxTotalBytes: 25 }],
    ])('clears a refusal about the %s once a stored file leaves', (_what, limits) => {
        const field = show(limits);
        field.drop([fileOfSize(10, 'c.pdf')]);
        expect(field.lines()).toHaveLength(1);
        expect(field.zone().getAttribute('aria-invalid')).toBe('true');

        field.hold([stored('b.pdf')]);
        expect(field.lines()).toHaveLength(0);
        expect(field.zone().hasAttribute('aria-invalid')).toBe(false);
        expect(field.zone().hasAttribute('aria-describedby')).toBe(false);
    });

    it('keeps a refusal about a file itself, in the same element', () => {
        const field = show({ maxFiles: 2, maxBytes: 20, accept: '.pdf' });
        field.drop([
            fileOfSize(10, 'c.pdf'),
            fileOfSize(30, 'big.pdf'),
            fileOfSize(10, 'notes.txt'),
        ]);
        expect(field.lines()).toHaveLength(3);
        const kept = field.lines().slice(1);

        field.hold([stored('b.pdf')]);
        // The same nodes: an alert drawn again would be announced again.
        expect(field.lines()).toHaveLength(2);
        expect(field.lines()[0]).toBe(kept[0]);
        expect(field.lines()[1]).toBe(kept[1]);
        expect(kept[0]!.textContent).toContain('big.pdf');
        expect(kept[1]!.textContent).toContain('notes.txt');
        expect(field.zone().getAttribute('aria-invalid')).toBe('true');
        expect(field.described()).toEqual(kept.map((line) => line.id));
    });

    it('keeps the refusal while a record only changes or a file arrives', () => {
        const field = show({ maxFiles: 2 });
        field.drop([fileOfSize(10, 'c.pdf')]);
        field.hold([stored('a.pdf', '/files/1'), stored('b.pdf')]);
        expect(field.lines()).toHaveLength(1);
        field.hold([stored('a.pdf'), stored('b.pdf'), stored('d.pdf')]);
        expect(field.lines()).toHaveLength(1);
    });

    it('leaves a mark of the host in place', () => {
        const field = show({ maxFiles: 2, 'aria-invalid': 'true' });
        field.drop([fileOfSize(10, 'c.pdf')]);
        field.hold([]);
        expect(field.lines()).toHaveLength(0);
        expect(field.zone().getAttribute('aria-invalid')).toBe('true');
    });

    it('names each refusal in the description, after the ids already there', () => {
        const field = show({ maxFiles: 2, required: true, 'aria-describedby': 'hint' });
        const before = field.described();
        expect(before).toHaveLength(2);
        expect(before[0]).toBe('hint');
        field.drop([fileOfSize(10, 'c.pdf'), fileOfSize(10, 'd.pdf')]);
        const ids = field.lines().map((line) => line.id);
        expect(new Set(ids).size).toBe(2);
        expect(field.described()).toEqual([...before, ...ids]);
    });
});
