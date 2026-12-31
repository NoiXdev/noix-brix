import german from '@noix-dev/brix-core/catalogues/de.json';
import type { UiLabels } from '@noix-dev/brix-core';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { provideUiLabels } from '../../labels';
import IdleTimer from '../session/IdleTimer.vue';
import { resetSkipWindow } from '../tooltip/skipWindow';
import TimerChip from './TimerChip.vue';

const START = new Date('2026-12-09T09:00:00Z').getTime();
const mounted: VueWrapper[] = [];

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
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    resetSkipWindow();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

function chip(
    props: Record<string, unknown> = {},
    options: Record<string, unknown> = {},
): VueWrapper {
    const wrapper = mount(TimerChip, { attachTo: document.body, props, ...options });
    mounted.push(wrapper);
    return wrapper;
}

const running = (extra: Record<string, unknown> = {}) => ({
    state: 'running',
    startedAt: START - 5_047_000,
    label: 'Job #1042',
    ...extra,
});

const slot = (wrapper: VueWrapper, name: string) =>
    wrapper.element.querySelector(`[data-slot="timer-chip-${name}"]`) as HTMLElement | null;
const slotSel = (name: string) => `[data-slot="timer-chip-${name}"]`;
const timerEl = (wrapper: VueWrapper) =>
    wrapper.element.querySelector('[role="timer"]') as HTMLElement | null;

function visibility(value: 'visible' | 'hidden'): void {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(value);
    document.dispatchEvent(new Event('visibilitychange'));
}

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

const settle = async (ms = 0): Promise<void> => {
    await vi.advanceTimersByTimeAsync(ms);
    await flushPromises();
};
const hover = async (el: HTMLElement): Promise<void> => {
    el.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
    await settle(1000);
};
const focus = async (el: HTMLElement): Promise<void> => {
    el.focus();
    await settle();
};
const blur = async (): Promise<void> => {
    (document.activeElement as HTMLElement).blur();
    await settle();
};
const press = async (el: HTMLElement): Promise<void> => {
    el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
    // The engine listens for the release from the next task on.
    await settle(10);
    el.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    el.click();
    await settle();
};

/** A press that takes the focus: with a mouse as the button goes down, by touch after the release. */
const tap = async (el: HTMLElement, by: 'mouse' | 'touch'): Promise<void> => {
    const send = (name: string) =>
        el.dispatchEvent(new MouseEvent(name, { bubbles: true, cancelable: true, detail: 1 }));
    const release = async () => {
        await settle(10);
        send('pointerup');
        await settle(10);
    };
    send('pointerdown');
    if (by === 'touch') await release();
    send('mousedown');
    el.focus();
    if (by === 'mouse') await release();
    send('mouseup');
    send('click');
    await settle(10);
};

