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
        expect(text).toContain("Beside a form's own buttons");
        expect(text).toContain('Nothing confirmed yet.');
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
        expect((at('confirm-dialog-confirm') as HTMLButtonElement).disabled).toBe(true);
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
        expect(states.map((s) => s.name)).toEqual(['the destructive confirmation open']);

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

    it('names the test id it looked for when the panel is not there', async () => {
        render(<ConfirmDialogView />);
        const state = (declared.current ?? [])[0]!;
        // Closing without opening: the cancel look-up has nothing to find.
        await expect(state.close()).rejects.toThrow('confirm-dialog-measured');
    });
});
