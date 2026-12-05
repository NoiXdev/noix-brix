import { toast } from '@noix-dev/brix-core';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useToasts } from './toasts';

describe('useToasts', () => {
    it('re-renders when the core store changes', () => {
        const { result } = renderHook(() => useToasts());
        const before = result.current.length;

        act(() => {
            toast.success('Saved');
        });

        expect(result.current.length).toBe(before + 1);
        expect(result.current[0]?.title).toBe('Saved');
    });
});
