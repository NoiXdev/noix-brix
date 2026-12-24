import { StrictMode, useEffect } from 'react';
import type { ComponentProps } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import type { DialogProps } from '../dialog/Dialog';
import {
    SESSION_WARNING_MS,
    createSessionMonitor,
    useSessionMonitor,
    type SessionEndReason,
    type SessionMonitor,
    type SessionPhase,
} from '../../sessionMonitor';
import { IdleTimer } from './IdleTimer';
import { SessionDialogs } from './SessionDialogs';

// The real `Dialog`, with every request it makes to close recorded: both dialogs are
// controlled by the phase and handed no `onOpenChange`, so a dismissal the engine performed
// would leave nothing on screen to see. This is the Vue suite's "update:open was never emitted".
const asked = vi.hoisted(() => ({ calls: [] as boolean[] }));
vi.mock('../dialog', async (importOriginal) => {
    const real = await importOriginal<typeof import('../dialog')>();
    return {
        ...real,
        Dialog: (props: DialogProps) => (
            <real.Dialog
                {...props}
                onOpenChange={(open: boolean) => {
                    asked.calls.push(open);
                    props.onOpenChange?.(open);
                }}
            />
        ),
    };
});

installDomShims();

interface Props {
    phase: SessionPhase;
    remainingMs: number;
    reason: SessionEndReason | null;
    busy?: boolean;
    warningMs?: number;
    endedText?: string;
    error?: string;
    onStay?: () => void;
    onLogout?: () => void;
    onSignIn?: () => void;
}

/** The engine mounts on a layout effect and moves the focus on an effect and a timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

/** The engine portals the content to the body, so assertions read the document. */
async function show(props: Partial<Props> = {}) {
    const all: Props = { phase: 'warning', remainingMs: 90_000, reason: null, ...props };
    const result = render(<SessionDialogs {...all} />);
    await settle();

    return {
        ...result,
        update: async (next: Partial<Props>) => {
            Object.assign(all, next);
            result.rerender(<SessionDialogs {...all} />);
            await settle();
        },
    };
}

const warning = () => document.querySelector('[data-testid="session-warning"]');
const ended = () => document.querySelector('[data-testid="session-ended"]');
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement;

