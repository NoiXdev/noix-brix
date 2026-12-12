import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states beside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around them.
const declared: { current: OpenState[] } = { current: [] };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.current = props.openStates ?? [];
            return real.FamilyPage(props);
        },
    };
});

import { FileUploadView } from './FileUploadView';

afterEach(cleanup);

/**
 * Runs a state the way the instrument does, outside any `act`: the state dispatches an event and
 * then polls the page, so React has to be free to render between the two, which an `act` around
 * the whole call would defer until it returned.
 */
async function drive(run: () => void | Promise<void>): Promise<void> {
    const flags = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const before = flags.IS_REACT_ACT_ENVIRONMENT;
    flags.IS_REACT_ACT_ENVIRONMENT = false;
    try {
        await run();
    } finally {
        flags.IS_REACT_ACT_ENVIRONMENT = before;
    }
}

const byTestId = (container: HTMLElement, id: string): HTMLElement | null =>
    container.querySelector<HTMLElement>(`[data-testid="${id}"]`);

const zoneIn = (container: HTMLElement, id: string): HTMLElement =>
    byTestId(container, id)!.matches('[role="button"]')
        ? byTestId(container, id)!
        : byTestId(container, id)!.querySelector<HTMLElement>('[role="button"]')!;

function bigFile(name: string, bytes: number): File {
    const file = new File(['x'], name, { type: 'application/pdf' });
    Object.defineProperty(file, 'size', { value: bytes });
    return file;
}

