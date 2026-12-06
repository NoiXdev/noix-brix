import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDebouncedCallback } from './useDebouncedCallback';

afterEach(() => {
    vi.useRealTimers();
});

describe('useDebouncedCallback', () => {
    it('calls once, with the last arguments, after the quiet period', () => {
        vi.useFakeTimers();
        const fn = vi.fn();
        const { result } = renderHook(() => useDebouncedCallback(fn, 250));

        act(() => {
            result.current('a');
            vi.advanceTimersByTime(100);
            result.current('ab');
            vi.advanceTimersByTime(249);
        });
        expect(fn).not.toHaveBeenCalled();

        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(fn).toHaveBeenCalledTimes(1);
        expect(fn).toHaveBeenCalledWith('ab');
    });

    it('calls the callback of the latest render, and keeps one stable function', () => {
        vi.useFakeTimers();
        const first = vi.fn();
        const second = vi.fn();
        const { result, rerender } = renderHook(({ fn }) => useDebouncedCallback(fn, 50), {
            initialProps: { fn: first },
        });
        const stable = result.current;

        act(() => result.current('x'));
        rerender({ fn: second });
        act(() => {
            vi.advanceTimersByTime(60);
        });

        expect(result.current).toBe(stable);
        expect(first).not.toHaveBeenCalled();
        expect(second).toHaveBeenCalledWith('x');
    });

    it('drops a pending call when the component goes away', () => {
        vi.useFakeTimers();
        const fn = vi.fn();
        const { result, unmount } = renderHook(() => useDebouncedCallback(fn, 50));

        act(() => result.current('x'));
        unmount();
        vi.advanceTimersByTime(100);

        expect(fn).not.toHaveBeenCalled();
    });
});
