import { afterEach, describe, expect, it } from 'vitest';
import { TOAST_MAX, apiErrorMessage, toast, useToasts } from './toast';

describe('toast queue', () => {
    afterEach(() => toast.clear());

    it('adds successes newest first', () => {
        toast.success('First');
        toast.success('Second', { to: '/jobs/7', label: 'Open the job →' });

        const list = useToasts().value;
        expect(list.map((item) => item.title)).toEqual(['Second', 'First']);
        expect(list[0]).toMatchObject({ kind: 'success', message: null });
        expect(list[0]?.link).toEqual({ to: '/jobs/7', label: 'Open the job →' });
        expect(list[1]?.link).toBeNull();
    });

    it('drops the oldest beyond the limit', () => {
        for (const title of ['a', 'b', 'c', 'd']) {
            toast.success(title);
        }

        const list = useToasts().value;
        expect(list).toHaveLength(TOAST_MAX);
        expect(list.map((item) => item.title)).toEqual(['d', 'c', 'b']);
    });

    it('keeps an error without a message as null, so the host can word the fallback', () => {
        toast.error('Saving failed');
        toast.error('Deleting failed', 'The job is closed.');

        const [custom, bare] = useToasts().value;
        expect(bare).toMatchObject({ kind: 'error', message: null, link: null });
        expect(custom?.message).toBe('The job is closed.');
    });

    it('dismisses by id and clears', () => {
        toast.success('a');
        toast.success('b');
        const [b, a] = useToasts().value;

        toast.dismiss(b!.id);
        expect(useToasts().value.map((item) => item.id)).toEqual([a!.id]);

        toast.clear();
        expect(useToasts().value).toEqual([]);
    });

    it('never hands an id out twice, not even after a clear', () => {
        toast.success('a');
        const first = useToasts().value[0]!.id;
        toast.clear();
        toast.success('b');

        expect(useToasts().value[0]!.id).toBeGreaterThan(first);
    });

    it('treats dismissing an id that is not there as nothing at all', () => {
        toast.success('a');
        const before = useToasts().value;

        toast.dismiss(987_654);
        expect(useToasts().value).toBe(before);
    });

    it('hands out a read-only view', () => {
        toast.success('a');
        const list = useToasts();

        // @ts-expect-error the view is readonly
        list.value = [];
        expect(useToasts().value).toHaveLength(1);
    });
});

describe('apiErrorMessage', () => {
    it('reads the message of an API error body', () => {
        expect(apiErrorMessage({ message: 'Nope' })).toBe('Nope');
    });

    it('answers null when the body carries no usable message', () => {
        expect(apiErrorMessage(undefined)).toBeNull();
        expect(apiErrorMessage(null)).toBeNull();
        expect(apiErrorMessage('boom')).toBeNull();
        expect(apiErrorMessage({ message: 3 })).toBeNull();
        expect(apiErrorMessage({ message: '' })).toBeNull();
    });
});
