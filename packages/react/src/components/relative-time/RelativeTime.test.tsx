import { StrictMode } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { formatRelativeTime, subscribeRelativeTimeClock } from '@noix-dev/brix-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { resetSkipWindow } from '../tooltip/skipWindow';
import { RelativeTime } from './RelativeTime';
import type { RelativeTimeProps } from './RelativeTime';

vi.mock('@noix-dev/brix-core', async (importOriginal) => {
    const original = await importOriginal<typeof import('@noix-dev/brix-core')>();
    return {
        ...original,
        subscribeRelativeTimeClock: vi.fn(original.subscribeRelativeTimeClock),
        formatRelativeTime: vi.fn(original.formatRelativeTime),
    };
});

installDomShims();

// Time is faked: the family's whole job is what it prints as the clock moves.

const T = Date.UTC(2026, 11, 9, 12, 0, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.mocked(subscribeRelativeTimeClock).mockClear();
    vi.mocked(formatRelativeTime).mockClear();
    vi.useFakeTimers();
    vi.setSystemTime(T);
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    resetSkipWindow();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

function show(props: Partial<RelativeTimeProps> = {}) {
    return render(<RelativeTime datetime={T - 5 * MIN} locale="en" timeZone="UTC" {...props} />);
}

const time = (): HTMLElement => document.querySelector('time')!;
const tip = (): HTMLElement | null => document.querySelector('[data-slot="tooltip"]');

describe('RelativeTime', () => {
    it('renders a time element with the machine value', () => {
        show();
        expect(time().tagName).toBe('TIME');
        expect(time().getAttribute('datetime')).toBe(new Date(T - 5 * MIN).toISOString());
        expect(time().getAttribute('data-slot')).toBe('relative-time');
    });

    it('prints the relative text', () => {
        show();
        expect(time().textContent).toBe('5 min. ago');
    });

    it('prints the date past absoluteAfter and says so', () => {
        show({ datetime: T - 8 * 24 * HOUR, absoluteAfter: 7 * 24 * HOUR });
        expect(time().textContent).toBe('Dec 1, 2026');
        expect(time().hasAttribute('data-absolute')).toBe(true);
    });

    it('keeps itself current', async () => {
        show({ datetime: T });
        expect(time().textContent).toBe('now');
        await settle(59_000);
        expect(time().textContent).toBe('now');
        await settle(2_000);
        expect(time().textContent).toBe('1 min. ago');
    });

    it('uses the given now and starts no timer', async () => {
        show({ now: T, datetime: T - 3 * HOUR });
        expect(time().textContent).toBe('3 hr. ago');
        expect(vi.getTimerCount()).toBe(0);
        await settle(5 * MIN);
        expect(time().textContent).toBe('3 hr. ago');
    });

    it('is a tab stop with the focus recipe', () => {
        show();
        expect(time().getAttribute('tabindex')).toBe('0');
        const classes = time().className.split(/\s+/);
        for (const name of [
            'rounded-[3px]',
            'outline-none',
            'focus-visible:ring-2',
            'focus-visible:ring-ring',
            'focus-visible:ring-offset-2',
            'focus-visible:ring-offset-background',
        ]) {
            expect(classes).toContain(name);
        }
    });

    it('drops the tab stop when not focusable', () => {
        show({ focusable: false });
        expect(time().hasAttribute('tabindex')).toBe(false);
        expect(time().className).not.toContain('focus-visible');
        expect(time().className).toContain('rounded-[3px]');
    });

    it('describes itself with the exact time on focus', async () => {
        show();
        act(() => time().focus());
        await settle();
        const id = time().getAttribute('aria-describedby');
        expect(id).toBeTruthy();
        const described = document.getElementById(id!.split(' ').pop()!);
        expect(described?.textContent).toContain('December 9, 2026');
        expect(described?.textContent).toContain('11:55');
        expect(tip()).not.toBeNull();
    });

    it('never announces a tick', () => {
        show();
        expect(document.querySelector('[aria-live]')).toBeNull();
        expect(time().hasAttribute('role')).toBe(false);
        expect(time().hasAttribute('aria-live')).toBe(false);
    });

    it('leaves the timer when it unmounts', () => {
        const { unmount } = show();
        expect(vi.getTimerCount()).toBe(1);
        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('draws no colour of its own', () => {
        show();
        expect(time().className).not.toMatch(/(^|\s)(text|bg)-/);
    });

    it('renders a value that is not a time without a tooltip or a tab stop', async () => {
        show({ datetime: 'next week' });
        expect(time().textContent).toBe('next week');
        expect(time().hasAttribute('datetime')).toBe(false);
        expect(time().hasAttribute('tabindex')).toBe(false);
        expect(vi.getTimerCount()).toBe(0);
        act(() => time().focus());
        await settle();
        expect(tip()).toBeNull();
    });

    it("lands the caller's attributes and class on the time element", () => {
        show({ id: 'ready-since', className: 'font-medium rounded-none', 'data-x': '1' } as never);
        expect(time().id).toBe('ready-since');
        expect(time().getAttribute('data-x')).toBe('1');
        const classes = time().className.split(/\s+/);
        expect(classes).toContain('font-medium');
        expect(classes).toContain('rounded-none');
        expect(classes).not.toContain('rounded-[3px]');
    });

    it('reads the clock again at once when a given now goes', async () => {
        const { rerender } = show({ now: T, datetime: T - 3 * HOUR });
        expect(time().textContent).toBe('3 hr. ago');
        vi.setSystemTime(T + 2 * HOUR);
        rerender(<RelativeTime datetime={T - 3 * HOUR} locale="en" timeZone="UTC" />);
        await settle();
        expect(time().textContent).toBe('5 hr. ago');
        expect(vi.getTimerCount()).toBe(1);
    });

    it('reads the clock again when the moment it shows changes', async () => {
        // A stamp shown for a while, then set to the present (a record saved just now): the new
        // moment is measured against the clock, not against the last tick, an hour back.
        const { rerender } = show({ datetime: T - 3 * HOUR - MIN });
        expect(time().textContent).toBe('3 hr. ago');
        await settle(50 * MIN);
        expect(vi.mocked(subscribeRelativeTimeClock)).toHaveBeenCalledTimes(1);
        rerender(<RelativeTime datetime={Date.now()} locale="en" timeZone="UTC" />);
        expect(time().textContent).toBe('now');
        await settle();
        expect(vi.mocked(subscribeRelativeTimeClock)).toHaveBeenCalledTimes(2);
        await settle(3 * MIN);
        expect(time().textContent).toBe('3 min. ago');
        expect(vi.mocked(subscribeRelativeTimeClock)).toHaveBeenCalledTimes(3);
        expect(vi.getTimerCount()).toBe(1);
    });

    it('turns into the date when absoluteAfter is reached, not at the next unit', async () => {
        show({ datetime: T - 70 * MIN, absoluteAfter: 90 * MIN });
        expect(time().textContent).toBe('1 hr. ago');
        await settle(20 * MIN);
        expect(time().hasAttribute('data-absolute')).toBe(true);
    });

    it('changes the count of days at midnight in its time zone', async () => {
        vi.setSystemTime(Date.UTC(2026, 11, 9, 23, 30));
        show({ datetime: Date.UTC(2026, 11, 7, 23, 0) });
        expect(time().textContent).toBe('2 days ago');
        await settle(30 * MIN + 1);
        expect(time().textContent).toBe('3 days ago');
    });

    it('treats a now that is not a time as no now', () => {
        show({ now: 'never', datetime: T - 5 * MIN });
        expect(time().textContent).toBe('5 min. ago');
        expect(vi.getTimerCount()).toBe(1);
    });

    it('leaves one subscriber after a StrictMode mount', async () => {
        render(
            <StrictMode>
                <RelativeTime datetime={T} locale="en" timeZone="UTC" />
            </StrictMode>,
        );
        expect(vi.getTimerCount()).toBe(1);
        await settle(61_000);
        expect(time().textContent).toBe('1 min. ago');
        expect(vi.getTimerCount()).toBe(1);
    });

    it('re-arms the shared timer when an instance joins and leaves', async () => {
        const slow = show({ datetime: T - 5 * MIN });
        const fast = render(<RelativeTime datetime={T - 5_000} locale="en" timeZone="UTC" />);
        expect(vi.getTimerCount()).toBe(1);
        fast.unmount();
        expect(vi.getTimerCount()).toBe(1);
        await settle(59_000);
        expect(slow.container.querySelector('time')!.textContent).toBe('5 min. ago');
        await settle(1_000);
        expect(slow.container.querySelector('time')!.textContent).toBe('6 min. ago');
    });

    it('moves up to the minute cadence when the text crosses a minute', async () => {
        show({ datetime: T });
        await settle(60_000);
        expect(time().textContent).toBe('1 min. ago');
        await settle(60_000);
        expect(time().textContent).toBe('2 min. ago');
        expect(vi.getTimerCount()).toBe(1);
    });

    it('subscribes once (twice under StrictMode) and renders a bounded number of times while the clock moves between reads', async () => {
        let t = T;
        const now = vi.spyOn(Date, 'now').mockImplementation(() => (t += 3));
        try {
            render(
                <StrictMode>
                    <RelativeTime datetime={T - 5 * MIN} locale="en" timeZone="UTC" />
                </StrictMode>,
            );
            await settle(125_000);
            expect(vi.mocked(subscribeRelativeTimeClock)).toHaveBeenCalledTimes(2);
            expect(vi.mocked(formatRelativeTime).mock.calls.length).toBeLessThan(40);
        } finally {
            now.mockRestore();
        }
    });

    it('does not restart a subscription on a tick', async () => {
        show({ datetime: T - 5 * MIN });
        render(<RelativeTime datetime={T - 3 * HOUR} locale="en" timeZone="UTC" />);
        await settle(190_000);
        expect(vi.mocked(subscribeRelativeTimeClock)).toHaveBeenCalledTimes(2);
    });
});

describe('RelativeTime types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no tabIndex, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof RelativeTime>[0]>[] = [
            // @ts-expect-error — the element writes its own `tabIndex`, `0` when it can be focused and none otherwise
            { tabIndex: 0 },
        ];
        expect(written).toHaveLength(1);
    });
});
