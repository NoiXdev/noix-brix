import { useState } from 'react';
import { TOAST_SUCCESS_MS, toast } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
// The package barrel, not `./ToastHost`: the dialog case needs the attribute the dialog family
// exports, and every case has to mount what a consumer mounts.
import { Dialog, TOAST_HOST_ATTRIBUTE, ToastHost, UiLabelsProvider } from '../../index';
import type { ToastHostProps } from './ToastHost';

installDomShims();

const at = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const all = (id: string): HTMLElement[] => [
    ...document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`),
];
const titles = (): string[] => all('toast-title').map((el) => el.textContent ?? '');
const viewport = (): HTMLElement => at('toast-host')!;

/** Runs a store call and lets React re-render, as the Vue suite's `await nextTick()` does. */
function raise(run: () => void): void {
    act(run);
}
const advance = (ms: number) =>
    act(() => {
        vi.advanceTimersByTime(ms);
    });

/** The stacking level a class list asks for: `z-50` or `z-[55]`. */
function zOf(classes: string[]): number {
    const found = classes.map((c) => /^z-(?:\[(\d+)\]|(\d+))$/.exec(c)).find((m) => m !== null);
    return Number(found?.[1] ?? found?.[2] ?? Number.NaN);
}

/** The id of the toast showing `title`, read off the element so a test cannot guess it. */
function idOf(title: string): number {
    const item = [...document.querySelectorAll<HTMLElement>('[data-toast-id]')].find(
        (el) => el.querySelector('[data-testid="toast-title"]')?.textContent === title,
    );
    return Number(item?.getAttribute('data-toast-id'));
}

describe('ToastHost', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
        cleanup();
        toast.clear();
        vi.restoreAllMocks();
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    it('renders nothing while there are no toasts', () => {
        render(<ToastHost />);

        expect(at('toast-host')).toBeNull();
    });

    describe('position', () => {
        it('keeps its corner when nothing is passed', () => {
            render(<ToastHost />);
            raise(() => toast.success('Placed'));

            expect(viewport().className.split(/\s+/)).toEqual(
                expect.arrayContaining(['top-4', 'right-4']),
            );
        });

        it('takes a position from its consumer, the default edge gone rather than outranked', () => {
            render(<ToastHost className="top-14" />);
            raise(() => toast.success('Placed'));

            const classes = viewport().className.split(/\s+/);
            expect(classes).toContain('top-14');
            expect(classes).not.toContain('top-4');
            // Only the position the caller named moves; the rest of the corner is the host's own.
            expect(classes).toContain('right-4');
        });

        // The trap the docblock's POSITION paragraph warns about: `top-*` and `bottom-*` are
        // different `tailwind-merge` groups. The assertion is the trap, and the cure is below it.
        it('leaves the default edge in place when only the opposite edge is given', () => {
            const trapped = render(<ToastHost className="bottom-4" />);
            raise(() => toast.success('Placed'));

            const both = viewport().className.split(/\s+/);
            expect(both).toContain('bottom-4');
            expect(both).toContain('top-4');
            trapped.unmount();

            render(<ToastHost className="top-auto bottom-4" />);
            const classes = viewport().className.split(/\s+/);
            expect(classes).toContain('bottom-4');
            expect(classes).not.toContain('top-4');
        });

        it('puts a consumer attribute on the viewport in the body, and nowhere else', () => {
            render(<ToastHost className="top-14" data-extra="yes" />);
            raise(() => toast.success('Placed'));

            const hosts = document.body.querySelectorAll(`[${TOAST_HOST_ATTRIBUTE}]`);
            expect(hosts).toHaveLength(1);
            expect(hosts[0]?.getAttribute('data-extra')).toBe('yes');
            expect(document.body.querySelectorAll('.top-14')).toHaveLength(1);
        });

        it('keeps its own marker and test id when a consumer passes those names', () => {
            // `data-toast-host` is what `Dialog` reads to tell a press on a toast from a press
            // outside itself, so a consumer's value must not displace it.
            render(<ToastHost {...{ 'data-testid': 'mine', [TOAST_HOST_ATTRIBUTE]: 'mine' }} />);
            raise(() => toast.success('Placed'));

            expect(viewport().getAttribute('data-testid')).toBe('toast-host');
            expect(viewport().getAttribute(TOAST_HOST_ATTRIBUTE)).toBe('');
        });

        it('lets an undefined-valued consumer prop erase nothing the host writes', () => {
            render(
                <ToastHost
                    className={undefined}
                    data-testid={undefined}
                    {...{ [TOAST_HOST_ATTRIBUTE]: undefined }}
                />,
            );
            raise(() => toast.success('Placed'));

            expect(viewport().getAttribute('data-testid')).toBe('toast-host');
            expect(viewport().getAttribute(TOAST_HOST_ATTRIBUTE)).toBe('');
            expect(viewport().className).toContain('top-4');
        });

        it('draws the viewport as the fixed, click-through column of the Vue host', () => {
            render(<ToastHost />);
            raise(() => toast.success('Placed'));

            expect(viewport().className.split(/\s+/)).toEqual(
                expect.arrayContaining([
                    'pointer-events-none',
                    'fixed',
                    'z-[55]',
                    'flex',
                    'w-[20.6rem]',
                    'max-w-[calc(100vw-2rem)]',
                    'flex-col',
                    'gap-2',
                ]),
            );
        });
    });

    it('shows a success as a status region and closes it after the success time', () => {
        render(<ToastHost />);
        raise(() => toast.success('Job saved'));

        const item = at('toast-success')!;
        expect(item.getAttribute('role')).toBe('status');
        expect(item.getAttribute('aria-live')).toBe('polite');
        expect(item.textContent).toContain('Job saved');

        advance(TOAST_SUCCESS_MS - 1);
        expect(at('toast-success')).not.toBeNull();

        advance(1);
        expect(at('toast-success')).toBeNull();
    });

    // A success with a link is never armed; the second toast is the control: without it an
    // `arm` that never ran at all would pass.
    it('never arms a success that carries a link, and still arms one beside it that does not', () => {
        render(<ToastHost />);
        raise(() => {
            toast.success('Job saved', { to: '/jobs/7' });
            toast.success('Note saved');
        });
        expect(titles()).toEqual(['Note saved', 'Job saved']);

        advance(TOAST_SUCCESS_MS * 10);
        expect(titles()).toEqual(['Job saved']);

        // And it is still closable by hand, which is the only way out it has.
        fireEvent.click(at('toast-close')!);
        expect(titles()).toEqual([]);
    });

    it('pauses while hovered and gets its full time back afterwards', () => {
        render(<ToastHost />);
        raise(() => toast.success('Job saved'));

        const item = at('toast-success')!;
        advance(TOAST_SUCCESS_MS - 1_000);
        fireEvent.mouseEnter(item);

        advance(TOAST_SUCCESS_MS * 3);
        expect(at('toast-success')).not.toBeNull();

        fireEvent.mouseLeave(item);
        advance(TOAST_SUCCESS_MS - 1);
        expect(at('toast-success')).not.toBeNull();

        advance(1);
        expect(at('toast-success')).toBeNull();
    });

    it('keeps a hovered toast paused when the list changes under the pointer', () => {
        render(<ToastHost />);
        raise(() => toast.success('A'));
        const hovered = at('toast-success')!;
        fireEvent.mouseEnter(hovered);

        // A newer toast arrives and a sibling goes away: neither may restart A's timer.
        raise(() => toast.error('B'));
        raise(() => toast.success('C'));
        fireEvent.click(all('toast-close')[0]!);

        advance(TOAST_SUCCESS_MS * 2);
        expect(titles()).toContain('A');

        // Leaving gives A its full time back.
        fireEvent.mouseLeave(hovered);
        advance(TOAST_SUCCESS_MS);
        expect(titles()).not.toContain('A');
    });

    describe('focus pauses the clock like the pointer', () => {
        it('keeps a success up while focus is inside it, and gives the full time back after', () => {
            render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            const close = at('toast-close')!;
            act(() => close.focus());
            expect(document.activeElement).toBe(close);

            advance(TOAST_SUCCESS_MS * 3);
            expect(titles()).toEqual(['Job saved']);

            act(() => close.blur());
            advance(TOAST_SUCCESS_MS - 1);
            expect(titles()).toEqual(['Job saved']);
            advance(1);
            expect(titles()).toEqual([]);
        });

        // As in the Vue suite there is no case for the guard on focus moving between a toast's
        // own controls: the two events land in the same task, so the clock cannot tell.

        it('stays paused when the pointer leaves a toast that still holds focus', () => {
            render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            const item = at('toast-success')!;
            fireEvent.mouseEnter(item);
            act(() => at('toast-close')!.focus());
            fireEvent.mouseLeave(item);

            advance(TOAST_SUCCESS_MS * 2);
            expect(titles()).toEqual(['Job saved']);
        });
    });

    it('keeps an error as an alert until it is closed', () => {
        render(<ToastHost />);
        raise(() => toast.error('Saving failed', 'The job is closed.'));

        const item = at('toast-error')!;
        expect(item.getAttribute('role')).toBe('alert');
        expect(item.getAttribute('aria-live')).toBe('assertive');
        expect(item.textContent).toContain('Saving failed');
        expect(item.textContent).toContain('The job is closed.');

        advance(60_000);
        expect(at('toast-error')).not.toBeNull();

        fireEvent.click(at('toast-close')!);
        expect(at('toast-error')).toBeNull();
    });

    it('words an error that has no message from the label contract', () => {
        render(<ToastHost />);
        raise(() => toast.error('Saving failed'));

        expect(at('toast-message')?.textContent).toBe('Something went wrong. Please try again.');
    });

    it('takes that fallback, the dismiss name and the link word from the application', () => {
        render(
            <UiLabelsProvider
                labels={{
                    writeError: 'Es ist ein Fehler aufgetreten.',
                    dismiss: 'Hinweis schließen',
                    toastOpen: 'Öffnen →',
                }}
            >
                <ToastHost />
            </UiLabelsProvider>,
        );
        raise(() => {
            toast.error('Saving failed');
            toast.success('Job saved', { to: '/jobs/7' });
        });

        expect(at('toast-message')?.textContent).toBe('Es ist ein Fehler aufgetreten.');
        expect(at('toast-close')?.getAttribute('aria-label')).toBe('Hinweis schließen');
        expect(at('toast-link')?.textContent).toBe('Öffnen →');
    });

    it('closes with the labelled close control', () => {
        render(<ToastHost />);
        raise(() => toast.success('Job saved'));

        const close = at('toast-close')!;
        expect(close.getAttribute('aria-label')).toBe('Dismiss notice');
        expect(close.getAttribute('type')).toBe('button');

        fireEvent.click(close);
        expect(at('toast-success')).toBeNull();
    });

    it('draws the link as an anchor and dismisses when it is followed', () => {
        render(<ToastHost />);
        raise(() => {
            toast.success('Job opened', { to: '/jobs/7', label: 'To the job →' });
            toast.success('No label', { to: '/x' });
        });

        const links = all('toast-link');
        expect(links.map((link) => link.tagName)).toEqual(['A', 'A']);
        expect(links.map((link) => link.textContent)).toEqual(['Open →', 'To the job →']);
        expect(links[1]?.getAttribute('href')).toBe('/jobs/7');

        fireEvent.click(links[1]!);
        expect(document.body.textContent).not.toContain('Job opened');
        expect(document.body.textContent).toContain('No label');
    });

    // No router here: a `to` that is not a string has no address, so the anchor gets none,
    // rather than an `href` of "[object Object]". Its label is still drawn and still dismisses.
    it('draws a link whose target is not a string with its label and no href', () => {
        render(<ToastHost />);
        raise(() => {
            toast.success('Job opened', {
                to: { name: 'job', params: { id: 7 } },
                label: 'To the job →',
            });
        });

        const link = at('toast-link')!;
        expect(link.tagName).toBe('A');
        expect(link.textContent).toBe('To the job →');
        expect(link.hasAttribute('href')).toBe(false);

        fireEvent.click(link);
        expect(document.body.textContent).not.toContain('Job opened');
    });

    it('stacks the newest on top', () => {
        render(<ToastHost />);
        raise(() => {
            toast.success('First');
            toast.error('Second');
        });

        expect(titles()).toEqual(['Second', 'First']);
    });

    describe('the auto-dismiss duration', () => {
        it('takes another duration as a prop', () => {
            render(<ToastHost duration={1_000} />);
            raise(() => toast.success('Quick'));

            advance(999);
            expect(titles()).toEqual(['Quick']);

            advance(1);
            expect(titles()).toEqual([]);
        });

        it('never dismisses a success when it is null', () => {
            render(<ToastHost duration={null} />);
            raise(() => toast.success('Stays'));

            advance(TOAST_SUCCESS_MS * 10);
            expect(titles()).toEqual(['Stays']);
            expect(vi.getTimerCount()).toBe(0);
        });

        it('takes the default when the prop is undefined', () => {
            render(<ToastHost duration={undefined} />);
            raise(() => toast.success('Default'));

            advance(TOAST_SUCCESS_MS - 1);
            expect(titles()).toEqual(['Default']);
            advance(1);
            expect(titles()).toEqual([]);
        });

        it('stops the clock of toasts already up when it becomes null, and restarts it after', () => {
            const { rerender } = render(<ToastHost />);
            raise(() => toast.success('Up'));
            advance(TOAST_SUCCESS_MS - 1);

            rerender(<ToastHost duration={null} />);
            advance(TOAST_SUCCESS_MS * 5);
            expect(titles()).toEqual(['Up']);

            rerender(<ToastHost duration={500} />);
            advance(500);
            expect(titles()).toEqual([]);
        });
    });

    // An entry can leave by three doors (its timer, its close control, a newer toast pushing it
    // past the limit) and the clock must not outlive any.
    describe('a queue whose entries outlive their own timers', () => {
        it('does not fire a timer against an entry dismissed by hand', () => {
            const dismiss = vi.spyOn(toast, 'dismiss');
            render(<ToastHost />);
            raise(() => toast.success('Job saved'));

            fireEvent.click(at('toast-close')!);
            expect(dismiss).toHaveBeenCalledTimes(1);

            advance(TOAST_SUCCESS_MS * 2);
            expect(dismiss).toHaveBeenCalledTimes(1);
            expect(vi.getTimerCount()).toBe(0);
        });

        it('arms no clock for the first toast after it was closed by hand, and the second runs its own', () => {
            const dismiss = vi.spyOn(toast, 'dismiss');
            render(<ToastHost />);
            raise(() => toast.success('First'));
            const first = idOf('First');

            // One millisecond before the first one's own clock runs out it is closed by hand,
            // and a second toast arrives before the host has seen the first go.
            advance(TOAST_SUCCESS_MS - 1);
            act(() => {
                fireEvent.click(at('toast-close')!);
                toast.success('Second');
            });
            const second = idOf('Second');
            // State, not a call: exactly one clock is running, and it is the second's.
            expect(vi.getTimerCount()).toBe(1);

            // The first one's clock would have fired here.
            advance(1);
            expect(titles()).toEqual(['Second']);
            expect(dismiss.mock.calls.map(([id]) => id)).toEqual([first]);

            advance(TOAST_SUCCESS_MS - 2);
            expect(titles()).toEqual(['Second']);

            advance(1);
            expect(titles()).toEqual([]);
            expect(dismiss.mock.calls.map(([id]) => id)).toEqual([first, second]);
        });

        it('drops the clock of an entry a newer toast pushed past the limit', () => {
            const dismiss = vi.spyOn(toast, 'dismiss');
            render(<ToastHost />);
            raise(() => toast.success('a'));
            raise(() => {
                toast.success('b');
                toast.success('c');
                toast.success('d');
            });
            expect(titles()).toEqual(['d', 'c', 'b']);

            advance(TOAST_SUCCESS_MS);

            // Three clocks fired, for the three that were there. `a` had none left to fire.
            expect(dismiss).toHaveBeenCalledTimes(3);
            expect(titles()).toEqual([]);
        });

        it('does not arm a clock for an entry that left while it was hovered', () => {
            const dismiss = vi.spyOn(toast, 'dismiss');
            render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            const item = at('toast-success')!;
            fireEvent.mouseEnter(item);

            // It is dismissed from elsewhere while the pointer is on it; the pointer then
            // leaves the element that is already gone.
            raise(() => toast.dismiss(Number(item.getAttribute('data-toast-id'))));
            dismiss.mockClear();
            fireEvent.mouseLeave(item);

            expect(vi.getTimerCount()).toBe(0);
            advance(TOAST_SUCCESS_MS * 2);
            expect(dismiss).not.toHaveBeenCalled();
        });

        it('leaves no clock behind when the host unmounts', () => {
            const { unmount } = render(<ToastHost />);
            raise(() => toast.success('a'));
            expect(vi.getTimerCount()).toBe(1);

            unmount();
            expect(vi.getTimerCount()).toBe(0);
        });

        it('keeps exactly one clock per success under a strict double mount', async () => {
            const { StrictMode } = await import('react');
            render(
                <StrictMode>
                    <ToastHost />
                </StrictMode>,
            );
            raise(() => toast.success('a'));

            expect(vi.getTimerCount()).toBe(1);
            advance(TOAST_SUCCESS_MS);
            expect(titles()).toEqual([]);
        });
    });

    describe('the icon props', () => {
        it('draws a check for a success and a bang for an error by default', () => {
            render(<ToastHost />);
            raise(() => {
                toast.success('Job saved');
                toast.error('Saving failed');
            });

            expect(document.querySelector('[data-testid="toast-success"] svg path')).not.toBeNull();
            expect(at('toast-error')?.textContent).toContain('!');
            expect(at('toast-close')?.querySelector('svg')?.getAttribute('aria-hidden')).toBe(
                'true',
            );
        });

        it('takes its own glyphs through successIcon, errorIcon and closeIcon', () => {
            render(
                <ToastHost
                    successIcon={<i data-testid="mine-ok">ok</i>}
                    errorIcon={<i data-testid="mine-bad">no</i>}
                    closeIcon={<i data-testid="mine-close">x</i>}
                />,
            );
            raise(() => {
                toast.success('Job saved');
                toast.error('Saving failed');
            });

            expect(
                document.querySelector('[data-testid="toast-success"] [data-testid="mine-ok"]'),
            ).not.toBeNull();
            expect(
                document.querySelector('[data-testid="toast-error"] [data-testid="mine-bad"]'),
            ).not.toBeNull();
            expect(all('mine-close')).toHaveLength(2);
            expect(document.querySelector('[data-testid="toast-success"] svg')).toBeNull();
            expect(at('toast-error')?.textContent).not.toContain('!');
        });

        it('falls back to the default glyph when an icon prop holds nothing', () => {
            render(<ToastHost successIcon={null} errorIcon={false} closeIcon="  " />);
            raise(() => {
                toast.success('Job saved');
                toast.error('Saving failed');
            });

            expect(document.querySelector('[data-testid="toast-success"] svg path')).not.toBeNull();
            expect(at('toast-error')?.textContent).toContain('!');
            expect(at('toast-close')?.querySelector('svg')).not.toBeNull();
        });
    });

    describe('colour', () => {
        // The whole family names roles. A fixed palette utility or a `dark:` variant here is
        // either a hue that no theme can recolour or a role restated by hand.
        it('names roles only, with no fixed palette and no dark variant', () => {
            render(<ToastHost />);
            raise(() => {
                toast.success('Job saved', { to: '/jobs/7' });
                toast.error('Saving failed');
            });

            const html = viewport().outerHTML;
            expect(html).not.toMatch(/dark:/);
            expect(html).not.toMatch(
                /\b(?:bg|text|border|ring|border-l)-(?:white|black|gray|red|emerald|teal)\b/,
            );
            expect(html).toContain('bg-popover');
            expect(html).toContain('border-l-success');
            expect(html).toContain('border-l-destructive');
            expect(html).toContain('text-success-on-wash');
            expect(html).toContain('text-destructive-on-wash');
        });

        it('draws the focus ring of the control-state recipe on both controls', () => {
            render(<ToastHost />);
            raise(() => toast.success('Job saved', { to: '/jobs/7' }));

            for (const id of ['toast-close', 'toast-link']) {
                const classes = at(id)!.className.split(/\s+/);
                for (const cls of [
                    'outline-none',
                    'focus-visible:ring-2',
                    'focus-visible:ring-ring',
                    'focus-visible:ring-offset-2',
                    'focus-visible:ring-offset-background',
                ]) {
                    expect(classes, `${id} ${cls}`).toContain(cls);
                }
            }
        });
    });

    describe('beside a Dialog', () => {
        // The timers are faked by the outer `beforeEach`; the dialog's engine moves focus on a
        // timer, so these cases advance them rather than wait on a real clock.
        const flush = () =>
            act(async () => {
                await vi.advanceTimersByTimeAsync(50);
            });

        it('stacks above the dialog panel and its scrim, which are at z-50', async () => {
            raise(() => toast.success('Job saved'));
            render(
                <>
                    <Dialog open title="Edit" />
                    <ToastHost />
                </>,
            );
            await flush();

            const panel = document.querySelector('[role="dialog"]')!;
            const toastZ = zOf(viewport().className.split(/\s+/));
            const panelZ = zOf([...panel.classList]);
            const overlayZ = zOf([...(at('dialog-overlay')?.classList ?? [])]);
            expect(panelZ).toBe(50);
            expect(overlayZ).toBe(50);
            expect(toastZ).toBe(55);
            expect(toastZ).toBeGreaterThan(panelZ);
            expect(toastZ).toBeGreaterThan(overlayZ);
        });

        it('renders into body, outside the app root, with the attribute the dialog looks for', () => {
            const root = document.createElement('div');
            document.body.appendChild(root);
            render(<ToastHost />, { container: root });
            raise(() => toast.success('Job saved'));

            const host = at('toast-host');
            expect(host?.parentElement).toBe(document.body);
            expect(host?.hasAttribute(TOAST_HOST_ATTRIBUTE)).toBe(true);
            expect(root.contains(host)).toBe(false);
        });

        it('stays out of the aria-hidden set of an open Dialog, so errors are still announced', async () => {
            const root = document.createElement('div');
            document.body.appendChild(root);
            raise(() => toast.error('Saving failed'));
            render(
                <>
                    <ToastHost />
                    <Dialog open title="Open">
                        <p>Body</p>
                    </Dialog>
                </>,
                { container: root },
            );
            await flush();
            // A toast that arrives while the dialog is open lands in the same host.
            raise(() => toast.error('Another one'));
            await flush();

            expect(viewport().closest('[aria-hidden="true"]')).toBeNull();
            expect(document.querySelectorAll('[role="alert"]')).toHaveLength(2);
        });

        // Review Focus 3. Until this case the dialog side was exercised against a hand-made
        // element; this one mounts both families and presses the toast's own close control.
        it('carries the toast-host attribute, so a press inside it leaves an open Dialog open', async () => {
            const onOpenChange = vi.fn();
            raise(() => toast.error('Saving failed'));
            render(
                <>
                    <Dialog open title="Edit the note" onOpenChange={onOpenChange}>
                        <p>Typed so far</p>
                    </Dialog>
                    <ToastHost />
                </>,
            );
            await flush();

            const close = at('toast-close')!;
            expect(close.closest(`[${TOAST_HOST_ATTRIBUTE}]`)).not.toBeNull();

            // The engine dismisses on the click that completes a press, after the pointer went
            // down; a press is driven as the two events a real one carries.
            fireEvent.pointerDown(close, { button: 0, pointerType: 'mouse' });
            await flush();
            fireEvent.click(close, { button: 0 });
            await flush();

            expect(onOpenChange).not.toHaveBeenCalled();
            expect(document.body.textContent).toContain('Typed so far');
            // The press did its own job: the toast is gone.
            expect(at('toast-error')).toBeNull();
        });

        it('leaves the dialog open on a press on a toast, and still closes it on a press outside', async () => {
            function Both() {
                const [open, setOpen] = useState(true);
                return (
                    <>
                        <Dialog open={open} title="Edit the note" onOpenChange={setOpen}>
                            <p>Typed so far</p>
                        </Dialog>
                        <ToastHost />
                        <button data-testid="outside">outside</button>
                    </>
                );
            }
            raise(() => toast.success('Job saved'));
            render(<Both />);
            await flush();

            const item = at('toast-title')!;
            fireEvent.pointerDown(item, { button: 0, pointerType: 'mouse' });
            fireEvent.click(item, { button: 0 });
            await flush();
            expect(document.querySelector('[role="dialog"]')).not.toBeNull();

            // The control: the same two events on something that is not a toast do close it.
            const outside = document.createElement('div');
            document.body.appendChild(outside);
            fireEvent.pointerDown(outside, { button: 0, pointerType: 'mouse' });
            fireEvent.click(outside, { button: 0 });
            await flush();
            expect(document.querySelector('[role="dialog"]')).toBeNull();
        });

        it('is reachable under a modal dialog: the toast takes pointer events and a click', async () => {
            const onClick = vi.fn();
            raise(() => toast.success('Job saved', { to: '/jobs/7' }));
            render(
                <>
                    <Dialog open title="Edit" />
                    <ToastHost />
                </>,
            );
            await flush();
            at('toast-link')!.addEventListener('click', (event) => {
                event.preventDefault();
                onClick();
            });

            // The viewport lets presses through; the toast itself takes them.
            expect(viewport().className.split(/\s+/)).toContain('pointer-events-none');
            expect(at('toast-success')!.className.split(/\s+/)).toContain('pointer-events-auto');
            fireEvent.click(at('toast-link')!);
            expect(onClick).toHaveBeenCalledTimes(1);
        });
    });

    it('types its props from the component', () => {
        const props: ToastHostProps = { duration: null, className: 'top-14' };
        expect(props.duration).toBeNull();
    });
});

// ADR 0024: the stack is portalled to the end of `body`, and it stops its events there.
describe('ToastHost, events from inside the stack', () => {
    afterEach(() => {
        cleanup();
        toast.clear();
        document.body.innerHTML = '';
    });

    it('reach no React ancestor outside the portal, and the toast still closes', () => {
        const onClick = vi.fn();
        const onKeyDown = vi.fn();
        raise(() => toast.error('Could not save'));
        render(
            <div onClick={onClick} onKeyDown={onKeyDown}>
                <ToastHost />
            </div>,
        );
        fireEvent.keyDown(at('toast-close')!, { key: 'Enter' });
        act(() => {
            fireEvent.click(at('toast-close')!);
        });
        expect(onClick).not.toHaveBeenCalled();
        expect(onKeyDown).not.toHaveBeenCalled();
        expect(at('toast-error')).toBeNull();
    });

    it('still reach a handler given to the host, which lands on the stack, and the link', () => {
        const onClick = vi.fn();
        raise(() => toast.success('Job saved', { to: '/jobs/7', label: 'Open job' }));
        render(<ToastHost onClick={onClick} />);
        const link = at('toast-link')!;
        link.addEventListener('click', (event) => event.preventDefault());
        act(() => {
            fireEvent.click(link);
        });
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(at('toast-success')).toBeNull();
    });
});
