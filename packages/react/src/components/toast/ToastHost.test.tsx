import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { useState } from 'react';
import { TOAST_SUCCESS_MS, toast } from '@noix-dev/brix-core';
import { TOAST_WARNING_MS } from '@noix-dev/brix-core';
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

    // The clock keeps its remainder. It used to restart from the full term on leaving, which a
    // visible countdown would draw as a jump back to full; the second assertion is the one that
    // fails if the restart comes back.
    it('pauses while hovered and runs on with the time it had left', () => {
        render(<ToastHost />);
        raise(() => toast.success('Job saved'));

        const item = at('toast-success')!;
        advance(TOAST_SUCCESS_MS - 1_000);
        fireEvent.mouseEnter(item);

        advance(TOAST_SUCCESS_MS * 3);
        expect(at('toast-success')).not.toBeNull();

        fireEvent.mouseLeave(item);
        advance(999);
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

        // A was hovered before any of its time ran, so leaving gives it the whole term.
        fireEvent.mouseLeave(hovered);
        advance(TOAST_SUCCESS_MS);
        expect(titles()).not.toContain('A');
    });

    describe('focus pauses the clock like the pointer', () => {
        it('keeps a success up while focus is inside it, and runs on with what was left', () => {
            render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            advance(2_000);
            const close = at('toast-close')!;
            act(() => close.focus());
            expect(document.activeElement).toBe(close);

            advance(TOAST_SUCCESS_MS * 3);
            expect(titles()).toEqual(['Job saved']);

            act(() => close.blur());
            advance(TOAST_SUCCESS_MS - 2_000 - 1);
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

    it('draws an error given an empty message as an alert with its title alone', () => {
        render(<ToastHost />);
        raise(() => {
            toast.error('Session expired', '');
            toast.task('Working').error('Task failed', '   ');
        });

        const errors = Array.from(
            document.querySelectorAll<HTMLElement>('[data-testid="toast-error"]'),
        );
        expect(errors).toHaveLength(2);
        for (const item of errors) {
            expect(item.getAttribute('role')).toBe('alert');
            expect(item.querySelector('[data-testid="toast-title"]')).not.toBeNull();
            expect(item.querySelector('[data-testid="toast-message"]')).toBeNull();
        }
    });

    it('draws a warning given an empty message with its title alone', () => {
        render(<ToastHost />);
        raise(() => toast.warning('Careful', ''));

        expect(at('toast-warning')).not.toBeNull();
        expect(at('toast-message')).toBeNull();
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

    // A route object with no link door has no address and nothing to draw it with, so no link is
    // drawn at all (the owner's rule for every link family), rather than an anchor with no `href`
    // or an `href` of "[object Object]". The toast itself is still drawn and still closes.
    it('draws no link for a route object when no link door is given', () => {
        render(<ToastHost />);
        raise(() => {
            toast.success('Job opened', {
                to: { name: 'job', params: { id: 7 } },
                label: 'To the job →',
            });
        });

        expect(at('toast-link')).toBeNull();
        expect(document.body.textContent).toContain('Job opened');
        expect(document.body.textContent).not.toContain('To the job →');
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
                toast.success('Job saved', { to: '/jobs/7' }, { duration: 6_000 });
                toast.error('Saving failed');
                toast.task('Truing 8 wheels').progress(0.5);
            });

            const html = viewport().outerHTML;
            expect(html).toContain('border-l-primary');
            expect(html).toContain('text-primary-on-wash');
            expect(html).toContain('animate-toast-countdown');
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

    describe('the clock rule', () => {
        it('gives an error a clock when that toast names a duration', () => {
            render(<ToastHost />);
            raise(() => toast.error('Parts order failed', null, { duration: 3_000 }));
            expect(
                document.querySelector('[data-testid="toast-error"] [data-slot="toast-progress"]'),
            ).not.toBeNull();

            advance(2_999);
            expect(titles()).toEqual(['Parts order failed']);
            advance(1);
            expect(titles()).toEqual([]);
        });

        it('gives a success with a link a clock only when that toast names a duration', () => {
            render(<ToastHost />);
            raise(() => {
                toast.success('Job 4417 saved', { to: '/jobs/4417' }, { duration: 2_000 });
                toast.success('Job 4418 saved', { to: '/jobs/4418' });
            });

            advance(2_000);
            expect(titles()).toEqual(['Job 4418 saved']);
            // The one without a duration of its own has no clock and no bar.
            expect(document.querySelector('[data-slot="toast-progress"]')).toBeNull();
            advance(TOAST_SUCCESS_MS * 10);
            expect(titles()).toEqual(['Job 4418 saved']);
        });

        it('lets a toast keep its own duration when the host has none', () => {
            render(<ToastHost duration={null} />);
            raise(() => {
                toast.success('Wheel trued', null, { duration: 1_000 });
                toast.success('Chain fitted');
            });

            advance(1_000);
            expect(titles()).toEqual(['Chain fitted']);
        });

        it('lets a toast switch its clock off with a null duration', () => {
            render(<ToastHost />);
            raise(() => toast.success('Wheel trued', null, { duration: null }));

            advance(TOAST_SUCCESS_MS * 10);
            expect(titles()).toEqual(['Wheel trued']);
            expect(vi.getTimerCount()).toBe(0);
        });

        it('never gives a task a clock, and starts one when it turns into a success in place', () => {
            render(<ToastHost />);
            let task!: ReturnType<typeof toast.task>;
            raise(() => {
                task = toast.task('Truing 8 wheels');
            });
            const id = idOf('Truing 8 wheels');

            advance(TOAST_SUCCESS_MS * 10);
            expect(vi.getTimerCount()).toBe(0);
            expect(at('toast-task')).not.toBeNull();

            raise(() => task.success('Wheels trued'));
            // The same entry, now a success, with a clock of the full term.
            expect(idOf('Wheels trued')).toBe(id);
            expect(vi.getTimerCount()).toBe(1);
            advance(TOAST_SUCCESS_MS - 1);
            expect(titles()).toEqual(['Wheels trued']);
            advance(1);
            expect(titles()).toEqual([]);
        });

        it('holds the new clock of a task that turns into a success under the pointer', () => {
            render(<ToastHost />);
            let task!: ReturnType<typeof toast.task>;
            raise(() => {
                task = toast.task('Truing 8 wheels');
            });
            fireEvent.mouseEnter(at('toast-task')!);

            raise(() => task.success('Wheels trued'));
            const item = at('toast-success')!;
            expect(item.getAttribute('data-paused')).toBe('');
            advance(TOAST_SUCCESS_MS * 2);
            expect(titles()).toEqual(['Wheels trued']);

            fireEvent.mouseLeave(item);
            advance(TOAST_SUCCESS_MS);
            expect(titles()).toEqual([]);
        });
    });

    describe('the window pause', () => {
        const blurWindow = () => act(() => void window.dispatchEvent(new Event('blur')));
        const focusWindow = () => act(() => void window.dispatchEvent(new Event('focus')));
        const visibilityChange = () =>
            act(() => void document.dispatchEvent(new Event('visibilitychange')));

        it('holds a clock while the window is away and runs on with what was left', () => {
            render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            advance(2_000);

            blurWindow();
            expect(at('toast-success')!.getAttribute('data-paused')).toBe('');
            advance(TOAST_SUCCESS_MS * 5);
            expect(titles()).toEqual(['Job saved']);

            focusWindow();
            expect(at('toast-success')!.hasAttribute('data-paused')).toBe(false);
            advance(TOAST_SUCCESS_MS - 2_000 - 1);
            expect(titles()).toEqual(['Job saved']);
            advance(1);
            expect(titles()).toEqual([]);
        });

        it('holds a clock while the document is hidden', () => {
            const visibility = vi.spyOn(document, 'visibilityState', 'get');
            render(<ToastHost />);
            raise(() => toast.success('Job saved'));

            visibility.mockReturnValue('hidden');
            visibilityChange();
            advance(TOAST_SUCCESS_MS * 5);
            expect(titles()).toEqual(['Job saved']);

            visibility.mockReturnValue('visible');
            visibilityChange();
            advance(TOAST_SUCCESS_MS);
            expect(titles()).toEqual([]);
        });

        // Review Focus 2. Two causes hold one clock; taking either away alone is not enough, and
        // when the last goes the clock has the remainder it had when the first arrived.
        it('runs on only when both pointer and window are gone, with the remainder it had', () => {
            render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            const item = at('toast-success')!;
            advance(1_000);

            fireEvent.mouseEnter(item);
            advance(1_000);
            blurWindow();
            advance(1_000);

            // The pointer leaves first: the window still holds it.
            fireEvent.mouseLeave(item);
            expect(item.getAttribute('data-paused')).toBe('');
            advance(TOAST_SUCCESS_MS * 3);
            expect(titles()).toEqual(['Job saved']);

            // Back to the window with the pointer on it again: still held.
            fireEvent.mouseEnter(item);
            focusWindow();
            advance(TOAST_SUCCESS_MS * 3);
            expect(titles()).toEqual(['Job saved']);

            fireEvent.mouseLeave(item);
            advance(TOAST_SUCCESS_MS - 1_000 - 1);
            expect(titles()).toEqual(['Job saved']);
            advance(1);
            expect(titles()).toEqual([]);
        });

        it('ignores the window when pauseOnWindowBlur is false', () => {
            render(<ToastHost pauseOnWindowBlur={false} />);
            raise(() => toast.success('Job saved'));

            blurWindow();
            expect(at('toast-success')!.hasAttribute('data-paused')).toBe(false);
            advance(TOAST_SUCCESS_MS);
            expect(titles()).toEqual([]);
        });

        it('runs a clock on when pauseOnWindowBlur turns false while the window holds it', () => {
            const { rerender } = render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            advance(4_000);
            blurWindow();
            advance(TOAST_SUCCESS_MS * 3);

            rerender(<ToastHost pauseOnWindowBlur={false} />);
            advance(1_999);
            expect(titles()).toEqual(['Job saved']);
            advance(1);
            expect(titles()).toEqual([]);
        });

        // The listeners are added once, on mount, so they must read the props of the latest
        // render rather than the ones they were added under.
        it('reads the latest pauseOnWindowBlur in a listener added before it changed', () => {
            const { rerender } = render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            rerender(<ToastHost pauseOnWindowBlur={false} />);

            blurWindow();
            expect(at('toast-success')!.hasAttribute('data-paused')).toBe(false);
            advance(TOAST_SUCCESS_MS);
            expect(titles()).toEqual([]);
        });

        // The rule the docblock states: at mount only `visibilityState` is read. jsdom's
        // `document.hasFocus()` is false (as is a browser pane's, or a page opened by a script),
        // and reading it would freeze every clock until a focus event that may never come.
        it('starts present when the document has never had focus, and away when it is hidden', () => {
            vi.spyOn(document, 'hasFocus').mockReturnValue(false);
            const present = render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            expect(at('toast-success')!.hasAttribute('data-paused')).toBe(false);
            present.unmount();
            raise(() => toast.clear());

            vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
            render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            expect(at('toast-success')!.getAttribute('data-paused')).toBe('');
            advance(TOAST_SUCCESS_MS * 3);
            expect(titles()).toEqual(['Job saved']);
        });

        it('listens once per host and stops listening when it unmounts', () => {
            const windowAdd = vi.spyOn(window, 'addEventListener');
            const windowRemove = vi.spyOn(window, 'removeEventListener');
            const documentAdd = vi.spyOn(document, 'addEventListener');
            const documentRemove = vi.spyOn(document, 'removeEventListener');
            const named = (spy: typeof windowAdd, names: string[]) =>
                spy.mock.calls.filter(([type]) => names.includes(type));

            const { unmount } = render(<ToastHost />);
            expect(named(windowAdd, ['blur', 'focus'])).toHaveLength(2);
            expect(named(documentAdd, ['visibilitychange'])).toHaveLength(1);

            unmount();
            expect(named(windowRemove, ['blur', 'focus']).map(([, fn]) => fn)).toEqual(
                named(windowAdd, ['blur', 'focus']).map(([, fn]) => fn),
            );
            expect(named(documentRemove, ['visibilitychange'])).toHaveLength(1);
        });

        // StrictMode mounts, unmounts and mounts again. What is left afterwards has to be one
        // set of listeners and one clock per toast, and the clock has to be the one that ends.
        it('keeps one listener set and one clock per toast under a strict double mount', async () => {
            const { StrictMode } = await import('react');
            const windowAdd = vi.spyOn(window, 'addEventListener');
            const windowRemove = vi.spyOn(window, 'removeEventListener');
            const documentAdd = vi.spyOn(document, 'addEventListener');
            const documentRemove = vi.spyOn(document, 'removeEventListener');
            const net = (add: typeof windowAdd, remove: typeof windowAdd, type: string) =>
                add.mock.calls.filter(([name]) => name === type).length -
                remove.mock.calls.filter(([name]) => name === type).length;

            raise(() => toast.success('Before the mount'));
            render(
                <StrictMode>
                    <ToastHost />
                </StrictMode>,
            );
            raise(() => toast.success('After the mount'));

            expect(net(windowAdd, windowRemove, 'blur')).toBe(1);
            expect(net(windowAdd, windowRemove, 'focus')).toBe(1);
            expect(net(documentAdd, documentRemove, 'visibilitychange')).toBe(1);
            expect(vi.getTimerCount()).toBe(2);

            // The one listener set still reaches the clocks that survived the remount.
            blurWindow();
            expect(all('toast-success').map((el) => el.getAttribute('data-paused'))).toEqual([
                '',
                '',
            ]);
            focusWindow();
            advance(TOAST_SUCCESS_MS - 1);
            expect(titles()).toHaveLength(2);
            advance(1);
            expect(titles()).toEqual([]);
        });
    });

    describe('the countdown bar', () => {
        const bar = () =>
            document.querySelector<HTMLElement>(
                '[data-testid="toast-success"] [data-slot="toast-progress"]',
            )!;
        const fill = () => bar().querySelector<HTMLElement>('span')!;
        const classes = (el: Element) => [...el.classList];

        /** A running fill: a fresh animation of the full length, started `elapsed` ms in. */
        const runningFrom = (el: HTMLElement, total: number, elapsed: number) => {
            expect(el.style.animationDuration).toBe(`${total}ms`);
            expect(el.style.animationDelay).toBe(`${-elapsed}ms`);
            expect(el.style.animationName).toBe('');
            expect(el.style.width).toBe('');
        };
        /** A held fill: no animation, frozen at the remainder's share of the length. */
        const heldAt = (el: HTMLElement, total: number, remaining: number) => {
            expect(el.style.animationName).toBe('none');
            expect(el.style.width).toBe(`${(remaining / total) * 100}%`);
        };

        it('is one CSS animation the length of the clock, hidden from assistive technology', () => {
            render(<ToastHost duration={4_000} />);
            raise(() => toast.success('Job saved'));

            expect(bar().getAttribute('aria-hidden')).toBe('true');
            expect(bar().hasAttribute('role')).toBe(false);
            expect(classes(bar())).toContain('motion-reduce:hidden');
            expect(classes(fill())).toEqual(
                expect.arrayContaining(['bg-success', 'animate-toast-countdown']),
            );
            runningFrom(fill(), 4_000, 0);
            // No timer runs per frame: the clock's one timeout is the only one.
            expect(vi.getTimerCount()).toBe(1);
        });

        it('freezes at the remainder while held, and starts a fresh animation from there after', () => {
            render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            const first = fill();
            const item = at('toast-success')!;
            advance(1_500);

            fireEvent.mouseEnter(item);
            expect(item.getAttribute('data-paused')).toBe('');
            heldAt(fill(), TOAST_SUCCESS_MS, TOAST_SUCCESS_MS - 1_500);

            advance(60_000);
            fireEvent.mouseLeave(item);
            expect(item.hasAttribute('data-paused')).toBe(false);
            runningFrom(fill(), TOAST_SUCCESS_MS, 1_500);
            // A new element: an animation is restarted only by mounting a new one.
            expect(fill()).not.toBe(first);
        });

        // A cause that arrives on a clock already held changes nothing the bar draws, so it mounts
        // nothing new: the frozen fill stays the same element at the same width.
        it('keeps the same frozen fill when a second cause arrives on a held clock', () => {
            render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            advance(1_000);
            fireEvent.mouseEnter(at('toast-success')!);
            const frozen = fill();

            act(() => void window.dispatchEvent(new Event('blur')));
            expect(fill()).toBe(frozen);
            heldAt(fill(), TOAST_SUCCESS_MS, TOAST_SUCCESS_MS - 1_000);
        });

        // A hidden document produces no frames, so a play-state change made while hidden need
        // never reach the animation. The position is therefore derived again on the way back.
        it('starts at remainder over length when the document comes back after five minutes', () => {
            const visibility = vi.spyOn(document, 'visibilityState', 'get');
            render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            advance(2_000);

            visibility.mockReturnValue('hidden');
            act(() => void document.dispatchEvent(new Event('visibilitychange')));
            heldAt(fill(), TOAST_SUCCESS_MS, TOAST_SUCCESS_MS - 2_000);
            advance(5 * 60_000);

            visibility.mockReturnValue('visible');
            act(() => void document.dispatchEvent(new Event('visibilitychange')));
            runningFrom(fill(), TOAST_SUCCESS_MS, 2_000);
            advance(TOAST_SUCCESS_MS - 2_000);
            expect(titles()).toEqual([]);
        });

        // A host duration that changes mid-clock restarts the clock with the new length, and the
        // bar restarts with it rather than running on at the old one.
        it('restarts the bar with the clock when the host duration changes mid-clock', () => {
            const { rerender } = render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            const first = fill();
            advance(3_000);

            rerender(<ToastHost duration={10_000} />);
            expect(fill()).not.toBe(first);
            runningFrom(fill(), 10_000, 0);
            advance(9_999);
            expect(titles()).toEqual(['Job saved']);
            advance(1);
            expect(titles()).toEqual([]);
        });

        it('mounts a bar at the remainder when the mode switches from none mid-clock', () => {
            const { rerender } = render(<ToastHost progress="none" />);
            raise(() => toast.success('Job saved'));
            advance(2_000);

            rerender(<ToastHost progress="edge" />);
            runningFrom(fill(), TOAST_SUCCESS_MS, 2_000);

            // And held at that moment, frozen at the remainder.
            fireEvent.mouseEnter(at('toast-success')!);
            rerender(<ToastHost progress="inline" />);
            heldAt(fill(), TOAST_SUCCESS_MS, TOAST_SUCCESS_MS - 2_000);
        });

        it('starts a full bar when a task turns into a success in place', () => {
            render(<ToastHost />);
            let task!: ReturnType<typeof toast.task>;
            raise(() => {
                task = toast.task('Truing 8 wheels');
            });
            advance(4_000);

            raise(() => task.success('Wheels trued'));
            runningFrom(fill(), TOAST_SUCCESS_MS, 0);
        });

        it('draws the second line a settled success was given, announced with the toast', () => {
            render(<ToastHost />);
            let task!: ReturnType<typeof toast.task>;
            raise(() => {
                task = toast.task('Truing 8 wheels', '7 of 8');
            });

            raise(() => task.success('Wheels trued', null, { message: '8 of 8 done' }));
            const line = document.querySelector<HTMLElement>(
                '[data-testid="toast-success"] [data-testid="toast-message"]',
            )!;
            expect(line.textContent).toBe('8 of 8 done');
            // Only a running task silences its line; a settled toast is read whole.
            expect(line.hasAttribute('aria-live')).toBe(false);
        });

        it('takes the tone of an error that was given a duration', () => {
            render(<ToastHost />);
            raise(() => toast.error('Parts order failed', null, { duration: 3_000 }));

            const errorFill = document.querySelector<HTMLElement>(
                '[data-testid="toast-error"] [data-slot="toast-progress"] span',
            )!;
            expect(classes(errorFill)).toContain('bg-destructive');
            expect(classes(errorFill)).not.toContain('bg-success');
            runningFrom(errorFill, 3_000, 0);
        });

        it('is drawn only for a toast with a clock', () => {
            render(<ToastHost />);
            raise(() => {
                toast.error('Parts order failed');
                toast.success('Job 4417 saved', { to: '/jobs/4417' });
            });

            expect(document.querySelector('[data-slot="toast-progress"]')).toBeNull();
            expect(document.querySelector('[data-paused]')).toBeNull();
        });

        it('sits at the lower edge by default, under the message inline, and nowhere with none', () => {
            const edge = render(<ToastHost />);
            raise(() => toast.success('Job saved'));
            const item = at('toast-success')!;
            expect(item.getAttribute('data-progress')).toBe('edge');
            expect(classes(item)).toEqual(expect.arrayContaining(['relative', 'overflow-hidden']));
            expect(bar().parentElement).toBe(item);
            expect(classes(bar())).toEqual(
                expect.arrayContaining([
                    'absolute',
                    'inset-x-0',
                    'bottom-0',
                    'h-[3px]',
                    'bg-muted',
                ]),
            );
            edge.unmount();
            raise(() => toast.clear());

            const inline = render(<ToastHost progress="inline" />);
            raise(() => toast.success('Job saved'));
            expect(at('toast-success')!.getAttribute('data-progress')).toBe('inline');
            expect(classes(bar())).toEqual(
                expect.arrayContaining(['h-1', 'flex-1', 'rounded-full', 'bg-muted']),
            );
            // Its own row inside the text column, after the message, not on the toast's edge.
            const column = at('toast-title')!.parentElement;
            expect(column?.contains(bar())).toBe(true);
            inline.unmount();
            raise(() => toast.clear());

            render(<ToastHost progress="none" />);
            raise(() => toast.success('Job saved'));
            expect(at('toast-success')!.getAttribute('data-progress')).toBe('none');
            expect(document.querySelector('[data-slot="toast-progress"]')).toBeNull();
            // No bar is not no clock.
            advance(TOAST_SUCCESS_MS);
            expect(titles()).toEqual([]);
        });

        // The two utilities are the package's own, so the package declares them: a consumer's
        // theme cannot be expected to carry an animation only a component here uses.
        it('has its animation declared in the package stylesheet', () => {
            const css = readFileSync(
                resolve(dirname(fileURLToPath(import.meta.url)), '../../styles.css'),
                'utf8',
            );
            expect(css).toMatch(/--animate-toast-countdown:\s*toast-countdown\b/);
            expect(css).toMatch(/@keyframes toast-countdown\b/);
            expect(css).toMatch(/--animate-table-progress:\s*table-progress\b/);
            expect(css).toMatch(/@keyframes table-progress\b/);
        });
    });

    describe('a task', () => {
        const item = () => at('toast-task')!;
        const bar = () =>
            document.querySelector<HTMLElement>(
                '[data-testid="toast-task"] [data-slot="toast-progress"]',
            )!;
        const classes = (el: Element) => [...el.classList];

        it('is a polite status in the primary tone with a spinner badge', () => {
            render(<ToastHost />);
            raise(() => void toast.task('Syncing the parts shelf', 'Counting stock'));

            expect(item().getAttribute('role')).toBe('status');
            expect(item().getAttribute('aria-live')).toBe('polite');
            expect(classes(item())).toContain('border-l-primary');
            expect(classes(item())).not.toContain('border-l-success');
            const badge = item().querySelector('[aria-hidden="true"]')!;
            expect(classes(badge)).toEqual(
                expect.arrayContaining(['bg-primary/10', 'text-primary-on-wash']),
            );
            const spinner = badge.querySelector('svg')!;
            expect(spinner.getAttribute('aria-hidden')).toBe('true');
            // It turns, and stands still under reduced motion.
            expect(classes(spinner)).toEqual(
                expect.arrayContaining(['animate-spin', 'motion-reduce:animate-none']),
            );
        });

        // A task is announced when it appears and when it turns into its outcome, not on every
        // report: what changes during the run is kept out of the polite region's reading.
        it.each(['edge', 'inline', 'none'] as const)(
            "keeps a running task's message and percentage out of the announcement (%s)",
            (mode) => {
                render(<ToastHost progress={mode} />);
                raise(() => {
                    const task = toast.task('Importing the parts list', '8 of 120 parts');
                    task.progress(0.5);
                });

                expect(item().getAttribute('role')).toBe('status');
                expect(item().getAttribute('aria-atomic')).toBe('false');
                const message = item().querySelector('[data-testid="toast-message"]')!;
                expect(message.getAttribute('aria-live')).toBe('off');
                const percent = item().querySelector('[data-testid="toast-percent"]')!;
                expect(percent.closest('[aria-live="off"]')).not.toBeNull();
                // The bar keeps its value for a user who moves to it.
                if (mode !== 'none') {
                    expect(bar().getAttribute('aria-valuenow')).toBe('50');
                }
            },
        );

        it('leaves a success, an error and a task turned success announced whole', () => {
            render(<ToastHost />);
            raise(() => {
                toast.error('Saving failed', 'Disk full');
                const task = toast.task('Importing the parts list', '8 of 120 parts');
                task.progress(0.5);
                task.success('Parts list imported');
                toast.success('Job saved');
            });

            const toasts = [...document.querySelectorAll('[data-toast-id]')];
            expect(toasts).toHaveLength(3);
            for (const each of toasts) {
                expect(each.hasAttribute('aria-atomic')).toBe(false);
                expect(each.querySelector('[aria-live="off"]')).toBeNull();
            }
        });

        it("makes the message line's text the message, with a percentage after one space", () => {
            render(<ToastHost />);
            const lines = () => all('toast-message').map((line) => line.textContent);
            raise(() => {
                toast.task('Reading').progress(0.5);
                toast.task('Importing', '8 of 120 parts').progress(0.5);
                toast.task('Syncing', 'Counting stock');
            });
            expect(lines()).toEqual(['Counting stock', '8 of 120 parts 50%', '50%']);

            raise(() => {
                toast.clear();
                toast.error('Saving failed', 'Disk full');
                toast.error('Saving failed');
            });
            expect(lines()).toEqual(['Something went wrong. Please try again.', 'Disk full']);
        });

        it('leaves no inline style on the sweeping fill once a measured task loses its figure', () => {
            render(<ToastHost />);
            let task!: ReturnType<typeof toast.task>;
            raise(() => {
                task = toast.task('Importing the parts list');
                task.progress(0.5);
            });
            raise(() => task.progress(null));

            const fill = bar().firstElementChild!;
            expect(fill.className).toContain('animate-table-progress');
            expect(fill.hasAttribute('style')).toBe(false);
        });

        it('takes its own glyph through taskIcon', () => {
            render(<ToastHost taskIcon={<i data-testid="mine-task">~</i>} />);
            raise(() => void toast.task('Syncing the parts shelf'));

            expect(item().querySelector('[data-testid="mine-task"]')).not.toBeNull();
            expect(item().querySelector('svg.animate-spin')).toBeNull();
        });

        it('falls back to the spinner when taskIcon holds nothing', () => {
            render(<ToastHost taskIcon={null} />);
            raise(() => void toast.task('Syncing the parts shelf'));

            expect(item().querySelector('svg.animate-spin')).not.toBeNull();
        });

        it('draws an indeterminate bar as a progressbar named by the title, with no value', () => {
            render(<ToastHost />);
            raise(() => void toast.task('Syncing the parts shelf'));

            const title = item().querySelector('[data-testid="toast-title"]')!;
            expect(title.getAttribute('id')).toBeTruthy();
            expect(bar().getAttribute('role')).toBe('progressbar');
            expect(bar().getAttribute('aria-labelledby')).toBe(title.getAttribute('id'));
            expect(document.getElementById(bar().getAttribute('aria-labelledby')!)).toBe(title);
            expect(bar().getAttribute('aria-valuemin')).toBe('0');
            expect(bar().getAttribute('aria-valuemax')).toBe('100');
            expect(bar().hasAttribute('aria-valuenow')).toBe(false);
            expect(bar().hasAttribute('aria-hidden')).toBe(false);
            expect(classes(bar().querySelector('span')!)).toEqual(
                expect.arrayContaining([
                    'bg-primary',
                    'animate-table-progress',
                    'motion-reduce:animate-none',
                    // Still, in the middle of its track: a third wide, moved by its own width.
                    'w-1/3',
                    'motion-reduce:translate-x-full',
                ]),
            );
            // An indeterminate task shows no percentage anywhere.
            expect(item().textContent).not.toContain('%');
        });

        it('draws a measured bar with its value and the percentage in the message line', () => {
            render(<ToastHost />);
            raise(() => toast.task('Truing 8 wheels').progress(0.62, '5 of 8 on the stand'));

            const fill = bar().querySelector<HTMLElement>('span')!;
            expect(bar().getAttribute('aria-valuenow')).toBe('62');
            expect(fill.style.width).toBe('62%');
            expect(classes(fill)).toContain('bg-primary');
            expect(classes(fill)).not.toContain('animate-table-progress');
            expect(item().querySelector('[data-testid="toast-message"]')?.textContent).toBe(
                '5 of 8 on the stand 62%',
            );
            // The edge bar has no figure of its own beside it.
            expect(item().querySelectorAll('[data-testid="toast-percent"]')).toHaveLength(1);
        });

        it('puts the percentage at the end of the line in the inline mode', () => {
            render(<ToastHost progress="inline" />);
            raise(() => toast.task('Truing 8 wheels', '5 of 8 on the stand').progress(0.625));

            expect(item().querySelector('[data-testid="toast-message"]')?.textContent).toBe(
                '5 of 8 on the stand',
            );
            const percent = item().querySelector('[data-testid="toast-percent"]')!;
            expect(percent.textContent).toBe('63%');
            expect(percent.previousElementSibling).toBe(bar());
            expect(bar().getAttribute('aria-valuenow')).toBe('63');
        });

        it('draws no bar with none, and still says the percentage in the message line', () => {
            render(<ToastHost progress="none" />);
            raise(() => toast.task('Truing 8 wheels').progress(0.5));

            expect(item().querySelector('[data-slot="toast-progress"]')).toBeNull();
            expect(item().querySelector('[role="progressbar"]')).toBeNull();
            expect(item().querySelector('[data-testid="toast-message"]')?.textContent).toBe('50%');
        });

        it('closes with its close control and nothing else happens to the task', () => {
            render(<ToastHost />);
            let task!: ReturnType<typeof toast.task>;
            raise(() => {
                task = toast.task('Truing 8 wheels');
            });

            fireEvent.click(item().querySelector('[data-testid="toast-close"]')!);
            expect(at('toast-task')).toBeNull();
            // The outcome still arrives, as a new toast.
            raise(() => task.success('Wheels trued'));
            expect(titles()).toEqual(['Wheels trued']);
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

    // A handler given to the host lands on the viewport, runs, and takes nothing from the clock:
    // the toast's own focus handler has already held it by the time the viewport's runs.
    it('runs a consumer focus handler given to the host and still holds the clock', () => {
        const onFocus = vi.fn();
        const onBlur = vi.fn();
        render(<ToastHost onFocus={onFocus} onBlur={onBlur} />);
        raise(() => toast.success('Job saved'));
        const close = at('toast-close')!;

        act(() => close.focus());
        expect(onFocus).toHaveBeenCalledTimes(1);
        expect(at('toast-success')!.getAttribute('data-paused')).toBe('');
        advance(TOAST_SUCCESS_MS * 2);
        expect(titles()).toEqual(['Job saved']);

        act(() => close.blur());
        expect(onBlur).toHaveBeenCalledTimes(1);
        advance(TOAST_SUCCESS_MS);
        expect(titles()).toEqual([]);
    });

    it('types its props from the component', () => {
        const props: ToastHostProps = {
            duration: null,
            progress: 'inline',
            pauseOnWindowBlur: false,
            taskIcon: null,
            className: 'top-14',
        };
        expect(props.duration).toBeNull();
    });

    // The host's own props are its own: none of them reaches the viewport as an attribute, and a
    // consumer's attribute on the viewport cannot reach the state a toast carries.
    it('keeps its own props off the viewport and the state of its toasts out of reach', () => {
        render(
            <ToastHost
                progress="inline"
                pauseOnWindowBlur={false}
                taskIcon={<i>~</i>}
                {...{ 'data-progress': 'mine', 'data-paused': 'mine', role: 'region' }}
            />,
        );
        raise(() => toast.success('Job saved'));

        for (const name of ['progress', 'pauseonwindowblur', 'taskicon']) {
            expect(viewport().hasAttribute(name), name).toBe(false);
        }
        const item = at('toast-success')!;
        expect(item.getAttribute('data-progress')).toBe('inline');
        expect(item.hasAttribute('data-paused')).toBe(false);
        expect(item.getAttribute('role')).toBe('status');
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

describe('ToastHost: the warning and the neutral kind', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
        cleanup();
        toast.clear();
        vi.restoreAllMocks();
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    const badgeOf = (kind: string): HTMLElement =>
        document.querySelector<HTMLElement>(
            `[data-testid="toast-${kind}"] span[aria-hidden="true"]`,
        )!;

    it('draws a warning as a polite status with its message, and closes it after ten seconds', () => {
        render(<ToastHost />);
        raise(() =>
            toast.warning('Two parts are running low', 'Brake pads are under their reorder level.'),
        );

        const item = at('toast-warning')!;
        expect(item.getAttribute('role')).toBe('status');
        expect(item.getAttribute('aria-live')).toBe('polite');
        expect(item.getAttribute('aria-atomic')).toBeNull();
        expect(item.querySelector('[data-testid="toast-message"]')?.textContent).toBe(
            'Brake pads are under their reorder level.',
        );

        advance(TOAST_WARNING_MS - 1);
        expect(at('toast-warning')).not.toBeNull();
        advance(1);
        expect(at('toast-warning')).toBeNull();
    });

    it('keeps a warning given a null duration until it is closed, and draws no bar for it', () => {
        render(<ToastHost />);
        raise(() => toast.warning('Stock count is stale', null, { duration: null }));

        advance(TOAST_WARNING_MS * 10);
        const item = at('toast-warning')!;
        expect(item.querySelector('[data-slot="toast-progress"]')).toBeNull();
        // No fallback line: a warning without words shows its title alone.
        expect(item.querySelector('[data-testid="toast-message"]')).toBeNull();

        fireEvent.click(at('toast-close')!);
        expect(at('toast-warning')).toBeNull();
    });

    it('draws a neutral toast as a polite status that takes the host duration', () => {
        render(<ToastHost duration={4_000} />);
        raise(() => toast.neutral('Draft kept'));

        const item = at('toast-neutral')!;
        expect(item.getAttribute('role')).toBe('status');
        expect(item.getAttribute('aria-live')).toBe('polite');
        expect(item.querySelector('[data-testid="toast-message"]')).toBeNull();

        advance(3_999);
        expect(at('toast-neutral')).not.toBeNull();
        advance(1);
        expect(at('toast-neutral')).toBeNull();
    });

    it("draws a neutral toast's second line as the other kinds draw theirs, and none for a blank one", () => {
        render(<ToastHost />);
        raise(() => {
            toast.warning('Two parts are running low', 'Brake pads are under their reorder level.');
            toast.neutral('Draft kept', 'The job is still open.');
            toast.neutral('Draft kept', ' ');
        });

        const [blank, neutral] = document.querySelectorAll('[data-testid="toast-neutral"]');
        const line = neutral!.querySelector('[data-testid="toast-message"]')!;
        expect(line.textContent).toBe('The job is still open.');
        expect(line.className).toBe(
            at('toast-warning')!.querySelector('[data-testid="toast-message"]')!.className,
        );
        expect(neutral!.getAttribute('role')).toBe('status');
        expect(blank!.querySelector('[data-testid="toast-message"]')).toBeNull();
    });

    it('draws the warning tone: edge, badge and countdown, on the muted track', () => {
        render(<ToastHost />);
        raise(() => toast.warning('Two parts are running low'));

        const item = at('toast-warning')!;
        expect(item.classList).toContain('border-l-warning');
        expect([...badgeOf('warning').classList]).toEqual(
            expect.arrayContaining(['bg-warning/10', 'text-warning-on-wash']),
        );
        const track = item.querySelector<HTMLElement>('[data-slot="toast-progress"]')!;
        expect(track.classList).toContain('bg-muted');
        const fill = track.querySelector<HTMLElement>('span')!;
        expect(fill.classList).toContain('bg-warning');
        expect(fill.classList).not.toContain('bg-success');
        expect(fill.style.animationDuration).toBe(`${TOAST_WARNING_MS}ms`);
    });

    it('draws the neutral tone: a muted-foreground edge and countdown, a muted badge', () => {
        render(<ToastHost progress="inline" />);
        raise(() => toast.neutral('Draft kept'));

        const item = at('toast-neutral')!;
        expect(item.classList).toContain('border-l-muted-foreground');
        expect([...badgeOf('neutral').classList]).toEqual(
            expect.arrayContaining(['bg-muted', 'text-foreground']),
        );
        const fill = item.querySelector<HTMLElement>('[data-slot="toast-progress"] span')!;
        expect(fill.classList).toContain('bg-muted-foreground');
        expect(fill.classList).not.toContain('bg-success');
        expect(viewport().outerHTML).not.toMatch(/dark:/);
    });

    it('draws a triangle and a speech bubble by default, neither the bang nor the check', () => {
        render(<ToastHost />);
        raise(() => {
            toast.warning('Two parts are running low');
            toast.neutral('Draft kept');
            toast.success('Job saved');
        });

        const warning = badgeOf('warning').querySelector('svg')!;
        const neutral = badgeOf('neutral').querySelector('svg')!;
        const check = badgeOf('success').querySelector('svg')!;
        expect(badgeOf('warning').textContent).not.toContain('!');
        expect(warning.innerHTML).not.toBe(neutral.innerHTML);
        expect(check.innerHTML).not.toBe(warning.innerHTML);
        expect(check.innerHTML).not.toBe(neutral.innerHTML);
    });

    it('takes its own glyphs through warningIcon and neutralIcon, and falls back on nothing', () => {
        const { unmount } = render(
            <ToastHost
                warningIcon={<i data-testid="mine-warn">w</i>}
                neutralIcon={<i data-testid="mine-note">n</i>}
            />,
        );
        raise(() => {
            toast.warning('Two parts are running low');
            toast.neutral('Draft kept');
        });

        expect(
            document.querySelector('[data-testid="toast-warning"] [data-testid="mine-warn"]'),
        ).not.toBeNull();
        expect(
            document.querySelector('[data-testid="toast-neutral"] [data-testid="mine-note"]'),
        ).not.toBeNull();
        expect(badgeOf('warning').querySelector('svg')).toBeNull();
        unmount();

        render(<ToastHost warningIcon={null} neutralIcon={false} />);
        expect(badgeOf('warning').querySelector('svg')).not.toBeNull();
        expect(badgeOf('neutral').querySelector('svg')).not.toBeNull();
    });

    it('turns a task into a warning in place, with the warning clock', () => {
        render(<ToastHost />);
        let task!: ReturnType<typeof toast.task>;
        raise(() => {
            task = toast.task('Counting stock');
        });
        raise(() => task.warn('Stock counted with gaps', 'Three shelves were skipped.'));

        const item = at('toast-warning')!;
        expect(Number(item.getAttribute('data-toast-id'))).toBe(task.id);
        expect(item.getAttribute('aria-atomic')).toBeNull();
        expect(item.querySelector('[role="progressbar"]')).toBeNull();
        const fill = item.querySelector<HTMLElement>('[data-slot="toast-progress"] span')!;
        expect(fill.classList).toContain('bg-warning');
        expect(fill.style.animationDuration).toBe(`${TOAST_WARNING_MS}ms`);
    });
});
