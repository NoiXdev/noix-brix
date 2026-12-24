import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states inside the component, so the only way to reach them is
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

import { SessionView } from './SessionView';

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
const buttonsReading = (text: string): HTMLElement[] =>
    [...document.querySelectorAll<HTMLElement>('button')].filter(
        (b) => b.textContent?.trim() === text,
    );
const press = async (el: Element) => {
    fireEvent.click(el);
    await settle();
};

describe('the session page', () => {
    it('shows its demo blocks and the chips in both tones', () => {
        const { container } = render(<SessionView />);
        const text = container.textContent ?? '';
        expect(text).toContain('The idle chip');
        expect(text).toContain('Warning and signed out');
        expect(text).toContain('Over a form with unsaved input');
        expect(text).toContain('Nothing answered yet.');
        const tones = [...container.querySelectorAll('[data-slot="idle-timer"]')].map((el) =>
            el.getAttribute('data-tone'),
        );
        expect(tones).toContain('resting');
        expect(tones).toContain('warning');
    });

    it('moves the adjustable chips with their buttons', async () => {
        const { container } = render(<SessionView />);
        await press(buttonsReading('59 seconds')[0]!);
        const values = [...container.querySelectorAll('[data-testid="idle-timer-value"]')].map(
            (el) => el.textContent,
        );
        // Three chips follow the adjustable value: two in the variants, one in the form.
        expect(values.filter((v) => v === '59')).toHaveLength(4);
    });

    it('opens the warning, locks it for the stay round trip, then closes it', async () => {
        render(<SessionView />);
        await press(buttonsReading('Show the warning')[0]!);
        expect(at('session-warning')).not.toBeNull();
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

        fireEvent.click(at('session-stay')!);
        // The primary is busy rather than disabled (`Button`'s `loading`).
        expect(at('session-stay')!.getAttribute('aria-busy')).toBe('true');
        expect((at('session-logout') as HTMLButtonElement).disabled).toBe(true);
        expect(at('session-warning')).not.toBeNull();

        await act(async () => {
            vi.advanceTimersByTime(900);
        });
        vi.useRealTimers();
        await settle();
        expect(at('session-warning')).toBeNull();
        expect(document.body.textContent).toContain('the session was extended');
    });

    it('signs out from the warning into the ended dialog, and signs in again', async () => {
        render(<SessionView />);
        await press(buttonsReading('Show the warning')[0]!);
        await press(at('session-logout')!);
        expect(at('session-ended-reason')?.textContent).toContain('because of inactivity');

        await press(at('session-sign-in')!);
        expect(at('session-ended')).toBeNull();
        expect(document.body.textContent).toContain('the application would redirect');
    });

    it('keeps the warning open with an alert when the sign-out fails', async () => {
        // Reddened by: dropping `error` from the dialogs or the failing sign-out from the page.
        render(<SessionView />);
        await press(buttonsReading('Warning, sign-out fails')[0]!);
        expect(at('session-error')).toBeNull();
        await press(at('session-logout')!);
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 450)));
        expect(at('session-warning')).not.toBeNull();
        expect(at('session-ended')).toBeNull();
        expect(at('session-error')?.getAttribute('role')).toBe('alert');
        expect(at('session-error')?.textContent).toContain('Signing out failed');
        await press(buttonsReading('Show the warning')[0]!);
        expect(at('session-error')).toBeNull();
    });

    it.each([
        ['Ended: expired', 'Your session has expired.'],
        ['Ended: elsewhere', 'You were signed out in another window.'],
    ])('%s names its reason', async (label, text) => {
        render(<SessionView />);
        await press(buttonsReading(label)[0]!);
        expect(at('session-ended-reason')?.textContent).toContain(text);
    });

    it("takes the application's wording for an end, and warns a chip from its own time", async () => {
        // Reddened by: dropping `endedText` from the dialogs or `warnFromMs` from the chip.
        render(<SessionView />);
        expect(at('chip-warn-from')?.getAttribute('data-tone')).toBe('warning');
        await press(buttonsReading('Ended: other wording')[0]!);
        expect(at('session-ended-reason')?.textContent).toContain('handed to the next shift');
        await press(at('session-sign-in')!);
        await press(buttonsReading('Ended: expired')[0]!);
        expect(at('session-ended-reason')?.textContent).toContain('Your session has expired.');
    });

    it('declares the two dialogs as open states that open and close again', async () => {
        render(<SessionView />);
        const states = declared.current ?? [];
        expect(states.map((s) => s.name)).toEqual([
            'the warning dialog',
            'the signed-out dialog',
            'the ended dialog while signing in',
        ]);

        for (const [state, id] of [
            [states[0]!, 'session-warning'],
            [states[1]!, 'session-ended'],
            [states[2]!, 'session-ended'],
        ] as const) {
            // The state sets React state and then looks for the dialog: the update has to be
            // flushed between the two, which an `act` around the whole call would defer.
            let opened!: Promise<void> | void;
            act(() => {
                opened = state.open();
            });
            await act(async () => {
                await opened;
            });
            expect(at(id)?.getAttribute('role')).toBe('alertdialog');
            let closed!: Promise<void> | void;
            act(() => {
                closed = state.close();
            });
            await act(async () => {
                await closed;
            });
            await settle();
            expect(at(id)).toBeNull();
        }
    });

    it('clears the pending stay round trip when the page goes', async () => {
        const { unmount } = render(<SessionView />);
        await press(buttonsReading('Show the warning')[0]!);
        const set = vi.spyOn(globalThis, 'setTimeout');
        const clear = vi.spyOn(globalThis, 'clearTimeout');
        fireEvent.click(at('session-stay')!);
        const roundTrip = set.mock.results[set.mock.calls.findIndex(([, ms]) => ms === 900)];
        expect(roundTrip).toBeDefined();

        unmount();

        expect(clear).toHaveBeenCalledWith(roundTrip!.value);
    });

    it('signs Pavel in again inside the ended dialog and holds the success state', async () => {
        // Reddened by: dropping the body, `signInForm` or `signedInAgain` from the block.
        render(<SessionView />);
        await press(at('again-end')!);
        fireEvent.change(at('again-password')!, { target: { value: 'spokes' } });
        const primary = document.querySelector<HTMLButtonElement>(
            '[data-testid="session-ended"] [data-testid="session-sign-in"]',
        )!;
        expect(primary.getAttribute('form')).toBe('sign-in-again');
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        fireEvent.submit(document.querySelector('#sign-in-again')!);
        // Signing in: the dialog's own busy state, not a paragraph of the page's.
        expect(primary.getAttribute('aria-busy')).toBe('true');
        expect(at('session-ended-logout')?.getAttribute('aria-disabled')).toBe('true');
        expect(document.body.textContent).not.toContain('Signing in…');
        await act(async () => {
            vi.advanceTimersByTime(800);
        });
        vi.useRealTimers();
        await settle();
        // The success state is worded by the page, not by the catalogue.
        expect(document.body.textContent).toContain('Back at the bench');
        expect(document.body.textContent).toContain(
            'Your bench notes are kept. If a save failed, save again.',
        );
        expect(document.body.textContent).not.toContain('You are signed in again');
    });
});