describe('the file upload page', () => {
    it('takes its facts from its family', () => {
        const { container } = render(<FileUploadView />);

        // Fails if: the page names a family with no generated facts, which makes `FamilyPage` throw.
        expect(container.querySelector('h1')!.textContent).toBe('File upload');
    });

    it('renders its blocks in the Vue page order', () => {
        const { container } = render(<FileUploadView />);
        const text = container.textContent ?? '';
        const titles = [
            'The default dropzone, and one with its own words',
            'Several files at once',
            'Over the limit, and dragged over',
            'Disabled and loading',
            'Uploading',
            'A dropzone among its neighbours',
            'Usage',
        ];
        const at = titles.map((title) => text.indexOf(title));
        expect(at.every((index) => index >= 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
    });

    it('reports the last file handed on', () => {
        const { container } = render(<FileUploadView />);
        expect(container.textContent).toContain('Last file handed on: nothing yet');

        const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
        Object.defineProperty(input, 'files', {
            value: [new File(['abc'], 'chain.pdf')],
            configurable: true,
        });
        fireEvent.change(input);

        expect(container.textContent).toContain('Last file handed on: chain.pdf (3 bytes)');
    });

    it('draws disabled and loading dropzones that take no part', () => {
        const { container } = render(<FileUploadView />);
        const inactive = Array.from(
            container.querySelectorAll<HTMLElement>('[role="button"][aria-disabled="true"]'),
        );
        expect(inactive).toHaveLength(2);
    });

    it('holds the invoice scan busy for two seconds after a pick, then names the file', () => {
        vi.useFakeTimers();
        try {
            const { container } = render(<FileUploadView />);
            const zone = container.querySelector<HTMLElement>(
                '[data-testid="file-upload-uploading"]',
            )!;
            const input = zone.querySelector<HTMLInputElement>('input[type="file"]')!;
            fireEvent.change(input, { target: { files: [new File(['abc'], 'invoice-114.pdf')] } });
            expect(zone.getAttribute('aria-busy')).toBe('true');
            expect(zone.textContent).toContain('Uploading…');
            act(() => vi.advanceTimersByTime(2000));
            expect(zone.hasAttribute('aria-busy')).toBe(false);
            expect(container.textContent).toContain('Uploaded: invoice-114.pdf');
        } finally {
            vi.useRealTimers();
        }
    });

    it('hands the dropzone its id and its description through the field', () => {
        const { container } = render(<FileUploadView />);
        const zone = container.querySelector<HTMLElement>('form [role="button"]')!;
        expect(zone.id).not.toBe('');
        expect(zone.getAttribute('aria-describedby')).not.toBeNull();
        expect(
            container.ownerDocument.getElementById(zone.getAttribute('aria-describedby')!)!
                .textContent,
        ).toContain('Attached to the job when you save.');
        const [label] = zone.getAttribute('aria-labelledby')!.split(' ');
        expect(container.ownerDocument.getElementById(label!)!.textContent).toContain(
            'Service sheet',
        );
    });

    it('tracks the form buttons', () => {
        const { container } = render(<FileUploadView />);
        const press = (label: string) =>
            fireEvent.click(
                Array.from(container.querySelectorAll('button')).find(
                    (b) => b.textContent === label,
                )!,
            );
        expect(container.textContent).toContain('Last action: none yet');
        press('Cancel');
        expect(container.textContent).toContain('Last action: Cancelled');
        fireEvent.submit(container.querySelector('form')!);
        expect(container.textContent).toContain('Last action: Saved');
    });

    it('declares the two open states the Vue page declares, in its order', () => {
        render(<FileUploadView />);
        expect(declared.current.map((state) => state.name)).toEqual([
            'a file over the limit dropped',
            'a file dragged over the dropzone',
        ]);
        expect(declared.current[1]!.addsNoElement).toBe(true);
    });

    it('raises the refusal on the over-limit dropzone and takes it away again', async () => {
        const { container } = render(<FileUploadView />);
        const [refusal] = declared.current;

        await drive(() => refusal!.open());
        const message = byTestId(container, 'file-upload-too-large')!;
        expect(message).not.toBeNull();
        // It is the over-limit demo's own: nothing else on the page refused.
        expect(zoneIn(container, 'file-upload-limit').getAttribute('aria-invalid')).toBe('true');
        expect(zoneIn(container, 'file-upload-limit').parentElement!.contains(message)).toBe(true);

        await drive(() => refusal!.close());
        expect(byTestId(container, 'file-upload-too-large')).toBeNull();
    });

    it('lights the drag accent on the second dropzone and puts it out again', async () => {
        const { container } = render(<FileUploadView />);
        const drag = declared.current[1]!;
        const zone = zoneIn(container, 'file-upload-drag');
        expect(zone.classList.contains('border-primary')).toBe(false);

        await drive(() => drag!.open());
        expect(zone.classList.contains('border-primary')).toBe(true);

        await drive(() => drag!.close());
        expect(zone.classList.contains('border-primary')).toBe(false);
    });

    it('lets a state throw, naming what it looked for, when the surface is not there', async () => {
        render(<FileUploadView />);
        // Not an own-page case: a drop on a dropzone that has no refusal under it must not pass.
        const stray = document.createElement('div');
        stray.setAttribute('data-testid', 'file-upload-limit');
        // The page is unmounted so its own dropzone cannot answer.
        cleanup();
        document.body.append(stray);
        await expect(declared.current[0]!.open()).rejects.toThrow(/file-upload-too-large/);
        stray.remove();
    });

    it('keeps the over-limit demo to 1 KB, so a file of two is refused by the page itself', () => {
        const { container } = render(<FileUploadView />);
        const zone = zoneIn(container, 'file-upload-limit');
        fireEvent.drop(zone, { dataTransfer: { files: [bigFile('x.pdf', 2048)] } });
        expect(byTestId(container, 'file-upload-too-large')!.textContent).toContain('x.pdf');
    });

    it('shows the stored photo, drops it on Remove and moves focus to the dropzone', () => {
        const { container, getAllByRole } = render(<FileUploadView />);
        const zone = container.querySelector<HTMLElement>('[data-testid="file-upload-stored"]')!;
        expect(zone.textContent).toContain('Replace the photo');
        fireEvent.click(getAllByRole('button', { name: 'Remove rear-hub-crack.jpg' })[0]!);
        expect(document.activeElement).toBe(zone);
        expect(zone.textContent).toContain('Choose a file or drag it here');
        expect(getAllByRole('button', { name: 'Remove rear-hub-crack.jpg' })).toHaveLength(1);
    });
});
