import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { endFilesDrag, filesEvent, holdFilesOver } from '../../../playground/src/lib/dropAreaDrive';
import { DropAreaView } from './DropAreaView';

// Unmount first: the page's own unmount starts an `endFilesDrag` nobody awaits, and the awaited
// one after it outlasts that call, so it never dispatches on a document that is already gone.
afterEach(async () => {
    cleanup();
    await act(async () => {
        await endFilesDrag();
    });
});

describe('the drop area page', () => {
    it('a folder row of the table inside the area claims the files and the area names it', () => {
        render(<DropAreaView />);
        const folder = document.querySelector(
            '[data-testid="drop-area-table"] tr[data-row-key="invoices"]',
        )!;
        act(() => {
            filesEvent(folder, 'dragenter');
            filesEvent(folder, 'dragover');
        });
        expect(folder.hasAttribute('data-drop-target')).toBe(true);
        const area = document.querySelector('[data-testid="drop-area-table"]')!;
        expect(area.querySelector('[data-slot="drop-area-message"]')!.textContent).toContain(
            'Invoices',
        );
        act(() => {
            filesEvent(folder, 'dragleave');
            document.dispatchEvent(new Event('dragend'));
        });
    });

    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<DropAreaView />);
        expect(container.querySelector('h1')!.textContent).toBe('Drop area');
        for (const title of [
            "Over the job's documents",
            'A page-high region beside a navigation column',
            'Around a table whose folders take files',
            'Disabled with a reason',
        ])
            expect(container.textContent).toContain(title);
    });

    it("names the caller's buttons with the contract's words", () => {
        const { container } = render(<DropAreaView />);
        const names = [...container.querySelectorAll('button')].map((button) => button.textContent);
        expect(names).toContain('Upload files');
        expect(names).toContain('Upload a folder');
    });

    it('says why with the switch on, while files are over the area', async () => {
        const { container } = render(<DropAreaView />);
        act(() => container.querySelector<HTMLElement>('#drop-area-closed-switch')!.click());
        await act(async () => {
            await holdFilesOver('drop-area-job');
        });
        const panel = container.querySelector(
            '[data-testid="drop-area-job"] [data-slot="drop-area-message"]',
        )!;
        expect(panel.textContent).toContain("You can't upload to Job #1042");
        expect(panel.textContent).toContain('Job #1042 is closed.');
    });
});