afterEach(() => {
    asked.calls.length = 0;
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

describe('SessionDialogs', () => {
    it('opens the warning on phase=warning and nothing else', async () => {
        await show({ phase: 'warning' });

        expect(warning()).not.toBeNull();
        expect(ended()).toBeNull();
        expect(document.body.textContent).toContain('Signing out soon');
    });

    it('hands the attributes to the ended dialog and none to the warning', async () => {
        const onClick = vi.fn();
        const rest = { id: 'sign-in-again', lang: 'en', onClick };
        const base = { remainingMs: 90_000, reason: null } as const;
        const result = render(<SessionDialogs {...base} phase="warning" {...rest} />);
        await settle();
        expect(warning()!.id).not.toBe('sign-in-again');
        expect(warning()!.hasAttribute('lang')).toBe(false);
        result.rerender(<SessionDialogs {...base} phase="ended" reason="idle" {...rest} />);
        await settle();
        expect(ended()!.id).toBe('sign-in-again');
        expect(ended()!.getAttribute('lang')).toBe('en');
        // Its role and its name are the component's own.
        expect(ended()!.getAttribute('role')).toBe('alertdialog');
        expect(ended()!.textContent).toContain('Signed out');
        act(() => (ended() as HTMLElement).click());
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(document.querySelectorAll('#sign-in-again')).toHaveLength(1);
    });

    it('takes an id, and no role or title, which the ended dialog writes', () => {
        const written: Partial<ComponentProps<typeof SessionDialogs>>[] = [
            { id: 'sign-in-again' },
            // @ts-expect-error — the ended dialog is an `alertdialog`, written after the attributes
            { role: 'dialog' },
            // @ts-expect-error — the ended dialog's `title` is its own prop, its heading
            { title: 'Signed out' },
        ];
        expect(written).toHaveLength(3);
    });

    it('opens the ended dialog on phase=ended', async () => {
        await show({ phase: 'ended', reason: 'idle' });

        expect(ended()).not.toBeNull();
        expect(warning()).toBeNull();
        expect(document.body.textContent).toContain('Signed out');
    });

    it.each(['stopped', 'active'] as const)(
        'draws neither while the phase is %s',
        async (phase) => {
            await show({ phase });

            expect(warning()).toBeNull();
            expect(ended()).toBeNull();
        },
    );

    it('follows the phase prop in both directions, with no state of its own', async () => {
        const { update } = await show({ phase: 'active' });
        expect(warning()).toBeNull();

        await update({ phase: 'warning' });
        expect(warning()).not.toBeNull();

        await update({ phase: 'active' });
        expect(warning()).toBeNull();
    });

    it.each(['warning', 'ended'] as const)('refuses to close on Escape: %s', async (phase) => {
        const onStay = vi.fn();
        const onLogout = vi.fn();
        const onSignIn = vi.fn();
        await show({ phase, reason: 'idle', onStay, onLogout, onSignIn });

        fireEvent.keyDown(document, { key: 'Escape' });
        await settle();

        expect(warning() ?? ended()).not.toBeNull();
        expect([onStay, onLogout, onSignIn].every((fn) => fn.mock.calls.length === 0)).toBe(true);
        // The dialog must not even be asked to close: the prop being controlled would hide it.
        expect(asked.calls).toEqual([]);
    });

    it.each(['warning', 'ended'] as const)(
        'refuses to close on a press outside: %s',
        async (phase) => {
            const onStay = vi.fn();
            const onLogout = vi.fn();
            const onSignIn = vi.fn();
            await show({ phase, reason: 'idle', onStay, onLogout, onSignIn });

            fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' });
            fireEvent.click(document.body, { button: 0 });
            await settle();

            expect(warning() ?? ended()).not.toBeNull();
            expect([onStay, onLogout, onSignIn].every((fn) => fn.mock.calls.length === 0)).toBe(
                true,
            );
            expect(asked.calls).toEqual([]);
        },
    );

    it('is an alert dialog without a close cross', async () => {
        await show({ phase: 'warning' });

        expect(warning()?.getAttribute('role')).toBe('alertdialog');
        expect(document.querySelector('[data-testid="dialog-close"]')).toBeNull();
    });

    it('opens the focus on staying signed in, not on the first button', async () => {
        await show({ phase: 'warning' });

        const buttons = [...document.querySelectorAll('[data-testid="dialog-footer"] button')];
        expect(buttons).toHaveLength(2);
        expect(buttons[0]).toBe(byId('session-logout'));
        expect(document.activeElement).toBe(byId('session-stay'));
        expect(document.activeElement).not.toBe(buttons[0]);
    });

    it.each([
        ['idle', 'Your session ended because of inactivity.'],
        ['expired', 'Your session has expired.'],
        ['elsewhere', 'You were signed out in another window.'],
    ] as const)('tells the reader why the session ended: %s', async (reason, text) => {
        await show({ phase: 'ended', reason });

        expect(byId('session-ended-reason').textContent).toContain(text);
    });

    it('does not crash on an ended phase with no reason, and falls back to inactivity', async () => {
        await show({ phase: 'ended', reason: null });

        expect(byId('session-ended-reason').textContent).toContain('because of inactivity');
    });

    it('calls onStay, onLogout and onSignIn rather than acting itself', async () => {
        const onStay = vi.fn();
        const onLogout = vi.fn();
        const onSignIn = vi.fn();
        const warn = await show({ phase: 'warning', onStay, onLogout, onSignIn });
        fireEvent.click(byId('session-stay'));
        fireEvent.click(byId('session-logout'));
        await settle();
        expect(onStay.mock.calls).toEqual([[]]);
        expect(onLogout.mock.calls).toEqual([[]]);
        expect(onSignIn).not.toHaveBeenCalled();
        // Nothing closed itself: the phase is the application's.
        expect(warning()).not.toBeNull();
        warn.unmount();
        document.body.innerHTML = '';

        const stay = vi.fn();
        const signIn = vi.fn();
        await show({ phase: 'ended', reason: 'expired', onStay: stay, onSignIn: signIn });
        fireEvent.click(byId('session-sign-in'));
        await settle();
        expect(signIn.mock.calls).toEqual([[]]);
        expect(stay).not.toHaveBeenCalled();
    });

    it('focuses the sign-in button of the ended dialog', async () => {
        await show({ phase: 'ended', reason: 'idle' });

        expect(document.activeElement).toBe(byId('session-sign-in'));
    });

    it('locks the action buttons while a stay request is in flight, without closing', async () => {
        await show({ phase: 'warning', busy: true });

        // The primary is busy rather than disabled (`Button`'s `loading`): it keeps its focus.
        expect(byId('session-stay').getAttribute('aria-busy')).toBe('true');
        expect(byId('session-stay').getAttribute('aria-disabled')).toBe('true');
        expect((byId('session-logout') as HTMLButtonElement).disabled).toBe(true);
        expect(warning()).not.toBeNull();
    });

    it('leaves the buttons live when nothing is in flight', async () => {
        await show({ phase: 'warning' });

        expect((byId('session-stay') as HTMLButtonElement).disabled).toBe(false);
        expect((byId('session-logout') as HTMLButtonElement).disabled).toBe(false);
    });

    it('shows the countdown and a bar that follows it', async () => {
        const { update } = await show({ phase: 'warning', remainingMs: 90_000 });
        expect(byId('session-countdown').textContent).toBe('1:30');
        expect(byId('session-countdown-bar').style.width).toBe('75%');

        await update({ remainingMs: 30_000 });
        expect(byId('session-countdown').textContent).toBe('0:30');
        expect(byId('session-countdown-bar').style.width).toBe('25%');
    });

    it('clamps the bar to the track at both ends', async () => {
        const full = await show({ remainingMs: SESSION_WARNING_MS * 3 });
        expect(byId('session-countdown-bar').style.width).toBe('100%');
        full.unmount();
        document.body.innerHTML = '';

        await show({ remainingMs: -5_000 });
        expect(byId('session-countdown-bar').style.width).toBe('0%');
        expect(byId('session-countdown').textContent).toBe('0:00');
    });

    /** Exact tokens: `/10` and `/40` are different classes. */
    it('names a role for every colour it draws', async () => {
        const warn = await show({ phase: 'warning' });
        const warnTile = byId('session-warning-tile').getAttribute('class')!.split(/\s+/);
        expect(warnTile).toEqual(
            expect.arrayContaining(['bg-warning/10', 'text-warning-on-wash', 'size-11']),
        );
        warn.unmount();
        document.body.innerHTML = '';

        await show({ phase: 'ended', reason: 'idle' });
        const endTile = byId('session-ended-tile').getAttribute('class')!.split(/\s+/);
        expect(endTile).toEqual(
            expect.arrayContaining(['bg-primary/10', 'text-primary-on-wash', 'size-11']),
        );
    });

    // The Vue component renders two roots, so a fallthrough attribute lands on neither (Vue drops
    // it with a warning); this one takes no attributes beyond its props. What a consumer can still
    // pass is `undefined` for an optional prop, and that erases nothing.
    it('erases nothing when an optional prop arrives as undefined', async () => {
        await show({ phase: 'warning', busy: undefined, onStay: undefined });

        expect(warning()?.getAttribute('role')).toBe('alertdialog');
        expect((byId('session-stay') as HTMLButtonElement).disabled).toBe(false);
        expect(() => fireEvent.click(byId('session-stay'))).not.toThrow();
    });

    it('draws an error line in the warning as an alert, without changing the rest', async () => {
        const wrapper = await show({ phase: 'warning' });
        expect(byId('session-error')).toBeNull();
        const description = document.querySelector('[role="alertdialog"] p.sr-only')!.textContent;
        await wrapper.update({ error: 'Signing out failed. Try again.' });
        const line = byId('session-error');
        expect(line.getAttribute('role')).toBe('alert');
        expect(line.className).toContain('text-destructive');
        expect(line.textContent?.trim()).toBe('Signing out failed. Try again.');
        expect(warning()!.contains(line)).toBe(true);
        expect(document.querySelector('[role="alertdialog"] p.sr-only')!.textContent).toBe(
            description,
        );
        expect(byId('session-logout').hasAttribute('disabled')).toBe(false);
        await wrapper.update({ error: '  ' });
        expect(byId('session-error')).toBeNull();
        wrapper.unmount();
    });

    it('draws no error line in the ended dialog', async () => {
        const wrapper = await show({ phase: 'ended', reason: 'idle', error: 'Not drawn.' });
        expect(byId('session-error')).toBeNull();
        wrapper.unmount();
    });
});

// REVIEW FOCUS 2, where an application meets it: the monitor read through `useSessionMonitor`,
// started and stopped by an effect, under StrictMode's double mount. A session ended in another
// tab and a deadline already past when the tab wakes reach the dialogs with the reason and the
// phase the Vue monitor gives; once the application unmounts nothing listens, no timer runs and
// nothing renders again.
describe('SessionDialogs, driven by a monitor', () => {
    const KEY = 'brix.test.session';

    function setup() {
        const target = new EventTarget();
        // Every listener the monitor holds on its target, by type: added minus removed.
        const live = new Map<string, number>();
        const add = target.addEventListener.bind(target);
        const remove = target.removeEventListener.bind(target);
        target.addEventListener = (type, listener, options) => {
            live.set(type, (live.get(type) ?? 0) + 1);
            add(type, listener, options);
        };
        target.removeEventListener = (type, listener, options) => {
            live.set(type, (live.get(type) ?? 0) - 1);
            remove(type, listener, options);
        };
        const listening = () => Object.fromEntries([...live].filter(([, n]) => n !== 0));
        const data = new Map<string, string>();
        const logout = vi.fn(async () => {});
        const keepAlive = vi.fn(async () => 120 as const);
        const monitor = createSessionMonitor({
            storageKey: KEY,
            keepAlive,
            logout,
            signInAgain: vi.fn(),
            storage: {
                getItem: (key) => data.get(key) ?? null,
                setItem: (key, value) => void data.set(key, value),
            },
            target,
        });
        let renders = 0;

        function App({ session }: { session: SessionMonitor }) {
            renders += 1;
            const { phase, reason, remainingMs } = useSessionMonitor(session);
            useEffect(() => {
                session.start(10);
                return () => session.stop();
            }, [session]);
            return (
                <>
                    <IdleTimer remainingMs={remainingMs} />
                    <SessionDialogs phase={phase} reason={reason} remainingMs={remainingMs} />
                </>
            );
        }

        const result = render(
            <StrictMode>
                <App session={monitor} />
            </StrictMode>,
        );

        return {
            ...result,
            monitor,
            target,
            logout,
            keepAlive,
            listening,
            renders: () => renders,
        };
    }

    async function tick(ms: number): Promise<void> {
        await act(async () => {
            vi.advanceTimersByTime(ms);
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
    }

    it('starts once under the double mount: one interval, one set of listeners', async () => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
        const { target, keepAlive, listening } = setup();

        expect(vi.getTimerCount()).toBe(1);
        expect(listening()).toEqual({
            pointerdown: 1,
            keydown: 1,
            wheel: 1,
            touchstart: 1,
            mousemove: 1,
            storage: 1,
        });
        await tick(60_000);
        target.dispatchEvent(new Event('keydown'));
        expect(keepAlive).toHaveBeenCalledTimes(1);
    });

    it('ends with elsewhere when another tab announces the end', async () => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
        const { monitor, target, logout } = setup();

        act(() => {
            target.dispatchEvent(
                new StorageEvent('storage', {
                    key: `${KEY}.ended`,
                    oldValue: null,
                    newValue: JSON.stringify({ reason: 'logout', at: Date.now() }),
                }),
            );
        });
        await settle();

        expect([monitor.phase, monitor.reason]).toEqual(['ended', 'elsewhere']);
        expect(byId('session-ended-reason').textContent).toContain(
            'You were signed out in another window.',
        );
        expect(logout).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('ends with idle when the deadline is already past as the tab wakes', async () => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
        const { monitor, logout } = setup();

        vi.setSystemTime(Date.now() + 60 * 60_000);
        await tick(1_000);
        await settle();

        expect(logout).toHaveBeenCalledTimes(1);
        expect([monitor.phase, monitor.reason, monitor.remainingMs]).toEqual(['ended', 'idle', 0]);
        expect(byId('session-ended-reason').textContent).toContain('because of inactivity');
        expect(byId('idle-timer-value').textContent).toBe('0');
    });

    it('stops listening and stops its timer on unmount, and never renders again', async () => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
        const errors = vi.spyOn(console, 'error');
        const { monitor, target, keepAlive, logout, unmount, renders, listening } = setup();
        await tick(2_000);

        unmount();
        const after = renders();

        expect(monitor.phase).toBe('stopped');
        expect(vi.getTimerCount()).toBe(0);
        expect(listening()).toEqual({});
        await tick(60 * 60_000);
        target.dispatchEvent(new Event('keydown'));
        target.dispatchEvent(
            new StorageEvent('storage', { key: `${KEY}.ended`, oldValue: null, newValue: '{}' }),
        );
        await settle();

        expect(renders()).toBe(after);
        expect(monitor.phase).toBe('stopped');
        expect(keepAlive).not.toHaveBeenCalled();
        expect(logout).not.toHaveBeenCalled();
        expect(errors).not.toHaveBeenCalled();
    });

    it('measures the bar against warningMs', async () => {
        await show({ phase: 'warning', remainingMs: 5_000, warningMs: 10_000 });
        expect(byId('session-countdown-bar').style.width).toBe('50%');
    });

    // Fails if: a warning window of 0, which the monitor accepts, divides 0 by 0 into a `NaN%` bar,
    // or an invalid window is not read as the monitor reads it.
    it('draws an empty bar for a zero window and the default for an invalid one', async () => {
        await show({ phase: 'warning', remainingMs: 0, warningMs: 0 });
        expect(byId('session-countdown-bar').style.width).toBe('0%');
        cleanup();
        await show({
            phase: 'warning',
            remainingMs: SESSION_WARNING_MS / 2,
            warningMs: Number.NaN,
        });
        expect(byId('session-countdown-bar').style.width).toBe('50%');
    });

    it('takes the ended sentence', async () => {
        await show({
            phase: 'ended',
            reason: 'idle',
            endedText: 'The bench was handed to the next shift.',
        });
        expect(byId('session-ended-reason').textContent?.trim()).toBe(
            'The bench was handed to the next shift.',
        );
    });
});
