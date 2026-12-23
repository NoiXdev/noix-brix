import { createReachability } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useEffect, useState } from 'react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stateToneClasses } from '../badge';
import { Button } from '../button';
import { PortalTargetProvider } from '../../portalTarget';
import { BlockingScreen } from './BlockingScreen';

const ROOT = '[data-slot="blocking-screen"]';
const ANNOUNCE = '[data-slot="blocking-screen-announce"]';
/** One path each glyph draws and the others do not. */
const WIFI_OFF = 'M8.5 16.429';
const INFO = 'M12 16v-4';

type Props = ComponentProps<typeof BlockingScreen>;
const at = (selector: string) => document.querySelector<HTMLElement>(selector);
const classes = (selector: string) => [...at(selector)!.classList];

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

describe('BlockingScreen, the page form', () => {
    const page = (props: Partial<Props> = {}) =>
        render(<BlockingScreen title="Back shortly" {...props} />);

    it('renders a main with an h1', () => {
        page({
            message: 'The booking system is being serviced.',
            status: 'Expected back at 14:00',
        });
        const root = at(ROOT)!;
        expect(root.tagName).toBe('MAIN');
        expect(root.dataset.mode).toBe('page');
        expect(root.hasAttribute('role')).toBe(false);
        expect(classes(ROOT)).toEqual(
            'bg-background grid min-h-svh place-items-center content-center p-6 text-center'.split(
                ' ',
            ),
        );
        expect(classes('[data-slot="blocking-screen-content"]')).toEqual(
            // No gap: the page form's joints are its parts' own margins, as the page draws them.
            'grid justify-items-center'.split(' '),
        );
        const title = at('[data-slot="blocking-screen-title"]')!;
        expect(title.tagName).toBe('H1');
        expect(title.textContent).toBe('Back shortly');
        expect([...title.classList]).toEqual('text-foreground text-[22px] font-bold'.split(' '));
        // The 44ch measure is the message's, at its own 14px.
        expect(classes('[data-slot="blocking-screen-message"]')).toEqual(
            'text-muted-foreground mt-1.5 max-w-[44ch] text-sm'.split(' '),
        );
        const status = at('[data-slot="blocking-screen-status"]')!;
        expect(status.textContent).toBe('Expected back at 14:00');
        expect([...status.classList]).toEqual(
            'text-muted-foreground mt-3.5 text-[12.5px] tabular-nums'.split(' '),
        );
        expect(status.hasAttribute('role')).toBe(false);
        expect(status.hasAttribute('aria-live')).toBe(false);
    });

    it('takes another element and another heading level', () => {
        page({ as: 'div', titleAs: 'h2' });
        expect(at(ROOT)!.tagName).toBe('DIV');
        expect(at('[data-slot="blocking-screen-title"]')!.tagName).toBe('H2');
    });

    it('draws no message, status or action it is not given', () => {
        page();
        for (const part of ['message', 'status', 'action', 'logo']) {
            expect(at(`[data-slot="blocking-screen-${part}"]`)).toBeNull();
        }
    });

    it('draws the tile in its tone, info by default', () => {
        const tile = (tone?: Props['tone']) => {
            const view = page(tone ? { tone } : {});
            const element = at('[data-slot="blocking-screen-tile"]')!;
            const found = { classes: [...element.classList], html: element.innerHTML };
            view.unmount();
            return found;
        };
        // 8px under the tile in the page form, where nothing else spaces the parts.
        const base = 'grid size-11 place-items-center rounded-xl [&_svg]:size-5 mb-2'.split(' ');

        const info = tile();
        expect(info.classes).toEqual([...base, ...stateToneClasses.info.split(' ')]);
        expect(info.html).toContain(INFO);
        const warning = tile('warning');
        expect(warning.classes).toEqual([...base, ...stateToneClasses.warning.split(' ')]);
        expect(warning.html).toContain(WIFI_OFF);
        const neutral = tile('neutral');
        // The quiet state's glyph is the page's secondary ink, a graphic on --muted, not the
        // neutral tone's text ink, which would make it the loudest of the three tiles.
        expect(neutral.classes).toEqual([...base, 'bg-muted', 'text-muted-foreground']);
        expect(neutral.html).not.toContain('animate-');
    });

    it('draws the logo instead of the tile', () => {
        page({ logo: <img src="/logo.svg" alt="Spoke & Chain" /> });
        expect(at('[data-slot="blocking-screen-tile"]')).toBeNull();
        const logo = at('[data-slot="blocking-screen-logo"]')!;
        expect([...logo.classList]).toEqual(
            'text-foreground font-heading mb-3.5 flex items-center gap-2 text-[17px] font-extrabold [&_img]:max-h-10'.split(
                ' ',
            ),
        );
        expect(logo.querySelector('img')).not.toBeNull();
        expect(logo.nextElementSibling?.getAttribute('data-slot')).toBe('blocking-screen-title');
    });

    it('keeps the action mounted while busy, for its own loading state', () => {
        const action = <button type="button">Try now</button>;
        const view = page({ action });
        const actionPart = () => at('[data-slot="blocking-screen-action"]')!;
        expect([...actionPart().classList]).toEqual('mt-3.5 flex gap-2'.split(' '));
        const button = actionPart().querySelector('button');

        view.rerender(<BlockingScreen title="Back shortly" action={action} busy />);
        // The same control, never swapped out: a focused "Try now" keeps the focus.
        expect(actionPart().querySelector('button')).toBe(button);
        expect(actionPart().querySelector('[data-slot="spinner"]')).toBeNull();
    });

    it('draws the spinner while busy without an action', () => {
        page({ busy: true });
        const spinner = at('[data-slot="blocking-screen-action"] [data-slot="spinner"]')!;
        expect([...spinner.classList]).toContain('size-7');
        expect([...spinner.classList]).toContain('text-primary');
        expect([...spinner.classList]).not.toContain('size-4');
        expect(spinner.getAttribute('aria-hidden')).toBe('true');
    });

    it('draws the small spinner before the status line when asked', () => {
        const view = page({ status: 'Trying again in 12 s', statusSpinner: true });
        const status = at('[data-slot="blocking-screen-status"]')!;
        expect([...status.classList]).toEqual(
            'text-muted-foreground mt-3.5 text-[12.5px] tabular-nums inline-flex items-center gap-2'.split(
                ' ',
            ),
        );
        const spinner = status.querySelector('[data-slot="spinner"]')!;
        expect([...spinner.classList]).toContain('size-3.5');
        expect([...spinner.classList]).toContain('text-primary');
        expect(status.textContent).toBe('Trying again in 12 s');
        expect(status.hasAttribute('role')).toBe(false);
        expect(spinner.getAttribute('aria-hidden')).toBe('true');
        view.unmount();
        page({ status: 'Expected back at 14:00' });
        expect(at('[data-slot="spinner"]')).toBeNull();
    });

    it('announces through a status that exists first', () => {
        const view = page();
        const region = () => at(ANNOUNCE)!;
        expect(region().getAttribute('role')).toBe('status');
        expect(region().getAttribute('aria-live')).toBe('polite');
        expect([...region().classList]).toEqual(['sr-only']);
        expect(region().textContent).toBe('');
        expect(at(ROOT)!.previousElementSibling).toBe(region());

        view.rerender(<BlockingScreen title="Back shortly" announce="Reconnecting…" />);
        expect(region().textContent).toBe('Reconnecting…');
    });

    it('makes the visible status the live region when asked, and draws no hidden one', () => {
        const view = page({ status: 'Trying again in 12 s', statusLive: true });
        const line = () => at('[data-slot="blocking-screen-status"]')!;
        expect(line().getAttribute('role')).toBe('status');
        expect(line().getAttribute('aria-live')).toBe('polite');
        expect(at(ANNOUNCE)).toBeNull();
        expect(at(ROOT)!.previousElementSibling).toBeNull();
        view.rerender(
            <BlockingScreen title="Back shortly" status="Trying again in 11 s" statusLive />,
        );
        expect(line().textContent).toBe('Trying again in 11 s');
        view.rerender(
            <BlockingScreen
                title="Back shortly"
                status="Trying again in 11 s"
                statusLive
                announce="Reconnecting…"
            />,
        );
        // With `announce` too, both exist.
        expect(at(ANNOUNCE)!.textContent).toBe('Reconnecting…');
        expect(line().getAttribute('role')).toBe('status');
    });

    it('still says the same words again per attempt with statusLive and announce', async () => {
        vi.useFakeTimers();
        try {
            const element = (busy: boolean) => (
                <BlockingScreen
                    title="Back shortly"
                    status="Trying again in 12 s"
                    statusLive
                    busy={busy}
                    announce="Reconnecting…"
                />
            );
            const view = render(element(false));
            expect(at(ANNOUNCE)!.textContent).toBe('Reconnecting…');
            view.rerender(element(true));
            expect(at(ANNOUNCE)!.textContent).toBe('');
            await act(() => vi.advanceTimersByTimeAsync(100));
            expect(at(ANNOUNCE)!.textContent).toBe('Reconnecting…');
            expect(at('[data-slot="blocking-screen-status"]')!.getAttribute('role')).toBe('status');
        } finally {
            vi.useRealTimers();
        }
    });

    it('keeps the default markup: a dead status line and the hidden region', () => {
        page({ status: 'Trying again in 12 s' });
        const line = at('[data-slot="blocking-screen-status"]')!;
        expect(line.hasAttribute('role')).toBe(false);
        expect(line.hasAttribute('aria-live')).toBe(false);
        expect(at(ANNOUNCE)).not.toBeNull();
    });

    it('announces once per attempt, with a caller that never clears', async () => {
        vi.useFakeTimers();
        try {
            const view = page();
            const spoken: string[] = [];
            const observer = new MutationObserver(() => {
                const text = at(ANNOUNCE)!.textContent ?? '';
                if (text !== spoken[spoken.length - 1]) spoken.push(text);
            });
            observer.observe(at(ANNOUNCE)!, {
                childList: true,
                characterData: true,
                subtree: true,
            });
            const show = async (busy: boolean) => {
                view.rerender(
                    <BlockingScreen title="Back shortly" busy={busy} announce="Reconnecting…" />,
                );
                await act(() => vi.advanceTimersByTimeAsync(1000));
            };
            for (let attempt = 0; attempt < 3; attempt++) {
                await show(true);
                await show(false);
            }
            observer.disconnect();
            expect(spoken.filter((text) => text === 'Reconnecting…')).toHaveLength(3);
            expect(at(ANNOUNCE)!.textContent).toBe('Reconnecting…');
        } finally {
            vi.useRealTimers();
        }
    });

    it('keeps a consumer class and attributes on the root', () => {
        page({ className: 'min-h-0', id: 'maintenance' });
        expect(at(ROOT)!.id).toBe('maintenance');
        expect(classes(ROOT)).toContain('min-h-0');
        expect(classes(ROOT)).not.toContain('min-h-svh');
    });

    it('takes no hold on the page', () => {
        const app = document.createElement('div');
        document.body.append(app);
        render(<BlockingScreen title="Back shortly" />, { container: app });
        expect(app.hasAttribute('inert')).toBe(false);
    });
});

