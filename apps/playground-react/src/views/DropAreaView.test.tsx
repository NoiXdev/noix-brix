import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { endFilesDrag, holdFilesOver } from '../../../playground/src/lib/dropAreaDrive';
import { DropAreaView } from './DropAreaView';

afterEach(async () => {
    await act(async () => {
        await endFilesDrag();
    });
    cleanup();
});

describe('the drop area page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<DropAreaView />);
        expect(container.querySelector('h1')!.textContent).toBe('Drop area');
        for (const title of [
            "Over the job's documents",
            'A page-high region beside a navigation column',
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
