import german from '@noix-dev/brix-core/catalogues/de.json';
import type { UiLabels } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef, StrictMode, useLayoutEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { IdleTimer } from '../session/IdleTimer';
import { resetSkipWindow } from '../tooltip/skipWindow';
import { TimerChip } from './TimerChip';
import type { TimerChipProps } from './TimerChip';

const START = new Date('2026-12-09T09:00:00Z').getTime();

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
    // jsdom has neither observer, and an open tooltip's positioning layer asks for both.
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    resetSkipWindow();
    vi.unstubAllGlobals();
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

const LONG = 'Front wheel truing and spoke tension check';
/** Reports `scroll` for a label's text width in a 100px box: 160 is cut, 80 fits. */
function labelWidth(scroll: number): void {
    const width = (label: number, other: number) =>
        function (this: HTMLElement) {
            return this.dataset.slot === 'timer-chip-label' ? label : other;
        };
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(width(scroll, 0));
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(width(100, 0));
}
const tip = () => document.querySelector<HTMLElement>('[data-slot="tooltip"]');
/** The lines of the open tooltip, without the engine's visually hidden copy. */
const tipText = () => {
    const copy = tip()?.cloneNode(true) as HTMLElement | undefined;
    copy?.querySelectorAll('[role="tooltip"]').forEach((el) => el.remove());
    return copy?.textContent?.trim() ?? null;
};
/** What a control's `aria-describedby` says, one entry per id, `null` for an id nothing has. */
const described = (el: HTMLElement) =>
    (el.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .map((id) => document.getElementById(id)?.textContent ?? null);

const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const hover = async (el: HTMLElement): Promise<void> => {
    fireEvent.pointerMove(el);
    await settle(1000);
};
const focus = async (el: HTMLElement): Promise<void> => {
    act(() => el.focus());
    await settle();
};
const blur = async (): Promise<void> => {
    act(() => (document.activeElement as HTMLElement).blur());
    await settle();
};
const press = async (el: HTMLElement): Promise<void> => {
    fireEvent.pointerDown(el);
    fireEvent.pointerUp(el);
    fireEvent.click(el);
    await settle();
};

/** A press that takes the focus: with a mouse as the button goes down, by touch after the release. */
const tap = async (el: HTMLElement, by: 'mouse' | 'touch'): Promise<void> => {
    const release = async () => {
        await settle(10);
        fireEvent.pointerUp(el);
        await settle(10);
    };
    fireEvent.pointerDown(el);
    if (by === 'touch') await release();
    fireEvent.mouseDown(el, { detail: 1 });
    act(() => el.focus());
    if (by === 'mouse') await release();
    fireEvent.mouseUp(el, { detail: 1 });
    fireEvent.click(el, { detail: 1 });
    await settle(10);
};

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
        expect(slot(root, 'pause')!.getAttribute('aria-label')).toBe(
            'Pause the timer for Job #1042',
        );
        expect(slot(root, 'stop')!.getAttribute('aria-label')).toBe('Stop the timer for Job #1042');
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
        for (const token of ['border-info/40', 'bg-info/10', 'text-info-on-wash']) {
            expect(run.classList.contains(token)).toBe(true);
        }
        expect(run.classList.contains('bg-muted/40')).toBe(false);
        const dot = run.querySelector('[data-slot="timer-chip-dot"]')!;
        expect(dot.getAttribute('aria-hidden')).toBe('true');
        for (const token of [
            'size-[7px]',
            'rounded-full',
            'bg-info',
            'motion-safe:animate-pulse',
        ]) {
            expect(dot.classList.contains(token)).toBe(true);
        }
        const paused = timerEl(chip({ state: 'paused', elapsed: 1000 }).root)!;
        for (const token of ['border-border', 'bg-muted/40', 'text-muted-foreground']) {
            expect(paused.classList.contains(token)).toBe(true);
        }
        expect(paused.classList.contains('bg-info/10')).toBe(false);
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

    describe('focus that follows a pointer', () => {
        const noop = () => undefined;
        const ALL = { onStart: noop, onPause: noop, onResume: noop, onStop: noop };

        // Fails if: a handed-on focus is taken for keyboard focus after a pointer press, which
        // leaves a tooltip open that nobody pointed at.
        it.each(['mouse', 'touch'] as const)(
            'opens no tooltip on the control a %s start hands it to, however late',
            async (by) => {
                for (const [handlers, name] of [
                    [ALL, 'pause'],
                    [{ onStart: noop, onStop: noop }, 'stop'],
                ] as const) {
                    const props = { ...handlers, stopHint: 'Logs the time' };
                    const { root, view } = chip({ ...props, state: 'idle' });
                    await tap(slot(root, 'start')!, by);
                    await settle(3000);
                    view.rerender(<TimerChip {...running(props)} />);
                    await settle(20);
                    const control = slot(root, name)!;
                    expect(document.activeElement).toBe(control);
                    expect(tip()).toBeNull();
                    // Hover still opens it, and so does focus that comes back by the keyboard.
                    await hover(control);
                    expect(tip()).not.toBeNull();
                    await blur();
                    expect(tip()).toBeNull();
                    await focus(control);
                    expect(tip()).not.toBeNull();
                    await blur();
                }
            },
        );

        it('opens none on stop when a pressed toggle hands its focus there', async () => {
            const props = running({ onPause: noop, onStop: noop });
            const { root, view } = chip(props);
            await tap(slot(root, 'pause')!, 'mouse');
            view.rerender(<TimerChip {...props} state="paused" elapsed={1000} />);
            await settle(20);
            expect(document.activeElement).toBe(slot(root, 'stop'));
            expect(tip()).toBeNull();
        });

        // Fails if: the handoff is quiet whatever pressed start.
        it('opens it after a start by the keyboard, a pointer having focused start or not', async () => {
            for (const pointed of [false, true]) {
                const { root, view } = chip({ ...ALL, state: 'idle' });
                const start = slot(root, 'start')!;
                if (pointed) await tap(start, 'mouse');
                else await focus(start);
                fireEvent.keyDown(start, { key: 'Enter' });
                fireEvent.click(start);
                view.rerender(<TimerChip {...running(ALL)} />);
                await settle(20);
                expect(document.activeElement).toBe(slot(root, 'pause'));
                expect(tipText()).toBe('Pause the timer for Job #1042');
                await blur();
            }
        });

        // Fails if: the refused press, which the tooltip never hears, is taken for keyboard focus.
        it.each(['mouse', 'touch'] as const)(
            'opens none on a refused control by a %s press, and still does on hover and focus',
            async (by) => {
                const { root } = chip(running({ ...ALL, stopping: true }));
                for (const name of ['pause', 'stop']) {
                    const control = slot(root, name)!;
                    await tap(control, by);
                    expect(document.activeElement).toBe(control);
                    expect(tip()).toBeNull();
                    await hover(control);
                    expect(tip()).not.toBeNull();
                    await blur();
                    await focus(control);
                    expect(tip()).not.toBeNull();
                    await blur();
                }
            },
        );
    });

    describe('the label', () => {
        // Fails if: a label's focus is not handed on, or goes anywhere but start.
        it('hands its focus to start when the timer goes idle', async () => {
            labelWidth(160);
            for (const extra of [{}, { to: '/jobs/1042' }]) {
                const noop = () => undefined;
                const props = running({ label: LONG, onStart: noop, onStop: noop, ...extra });
                const { root, view } = chip(props);
                await settle();
                await focus(slot(root, 'label')!);
                view.rerender(<TimerChip {...props} state="paused" elapsed={1000} />);
                await settle();
                expect(document.activeElement).toBe(slot(root, 'label'));
                view.rerender(<TimerChip {...props} state="idle" />);
                await settle();
                expect(document.activeElement).toBe(slot(root, 'start'));
                await blur();
            }
        });

        // Fails if: the cut label has no tooltip, or its text stops being a tab stop while cut.
        it('shows the whole of a cut label on hover, focus and a tap', async () => {
            labelWidth(160);
            const { root } = chip(running({ label: LONG }));
            await settle();
            const label = slot(root, 'label')!;
            expect(label.getAttribute('tabindex')).toBe('0');
            expect(label.classList.contains('focus-visible:ring-2')).toBe(true);
            await hover(label);
            expect(tipText()).toBe(LONG);
            await press(label);
            expect(tip()).toBeNull();
            await press(label);
            expect(tipText()).toBe(LONG);
            await press(label);
            await focus(label);
            await blur();
            expect(tip()).toBeNull();
            await focus(label);
            expect(tipText()).toBe(LONG);
        });

        it('has no tooltip and no tab stop while it fits', async () => {
            labelWidth(80);
            const { root } = chip(running());
            await settle();
            const label = slot(root, 'label')!;
            expect(label.hasAttribute('tabindex')).toBe(false);
            await hover(label);
            expect(tip()).toBeNull();
        });

        // Fails if: a tap on a linked label is taken for its tooltip instead of the link.
        it('leaves a tap on a linked label to the link', async () => {
            labelWidth(160);
            const { root } = chip(running({ label: LONG, to: '/jobs/1042' }));
            await settle();
            const label = slot(root, 'label')!;
            const seen: boolean[] = [];
            root.addEventListener('click', (event) => {
                seen.push(event.defaultPrevented);
                event.preventDefault();
            });
            await press(label);
            expect(seen).toEqual([false]);
            expect(tip()).toBeNull();
            await hover(label);
            expect(tipText()).toBe(LONG);
        });

        it('takes its direction from its own text', () => {
            expect(slot(chip(running()).root, 'label')!.getAttribute('dir')).toBe('auto');
            const linked = chip(running({ to: '/jobs/1042' })).root;
            expect(slot(linked, 'label')!.getAttribute('dir')).toBe('auto');
        });
    });

    describe('the control names of a labelled chip', () => {
        const noop = () => undefined;
        const names = (labels: Partial<UiLabels>, label?: string) => {
            const read = (part: string) =>
                [...document.querySelectorAll(`[data-slot="timer-chip-${part}"]`)].map((el) =>
                    el.getAttribute('aria-label'),
                );
            draw(labels, label);
            return [...read('pause'), ...read('resume'), ...read('stop')];
        };
        function draw(labels: Partial<UiLabels>, label?: string): void {
            const all = { startedAt: START, label, onPause: noop, onResume: noop, onStop: noop };
            cleanup();
            render(
                <UiLabelsProvider labels={labels}>
                    <TimerChip {...all} state="running" />
                    <TimerChip {...all} state="paused" />
                </UiLabelsProvider>,
            );
        }
        // Fails if: a control's name leaves the label out, or a chip without one gains a gap.
        it('name the label, and only where there is one', () => {
            expect(names({}, 'Job #1042')).toEqual([
                'Pause the timer for Job #1042',
                'Resume the timer for Job #1042',
                'Stop the timer for Job #1042',
                'Stop the timer for Job #1042',
            ]);
            expect(names({})).toEqual([
                'Pause the timer',
                'Resume the timer',
                'Stop the timer',
                'Stop the timer',
            ]);
            expect(names({}, '')).toEqual(names({}));
        });

        it('take the words of a whole catalogue', () => {
            expect(names(german, 'Job #1042')).toEqual([
                'Zeit für Job #1042 pausieren',
                'Zeit für Job #1042 fortsetzen',
                'Zeit für Job #1042 stoppen',
                'Zeit für Job #1042 stoppen',
            ]);
        });

        // Fails if: an application that worded the plain name before the labelled one existed
        // loses its words on a chip with a label.
        it('keep an application wording of the plain name until it words the labelled one', () => {
            expect(names({ timerChipStop: 'Clock off' }, 'Job #1042')).toEqual([
                'Pause the timer for Job #1042',
                'Resume the timer for Job #1042',
                'Clock off',
                'Clock off',
            ]);
            expect(
                names(
                    { timerChipStop: 'Clock off', timerChipStopFor: 'Clock off {label}' },
                    'Job #1042',
                ).slice(2),
            ).toEqual(['Clock off Job #1042', 'Clock off Job #1042']);
        });

        // The one case the rule cannot tell apart: the catalogue words the labelled name itself.
        it('take the labelled name of a catalogue under a plain wording laid over it', () => {
            expect(names({ ...german, timerChipStop: 'Feierabend' }, 'Job #1042')[2]).toBe(
                'Zeit für Job #1042 stoppen',
            );
        });
    });

    describe('the control tooltips', () => {
        const noop = () => undefined;
        const HINT = 'Logs the time on the job';

        // Fails if: the open tooltip repeats the name it shows as the button's description.
        it('show the name of pause, resume and stop, which each keep one name', async () => {
            const ALL = running({ onPause: noop, onResume: noop, onStop: noop });
            const { root, view } = chip(ALL);
            for (const [name, words] of [
                ['pause', 'Pause the timer for Job #1042'],
                ['stop', 'Stop the timer for Job #1042'],
            ] as const) {
                const control = slot(root, name)!;
                await focus(control);
                expect(tipText()).toBe(words);
                expect(control.getAttribute('aria-label')).toBe(words);
                expect(control.hasAttribute('aria-labelledby')).toBe(false);
                expect(control.hasAttribute('aria-describedby')).toBe(false);
                await blur();
            }
            view.rerender(<TimerChip {...ALL} state="paused" elapsed={1000} />);
            await hover(slot(root, 'resume')!);
            expect(tipText()).toBe('Resume the timer for Job #1042');
            expect(slot(root, 'resume')!.hasAttribute('aria-describedby')).toBe(false);
        });

        // Fails if: the hint is heard twice while the tooltip is open, or not at all while shut.
        it('show the stop hint below the name, and describe stop with it once', async () => {
            const { root } = chip(running({ stopHint: HINT, onStop: noop }));
            const stop = slot(root, 'stop')!;
            expect(described(stop)).toEqual([HINT]);
            expect(slot(root, 'stop-hint')!.hidden).toBe(true);
            await focus(stop);
            expect(tipText()).toBe(`Stop the timer for Job #1042 ${HINT}`);
            expect(tip()!.querySelector('.font-bold')!.textContent).toBe(
                'Stop the timer for Job #1042',
            );
            expect(tip()!.querySelector('.font-normal')!.textContent).toBe(HINT);
            expect(described(stop)).toEqual([HINT]);
            expect(stop.getAttribute('aria-label')).toBe('Stop the timer for Job #1042');
            expect(stop.hasAttribute('aria-labelledby')).toBe(false);
            await blur();
            expect(tip()).toBeNull();
            expect(described(stop)).toEqual([HINT]);
        });

        it('take a blank stop hint as none', async () => {
            const { root } = chip(running({ stopHint: '  ', onStop: noop }));
            expect(slot(root, 'stop-hint')).toBeNull();
            expect(slot(root, 'stop')!.hasAttribute('aria-describedby')).toBe(false);
            await focus(slot(root, 'stop')!);
            expect(tipText()).toBe('Stop the timer for Job #1042');
        });

        it('say "Stopping…" on stop while a stop is under way, over the same hint', async () => {
            const { root } = chip(
                running({ stopHint: HINT, stopping: true, onStop: noop, onPause: noop }),
            );
            await focus(slot(root, 'stop')!);
            expect(tipText()).toBe(`Stopping… ${HINT}`);
            expect(slot(root, 'stop')!.getAttribute('aria-label')).toBe(
                'Stop the timer for Job #1042',
            );
            expect(described(slot(root, 'stop')!)).toEqual([HINT]);
            await blur();
            await focus(slot(root, 'pause')!);
            expect(tipText()).toBe('Pause the timer for Job #1042');
        });
    });

    describe('stopping', () => {
        function refusing(state: 'running' | 'paused' = 'running') {
            const calls: string[] = [];
            const props = running({
                state,
                elapsed: 1000,
                onPause: () => calls.push('pause'),
                onResume: () => calls.push('resume'),
                onStop: () => calls.push('stop'),
            });
            const { root, view } = chip({ ...props, stopping: true });
            const settleStop = () => view.rerender(<TimerChip {...props} />);
            return { root, calls, settleStop };
        }

        // Fails if: the spinner, the busy state or the full strength of the stop button goes.
        it('draws a spinner in place of the square, busy and at full strength', () => {
            const stop = slot(refusing().root, 'stop')!;
            const spinner = stop.querySelector('svg')!;
            expect(stop.querySelectorAll('svg')).toHaveLength(1);
            expect(spinner.dataset.slot).toBe('spinner');
            expect(spinner.classList.contains('size-3')).toBe(true);
            expect(stop.getAttribute('aria-busy')).toBe('true');
            expect(stop.getAttribute('aria-disabled')).toBe('true');
            expect(stop.hasAttribute('disabled')).toBe(false);
            expect(stop.className).not.toMatch(/(^| )opacity-/);
            expect(stop.classList.contains('hover:bg-foreground/10')).toBe(false);
        });

        // Fails if: a refused control fades whole, which halves its focus ring, or leaves the tab
        // order.
        it('fades the glyph of pause and resume and never the button', () => {
            for (const [state, name] of [
                ['running', 'pause'],
                ['paused', 'resume'],
            ] as const) {
                const control = slot(refusing(state).root, name)!;
                expect(control.getAttribute('aria-disabled')).toBe('true');
                expect(control.hasAttribute('aria-busy')).toBe(false);
                expect(control.hasAttribute('disabled')).toBe(false);
                expect(control.tabIndex).toBe(0);
                expect(control.className).not.toMatch(/(^| )opacity-/);
                expect(control.querySelector('svg')!.classList.contains('opacity-50')).toBe(true);
            }
        });

        // Fails if: the guard goes from either control.
        it('refuses every press on stop, pause and resume', () => {
            for (const state of ['running', 'paused'] as const) {
                const { root, calls } = refusing(state);
                const toggle = state === 'running' ? 'pause' : 'resume';
                for (const control of [slot(root, 'stop')!, slot(root, toggle)!]) {
                    fireEvent.click(control);
                    for (const key of ['Enter', ' ']) {
                        const event = new KeyboardEvent('keydown', {
                            key,
                            bubbles: true,
                            cancelable: true,
                        });
                        act(() => void control.dispatchEvent(event));
                        expect(event.defaultPrevented).toBe(true);
                    }
                }
                expect(calls).toEqual([]);
            }
        });

        // Fails if: any one of the four guards goes. The middle click and the pointer going down do
        // nothing in the chip itself, so what each refusal stops is read on the root around it.
        it('lets no press on a refused control reach the root', () => {
            const heard: string[] = [];
            const note = (event: { type: string }) => heard.push(event.type);
            const noop = () => undefined;
            const props = running({
                onPause: noop,
                onStop: noop,
                onClick: note,
                onAuxClick: note,
                onKeyDown: note,
                onPointerDown: note,
            });
            const { root, view } = chip({ ...props, stopping: true });
            const pressAll = (name: string) => {
                heard.length = 0;
                const control = slot(root, name)!;
                fireEvent.pointerDown(control);
                fireEvent.click(control);
                fireEvent(control, new MouseEvent('auxclick', { bubbles: true, button: 1 }));
                for (const key of ['Enter', ' ']) fireEvent.keyDown(control, { key });
                return heard;
            };
            expect(pressAll('pause')).toEqual([]);
            expect(pressAll('stop')).toEqual([]);
            // The same presses are heard once the stop has failed, so the silence is the guards'.
            view.rerender(<TimerChip {...props} />);
            const all = ['pointerdown', 'click', 'auxclick', 'keydown', 'keydown'];
            expect(pressAll('pause')).toEqual(all);
            expect(pressAll('stop')).toEqual(all);
        });

        it('keeps the clock running', () => {
            const { root } = refusing();
            const before = slot(root, 'time')!.textContent;
            tick(1000);
            expect(slot(root, 'time')!.textContent).not.toBe(before);
        });

        // Fails if: a control is redrawn as `stopping` turns on or off, which drops its focus.
        it('keeps the focused button through a stop that fails, and says what it is', async () => {
            const noop = () => undefined;
            const props = running({ onPause: noop, onStop: noop });
            const { root, view } = chip(props);
            const status = slot(root, 'status')!;
            const stop = slot(root, 'stop')!;
            await focus(stop);
            view.rerender(<TimerChip {...props} stopping />);
            expect(slot(root, 'stop')).toBe(stop);
            expect(document.activeElement).toBe(stop);
            expect(status.textContent).toBe('Stopping…');
            view.rerender(<TimerChip {...props} stopping={false} />);
            expect(slot(root, 'stop')).toBe(stop);
            expect(document.activeElement).toBe(stop);
            expect(stop.querySelector('[data-slot="spinner"]')).toBeNull();
            expect(stop.hasAttribute('aria-disabled')).toBe(false);
            expect(stop.hasAttribute('aria-busy')).toBe(false);
            expect(status.textContent).toBe('Timer running');
        });

        it('says a paused chip is paused again after a stop that fails', () => {
            const { root, settleStop } = refusing('paused');
            const status = slot(root, 'status')!;
            // Nothing is said on mount, a stop under way included.
            expect(status.textContent).toBe('');
            settleStop();
            expect(status.textContent).toBe('Timer paused');
        });

        // Fails if: the end of a stop is not said, or `stopping` left on holds an idle chip.
        it('says "Timer stopped" once the state is idle, whether or not it is still on', async () => {
            for (const stopping of [false, true]) {
                const start = () => undefined;
                const props = running({ onStop: start, onStart: start });
                const { root, view } = chip(props);
                await focus(slot(root, 'stop')!);
                view.rerender(<TimerChip {...props} stopping />);
                view.rerender(<TimerChip {...props} state="idle" stopping={stopping} />);
                await settle();
                expect(slot(root, 'status')!.textContent).toBe('Timer stopped');
                expect(slot(root, 'start')!.hasAttribute('aria-disabled')).toBe(false);
                expect(document.activeElement).toBe(slot(root, 'start'));
                await blur();
            }
        });

        // Fails if: the word that stands for the still spinner goes, or shows beside "Paused".
        it('draws the word under reduced motion, in place of "Paused"', () => {
            const { root, settleStop } = refusing('paused');
            const word = slot(root, 'stopping')!;
            expect(word.textContent).toBe('Stopping…');
            expect([...word.classList]).toEqual([
                'whitespace-nowrap',
                'hidden',
                'motion-reduce:inline',
            ]);
            const paused = word.nextElementSibling!;
            expect(paused.textContent).toBe('Paused');
            expect([...paused.classList]).toEqual(['whitespace-nowrap', 'motion-reduce:hidden']);
            settleStop();
            // Neither word wraps: the label is what gives way in a narrow box.
            expect([...paused.classList]).toEqual(['whitespace-nowrap']);
            expect(timerEl(root)!.classList.contains('whitespace-nowrap')).toBe(false);
            expect(slot(root, 'stopping')).toBeNull();
        });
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