describe('BlockingScreen, the overlay form', () => {
    const overlay = (props: Partial<Props> = {}, withAction = true) => {
        const app = document.createElement('div');
        app.id = 'app';
        app.innerHTML = '<button id="opener" type="button">Save job</button>';
        document.body.append(app);
        at('#opener')!.focus();
        const host = document.createElement('div');
        app.append(host);
        const element = (next: Partial<Props>) => (
            <BlockingScreen
                mode="overlay"
                title="Connection lost"
                message="The workshop server cannot be reached."
                action={withAction ? <button type="button">Try now</button> : undefined}
                {...props}
                {...next}
            />
        );
        const view = render(element({}), { container: host });
        return { ...view, update: (next: Partial<Props>) => view.rerender(element(next)) };
    };

    it('covers the page on layer 70 as an alertdialog', () => {
        overlay({ status: 'Trying again in 12 s' });
        const root = at(ROOT)!;
        expect(root.parentElement?.parentElement).toBe(document.body);
        expect(root.dataset.mode).toBe('overlay');
        expect([...root.classList]).toEqual(
            'pointer-events-auto fixed inset-0 z-70 grid place-items-center p-5'.split(' '),
        );
        expect(classes('[data-slot="blocking-screen-scrim"]')).toEqual(
            'absolute inset-0 bg-black/55 backdrop-blur-[3px]'.split(' '),
        );
        const panel = at('[data-slot="blocking-screen-content"]')!;
        expect(panel.getAttribute('role')).toBe('alertdialog');
        expect(panel.getAttribute('aria-modal')).toBe('true');
        expect(panel.getAttribute('tabindex')).toBe('-1');
        expect([...panel.classList]).toEqual(
            'bg-popover text-popover-foreground ring-foreground/10 relative grid w-[380px] max-w-full justify-items-center gap-2 rounded-2xl px-6 pt-7 pb-6 text-center shadow-xl ring-1 focus:outline-none'.split(
                ' ',
            ),
        );
        const title = at('[data-slot="blocking-screen-title"]')!;
        expect(title.tagName).toBe('H2');
        expect([...title.classList]).toEqual(['text-[17px]', 'font-bold']);
        expect(panel.getAttribute('aria-labelledby')).toBe(title.id);
        const message = at('[data-slot="blocking-screen-message"]')!;
        expect(panel.getAttribute('aria-describedby')).toBe(message.id);
        expect([...message.classList]).toEqual(
            'text-muted-foreground max-w-[36ch] text-[13.5px]'.split(' '),
        );
        expect(classes('[data-slot="blocking-screen-status"]')).toEqual(
            'text-muted-foreground text-[12.5px] tabular-nums'.split(' '),
        );
    });

    it('holds the page inert and the focus inside, and gives both back', () => {
        const view = overlay();
        expect(at('#app')!.hasAttribute('inert')).toBe(true);
        expect(at(ANNOUNCE)!.closest('[inert]')).toBeNull();
        expect(document.activeElement?.textContent).toBe('Try now');

        view.unmount();
        expect(at('#app')!.hasAttribute('inert')).toBe(false);
        expect(document.activeElement?.id).toBe('opener');
    });

    it('focuses the panel when there is no action', () => {
        overlay({}, false);
        expect(document.activeElement).toBe(at('[data-slot="blocking-screen-content"]'));
    });

    it('takes Escape from a dialog under it', () => {
        const underneath = vi.fn();
        document.addEventListener('keydown', underneath, { capture: true });
        overlay();
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        expect(underneath).not.toHaveBeenCalled();
        document.removeEventListener('keydown', underneath, { capture: true });
    });

    it('runs the action’s own handler inside the hold', () => {
        const onClick = vi.fn();
        overlay({
            action: (
                <button type="button" onClick={onClick}>
                    Try now
                </button>
            ),
        });
        act(() => (document.activeElement as HTMLElement).click());
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('can be pressed over a modal layer that took the pointer from the body', () => {
        // Radix (and reka) write this while a modal dialog, menu or select is open, and give
        // `auto` back only to their own layers.
        document.body.style.pointerEvents = 'none';
        overlay();
        expect(at(ROOT)!.classList).toContain('pointer-events-auto');
        document.body.style.pointerEvents = '';
    });

    it('moves the focus zero times over three automatic probes, in StrictMode', async () => {
        vi.useFakeTimers();
        function Wired() {
            // Held in state and driven by an effect, which StrictMode runs twice.
            const [store] = useState(() =>
                createReachability({
                    // The server takes 400 ms to fail, so each check is drawn.
                    probe: () => new Promise((resolve) => setTimeout(() => resolve(false), 400)),
                }),
            );
            const [checking, setChecking] = useState(false);
            useEffect(() => {
                const leave = store.subscribe(() => setChecking(store.status === 'checking'));
                store.start();
                store.lost();
                return () => {
                    leave();
                    store.stop();
                };
            }, [store]);
            return (
                <BlockingScreen
                    mode="overlay"
                    tone="warning"
                    title="Connection lost"
                    status="Trying again in 12 s"
                    busy={checking}
                    // Once per attempt: set as a probe starts, cleared while waiting.
                    announce={checking ? 'Reconnecting…' : ''}
                    action={<Button loading={checking}>Try now</Button>}
                />
            );
        }
        try {
            render(
                <StrictMode>
                    <Wired />
                </StrictMode>,
            );
            const button = document.activeElement;
            expect(button?.textContent).toContain('Try now');
            const moves = vi.fn();
            document.addEventListener('focusin', moves, true);
            const region = at(ANNOUNCE)!;
            const said: string[] = [];
            const watcher = new MutationObserver(() => said.push(region.textContent ?? ''));
            watcher.observe(region, { childList: true, characterData: true, subtree: true });

            for (const wait of [3000, 400, 6000, 400, 12_000, 400]) {
                await act(() => vi.advanceTimersByTimeAsync(wait));
            }
            watcher.disconnect();
            document.removeEventListener('focusin', moves, true);
            expect(moves).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(button);
            expect(said.filter((text) => text === 'Reconnecting…')).toHaveLength(3);
            expect(at('[data-slot="blocking-screen-status"]')!.closest('[aria-live]')).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });

    it('keeps the status after it lifts', () => {
        const view = overlay({ announce: 'Reconnecting…' });
        const region = at(ANNOUNCE)!;
        expect(region.closest('#app')).toBeNull();

        view.update({ open: false, announce: 'Connected' });
        expect(at(ROOT)).toBeNull();
        expect(at(ANNOUNCE)).toBe(region);
        expect(region.textContent).toBe('Connected');
        expect(at('#app')!.hasAttribute('inert')).toBe(false);
        expect(document.activeElement?.id).toBe('opener');
    });

    it('lets the status line be live in the overlay and still describes by the message', () => {
        const view = overlay({ status: 'Trying again in 12 s', statusLive: true });
        const line = at('[data-slot="blocking-screen-status"]')!;
        expect(line.getAttribute('role')).toBe('status');
        expect(line.getAttribute('aria-live')).toBe('polite');
        // The overlay always draws the region: the hold would make a later one inert.
        expect(at(ANNOUNCE)).not.toBeNull();
        const panel = at('[data-slot="blocking-screen-content"]')!;
        expect(panel.getAttribute('aria-describedby')).toBe(
            at('[data-slot="blocking-screen-message"]')!.id,
        );
        expect(panel.contains(line)).toBe(true);
        view.update({ announce: 'Reconnecting…' });
        expect(at(ANNOUNCE)!.textContent).toBe('Reconnecting…');
    });

    it('hears an announce given later in an in-place overlay with statusLive', async () => {
        const app = document.createElement('div');
        app.id = 'app';
        app.innerHTML = '<button id="opener" type="button">Save job</button>';
        document.body.append(app);
        const host = document.createElement('div');
        app.append(host);
        const element = (announce?: string) => (
            <PortalTargetProvider target={null}>
                <BlockingScreen
                    mode="overlay"
                    title="Connection lost"
                    status="Trying again in 12 s"
                    statusLive
                    announce={announce}
                />
            </PortalTargetProvider>
        );
        const view = render(element(), { container: host });
        expect(at(ROOT)!.parentElement).toBe(host);
        view.rerender(element('Reconnecting…'));
        // The hold marks later arrivals inert from a MutationObserver: let it run.
        await act(() => new Promise((r) => setTimeout(r, 0)));
        const region = at(ANNOUNCE)!;
        expect(region.textContent).toBe('Reconnecting…');
        expect(region.closest('[inert]')).toBeNull();
        expect(region.hasAttribute('hidden')).toBe(false);
    });
});
