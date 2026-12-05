import { toast } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { useToasts } from './toasts';

describe('useToasts', () => {
    afterEach(() => toast.clear());

    it('follows the core store', async () => {
        const live = useToasts();
        toast.success('Saved');
        await nextTick();
        expect(live.value[0]!.title).toBe('Saved');
    });

    it('starts from what is already queued', async () => {
        toast.success('Earlier');
        await nextTick();

        expect(useToasts().value.map((item) => item.title)).toEqual(['Earlier']);
    });

    it('hands out a read-only view', () => {
        const list = useToasts();

        // @ts-expect-error the view is readonly
        list.value = [];
        expect(useToasts().value).toBeDefined();
    });
});
