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

    describe('with latch', () => {
        type Props = { value?: string };
        const hook = (initial: Props) =>
            renderHook(
                ({ value }: Props) =>
                    useControllableState({ value, defaultValue: 'z', latch: true }),
                { initialProps: initial },
            );

        it('shows undefined once a defined value has been given and then taken away', () => {
            const { result, rerender } = hook({ value: undefined });
            act(() => result.current[1]('b'));
            rerender({ value: 'b' });
            rerender({ value: undefined });
            expect(result.current[0]).toBeUndefined();
        });

        it('stays uncontrolled while no defined value has been given', () => {
            const { result, rerender } = hook({ value: undefined });
            act(() => result.current[1]('b'));
            rerender({ value: undefined });
            expect(result.current[0]).toBe('b');
        });

        it('leaves the hook unchanged without the option: undefined hands the state back', () => {
            const { result, rerender } = renderHook(
                ({ value }: Props) => useControllableState({ value, defaultValue: 'z' }),
                { initialProps: { value: 'a' } as Props },
            );
            rerender({ value: undefined });
            expect(result.current[0]).toBe('z');
        });
    });

    describe('with keepOnRelease', () => {
        type Props = { value?: string; latch?: boolean };
        const hook = (initial: Props, onChange?: (next: string) => void) =>
            renderHook(
                ({ value, latch }: Props) =>
                    useControllableState({
                        value,
                        defaultValue: 'z',
                        onChange,
                        latch,
                        keepOnRelease: true,
                    }),
                { initialProps: initial },
            );

        it('hands over the last value given, not the default', () => {
            const { result, rerender } = hook({ value: 'a' });
            rerender({ value: 'b' });
            rerender({ value: undefined });
            expect(result.current[0]).toBe('b');
        });

        it('hands over the first value when it is released on the second render', () => {
            const { result, rerender } = hook({ value: 'a' });
            rerender({ value: undefined });
            expect(result.current[0]).toBe('a');
        });

        it('keeps a change made after the release, and reports it once', () => {
            const onChange = vi.fn();
            const { result, rerender } = hook({ value: 'a' }, onChange);
            rerender({ value: undefined });

            act(() => result.current[1]('c'));

            expect(result.current[0]).toBe('c');
            expect(onChange.mock.calls).toEqual([['c']]);
        });

        it('starts from the default when no value is ever given', () => {
            const { result } = hook({ value: undefined });
            expect(result.current[0]).toBe('z');
        });

        it('lets latch win: a latched hook shows the withdrawn value as undefined', () => {
            const { result, rerender } = hook({ value: 'a', latch: true });
            rerender({ value: undefined, latch: true });
            expect(result.current[0]).toBeUndefined();
        });
    });

    it('hands the state back at its default on a release, without keepOnRelease', () => {
        const { result, rerender } = renderHook(
            ({ value }: { value?: string }) => useControllableState({ value, defaultValue: 'z' }),
            { initialProps: { value: 'a' } as { value?: string } },
        );
        rerender({ value: 'b' });
        rerender({ value: undefined });
        expect(result.current[0]).toBe('z');
    });
});
