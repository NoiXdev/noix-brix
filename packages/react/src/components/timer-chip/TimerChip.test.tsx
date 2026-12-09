import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef, StrictMode, useLayoutEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { IdleTimer } from '../session/IdleTimer';
import { TimerChip } from './TimerChip';
import type { TimerChipProps } from './TimerChip';

const START = new Date('2026-12-09T09:00:00Z').getTime();

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
});

type View = ReturnType<typeof render>;

function chip(props: TimerChipProps = {}): { root: HTMLElement; view: View } {
    const view = render(<TimerChip {...props} />);
    return { root: view.container.firstElementChild as HTMLElement, view };
}

const running = (extra: TimerChipProps = {}): TimerChipProps => ({
    state: 'running',
    startedAt: START - 5_047_000,
    label: 'Job #1042',
    ...extra,
});

const slot = (root: HTMLElement, name: string) =>
    root.querySelector<HTMLElement>(`[data-slot="timer-chip-${name}"]`);
const timerEl = (root: HTMLElement) => root.querySelector<HTMLElement>('[role="timer"]');

function visibility(value: 'visible' | 'hidden'): void {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(value);
    act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
    });
}

const tick = (ms: number) =>
    act(() => {
        vi.advanceTimersByTime(ms);
    });

describe('TimerChip', () => {
    // Fails if: the clock is read once, or counted in ticks instead of read from the clock.
    it('ticks once a second while running', () => {
        const { root } = chip(running());
        expect(slot(root, 'time')!.textContent).toBe('1:24:07');
        tick(1000);
        expect(slot(root, 'time')!.textContent).toBe('1:24:08');
        tick(3000);
        expect(slot(root, 'time')!.textContent).toBe('1:24:11');
    });

    // Fails if: the interval keeps running in a hidden tab, or the return shows the old time.
    it('stops the interval while the tab is hidden and shows the true time on return', () => {
        const { root } = chip(running());
        visibility('hidden');
        expect(vi.getTimerCount()).toBe(0);
        vi.setSystemTime(START + 600_000);
        tick(5000);
        expect(slot(root, 'time')!.textContent).toBe('1:24:07');
        visibility('visible');
        expect(slot(root, 'time')!.textContent).toBe('1:34:12');
        expect(vi.getTimerCount()).toBe(1);
    });

    // Fails if: a timer is left behind after pausing, stopping or unmounting.
    it('stops ticking when paused and on unmount', () => {
        const { view } = chip(running());
        expect(vi.getTimerCount()).toBe(1);
        view.rerender(<TimerChip state="paused" elapsed={5_047_000} />);
        expect(vi.getTimerCount()).toBe(0);
        view.rerender(<TimerChip state="running" startedAt={Date.now()} />);
        expect(vi.getTimerCount()).toBe(1);
        view.unmount();
        expect(vi.getTimerCount()).toBe(0);
        expect(() => visibility('visible')).not.toThrow();
        expect(vi.getTimerCount()).toBe(0);
    });

    // Fails if: StrictMode's second effect run leaves two intervals or a stale listener.
    it('leaves exactly one interval under StrictMode and none after unmount', () => {
        const view = render(
            <StrictMode>
                <TimerChip {...running()} />
            </StrictMode>,
        );
        expect(vi.getTimerCount()).toBe(1);
        tick(2000);
        expect(slot(view.container, 'time')!.textContent).toBe('1:24:09');
        view.unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('starts no timer unless running', () => {
        chip({ state: 'paused', elapsed: 1000 });
        chip({ state: 'idle' });
        expect(vi.getTimerCount()).toBe(0);
    });

    it('names the timer with its label and start time', () => {
        document.documentElement.lang = 'en-GB';
        const at = new Date(START - 5_047_000);
        const time = new Intl.DateTimeFormat('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
        }).format(at);
        expect(timerEl(chip(running()).root)!.getAttribute('aria-label')).toBe(
            `Timer running on Job #1042 since ${time}`,
        );
        expect(timerEl(chip(running({ label: undefined })).root)!.getAttribute('aria-label')).toBe(
            `Timer running since ${time}`,
        );
        expect(
            timerEl(
                chip({ state: 'paused', label: 'Job #1042', elapsed: 1000 }).root,
            )!.getAttribute('aria-label'),
        ).toBe('Timer paused on Job #1042');
        expect(
            timerEl(chip({ state: 'paused', elapsed: 1000 }).root)!.getAttribute('aria-label'),
        ).toBe('Timer paused');
        document.documentElement.lang = '';
    });

    // Fails if: an empty or invalid `<html lang>` formats the start time in the browser's locale,
    // where the package's other number and time formats fall back to German.
    it('formats the start time in German when the page language is empty or invalid', () => {
        for (const lang of ['', 'not a tag!']) {
            document.documentElement.lang = lang;
            const spy = vi.spyOn(Intl, 'DateTimeFormat');
            chip(running());
            const used = spy.mock.calls.map((call) => call[0]);
            expect(used.length).toBeGreaterThan(0);
            expect(used.every((locale) => locale === 'de' || locale === lang)).toBe(true);
            expect(used.at(-1)).toBe('de');
            spy.mockRestore();
        }
        document.documentElement.lang = '';
    });

    // Fails if: the timer role is made live, so every second would be read out.
    it('is a role=timer that is not live', () => {
        const { root } = chip(running());
        const el = timerEl(root)!;
        expect(el.getAttribute('aria-live')).toBeNull();
        expect(el.closest('[aria-live]')).toBeNull();
        expect(el.querySelector('[aria-live]')).toBeNull();
        const status = slot(root, 'status')!;
        expect(status.getAttribute('role')).toBe('status');
        expect(status.getAttribute('aria-live')).toBe('polite');
        expect(status.classList.contains('sr-only')).toBe(true);
        expect(status.contains(el)).toBe(false);
    });

    // Fails if: mount announces, a change is missed, or the status goes with the chip.
    it('announces a change of state once and nothing on mount', () => {
        const { root, view } = chip({
            state: 'running',
            startedAt: START,
            onStart: () => undefined,
        });
        const status = slot(root, 'status')!;
        expect(status.textContent).toBe('');
        view.rerender(<TimerChip state="paused" elapsed={1000} />);
        expect(slot(root, 'status')).toBe(status);
        expect(status.textContent).toBe('Timer paused');
        view.rerender(<TimerChip state="running" startedAt={Date.now()} />);
        expect(status.textContent).toBe('Timer running');
        view.rerender(<TimerChip state="idle" onStart={() => undefined} />);
        expect(timerEl(root)).toBeNull();
        expect(slot(root, 'start')).not.toBeNull();
        expect(slot(root, 'status')).toBe(status);
        expect(status.textContent).toBe('Timer stopped');
        view.rerender(<TimerChip state="running" startedAt={Date.now()} />);
        tick(5000);
        expect(status.textContent).toBe('Timer running');
    });

    it('says nothing on mount under StrictMode either', () => {
        const view = render(
            <StrictMode>
                <TimerChip {...running()} />
            </StrictMode>,
        );
        expect(slot(view.container, 'status')!.textContent).toBe('');
    });

    // Fails if: a control shows without a callback, or one that has a callback is missing.
    it('draws each control only when its callback is given', () => {
        const names = (root: HTMLElement) =>
            ['pause', 'resume', 'stop', 'start'].filter((name) => slot(root, name));
        const noop = () => undefined;
        expect(names(chip(running()).root)).toEqual([]);
        expect(slot(chip(running()).root, 'controls')).toBeNull();
        expect(names(chip(running({ onPause: noop })).root)).toEqual(['pause']);
        expect(names(chip(running({ onStop: noop })).root)).toEqual(['stop']);
        expect(names(chip(running({ onPause: noop, onStop: noop })).root)).toEqual([
            'pause',
            'stop',
        ]);
        const paused: TimerChipProps = { state: 'paused', elapsed: 1000 };
        expect(names(chip({ ...paused, onPause: noop }).root)).toEqual([]);
        expect(names(chip({ ...paused, onResume: noop, onStop: noop }).root)).toEqual([
            'resume',
            'stop',
        ]);
        expect(names(chip({ state: 'idle', onStart: noop, onStop: noop }).root)).toEqual(['start']);
        expect(names(chip(running({ onStart: noop, onResume: noop })).root)).toEqual([]);
    });

    it('names the controls from the labels', () => {
        const noop = () => undefined;
        const { root } = chip(running({ onPause: noop, onStop: noop }));
        expect(slot(root, 'pause')!.getAttribute('aria-label')).toBe('Pause the timer');
        expect(slot(root, 'stop')!.getAttribute('aria-label')).toBe('Stop the timer');
        const paused = chip({ state: 'paused', elapsed: 1000, onResume: noop, onStop: noop }).root;
        expect(slot(paused, 'resume')!.getAttribute('aria-label')).toBe('Resume the timer');
        const idle = chip({ state: 'idle', onStart: noop }).root;
        expect(slot(idle, 'start')!.textContent).toBe('Start timer');
        expect(slot(idle, 'start')!.tagName).toBe('BUTTON');
        expect(slot(idle, 'start')!.getAttribute('type')).toBe('button');
    });

    it('takes every word from the label contract', () => {
        const { container } = render(
            <UiLabelsProvider
                labels={{
                    timerChipPause: 'Anhalten',
                    timerChipStart: 'Starten',
                    timerChipPausedWord: 'Angehalten',
                }}
            >
                <TimerChip state="running" startedAt={START} onPause={() => undefined} />
                <TimerChip state="paused" elapsed={0} />
                <TimerChip state="idle" onStart={() => undefined} />
            </UiLabelsProvider>,
        );
        expect(container.textContent).toContain('Angehalten');
        expect(container.textContent).toContain('Starten');
        expect(slot(container, 'pause')!.getAttribute('aria-label')).toBe('Anhalten');
    });

    // Fails if: each control calls something else, or nothing.
    it('calls onStart, onPause, onResume and onStop', () => {
        const calls: string[] = [];
        const on = {
            onStart: () => calls.push('start'),
            onPause: () => calls.push('pause'),
            onResume: () => calls.push('resume'),
            onStop: () => calls.push('stop'),
        };
        const { root, view } = chip(running(on));
        fireEvent.click(slot(root, 'pause')!);
        fireEvent.click(slot(root, 'stop')!);
        view.rerender(<TimerChip state="paused" elapsed={1000} {...on} />);
        fireEvent.click(slot(root, 'resume')!);
        fireEvent.click(slot(root, 'stop')!);
        view.rerender(<TimerChip state="idle" {...on} />);
        fireEvent.click(slot(root, 'start')!);
        expect(calls).toEqual(['pause', 'stop', 'resume', 'stop', 'start']);
        // The chip never changes the state itself.
        expect(root.getAttribute('data-state')).toBe('idle');
    });

    it('idle with no start callback draws nothing visible', () => {
        const { root } = chip({ state: 'idle' });
        expect(slot(root, 'start')).toBeNull();
        expect(timerEl(root)).toBeNull();
        expect(root.querySelectorAll('button')).toHaveLength(0);
        expect(slot(root, 'status')).not.toBeNull();
        expect(root.getAttribute('data-slot')).toBe('timer-chip');
        expect(root.getAttribute('data-state')).toBe('idle');
        const visible = [...root.children].filter((child) => !child.classList.contains('sr-only'));
        expect(visible).toEqual([]);
    });

    // Fails if: the label is not a link with `to`, or the link rule of the other link families differs.
    it('the label is a link with to, handed to onNavigate by the link rule', () => {
        const stop = (event: Event) => event.preventDefault();
        document.addEventListener('click', stop);
        const onNavigate = vi.fn();
        const { root } = chip(running({ to: '/jobs/1042', onNavigate }));
        const label = slot(root, 'label')!;
        expect(label.tagName).toBe('A');
        expect(label.getAttribute('href')).toBe('/jobs/1042');
        expect(label.textContent).toBe('Job #1042');
        fireEvent.click(label);
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate.mock.calls[0]![0]).toBe('/jobs/1042');
        for (const init of [
            { metaKey: true },
            { ctrlKey: true },
            { shiftKey: true },
            { button: 1 },
        ]) {
            fireEvent.click(label, init);
        }
        label.setAttribute('target', '_blank');
        fireEvent.click(label);
        expect(onNavigate).toHaveBeenCalledTimes(1);
        document.removeEventListener('click', stop);
        expect(slot(chip(running()).root, 'label')!.tagName).toBe('SPAN');
        expect(slot(chip(running({ label: undefined })).root, 'label')).toBeNull();
    });

    it('minutes precision prints h:mm', () => {
        expect(slot(chip(running({ precision: 'minutes' })).root, 'time')!.textContent).toBe(
            '1:24',
        );
        expect(
            slot(
                chip({ state: 'running', startedAt: START - 7_000, precision: 'minutes' }).root,
                'time',
            )!.textContent,
        ).toBe('0:00');
    });

    it('shows zero for a start time in the future', () => {
        const { root } = chip({ state: 'running', startedAt: START + 60_000 });
        expect(slot(root, 'time')!.textContent).toBe('0:00:00');
    });

    it('paused shows the elapsed time, the word and a pause glyph', () => {
        const { root } = chip({ state: 'paused', elapsed: 5_047_000, label: 'Job #1042' });
        expect(slot(root, 'time')!.textContent).toBe('1:24:07');
        expect(timerEl(root)!.textContent).toContain('Paused');
        expect(slot(root, 'dot')).toBeNull();
        expect(timerEl(root)!.querySelector('svg')).not.toBeNull();
    });

    // Fails if: the tones swap, the dot goes, or the dot's pulse stops being motion-safe.
    it('running takes the info tone and paused the resting look', () => {
        const run = timerEl(chip(running()).root)!;
        for (const token of ['border-primary/40', 'bg-primary/10', 'text-primary-on-wash']) {
            expect(run.classList.contains(token)).toBe(true);
        }
        expect(run.classList.contains('bg-muted/40')).toBe(false);
        const dot = run.querySelector('[data-slot="timer-chip-dot"]')!;
        expect(dot.getAttribute('aria-hidden')).toBe('true');
        for (const token of [
            'size-[7px]',
            'rounded-full',
            'bg-primary',
            'motion-safe:animate-pulse',
        ]) {
            expect(dot.classList.contains(token)).toBe(true);
        }
        const paused = timerEl(chip({ state: 'paused', elapsed: 1000 }).root)!;
        for (const token of ['border-border', 'bg-muted/40', 'text-muted-foreground']) {
            expect(paused.classList.contains(token)).toBe(true);
        }
        expect(paused.classList.contains('bg-primary/10')).toBe(false);
        expect(
            paused
                .querySelector('[data-slot="timer-chip-time"]')!
                .classList.contains('text-foreground'),
        ).toBe(true);
        expect(
            run
                .querySelector('[data-slot="timer-chip-time"]')!
                .classList.contains('text-foreground'),
        ).toBe(false);
    });

    it('is 26px tall, with the end padding for its controls only when it has them', () => {
        const noop = () => undefined;
        const withControls = timerEl(chip(running({ onStop: noop })).root)!;
        expect(withControls.classList.contains('h-[26px]')).toBe(true);
        expect(withControls.classList.contains('pe-[3px]')).toBe(true);
        const without = timerEl(chip(running()).root)!;
        expect(without.classList.contains('pe-2')).toBe(true);
        expect(without.classList.contains('pe-[3px]')).toBe(false);
        const start = slot(chip({ state: 'idle', onStart: noop }).root, 'start')!;
        for (const token of [
            'ps-[7px]',
            'pe-[9px]',
            'bg-background',
            'font-medium',
            'border-border',
        ]) {
            expect(start.classList.contains(token)).toBe(true);
        }
    });

    // Fails if: the two chips in one top bar stop sharing a look.
    it("shares the idle chip's resting tokens", () => {
        const idle = render(<IdleTimer remainingMs={7_000_000} />).container
            .firstElementChild as HTMLElement;
        const paused = timerEl(chip({ state: 'paused', elapsed: 1000 }).root)!;
        const shared = [
            'rounded-md',
            'border',
            'text-xs',
            'tabular-nums',
            'border-border',
            'bg-muted/40',
            'text-muted-foreground',
        ];
        for (const token of shared) {
            expect(idle.classList.contains(token)).toBe(true);
            expect(paused.classList.contains(token)).toBe(true);
        }
    });

    // Fails if: a ref given to the chip is dropped for the component's own.
    it('hands a ref the root', () => {
        const ref = createRef<HTMLDivElement>();
        const view = render(<TimerChip ref={ref} {...running()} />);
        expect(ref.current).toBe(view.container.firstElementChild);
    });

    // Fails if: a swap of controls drops the keyboard to the page, or steals focus from elsewhere.
    describe('keyboard focus', () => {
        const noop = () => undefined;
        const handlers = { onStart: noop, onPause: noop, onResume: noop, onStop: noop };

        it('keeps focus on the one pause and resume button', () => {
            const { root, view } = chip(running(handlers));
            const toggle = slot(root, 'pause')!;
            act(() => toggle.focus());
            expect(document.activeElement).toBe(toggle);
            view.rerender(<TimerChip state="paused" elapsed={1000} {...handlers} />);
            expect(slot(root, 'resume')).toBe(toggle);
            expect(document.activeElement).toBe(toggle);
            expect(toggle.getAttribute('aria-label')).toBe('Resume the timer');
            view.rerender(<TimerChip state="running" startedAt={Date.now()} {...handlers} />);
            expect(slot(root, 'pause')).toBe(toggle);
            expect(document.activeElement).toBe(toggle);
        });

        it('moves focus from stop to the start control, and from start to pause', () => {
            const { root, view } = chip(running(handlers));
            act(() => slot(root, 'stop')!.focus());
            view.rerender(<TimerChip state="idle" {...handlers} />);
            expect(document.activeElement).toBe(slot(root, 'start'));
            view.rerender(<TimerChip state="running" startedAt={Date.now()} {...handlers} />);
            expect(document.activeElement).toBe(slot(root, 'pause'));
        });

        it('moves focus from stop to start from a paused chip too', () => {
            const { root, view } = chip({ state: 'paused', elapsed: 1000, ...handlers });
            act(() => slot(root, 'stop')!.focus());
            view.rerender(<TimerChip state="idle" {...handlers} />);
            expect(document.activeElement).toBe(slot(root, 'start'));
        });

        // Fails if: a state change from outside forgets the control that kept the focus, so the
        // handoff when that control goes later does not happen.
        it('keeps tracking a control that stays through a state change', () => {
            const { root, view } = chip(running(handlers));
            const stop = slot(root, 'stop')!;
            act(() => stop.focus());
            view.rerender(<TimerChip state="paused" elapsed={1000} {...handlers} />);
            expect(slot(root, 'stop')).toBe(stop);
            expect(document.activeElement).toBe(stop);
            view.rerender(<TimerChip state="idle" {...handlers} />);
            expect(document.activeElement).toBe(slot(root, 'start'));
        });

        // Fails if: a toggle that goes away with the focus on it (pause given without resume)
        // drops the keyboard to the page instead of handing it to stop.
        it('hands focus from a toggle that goes away to stop', () => {
            const { root, view } = chip(running({ onPause: noop, onStop: noop }));
            act(() => slot(root, 'pause')!.focus());
            view.rerender(<TimerChip state="paused" elapsed={1000} onPause={noop} onStop={noop} />);
            expect(slot(root, 'resume')).toBeNull();
            expect(document.activeElement).toBe(slot(root, 'stop'));
        });

        it('leaves focus alone when it is elsewhere', () => {
            const other = document.createElement('input');
            document.body.append(other);
            const { view } = chip(running(handlers));
            act(() => other.focus());
            view.rerender(<TimerChip state="paused" elapsed={1000} {...handlers} />);
            view.rerender(<TimerChip state="idle" {...handlers} />);
            expect(document.activeElement).toBe(other);
            act(() => other.blur());
            view.rerender(<TimerChip state="running" startedAt={Date.now()} {...handlers} />);
            expect(document.activeElement).toBe(document.body);
        });
    });

    // Fails if: the first frame after a change to running shows the clock of the last tick.
    it('paints the true time in the first frame after a change to running', () => {
        const seen: string[] = [];
        function Probe() {
            useLayoutEffect(() => {
                const time = document.querySelector('[data-slot="timer-chip-time"]');
                if (time) seen.push(time.textContent ?? '');
            });
            return null;
        }
        const view = render(
            <>
                <TimerChip state="idle" />
                <Probe />
            </>,
        );
        vi.setSystemTime(START + 600_000);
        view.rerender(
            <>
                <TimerChip state="running" startedAt={START} />
                <Probe />
            </>,
        );
        expect(seen[0]).toBe('0:10:00');
    });

    it('does not restart the interval for a new Date of the same time', () => {
        const spy = vi.spyOn(globalThis, 'setInterval');
        const { view } = chip(running({ startedAt: new Date(START - 5000) }));
        expect(spy).toHaveBeenCalledTimes(1);
        view.rerender(<TimerChip state="running" startedAt={new Date(START - 5000)} />);
        expect(spy).toHaveBeenCalledTimes(1);
        view.rerender(<TimerChip state="running" startedAt={new Date(START - 9000)} />);
        expect(spy).toHaveBeenCalledTimes(2);
        expect(vi.getTimerCount()).toBe(1);
    });

    it('never shows less than the earlier time when the clock jumps backwards', () => {
        const { root } = chip({ state: 'running', startedAt: START - 5000, elapsed: 60_000 });
        expect(slot(root, 'time')!.textContent).toBe('0:01:05');
        vi.setSystemTime(START - 3_600_000);
        tick(1000);
        expect(slot(root, 'time')!.textContent).toBe('0:01:00');
    });

    it('follows a start time that changes while running', () => {
        const { root, view } = chip(running());
        view.rerender(<TimerChip state="running" startedAt={START - 60_000} />);
        expect(slot(root, 'time')!.textContent).toBe('0:01:00');
    });

    it('prints a span past 99 hours in full', () => {
        const { root } = chip({
            state: 'running',
            startedAt: START - 1000,
            elapsed: (123 * 3600 + 4 * 60 + 4) * 1000,
        });
        expect(slot(root, 'time')!.textContent).toBe('123:04:05');
    });

    it('lands attributes and class on the root', () => {
        const { root } = chip(
            running({ className: 'ms-2', 'data-testid': 'my-chip' } as TimerChipProps),
        );
        expect(root.getAttribute('data-testid')).toBe('my-chip');
        expect(root.classList.contains('ms-2')).toBe(true);
        expect(root.getAttribute('data-state')).toBe('running');
    });
});
