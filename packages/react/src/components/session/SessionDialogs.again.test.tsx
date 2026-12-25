import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { installDomShims } from '../../test/dom';
import { createSessionMonitor, useSessionMonitor } from '../../sessionMonitor';
import { SessionDialogs } from './SessionDialogs';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

type Props = ComponentProps<typeof SessionDialogs>;

/** The engine mounts on a layout effect and moves the focus on an effect and a timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

async function show(props: Partial<Props> = {}) {
    const all = { phase: 'warning', remainingMs: 90_000, reason: null, ...props } as Props;
    const view = render(<SessionDialogs {...all} />);
    await settle();
    return {
        ...view,
        update: async (next: Partial<Props>) => {
            view.rerender(<SessionDialogs {...all} {...next} />);
            await settle();
        },
    };
}

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
/** The open dialog's panel, with the ids the engine generates taken out. */
const panelHtml = (id: string) =>
    byId(id)!.outerHTML.replace(
        / (id|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g,
        ' $1=""',
    );

const signInBody = (
    <form id="sign-in" data-testid="sign-in-form" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="password">Password</label>
        <input id="password" type="password" data-testid="password" />
    </form>
);

describe('SessionDialogs, sign in again in place', () => {
    it("keeps today's dialogs without the new props", async () => {
        await show({ phase: 'warning' });
        expect(panelHtml('session-warning')).toMatchInlineSnapshot(
            `"<div role="alertdialog" id="" data-state="open" data-testid="session-warning" class="fixed z-50 max-h-[90vh] w-[95vw] bg-popover text-popover-foreground ring-foreground/10 rounded-2xl shadow-xl ring-1 focus:outline-none left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-w-md grid gap-4 p-6 grid-rows-[auto_minmax(0,1fr)_auto]" tabindex="-1" style="pointer-events: auto;" aria-labelledby="" aria-describedby=""><div class="flex items-start justify-between gap-4"><h2 id="" class="text-primary text-lg font-bold tracking-tight">Signing out soon</h2></div><p id="" class="sr-only">Your session is about to end because of inactivity. Unsaved changes will be lost.</p><div class="-m-1 min-h-0 overflow-y-auto p-1"><div class="flex items-start gap-3"><span data-testid="session-warning-tile" class="bg-warning/10 text-warning-on-wash flex size-11 shrink-0 items-center justify-center rounded-xl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-5"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg></span><div class="flex min-w-0 flex-1 flex-col gap-2.5"><p class="text-muted-foreground text-sm">Your session is about to end because of inactivity. Unsaved changes will be lost.</p><p data-testid="session-countdown" class="text-foreground text-2xl font-semibold tabular-nums">1:30</p><div class="bg-warning/10 h-1.5 overflow-hidden rounded-full" aria-hidden="true"><div data-testid="session-countdown-bar" class="bg-warning h-full rounded-full" style="width: 75%;"></div></div></div></div></div><div data-testid="dialog-footer" class="border-border flex flex-wrap items-center justify-end gap-2 border-t pt-4"><button type="button" data-testid="session-logout" data-slot="button" data-variant="outline" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2">Sign out now</button><button type="button" data-testid="session-stay" data-slot="button" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 bg-primary text-primary-foreground [a]:hover:bg-primary/80 h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2">Stay signed in</button></div></div>"`,
        );
        cleanup();
        await show({ phase: 'ended', reason: 'expired' });
        expect(panelHtml('session-ended')).toMatchInlineSnapshot(
            `"<div role="alertdialog" id="" data-state="open" data-testid="session-ended" class="fixed z-50 max-h-[90vh] w-[95vw] bg-popover text-popover-foreground ring-foreground/10 rounded-2xl shadow-xl ring-1 focus:outline-none left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-w-md grid gap-4 p-6 grid-rows-[auto_minmax(0,1fr)_auto]" tabindex="-1" style="pointer-events: auto;" aria-labelledby="" aria-describedby=""><div class="flex items-start justify-between gap-4"><h2 id="" class="text-primary text-lg font-bold tracking-tight">Signed out</h2></div><p id="" class="sr-only">Your session has expired. Sign in again to continue.</p><div class="-m-1 min-h-0 overflow-y-auto p-1"><div class="flex items-start gap-3"><span data-testid="session-ended-tile" class="bg-primary/10 text-primary-on-wash flex size-11 shrink-0 items-center justify-center rounded-xl"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-5"><circle cx="12" cy="12" r="10"></circle><path d="M12 8v4"></path><path d="M12 16h.01"></path></svg></span><p data-testid="session-ended-reason" class="text-muted-foreground text-sm">Your session has expired. Sign in again to continue.</p></div></div><div data-testid="dialog-footer" class="border-border flex flex-wrap items-center justify-end gap-2 border-t pt-4"><button type="button" data-testid="session-sign-in" data-slot="button" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 bg-primary text-primary-foreground [a]:hover:bg-primary/80 h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2">Sign in again</button></div></div>"`,
        );
    });

    it('draws the body under the reason and focuses its first field', async () => {
        await show({ phase: 'ended', reason: 'idle', children: signInBody });
        const form = byId('sign-in-form')!;
        expect(byId('session-ended-reason')!.parentElement!.contains(form)).toBe(true);
        expect(document.activeElement).toBe(byId('password'));
    });

    it("submits the body's form from the primary", async () => {
        const onSignIn = vi.fn();
        await show({
            phase: 'ended',
            reason: 'idle',
            signInForm: 'sign-in',
            onSignIn,
            children: signInBody,
        });
        const primary = byId('session-sign-in')!;
        expect(primary.getAttribute('type')).toBe('submit');
        expect(primary.getAttribute('form')).toBe('sign-in');
        fireEvent.click(primary);
        expect(onSignIn).not.toHaveBeenCalled();
    });

    it('draws a sign-out beside it and none with hideLogout', async () => {
        const onLogout = vi.fn();
        await show({ phase: 'ended', reason: 'idle', onLogout, children: signInBody });
        const out = byId('session-ended-logout')!;
        expect(out.textContent!.trim()).toBe('Sign out');
        fireEvent.click(out);
        expect(onLogout).toHaveBeenCalledOnce();
        cleanup();
        await show({ phase: 'ended', reason: 'idle', hideLogout: true, children: signInBody });
        expect(byId('session-ended-logout')).toBeNull();
        cleanup();
        await show({ phase: 'warning', hideLogout: true });
        expect(byId('session-logout')).toBeNull();
        expect(byId('session-stay')).not.toBeNull();
    });

    it('holds the success state while signed in again and focuses Close', async () => {
        const onAcknowledge = vi.fn();
        await show({ phase: 'active', reason: null, signedInAgain: true, onAcknowledge });
        const dialog = byId('session-ended')!;
        expect(dialog.textContent).toContain('You are signed in again');
        expect(dialog.textContent).toContain('Everything on the page is as you left it.');
        expect(byId('session-ended-tile')!.className).toContain('bg-success/10');
        const close = byId('session-acknowledge')!;
        expect(close.textContent!.trim()).toBe('Close');
        expect(document.activeElement).toBe(close);
        fireEvent.click(close);
        expect(onAcknowledge).toHaveBeenCalledOnce();
        expect(byId('session-sign-in')).toBeNull();
    });

    it('swaps the countdown for the checking line and moves focus to the panel', async () => {
        const { update } = await show({ phase: 'warning' });
        expect(document.activeElement).toBe(byId('session-stay'));
        await update({ checking: true });
        expect(byId('session-countdown')).toBeNull();
        const line = byId('session-checking')!;
        expect(line.textContent).toContain('Checking whether you are still signed in');
        expect((byId('session-stay') as HTMLButtonElement).disabled).toBe(true);
        expect((byId('session-logout') as HTMLButtonElement).disabled).toBe(true);
        const panel = byId('session-warning')!;
        expect(document.activeElement).toBe(panel);
        expect(panel.getAttribute('tabindex')).toBe('-1');
        await update({ checking: false });
        expect(document.activeElement).toBe(byId('session-stay'));
    });
});

describe('SessionDialogs, the fix wave', () => {
    it('moves focus into a warning that opens already checking', async () => {
        const field = document.createElement('input');
        document.body.append(field);
        const { update } = await show({ phase: 'active' });
        field.focus();
        await update({ phase: 'warning', remainingMs: 0, checking: true });
        expect(document.activeElement).toBe(byId('session-warning'));
    });

    it('draws the signing-in state with busy on the ended dialog', async () => {
        const onLogout = vi.fn();
        const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
        const body = (
            <form id="sign-in" onSubmit={onSubmit}>
                <label htmlFor="password">Password</label>
                <input id="password" type="password" data-testid="password" />
            </form>
        );
        const { update } = await show({
            phase: 'ended',
            reason: 'idle',
            signInForm: 'sign-in',
            busy: true,
            onLogout,
            children: body,
        });
        const primary = byId('session-sign-in')!;
        expect(primary.getAttribute('aria-busy')).toBe('true');
        expect(primary.getAttribute('aria-disabled')).toBe('true');
        expect((primary as HTMLButtonElement).disabled).toBe(false);
        primary.focus();
        expect(document.activeElement).toBe(primary);
        fireEvent.click(primary);
        expect(onSubmit).not.toHaveBeenCalled();
        const out = byId('session-ended-logout')!;
        expect(out.getAttribute('aria-disabled')).toBe('true');
        expect(out.className).toContain('opacity-50');
        fireEvent.click(out);
        expect(onLogout).not.toHaveBeenCalled();
        fireEvent.keyDown(byId('session-ended')!, { key: 'Escape' });
        fireEvent.pointerDown(document.body);
        await settle();
        expect(byId('session-ended')).not.toBeNull();
        await update({ busy: false });
        expect(byId('session-ended-logout')!.hasAttribute('aria-disabled')).toBe(false);
        expect(byId('session-sign-in')!.hasAttribute('aria-busy')).toBe(false);
    });

    it('says once that it is checking, through the description', async () => {
        await show({ phase: 'warning', remainingMs: 0, checking: true });
        expect(byId('session-checking')!.getAttribute('role')).toBeNull();
        expect(document.querySelectorAll('[role="status"]')).toHaveLength(1);
        expect(document.querySelector('[role="status"]')!.textContent).toBe('');
    });

    it('announces a failed check and gives the buttons back', async () => {
        const { update } = await show({ phase: 'warning', remainingMs: 0, checking: false });
        expect(document.querySelector('[role="status"]')).toBeNull();
        await update({ checking: true });
        const region = document.querySelector('[role="status"]')!;
        expect(region.textContent).toBe('');
        await update({ checking: false });
        expect(document.querySelector('[role="status"]')).toBe(region);
        expect(region.textContent).toContain('The session could not be checked');
        expect((byId('session-stay') as HTMLButtonElement).disabled).toBe(false);
        expect((byId('session-logout') as HTMLButtonElement).disabled).toBe(false);
        expect(byId('session-check-failed')!.textContent).toContain('could not be checked');
        await update({ checking: true });
        expect(region.textContent).toBe('');
    });

    it('announces the success state through a region that was there before it', async () => {
        const all = { remainingMs: 90_000, children: signInBody };
        const view = render(<SessionDialogs phase="ended" reason="idle" {...all} />);
        await settle();
        const region = byId('session-ended')!.querySelector('[role="status"]')!;
        expect(region.textContent).toBe('');
        view.rerender(<SessionDialogs phase="active" reason={null} signedInAgain {...all} />);
        // The words wait a task, so a reader hears a region change rather than a new region.
        expect(byId('session-ended')!.querySelector('[role="status"]')).toBe(region);
        expect(region.textContent).toBe('');
        await settle();
        expect(byId('session-ended')!.querySelector('[role="status"]')).toBe(region);
        expect(region.textContent).toContain('You are signed in again');
    });
});

describe('SessionDialogs with the session monitor', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('stays checking while an expired answer signs out, and says no failure', async () => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
        vi.setSystemTime(new Date('2026-11-02T08:00:00Z'));
        let answer!: (verdict: 'alive' | 'expired') => void;
        let loggedOut!: () => void;
        const data = new Map<string, string>();
        const monitor = createSessionMonitor({
            storageKey: 'brix.test.session',
            signInAgain: () => {},
            target: new EventTarget(),
            storage: {
                getItem: (key) => data.get(key) ?? null,
                setItem: (key, value) => void data.set(key, value),
            },
            confirmExpiry: () => new Promise((resolve) => (answer = resolve)),
            logout: () => new Promise<void>((resolve) => (loggedOut = resolve)),
        });
        function Host() {
            const state = useSessionMonitor(monitor);
            return (
                <SessionDialogs
                    phase={state.phase}
                    remainingMs={state.remainingMs}
                    reason={state.reason}
                    checking={state.confirming}
                    signedInAgain={state.signedInAgain}
                />
            );
        }
        render(<Host />);
        act(() => monitor.start(10));
        act(() => vi.advanceTimersByTime(9 * 60_000));
        await settle();
        expect(byId('session-checking')).not.toBeNull();
        act(() => answer('expired'));
        await settle();
        expect(monitor.phase).toBe('warning');
        expect(byId('session-checking')).not.toBeNull();
        expect(byId('session-check-failed')).toBeNull();
        for (const region of document.querySelectorAll('[role="status"]')) {
            expect(region.textContent).toBe('');
        }
        act(() => loggedOut());
        await settle();
        expect(monitor.phase).toBe('ended');
        expect(byId('session-check-failed')).toBeNull();
        act(() => monitor.stop());
    });
});
describe('SessionDialogs, the success state worded by the caller', () => {
    const words = {
        endedAgainTitle: 'Back at the bench',
        endedAgainText: 'Your bench notes are kept. If a save failed, save again.',
    };

    it('draws and says the caller words in place of the catalogue ones', async () => {
        const all = { remainingMs: 90_000, children: signInBody };
        const view = render(<SessionDialogs phase="ended" reason="idle" {...words} {...all} />);
        await settle();
        const region = byId('session-ended')!.querySelector('[role="status"]')!;
        view.rerender(
            <SessionDialogs phase="active" reason={null} signedInAgain {...words} {...all} />,
        );
        await settle();
        const dialog = byId('session-ended')!;
        expect(dialog.querySelector('h2')!.textContent).toBe(words.endedAgainTitle);
        expect(byId('session-ended-reason')!.textContent!.trim()).toBe(words.endedAgainText);
        expect(dialog.textContent).not.toContain('You are signed in again');
        expect(dialog.textContent).not.toContain('Everything on the page is as you left it.');
        expect(region.textContent).toBe(`${words.endedAgainTitle}. ${words.endedAgainText}`);
    });

    it('keeps the catalogue words for a blank string and for the reason state', async () => {
        const view = await show({
            phase: 'active',
            signedInAgain: true,
            endedAgainTitle: ' ',
            endedAgainText: '',
        });
        const dialog = byId('session-ended')!;
        expect(dialog.querySelector('h2')!.textContent).toBe('You are signed in again');
        expect(byId('session-ended-reason')!.textContent!.trim()).toBe(
            'Everything on the page is as you left it.',
        );
        view.unmount();
        await show({ phase: 'ended', reason: 'idle', ...words });
        expect(byId('session-ended')!.textContent).not.toContain(words.endedAgainText);
        expect(byId('session-ended')!.querySelector('h2')!.textContent).toBe('Signed out');
    });

    it('overrides one word alone', async () => {
        await show({ phase: 'active', signedInAgain: true, endedAgainText: words.endedAgainText });
        const dialog = byId('session-ended')!;
        expect(dialog.querySelector('h2')!.textContent).toBe('You are signed in again');
        expect(byId('session-ended-reason')!.textContent!.trim()).toBe(words.endedAgainText);
    });
});