describe('TimerChip', () => {
    // Fails if: the clock is read once, or counted in ticks instead of read from the clock.
    it('ticks once a second while running', async () => {
        const wrapper = chip(running());
        expect(slot(wrapper, 'time')!.textContent).toBe('1:24:07');
        await vi.advanceTimersByTimeAsync(1000);
        expect(slot(wrapper, 'time')!.textContent).toBe('1:24:08');
        await vi.advanceTimersByTimeAsync(3000);
        expect(slot(wrapper, 'time')!.textContent).toBe('1:24:11');
    });

    // Fails if: the interval keeps running in a hidden tab, or the return shows the old time.
    it('stops the interval while the tab is hidden and shows the true time on return', async () => {
        const wrapper = chip(running());
        visibility('hidden');
        expect(vi.getTimerCount()).toBe(0);
        // The tab sleeps for ten minutes: the system clock moves, no tick runs.
        vi.setSystemTime(START + 600_000);
        await vi.advanceTimersByTimeAsync(5000);
        await nextTick();
        expect(slot(wrapper, 'time')!.textContent).toBe('1:24:07');
        visibility('visible');
        await nextTick();
        expect(slot(wrapper, 'time')!.textContent).toBe('1:34:12');
        expect(vi.getTimerCount()).toBe(1);
    });

    // Fails if: a timer is left behind after pausing, stopping or unmounting.
    it('stops ticking when paused and on unmount', async () => {
        const wrapper = chip(running());
        expect(vi.getTimerCount()).toBe(1);
        await wrapper.setProps({ state: 'paused', elapsed: 5_047_000 });
        expect(vi.getTimerCount()).toBe(0);
        await wrapper.setProps({ state: 'running', startedAt: Date.now() });
        expect(vi.getTimerCount()).toBe(1);
        wrapper.unmount();
        mounted.pop();
        expect(vi.getTimerCount()).toBe(0);
        // Nothing listens for visibility any more either.
        expect(() => visibility('visible')).not.toThrow();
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
        const named = chip(running());
        expect(timerEl(named)!.getAttribute('aria-label')).toBe(
            `Timer running on Job #1042 since ${time}`,
        );
        const unnamed = chip(running({ label: undefined }));
        expect(timerEl(unnamed)!.getAttribute('aria-label')).toBe(`Timer running since ${time}`);
        const paused = chip({ state: 'paused', label: 'Job #1042', elapsed: 1000 });
        expect(timerEl(paused)!.getAttribute('aria-label')).toBe('Timer paused on Job #1042');
        const pausedUnnamed = chip({ state: 'paused', elapsed: 1000 });
        expect(timerEl(pausedUnnamed)!.getAttribute('aria-label')).toBe('Timer paused');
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
        const wrapper = chip(running());
        const el = timerEl(wrapper)!;
        expect(el.getAttribute('aria-live')).toBeNull();
        expect(el.closest('[aria-live]')).toBeNull();
        expect(el.querySelector('[aria-live]')).toBeNull();
        const status = slot(wrapper, 'status')!;
        expect(status.getAttribute('role')).toBe('status');
        expect(status.getAttribute('aria-live')).toBe('polite');
        expect(status.classList.contains('sr-only')).toBe(true);
        expect(status.contains(el)).toBe(false);
    });

    // Fails if: mount announces, a change is missed, or the status goes with the chip.
    it('announces a change of state once and nothing on mount', async () => {
        const wrapper = chip({ state: 'running', startedAt: START, onStart: () => undefined });
        const status = slot(wrapper, 'status')!;
        expect(status.textContent).toBe('');
        await wrapper.setProps({ state: 'paused', elapsed: 1000 });
        expect(slot(wrapper, 'status')).toBe(status);
        expect(status.textContent).toBe('Timer paused');
        await wrapper.setProps({ state: 'running', startedAt: Date.now() });
        expect(status.textContent).toBe('Timer running');
        // Running to idle: the chip becomes the start button, the same status span says so.
        await wrapper.setProps({ state: 'idle' });
        expect(timerEl(wrapper)).toBeNull();
        expect(slot(wrapper, 'start')).not.toBeNull();
        expect(slot(wrapper, 'status')).toBe(status);
        expect(status.textContent).toBe('Timer stopped');
        // Ticks write nothing.
        await wrapper.setProps({ state: 'running', startedAt: Date.now() });
        status.textContent = '';
        await vi.advanceTimersByTimeAsync(5000);
        expect(status.textContent).toBe('');
    });

    // Fails if: a control shows without a listener, or one that has a listener is missing.
    it('draws each control only when its callback is given', () => {
        const names = (wrapper: VueWrapper) =>
            ['pause', 'resume', 'stop', 'start'].filter((name) => slot(wrapper, name));
        const noop = () => undefined;
        expect(names(chip(running()))).toEqual([]);
        expect(slot(chip(running()), 'controls')).toBeNull();
        expect(names(chip(running(), { attrs: { onPause: noop } }))).toEqual(['pause']);
        expect(names(chip(running(), { attrs: { onStop: noop } }))).toEqual(['stop']);
        expect(names(chip(running(), { attrs: { onPause: noop, onStop: noop } }))).toEqual([
            'pause',
            'stop',
        ]);
        // A resume listener means nothing while running, and a pause listener nothing while paused.
        const pausedProps = { state: 'paused', elapsed: 1000 };
        expect(names(chip(pausedProps, { attrs: { onPause: noop } }))).toEqual([]);
        expect(names(chip(pausedProps, { attrs: { onResume: noop, onStop: noop } }))).toEqual([
            'resume',
            'stop',
        ]);
        expect(names(chip({ state: 'idle' }, { attrs: { onStart: noop, onStop: noop } }))).toEqual([
            'start',
        ]);
        expect(names(chip(running(), { attrs: { onStart: noop, onResume: noop } }))).toEqual([]);
    });

    it('names the controls from the labels', () => {
        const noop = () => undefined;
        const wrapper = chip(running(), { attrs: { onPause: noop, onStop: noop } });
        expect(slot(wrapper, 'pause')!.getAttribute('aria-label')).toBe(
            'Pause the timer for Job #1042',
        );
        expect(slot(wrapper, 'stop')!.getAttribute('aria-label')).toBe(
            'Stop the timer for Job #1042',
        );
        const paused = chip(
            { state: 'paused', elapsed: 1000 },
            { attrs: { onResume: noop, onStop: noop } },
        );
        expect(slot(paused, 'resume')!.getAttribute('aria-label')).toBe('Resume the timer');
        const idle = chip({ state: 'idle' }, { attrs: { onStart: noop } });
        expect(slot(idle, 'start')!.textContent).toBe('Start timer');
        expect(slot(idle, 'start')!.tagName).toBe('BUTTON');
        expect(slot(idle, 'start')!.getAttribute('type')).toBe('button');
    });

    it('takes every word from the label contract', () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({
                    timerChipPause: 'Anhalten',
                    timerChipStart: 'Starten',
                    timerChipPausedWord: 'Angehalten',
                });
                return () => [
                    h(TimerChip, { state: 'running', startedAt: START, onPause: () => undefined }),
                    h(TimerChip, { state: 'paused', elapsed: 0 }),
                    h(TimerChip, { state: 'idle', onStart: () => undefined }),
                ];
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        expect(wrapper.text()).toContain('Angehalten');
        expect(wrapper.text()).toContain('Starten');
        expect(wrapper.find('[data-slot="timer-chip-pause"]').attributes('aria-label')).toBe(
            'Anhalten',
        );
    });

    // Fails if: each control emits something else, or nothing.
    it('emits start, pause, resume and stop', async () => {
        const calls: string[] = [];
        const on = {
            onStart: () => calls.push('start'),
            onPause: () => calls.push('pause'),
            onResume: () => calls.push('resume'),
            onStop: () => calls.push('stop'),
        };
        const wrapper = chip(running(), { attrs: on });
        await slot(wrapper, 'pause')!.click();
        await slot(wrapper, 'stop')!.click();
        await wrapper.setProps({ state: 'paused', elapsed: 1000 });
        await slot(wrapper, 'resume')!.click();
        await slot(wrapper, 'stop')!.click();
        await wrapper.setProps({ state: 'idle' });
        await slot(wrapper, 'start')!.click();
        expect(calls).toEqual(['pause', 'stop', 'resume', 'stop', 'start']);
        // The chip never changes the state itself.
        expect(wrapper.element.getAttribute('data-state')).toBe('idle');
    });

    it('idle with no start callback draws nothing visible', () => {
        const wrapper = chip({ state: 'idle' });
        expect(slot(wrapper, 'start')).toBeNull();
        expect(timerEl(wrapper)).toBeNull();
        expect(wrapper.element.querySelectorAll('button')).toHaveLength(0);
        expect(slot(wrapper, 'status')).not.toBeNull();
        expect(wrapper.element.getAttribute('data-slot')).toBe('timer-chip');
        expect(wrapper.element.getAttribute('data-state')).toBe('idle');
        // Only the hidden status region is inside: no visible text.
        const visible = [...wrapper.element.children].filter(
            (child) => !child.classList.contains('sr-only'),
        );
        expect(visible).toEqual([]);
    });

    it('the label is a link with to', () => {
        const RouterLink = defineComponent({
            props: { to: { type: String, default: '' } },
            template: '<a data-testid="router-link" :href="to"><slot /></a>',
        });
        const linked = chip(running({ to: '/jobs/1042' }), {
            global: { components: { RouterLink } },
        });
        const label = slot(linked, 'label')!;
        expect(label.getAttribute('data-testid')).toBe('router-link');
        expect(label.getAttribute('href')).toBe('/jobs/1042');
        expect(label.textContent).toBe('Job #1042');
        const plain = chip(running({ to: '/jobs/1042' }));
        expect(slot(plain, 'label')!.tagName).toBe('A');
        expect(slot(plain, 'label')!.getAttribute('href')).toBe('/jobs/1042');
        const unlinked = chip(running());
        expect(slot(unlinked, 'label')!.tagName).toBe('SPAN');
        expect(slot(chip(running({ label: undefined })), 'label')).toBeNull();
    });

    it('minutes precision prints h:mm', async () => {
        const wrapper = chip(running({ precision: 'minutes' }));
        expect(slot(wrapper, 'time')!.textContent).toBe('1:24');
        const short = chip({ state: 'running', startedAt: START - 7_000, precision: 'minutes' });
        expect(slot(short, 'time')!.textContent).toBe('0:00');
    });

    it('shows zero for a start time in the future', () => {
        const wrapper = chip({ state: 'running', startedAt: START + 60_000 });
        expect(slot(wrapper, 'time')!.textContent).toBe('0:00:00');
    });

    it('paused shows the elapsed time, the word and a pause glyph', () => {
        const wrapper = chip({ state: 'paused', elapsed: 5_047_000, label: 'Job #1042' });
        expect(slot(wrapper, 'time')!.textContent).toBe('1:24:07');
        expect(timerEl(wrapper)!.textContent).toContain('Paused');
        expect(slot(wrapper, 'dot')).toBeNull();
        expect(timerEl(wrapper)!.querySelector('svg')).not.toBeNull();
    });

    // Fails if: the tones swap, the dot goes, or the dot's pulse stops being motion-safe.
    it('running takes the info tone and paused the resting look', () => {
        const run = timerEl(chip(running()))!;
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
        const paused = timerEl(chip({ state: 'paused', elapsed: 1000 }))!;
        for (const token of ['border-border', 'bg-muted/40', 'text-muted-foreground']) {
            expect(paused.classList.contains(token)).toBe(true);
        }
        expect(paused.classList.contains('bg-info/10')).toBe(false);
        const time = paused.querySelector('[data-slot="timer-chip-time"]')!;
        expect(time.classList.contains('text-foreground')).toBe(true);
        expect(
            run
                .querySelector('[data-slot="timer-chip-time"]')!
                .classList.contains('text-foreground'),
        ).toBe(false);
    });

    it('is 26px tall, with the end padding for its controls only when it has them', () => {
        const noop = () => undefined;
        const withControls = timerEl(chip(running(), { attrs: { onStop: noop } }))!;
        expect(withControls.classList.contains('h-[26px]')).toBe(true);
        expect(withControls.classList.contains('pe-[3px]')).toBe(true);
        const without = timerEl(chip(running()))!;
        expect(without.classList.contains('pe-2')).toBe(true);
        expect(without.classList.contains('pe-[3px]')).toBe(false);
        const start = slot(chip({ state: 'idle' }, { attrs: { onStart: noop } }), 'start')!;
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
        const idle = mount(IdleTimer, {
            attachTo: document.body,
            props: { remainingMs: 7_000_000 },
        });
        mounted.push(idle);
        const paused = timerEl(chip({ state: 'paused', elapsed: 1000 }))!;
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
            expect(idle.element.classList.contains(token)).toBe(true);
            expect(paused.classList.contains(token)).toBe(true);
        }
    });

    // Fails if: a swap of controls drops the keyboard to the page, or steals focus from elsewhere.
    describe('keyboard focus', () => {
        const noop = () => undefined;
        const handlers = { onStart: noop, onPause: noop, onResume: noop, onStop: noop };

        it('keeps focus on the one pause and resume button', async () => {
            const wrapper = chip(running(), { attrs: handlers });
            const toggle = slot(wrapper, 'pause')!;
            toggle.focus();
            expect(document.activeElement).toBe(toggle);
            await wrapper.setProps({ state: 'paused', elapsed: 1000 });
            const after = slot(wrapper, 'resume')!;
            expect(after).toBe(toggle);
            expect(document.activeElement).toBe(toggle);
            expect(toggle.getAttribute('aria-label')).toBe('Resume the timer for Job #1042');
            await wrapper.setProps({ state: 'running', startedAt: Date.now() });
            expect(slot(wrapper, 'pause')).toBe(toggle);
            expect(document.activeElement).toBe(toggle);
        });

        it('moves focus from stop to the start control, and from start to pause', async () => {
            const wrapper = chip(running(), { attrs: handlers });
            slot(wrapper, 'stop')!.focus();
            await wrapper.setProps({ state: 'idle' });
            await nextTick();
            expect(document.activeElement).toBe(slot(wrapper, 'start'));
            await wrapper.setProps({ state: 'running', startedAt: Date.now() });
            await nextTick();
            expect(document.activeElement).toBe(slot(wrapper, 'pause'));
        });

        it('moves focus from stop to start from a paused chip too', async () => {
            const wrapper = chip({ state: 'paused', elapsed: 1000 }, { attrs: handlers });
            slot(wrapper, 'stop')!.focus();
            await wrapper.setProps({ state: 'idle' });
            await nextTick();
            expect(document.activeElement).toBe(slot(wrapper, 'start'));
        });

        // Fails if: a state change from outside forgets the control that kept the focus, so the
        // handoff when that control goes later does not happen.
        it('keeps tracking a control that stays through a state change', async () => {
            const wrapper = chip(running(), { attrs: handlers });
            const stop = slot(wrapper, 'stop')!;
            stop.focus();
            await wrapper.setProps({ state: 'paused', elapsed: 1000 });
            await nextTick();
            expect(slot(wrapper, 'stop')).toBe(stop);
            expect(document.activeElement).toBe(stop);
            await wrapper.setProps({ state: 'idle' });
            await nextTick();
            expect(document.activeElement).toBe(slot(wrapper, 'start'));
        });

        // Fails if: a toggle that goes away with the focus on it (pause given without resume)
        // drops the keyboard to the page instead of handing it to stop.
        it('hands focus from a toggle that goes away to stop', async () => {
            const wrapper = chip(running(), { attrs: { onPause: noop, onStop: noop } });
            slot(wrapper, 'pause')!.focus();
            await wrapper.setProps({ state: 'paused', elapsed: 1000 });
            await nextTick();
            expect(slot(wrapper, 'resume')).toBeNull();
            expect(document.activeElement).toBe(slot(wrapper, 'stop'));
        });

        it('leaves focus alone when it is elsewhere', async () => {
            const other = document.createElement('input');
            document.body.append(other);
            const wrapper = chip(running(), { attrs: handlers });
            other.focus();
            await wrapper.setProps({ state: 'paused', elapsed: 1000 });
            await wrapper.setProps({ state: 'idle' });
            await nextTick();
            expect(document.activeElement).toBe(other);
            // Focus on the page body is not taken either when it never was on a control.
            other.blur();
            await wrapper.setProps({ state: 'running', startedAt: Date.now() });
            await nextTick();
            expect(document.activeElement).toBe(document.body);
        });
    });

    describe('focus that follows a pointer', () => {
        const noop = () => undefined;
        const ALL = { onStart: noop, onPause: noop, onResume: noop, onStop: noop };

        // Fails if: a handed-on focus is taken for keyboard focus after a pointer press, which
        // leaves a tooltip open that nobody pointed at.
        it.each(['mouse', 'touch'] as const)(
            'opens no tooltip on the control a %s start hands it to, however late',
            async (by) => {
                for (const [attrs, name] of [
                    [ALL, 'pause'],
                    [{ onStart: noop, onStop: noop }, 'stop'],
                ] as const) {
                    const wrapper = chip({ state: 'idle', stopHint: 'Logs the time' }, { attrs });
                    await tap(slot(wrapper, 'start')!, by);
                    await settle(3000);
                    await wrapper.setProps(running());
                    await settle(20);
                    const control = slot(wrapper, name)!;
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
            const wrapper = chip(running(), { attrs: { onPause: noop, onStop: noop } });
            await tap(slot(wrapper, 'pause')!, 'mouse');
            await wrapper.setProps({ state: 'paused', elapsed: 1000 });
            await settle(20);
            expect(document.activeElement).toBe(slot(wrapper, 'stop'));
            expect(tip()).toBeNull();
        });

        // Fails if: the handoff is quiet whatever pressed start.
        it('opens it after a start by the keyboard, a pointer having focused start or not', async () => {
            for (const pointed of [false, true]) {
                const wrapper = chip({ state: 'idle' }, { attrs: ALL });
                const start = slot(wrapper, 'start')!;
                if (pointed) await tap(start, 'mouse');
                else await focus(start);
                start.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
                start.click();
                await wrapper.setProps(running());
                await settle(20);
                expect(document.activeElement).toBe(slot(wrapper, 'pause'));
                expect(tipText()).toBe('Pause the timer for Job #1042');
                await blur();
            }
        });

        // Fails if: the refused press, which the tooltip never hears, is taken for keyboard focus.
        it.each(['mouse', 'touch'] as const)(
            'opens none on a refused control by a %s press, and still does on hover and focus',
            async (by) => {
                const wrapper = chip(running({ stopping: true }), { attrs: ALL });
                for (const name of ['pause', 'stop']) {
                    const control = slot(wrapper, name)!;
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
                const wrapper = chip(running({ label: LONG, ...extra }), {
                    attrs: { onStart: () => undefined, onStop: () => undefined },
                });
                await settle();
                await focus(slot(wrapper, 'label')!);
                await wrapper.setProps({ state: 'paused', elapsed: 1000 });
                await settle();
                expect(document.activeElement).toBe(slot(wrapper, 'label'));
                await wrapper.setProps({ state: 'idle' });
                await settle();
                expect(document.activeElement).toBe(slot(wrapper, 'start'));
                await blur();
            }
        });

        // Fails if: the cut label has no tooltip, or its text stops being a tab stop while cut.
        it('shows the whole of a cut label on hover, focus and a tap', async () => {
            labelWidth(160);
            const wrapper = chip(running({ label: LONG }));
            await settle();
            const label = slot(wrapper, 'label')!;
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
            const wrapper = chip(running());
            await settle();
            const label = slot(wrapper, 'label')!;
            expect(label.hasAttribute('tabindex')).toBe(false);
            await hover(label);
            expect(tip()).toBeNull();
        });

        // Fails if: a tap on a linked label is taken for its tooltip instead of the link.
        it('leaves a tap on a linked label to the link', async () => {
            labelWidth(160);
            const wrapper = chip(running({ label: LONG, to: '/jobs/1042' }));
            await settle();
            const label = slot(wrapper, 'label')!;
            const seen: boolean[] = [];
            wrapper.element.addEventListener('click', (event: Event) => {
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
            expect(slot(chip(running()), 'label')!.getAttribute('dir')).toBe('auto');
            const linked = chip(running({ to: '/jobs/1042' }));
            expect(slot(linked, 'label')!.getAttribute('dir')).toBe('auto');
        });
    });

    describe('the control names of a labelled chip', () => {
        const noop = () => undefined;
        const names = (labels: Partial<UiLabels>, label?: string) => {
            const read = (part: string) =>
                [...document.querySelectorAll(slotSel(part))].map((el) =>
                    el.getAttribute('aria-label'),
                );
            mounted.splice(0).forEach((wrapper) => wrapper.unmount());
            draw(labels, label);
            return [...read('pause'), ...read('resume'), ...read('stop')];
        };
        function draw(labels: Partial<UiLabels>, label?: string): void {
            const all = { startedAt: START, label, onPause: noop, onResume: noop, onStop: noop };
            const Host = defineComponent({
                setup() {
                    provideUiLabels(labels);
                    return () => [
                        h(TimerChip, { ...all, state: 'running' }),
                        h(TimerChip, { ...all, state: 'paused' }),
                    ];
                },
            });
            mounted.push(mount(Host, { attachTo: document.body }));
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
            const wrapper = chip(running(), {
                attrs: { onPause: noop, onResume: noop, onStop: noop },
            });
            for (const [name, words] of [
                ['pause', 'Pause the timer for Job #1042'],
                ['stop', 'Stop the timer for Job #1042'],
            ] as const) {
                const control = slot(wrapper, name)!;
                await focus(control);
                expect(tipText()).toBe(words);
                expect(control.getAttribute('aria-label')).toBe(words);
                expect(control.hasAttribute('aria-labelledby')).toBe(false);
                expect(control.hasAttribute('aria-describedby')).toBe(false);
                await blur();
            }
            await wrapper.setProps({ state: 'paused', elapsed: 1000 });
            await hover(slot(wrapper, 'resume')!);
            expect(tipText()).toBe('Resume the timer for Job #1042');
            expect(slot(wrapper, 'resume')!.hasAttribute('aria-describedby')).toBe(false);
        });

        // Fails if: the hint is heard twice while the tooltip is open, or not at all while shut.
        it('show the stop hint below the name, and describe stop with it once', async () => {
            const wrapper = chip(running({ stopHint: HINT }), { attrs: { onStop: noop } });
            const stop = slot(wrapper, 'stop')!;
            expect(described(stop)).toEqual([HINT]);
            expect(slot(wrapper, 'stop-hint')!.hidden).toBe(true);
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
            const wrapper = chip(running({ stopHint: '  ' }), { attrs: { onStop: noop } });
            expect(slot(wrapper, 'stop-hint')).toBeNull();
            expect(slot(wrapper, 'stop')!.hasAttribute('aria-describedby')).toBe(false);
            await focus(slot(wrapper, 'stop')!);
            expect(tipText()).toBe('Stop the timer for Job #1042');
        });

        it('say "Stopping…" on stop while a stop is under way, over the same hint', async () => {
            const wrapper = chip(running({ stopHint: HINT, stopping: true }), {
                attrs: { onStop: noop, onPause: noop },
            });
            await focus(slot(wrapper, 'stop')!);
            expect(tipText()).toBe(`Stopping… ${HINT}`);
            expect(slot(wrapper, 'stop')!.getAttribute('aria-label')).toBe(
                'Stop the timer for Job #1042',
            );
            expect(described(slot(wrapper, 'stop')!)).toEqual([HINT]);
            await blur();
            await focus(slot(wrapper, 'pause')!);
            expect(tipText()).toBe('Pause the timer for Job #1042');
        });
    });

    describe('stopping', () => {
        function refusing(state: 'running' | 'paused' = 'running') {
            const calls: string[] = [];
            const wrapper = chip(
                { ...running(), state, elapsed: 1000, stopping: true },
                {
                    attrs: {
                        onPause: () => calls.push('pause'),
                        onResume: () => calls.push('resume'),
                        onStop: () => calls.push('stop'),
                    },
                },
            );
            return { wrapper, calls };
        }

        // Fails if: the spinner, the busy state or the full strength of the stop button goes.
        it('draws a spinner in place of the square, busy and at full strength', () => {
            const stop = slot(refusing().wrapper, 'stop')!;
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
                const control = slot(refusing(state).wrapper, name)!;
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
                const { wrapper, calls } = refusing(state);
                const toggle = state === 'running' ? 'pause' : 'resume';
                for (const control of [slot(wrapper, 'stop')!, slot(wrapper, toggle)!]) {
                    control.click();
                    for (const key of ['Enter', ' ']) {
                        const event = new KeyboardEvent('keydown', {
                            key,
                            bubbles: true,
                            cancelable: true,
                        });
                        control.dispatchEvent(event);
                        expect(event.defaultPrevented).toBe(true);
                    }
                }
                expect(calls).toEqual([]);
            }
        });

        // Fails if: any one of the four guards goes. The middle click and the pointer going down do
        // nothing in the chip itself, so what each refusal stops is read on the root around it.
        it('lets no press on a refused control reach the root', async () => {
            const heard: string[] = [];
            const note = (event: Event) => heard.push(event.type);
            const noop = () => undefined;
            const wrapper = chip(running({ stopping: true }), {
                attrs: {
                    onPause: noop,
                    onStop: noop,
                    onClick: note,
                    onAuxclick: note,
                    onKeydown: note,
                    onPointerdown: note,
                },
            });
            const pressAll = (name: string) => {
                heard.length = 0;
                const control = slot(wrapper, name)!;
                for (const type of ['pointerdown', 'click', 'auxclick'])
                    control.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 1 }));
                for (const key of ['Enter', ' '])
                    control.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
                return heard;
            };
            // Vue ignores an event of the moment its listener was attached.
            await settle(10);
            expect(pressAll('pause')).toEqual([]);
            expect(pressAll('stop')).toEqual([]);
            // The same presses are heard once the stop has failed, so the silence is the guards'.
            await wrapper.setProps({ stopping: false });
            await settle(10);
            const all = ['pointerdown', 'click', 'auxclick', 'keydown', 'keydown'];
            expect(pressAll('pause')).toEqual(all);
            expect(pressAll('stop')).toEqual(all);
        });

        it('keeps the clock running', async () => {
            const { wrapper } = refusing();
            const before = slot(wrapper, 'time')!.textContent;
            await vi.advanceTimersByTimeAsync(1000);
            expect(slot(wrapper, 'time')!.textContent).not.toBe(before);
        });

        // Fails if: a control is redrawn as `stopping` turns on or off, which drops its focus.
        it('keeps the focused button through a stop that fails, and says what it is', async () => {
            const noop = () => undefined;
            const wrapper = chip(running(), { attrs: { onPause: noop, onStop: noop } });
            const status = slot(wrapper, 'status')!;
            const stop = slot(wrapper, 'stop')!;
            await focus(stop);
            await wrapper.setProps({ stopping: true });
            expect(slot(wrapper, 'stop')).toBe(stop);
            expect(document.activeElement).toBe(stop);
            expect(status.textContent).toBe('Stopping…');
            await wrapper.setProps({ stopping: false });
            expect(slot(wrapper, 'stop')).toBe(stop);
            expect(document.activeElement).toBe(stop);
            expect(stop.querySelector('[data-slot="spinner"]')).toBeNull();
            expect(stop.hasAttribute('aria-disabled')).toBe(false);
            expect(stop.hasAttribute('aria-busy')).toBe(false);
            expect(status.textContent).toBe('Timer running');
        });

        it('says a paused chip is paused again after a stop that fails', async () => {
            const { wrapper } = refusing('paused');
            const status = slot(wrapper, 'status')!;
            // Nothing is said on mount, a stop under way included.
            expect(status.textContent).toBe('');
            await wrapper.setProps({ stopping: false });
            expect(status.textContent).toBe('Timer paused');
        });

        // Fails if: the end of a stop is not said, or `stopping` left on holds an idle chip.
        it('says "Timer stopped" once the state is idle, whether or not it is still on', async () => {
            for (const after of [{ state: 'idle', stopping: false }, { state: 'idle' }]) {
                const start = () => undefined;
                const wrapper = chip(running(), { attrs: { onStop: start, onStart: start } });
                await focus(slot(wrapper, 'stop')!);
                await wrapper.setProps({ stopping: true });
                await wrapper.setProps(after);
                await settle();
                expect(slot(wrapper, 'status')!.textContent).toBe('Timer stopped');
                expect(slot(wrapper, 'start')!.hasAttribute('aria-disabled')).toBe(false);
                expect(document.activeElement).toBe(slot(wrapper, 'start'));
                await blur();
            }
        });

        // Fails if: the word that stands for the still spinner goes, or shows beside "Paused".
        it('draws the word under reduced motion, in place of "Paused"', async () => {
            const { wrapper } = refusing('paused');
            const word = slot(wrapper, 'stopping')!;
            expect(word.textContent).toBe('Stopping…');
            expect([...word.classList]).toEqual([
                'whitespace-nowrap',
                'hidden',
                'motion-reduce:inline',
            ]);
            const paused = word.nextElementSibling!;
            expect(paused.textContent).toBe('Paused');
            expect([...paused.classList]).toEqual(['whitespace-nowrap', 'motion-reduce:hidden']);
            await wrapper.setProps({ stopping: false });
            // Neither word wraps: the label is what gives way in a narrow box.
            expect([...paused.classList]).toEqual(['whitespace-nowrap']);
            expect(timerEl(wrapper)!.classList.contains('whitespace-nowrap')).toBe(false);
            expect(slot(wrapper, 'stopping')).toBeNull();
        });
    });

    it('reads the listeners per render, not once per state', async () => {
        const Host = defineComponent({
            props: { stop: Boolean },
            setup(props) {
                return () =>
                    h(TimerChip, {
                        state: 'running',
                        startedAt: START,
                        ...(props.stop ? { onStop: () => undefined } : {}),
                    });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        expect(wrapper.find(slotSel('stop')).exists()).toBe(false);
        await wrapper.setProps({ stop: true });
        expect(wrapper.find(slotSel('stop')).exists()).toBe(true);
        await wrapper.setProps({ stop: false });
        expect(wrapper.find(slotSel('stop')).exists()).toBe(false);
    });

    it('does not restart the interval for a new Date of the same time', async () => {
        const spy = vi.spyOn(globalThis, 'setInterval');
        const wrapper = chip(running({ startedAt: new Date(START - 5000) }));
        expect(spy).toHaveBeenCalledTimes(1);
        await wrapper.setProps({ startedAt: new Date(START - 5000) });
        expect(spy).toHaveBeenCalledTimes(1);
        await wrapper.setProps({ startedAt: new Date(START - 9000) });
        expect(spy).toHaveBeenCalledTimes(2);
        expect(vi.getTimerCount()).toBe(1);
    });

    it('never shows less than the earlier time when the clock jumps backwards', async () => {
        const wrapper = chip({ state: 'running', startedAt: START - 5000, elapsed: 60_000 });
        expect(slot(wrapper, 'time')!.textContent).toBe('0:01:05');
        vi.setSystemTime(START - 3_600_000);
        await vi.advanceTimersByTimeAsync(1000);
        expect(slot(wrapper, 'time')!.textContent).toBe('0:01:00');
    });

    it('follows a start time that changes while running', async () => {
        const wrapper = chip(running());
        await wrapper.setProps({ startedAt: START - 60_000 });
        expect(slot(wrapper, 'time')!.textContent).toBe('0:01:00');
    });

    it('prints a span past 99 hours in full', () => {
        const wrapper = chip({
            state: 'running',
            startedAt: START - 1000,
            elapsed: (123 * 3600 + 4 * 60 + 4) * 1000,
        });
        expect(slot(wrapper, 'time')!.textContent).toBe('123:04:05');
    });

    it('lands attributes and class on the root', () => {
        const wrapper = chip(running(), { attrs: { 'data-testid': 'my-chip', class: 'ms-2' } });
        expect(wrapper.element.getAttribute('data-testid')).toBe('my-chip');
        expect(wrapper.element.classList.contains('ms-2')).toBe(true);
        expect(wrapper.element.getAttribute('data-state')).toBe('running');
    });
});
