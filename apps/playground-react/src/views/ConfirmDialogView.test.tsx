import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states beside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around them.
const declared: { current: OpenState[] | undefined } = { current: undefined };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.current = props.openStates;
            return real.FamilyPage(props);
        },
    };
});

import { ConfirmDialogView } from './ConfirmDialogView';

installDomShims();
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const at = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const buttonReading = (text: string): HTMLElement =>
    [...document.querySelectorAll<HTMLElement>('button')].find(
        (b) => b.textContent?.trim() === text,
    )!;
const press = async (el: Element) => {
    fireEvent.click(el);
    await settle();
};

describe('the confirm dialog page', () => {
    it('shows its three demo blocks and the facts-backed sections', () => {
        const { container } = render(<ConfirmDialogView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Destructive and neutral');
        expect(text).toContain('Running, and refused');
        expect(text).toContain('While the consequences load');
        expect(text).toContain('A note beside the warning');
        expect(text).toContain("Beside a form's own buttons");
        expect(text).toContain('Nothing confirmed yet.');
    });

    it('holds the confirmation until the page knows what goes with the job', async () => {
        render(<ConfirmDialogView />);
        await press(buttonReading('Delete a job with orders'));
        expect(at('confirm-dialog-confirm')!.getAttribute('aria-disabled')).toBe('true');
        expect(document.querySelector('[data-slot="confirm-dialog-pending"]')).not.toBeNull();
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 2100)));
        expect(at('confirm-dialog-confirm')!.hasAttribute('aria-disabled')).toBe(false);
        expect(at('confirm-dialog-warning')!.textContent).toContain('Two parts orders');
    });

    it('draws a note as one paragraph, and a list as one per string, after the description', async () => {
        render(<ConfirmDialogView />);
        await press(buttonReading('End the session'));
        const note = document.querySelector('[data-slot="confirm-dialog-note"]')!;
        expect(note.querySelectorAll('p')).toHaveLength(1);
        expect(note.textContent).toContain('change your password');
        await press(at('confirm-dialog-confirm')!);
        expect(document.querySelector('[data-slot="confirm-dialog-note"]')).toBeNull();

        await press(buttonReading('Require a second factor'));
        const list = document.querySelector('[data-slot="confirm-dialog-note"]')!;
        expect([...list.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
            'The setting itself is saved.',
            'If you have no second factor yet, set one up before you sign out.',
        ]);
    });

    it('shows the note in the measured open state, after the warning', async () => {
        render(<ConfirmDialogView />);
        await act(async () => {
            await (declared.current ?? [])[0]!.open();
        });
        const warning = at('confirm-dialog-warning')!;
        const note = document.querySelector('[data-slot="confirm-dialog-note"]')!;
        expect(warning.compareDocumentPosition(note)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('confirms a deletion by closing it and saying so', async () => {
        render(<ConfirmDialogView />);
        await press(buttonReading('Delete the job'));
        expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();

        await press(at('confirm-dialog-confirm')!);

        expect(document.querySelector('[role="alertdialog"]')).toBeNull();
        expect(document.body.textContent).toContain('The job was deleted.');
    });

    it('locks the running dialog for the round trip, then closes it', async () => {
        render(<ConfirmDialogView />);
        await press(buttonReading('While it runs'));
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

        fireEvent.click(at('confirm-dialog-confirm')!);
        expect(at('confirm-dialog-confirm')?.getAttribute('aria-busy')).toBe('true');
        expect((at('confirm-dialog-cancel') as HTMLButtonElement).disabled).toBe(true);

        await act(async () => {
            vi.advanceTimersByTime(1200);
        });
        vi.useRealTimers();
        await settle();
        expect(document.querySelector('[role="alertdialog"]')).toBeNull();
        expect(document.body.textContent).toContain('The job was deleted.');
    });

    it('declares one open state that shows the refusal and closes again', async () => {
        render(<ConfirmDialogView />);
        const states = declared.current ?? [];
        expect(states.map((s) => s.name)).toEqual([
            'the destructive confirmation open',
            'the dialog while its consequences load',
            'the busy dialog at 12 of 38',
        ]);

        await act(async () => {
            await states[0]!.open();
        });
        expect(at('confirm-dialog-measured')?.getAttribute('role')).toBe('alertdialog');
        expect(at('confirm-dialog-error')?.textContent).toContain('parts on order');

        await act(async () => {
            await states[0]!.close();
        });
        expect(at('confirm-dialog-measured')).toBeNull();
    });

    it('runs a batch of 38 with its count under the line, then closes the dialog', async () => {
        render(<ConfirmDialogView />);
        await press(buttonReading('Archive 38 jobs'));
        expect(at('confirm-progress-label')).toBeNull();
        vi.useFakeTimers({
            toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
        });

        fireEvent.click(at('confirm-dialog-confirm')!);
        await act(async () => {
            vi.advanceTimersByTime(80 * 12);
        });
        expect(at('confirm-progress-label')?.textContent).toBe('12 of 38');
        expect(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe(
            '32',
        );
        expect(at('confirm-dialog-confirm')?.getAttribute('aria-busy')).toBe('true');

        await act(async () => {
            vi.advanceTimersByTime(80 * 26 + 400);
        });
        vi.useRealTimers();
        await settle();
        expect(at('confirm-dialog-batch')).toBeNull();
        expect(document.body.textContent).toContain('38 collected jobs were archived.');
    });

    it('draws an open-ended line while the shelf is counted, then closes', async () => {
        render(<ConfirmDialogView />);
        await press(buttonReading('Count the shelf'));
        vi.useFakeTimers({
            toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
        });

        fireEvent.click(at('confirm-dialog-confirm')!);
        const bar = document.querySelector('[role="progressbar"]');
        expect(bar).not.toBeNull();
        expect(bar?.hasAttribute('aria-valuenow')).toBe(false);
        expect(at('confirm-progress-label')?.textContent).toBe('Waiting for the server');

        await act(async () => {
            vi.advanceTimersByTime(2500);
        });
        vi.useRealTimers();
        await settle();
        expect(document.querySelector('[role="progressbar"]')).toBeNull();
        expect(document.body.textContent).toContain('The shelf count matches the books.');
    });

    it('opens a dialog whose description names the device in bold', async () => {
        render(<ConfirmDialogView />);
        await press(buttonReading('Sign out the tablet'));
        const strong = document.querySelector('p.text-muted-foreground > strong');
        expect(strong?.textContent).toBe('Front desk tablet');
    });

    it('lets the shelf count be abandoned while it runs', async () => {
        render(<ConfirmDialogView />);
        await press(buttonReading('Count the shelf'));
        await press(at('confirm-dialog-confirm')!);
        expect(document.querySelector('[role="progressbar"]')).not.toBeNull();
        await press(at('confirm-dialog-cancel')!);

        expect(document.body.textContent).toContain('The shelf count was abandoned.');
    });

    it('holds the lookup for the walk and lets it go', async () => {
        render(<ConfirmDialogView />);
        const state = (declared.current ?? [])[1]!;
        await act(async () => {
            await state.open();
        });
        expect(document.querySelector('[data-slot="confirm-dialog-pending"]')).not.toBeNull();
        await act(async () => {
            await state.close();
        });
        expect(at('confirm-dialog-checking')).toBeNull();
    });

    it('holds the batch dialog busy at 12 of 38 for the walk and lets it go', async () => {
        render(<ConfirmDialogView />);
        const state = (declared.current ?? [])[2]!;
        await act(async () => {
            await state.open();
        });
        expect(at('confirm-progress-label')?.textContent).toBe('12 of 38');
        await act(async () => {
            await state.close();
        });
        expect(at('confirm-dialog-batch')).toBeNull();
    });

    it('stops the batch when the page goes', async () => {
        render(<ConfirmDialogView />);
        await press(buttonReading('Archive 38 jobs'));
        vi.useFakeTimers({
            toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
        });
        fireEvent.click(at('confirm-dialog-confirm')!);
        const stopped = vi.spyOn(globalThis, 'clearInterval');

        cleanup();
        expect(stopped).toHaveBeenCalled();
    });

    it('names the test id it looked for when the panel is not there', async () => {
        render(<ConfirmDialogView />);
        const state = (declared.current ?? [])[0]!;
        // Closing without opening: the cancel look-up has nothing to find.
        await expect(state.close()).rejects.toThrow('confirm-dialog-measured');
    });
});
