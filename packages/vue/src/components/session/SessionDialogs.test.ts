import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import {
    SESSION_WARNING_MS,
    type SessionEndReason,
    type SessionPhase,
} from '../../lib/sessionMonitor';
import { Dialog } from '../dialog';
import SessionDialogs from './SessionDialogs.vue';

interface Props {
    phase: SessionPhase;
    remainingMs: number;
    reason: SessionEndReason | null;
    busy?: boolean;
    warningMs?: number;
    endedText?: string;
    error?: string;
}

/** reka teleports the content to the body, so assertions read the document. */
async function show(props: Partial<Props> = {}) {
    const wrapper = mount(SessionDialogs, {
        props: { phase: 'warning', remainingMs: 90_000, reason: null, ...props },
        attachTo: document.body,
    });
    await flushPromises();

    return wrapper;
}

const warning = () => document.querySelector('[data-testid="session-warning"]');
const ended = () => document.querySelector('[data-testid="session-ended"]');
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement;

function pressEscape(): void {
    document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
}

describe('SessionDialogs', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('opens the warning on phase=warning and nothing else', async () => {
        const wrapper = await show({ phase: 'warning' });

        expect(warning()).not.toBeNull();
        expect(ended()).toBeNull();
        expect(document.body.textContent).toContain('Signing out soon');
        wrapper.unmount();
    });

    it('hands the attributes to the ended dialog and none to the warning', async () => {
        const clicks: Event[] = [];
        const attrs = { id: 'sign-in-again', lang: 'en', onClick: (e: Event) => clicks.push(e) };
        const wrapper = mount(SessionDialogs, {
            props: { phase: 'warning', remainingMs: 90_000, reason: null },
            attrs: { ...attrs, role: 'dialog', title: 'Ignored' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(warning()!.id).not.toBe('sign-in-again');
        expect(warning()!.hasAttribute('lang')).toBe(false);
        await wrapper.setProps({ phase: 'ended', reason: 'idle' });
        await flushPromises();
        expect(ended()!.id).toBe('sign-in-again');
        expect(ended()!.getAttribute('lang')).toBe('en');
        // Its role and its name are the component's own.
        expect(ended()!.getAttribute('role')).toBe('alertdialog');
        expect(ended()!.textContent).toContain('Signed out');
        expect(ended()!.textContent).not.toContain('Ignored');
        (ended() as HTMLElement).click();
        expect(clicks).toHaveLength(1);
        expect(document.querySelectorAll('#sign-in-again')).toHaveLength(1);
        wrapper.unmount();
    });

    it('opens the ended dialog on phase=ended', async () => {
        const wrapper = await show({ phase: 'ended', reason: 'idle' });

        expect(ended()).not.toBeNull();
        expect(warning()).toBeNull();
        expect(document.body.textContent).toContain('Signed out');
        wrapper.unmount();
    });

    it.each(['stopped', 'active'] as const)(
        'draws neither while the phase is %s',
        async (phase) => {
            const wrapper = await show({ phase });

            expect(warning()).toBeNull();
            expect(ended()).toBeNull();
            wrapper.unmount();
        },
    );

    it('follows the phase prop in both directions, with no state of its own', async () => {
        const wrapper = await show({ phase: 'active' });
        expect(warning()).toBeNull();

        await wrapper.setProps({ phase: 'warning' });
        await flushPromises();
        expect(warning()).not.toBeNull();

        await wrapper.setProps({ phase: 'active' });
        await flushPromises();
        expect(warning()).toBeNull();
        wrapper.unmount();
    });

    it.each(['warning', 'ended'] as const)('refuses to close on Escape: %s', async (phase) => {
        const wrapper = await show({ phase, reason: 'idle' });

        pressEscape();
        await flushPromises();

        expect(warning() ?? ended()).not.toBeNull();
        expect(wrapper.emitted()).toEqual({});
        // The dialog must not even be asked to close: the prop being controlled would hide it.
        expect(wrapper.findAllComponents(Dialog).some((d) => d.emitted('update:open'))).toBe(false);
        wrapper.unmount();
    });

    it.each(['warning', 'ended'] as const)(
        'refuses to close on a press outside: %s',
        async (phase) => {
            const wrapper = await show({ phase, reason: 'idle' });

            // reka arms its outside-press listener in a timer after the content mounts (so the
            // press that opened it cannot close it); a press sent before then reaches nothing.
            await new Promise((resolve) => setTimeout(resolve, 20));
            document.body.dispatchEvent(
                new MouseEvent('pointerdown', { bubbles: true, button: 0 }),
            );
            await flushPromises();

            expect(warning() ?? ended()).not.toBeNull();
            expect(wrapper.emitted()).toEqual({});
            expect(wrapper.findAllComponents(Dialog).some((d) => d.emitted('update:open'))).toBe(
                false,
            );
            wrapper.unmount();
        },
    );

    it('is an alert dialog without a close cross', async () => {
        const wrapper = await show({ phase: 'warning' });

        expect(warning()?.getAttribute('role')).toBe('alertdialog');
        expect(document.querySelector('[data-testid="dialog-close"]')).toBeNull();
        wrapper.unmount();
    });

    it('opens the focus on staying signed in, not on the first button', async () => {
        const wrapper = await show({ phase: 'warning' });

        const buttons = [...document.querySelectorAll('[data-testid="dialog-footer"] button')];
        expect(buttons).toHaveLength(2);
        expect(buttons[0]).toBe(byId('session-logout'));
        expect(document.activeElement).toBe(byId('session-stay'));
        expect(document.activeElement).not.toBe(buttons[0]);
        wrapper.unmount();
    });

    it.each([
        ['idle', 'Your session ended because of inactivity.'],
        ['expired', 'Your session has expired.'],
        ['elsewhere', 'You were signed out in another window.'],
    ] as const)('tells the reader why the session ended: %s', async (reason, text) => {
        const wrapper = await show({ phase: 'ended', reason });

        expect(byId('session-ended-reason').textContent).toContain(text);
        wrapper.unmount();
    });

    it('does not crash on an ended phase with no reason, and falls back to inactivity', async () => {
        const wrapper = await show({ phase: 'ended', reason: null });

        expect(byId('session-ended-reason').textContent).toContain('because of inactivity');
        wrapper.unmount();
    });

    it('emits stay, logout and signIn rather than acting itself', async () => {
        const warn = await show({ phase: 'warning' });
        byId('session-stay').click();
        byId('session-logout').click();
        await flushPromises();
        expect(warn.emitted('stay')).toHaveLength(1);
        expect(warn.emitted('logout')).toHaveLength(1);
        expect(warn.emitted('signIn')).toBeUndefined();
        // Nothing closed itself: the phase is the application's.
        expect(warning()).not.toBeNull();
        warn.unmount();
        document.body.innerHTML = '';

        const done = await show({ phase: 'ended', reason: 'expired' });
        byId('session-sign-in').click();
        await flushPromises();
        expect(done.emitted('signIn')).toHaveLength(1);
        expect(done.emitted('stay')).toBeUndefined();
        done.unmount();
    });

    it('focuses the sign-in button of the ended dialog', async () => {
        const wrapper = await show({ phase: 'ended', reason: 'idle' });

        expect(document.activeElement).toBe(byId('session-sign-in'));
        wrapper.unmount();
    });

    it('locks the action buttons while a stay request is in flight, without closing', async () => {
        const wrapper = await show({ phase: 'warning', busy: true });

        // The primary is busy rather than disabled (`Button`'s `loading`): it keeps its focus.
        expect(byId('session-stay').getAttribute('aria-busy')).toBe('true');
        expect(byId('session-stay').getAttribute('aria-disabled')).toBe('true');
        expect((byId('session-logout') as HTMLButtonElement).disabled).toBe(true);
        expect(warning()).not.toBeNull();
        wrapper.unmount();
    });

    it('leaves the buttons live when nothing is in flight', async () => {
        const wrapper = await show({ phase: 'warning' });

        expect((byId('session-stay') as HTMLButtonElement).disabled).toBe(false);
        expect((byId('session-logout') as HTMLButtonElement).disabled).toBe(false);
        wrapper.unmount();
    });

    it('shows the countdown and a bar that follows it', async () => {
        const wrapper = await show({ phase: 'warning', remainingMs: 90_000 });
        expect(byId('session-countdown').textContent).toBe('1:30');
        expect(byId('session-countdown-bar').style.width).toBe('75%');

        await wrapper.setProps({ remainingMs: 30_000 });
        expect(byId('session-countdown').textContent).toBe('0:30');
        expect(byId('session-countdown-bar').style.width).toBe('25%');
        wrapper.unmount();
    });

    it('clamps the bar to the track at both ends', async () => {
        const full = await show({ remainingMs: SESSION_WARNING_MS * 3 });
        expect(byId('session-countdown-bar').style.width).toBe('100%');
        full.unmount();
        document.body.innerHTML = '';

        const empty = await show({ remainingMs: -5_000 });
        expect(byId('session-countdown-bar').style.width).toBe('0%');
        expect(byId('session-countdown').textContent).toBe('0:00');
        empty.unmount();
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

        const done = await show({ phase: 'ended', reason: 'idle' });
        const endTile = byId('session-ended-tile').getAttribute('class')!.split(/\s+/);
        expect(endTile).toEqual(
            expect.arrayContaining(['bg-primary/10', 'text-primary-on-wash', 'size-11']),
        );
        done.unmount();
    });

    it('measures the bar against warningMs', async () => {
        const wrapper = await show({ phase: 'warning', remainingMs: 5_000, warningMs: 10_000 });
        expect(byId('session-countdown-bar').style.width).toBe('50%');
        wrapper.unmount();
    });

    // Fails if: a warning window of 0, which the monitor accepts, divides 0 by 0 into a `NaN%` bar,
    // or an invalid window is not read as the monitor reads it.
    it('draws an empty bar for a zero window and the default for an invalid one', async () => {
        const zero = await show({ phase: 'warning', remainingMs: 0, warningMs: 0 });
        expect(byId('session-countdown-bar').style.width).toBe('0%');
        zero.unmount();
        const invalid = await show({
            phase: 'warning',
            remainingMs: SESSION_WARNING_MS / 2,
            warningMs: Number.NaN,
        });
        expect(byId('session-countdown-bar').style.width).toBe('50%');
        invalid.unmount();
    });

    it('takes the ended sentence', async () => {
        const wrapper = await show({
            phase: 'ended',
            reason: 'idle',
            endedText: 'The bench was handed to the next shift.',
        });
        expect(byId('session-ended-reason').textContent?.trim()).toBe(
            'The bench was handed to the next shift.',
        );
        wrapper.unmount();
    });

    it('draws an error line in the warning as an alert, without changing the rest', async () => {
        const wrapper = await show({ phase: 'warning' });
        expect(byId('session-error')).toBeNull();
        const description = document.querySelector('[role="alertdialog"] p.sr-only')!.textContent;
        await wrapper.setProps({ error: 'Signing out failed. Try again.' });
        await flushPromises();
        const line = byId('session-error');
        expect(line.getAttribute('role')).toBe('alert');
        expect(line.className).toContain('text-destructive');
        expect(line.textContent?.trim()).toBe('Signing out failed. Try again.');
        expect(warning()!.contains(line)).toBe(true);
        expect(document.querySelector('[role="alertdialog"] p.sr-only')!.textContent).toBe(
            description,
        );
        expect(byId('session-logout').hasAttribute('disabled')).toBe(false);
        await wrapper.setProps({ error: '  ' });
        await flushPromises();
        expect(byId('session-error')).toBeNull();
        wrapper.unmount();
    });

    it('draws no error line in the ended dialog', async () => {
        const wrapper = await show({ phase: 'ended', reason: 'idle', error: 'Not drawn.' });
        expect(byId('session-error')).toBeNull();
        wrapper.unmount();
    });
});

describe('SessionDialogs types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes an id, and no role or title, which the ended dialog writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof SessionDialogs>['$props']>[] = [
            { id: 'sign-in-again' },
            // @ts-expect-error — the ended dialog is an `alertdialog`, bound after the attributes
            { role: 'dialog' },
            // @ts-expect-error — the ended dialog's `title` is its own prop, its heading
            { title: 'Signed out' },
        ];
        expect(written).toHaveLength(3);
    });
});
