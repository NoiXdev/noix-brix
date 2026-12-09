import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { portrait } from '../../../playground/src/lib/sampleImages';
import { FilePreviewView } from './FilePreviewView';

afterEach(cleanup);

describe('the file preview page', () => {
    it('renders its sections', () => {
        const { container } = render(<FilePreviewView />);

        const text = container.textContent ?? '';
        expect(text).toContain('A picture, rectangular and round');
        expect(text).toContain('Pending, failed to load, and no file');
        expect(text).toContain('Beside the fields of an upload');
        expect(text).toContain('A picture just picked');
    });

    it('shows a picked part photo at once and the stored one when the upload finishes', () => {
        const realCreate = URL.createObjectURL;
        const realRevoke = URL.revokeObjectURL;
        URL.createObjectURL = vi.fn(() => 'blob:part');
        URL.revokeObjectURL = vi.fn();
        try {
            const { container, getByText } = render(<FilePreviewView />);
            const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
            const photo = new File(['x'], 'chain.png', { type: 'image/png' });
            fireEvent.change(input, { target: { files: [photo] } });
            expect(container.querySelector('img[alt="Part photo"]')!.getAttribute('src')).toBe(
                'blob:part',
            );
            fireEvent.click(getByText('Pretend the upload finished'));
            expect(container.querySelector('img[alt="Part photo"]')!.getAttribute('src')).toBe(
                portrait,
            );
        } finally {
            cleanup();
            URL.createObjectURL = realCreate;
            URL.revokeObjectURL = realRevoke;
        }
    });

    it('draws three pictures in the first block and renders nothing for a missing file', () => {
        const { container } = render(<FilePreviewView />);

        // 3 pictures + the one that is still to fail + 1 beside the form = 5 images.
        expect(container.querySelectorAll('img')).toHaveLength(5);
        expect(container.textContent).toContain('← no file');
    });

    it('moves a picture that fails to load into the pending frame', () => {
        const { container } = render(<FilePreviewView />);

        const broken = container.querySelector('img[src="/no-such-thumbnail.jpg"]')!;
        fireEvent.error(broken);
        expect(container.querySelector('img[src="/no-such-thumbnail.jpg"]')).toBeNull();
        expect(container.textContent).toContain('Waiting for the file…');
    });

    it('draws its field with the ported form field and input, and the field is editable', () => {
        const { container } = render(<FilePreviewView />);

        const input = container.querySelector<HTMLInputElement>('input[data-slot="input"]')!;
        expect(input.value).toBe('Frame number, stamped on the head tube');
        expect(container.querySelector('label')!.htmlFor).toBe(input.id);
        fireEvent.change(input, { target: { value: 'Serial' } });
        expect(input.value).toBe('Serial');
    });
});
