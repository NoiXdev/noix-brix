import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useControllableState } from './useControllableState';

describe('useControllableState', () => {
    it('holds its own state when no value is given, and reports changes', () => {
        const onChange = vi.fn();
        const { result } = renderHook(() => useControllableState({ defaultValue: 'a', onChange }));
        expect(result.current[0]).toBe('a');

        act(() => result.current[1]('b'));

        expect(result.current[0]).toBe('b');
        expect(onChange).toHaveBeenCalledWith('b');
    });

    it('shows the given value and does not keep its own', () => {
        const onChange = vi.fn();
        const { result } = renderHook(() =>
            useControllableState({ value: 'a', defaultValue: 'z', onChange }),
        );

        act(() => result.current[1]('b'));

        expect(result.current[0]).toBe('a');
        expect(onChange).toHaveBeenCalledWith('b');
    });

    it('follows the parent when the given value changes', () => {
        const { result, rerender } = renderHook(
            ({ value }: { value: string }) => useControllableState({ value, defaultValue: 'z' }),
            { initialProps: { value: 'a' } },
        );

        rerender({ value: 'c' });

        expect(result.current[0]).toBe('c');
    });

    it('ends at the last of two sequential calls in one act, and reports both', () => {
        const onChange = vi.fn();
        const { result } = renderHook(() => useControllableState({ defaultValue: 'a', onChange }));

        act(() => {
            result.current[1]('b');
            result.current[1]('a');
        });

        expect(result.current[0]).toBe('a');
        expect(onChange.mock.calls).toEqual([['b'], ['a']]);
    });

    it('keeps the setter stable across renders', () => {
        const { result, rerender } = renderHook(() => useControllableState({ defaultValue: 'a' }));
        const first = result.current[1];

        rerender();

        expect(result.current[1]).toBe(first);
    });
});
