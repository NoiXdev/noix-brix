import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, getCurrentInstance, h } from 'vue';
import { emitAnswer } from './emitAnswer';

let answered: Promise<void> | undefined;
const Part = defineComponent({
    emits: ['submit'],
    setup(_, { emit }) {
        const instance = getCurrentInstance();
        return () =>
            h('button', {
                onClick: () => {
                    answered = emitAnswer(instance, 'onSubmit', () => emit('submit', 'body'));
                },
            });
    },
});
const at = (onSubmit?: unknown, errorHandler = vi.fn()) =>
    mount(Part, { props: { onSubmit } as never, global: { config: { errorHandler } } });

describe('emitAnswer', () => {
    it('answers nothing without a listener, or for one that returns no promise', async () => {
        const none = at();
        await none.trigger('click');
        expect(answered).toBeUndefined();
        expect(none.emitted('submit')).toEqual([['body']]);
        const plain = vi.fn(() => 3);
        await at(plain).trigger('click');
        expect(plain).toHaveBeenCalledExactlyOnceWith('body');
        expect(answered).toBeUndefined();
    });

    it('settles once every listener’s promise has, and calls each once', async () => {
        let settle!: () => void;
        const slow = vi.fn(() => new Promise<void>((resolve) => (settle = resolve)));
        const quick = vi.fn(async () => {});
        const wrapper = at([slow, quick]);
        await wrapper.trigger('click');
        const done = vi.fn();
        void answered!.then(done);
        await new Promise((resolve) => setTimeout(resolve, 5));
        expect(done).not.toHaveBeenCalled();
        settle();
        await answered;
        expect([slow.mock.calls.length, quick.mock.calls.length]).toEqual([1, 1]);
        expect(wrapper.emitted('submit')).toHaveLength(1);
    });

    it('leaves a rejection and a throw to the application, and is done after either', async () => {
        for (const fails of [
            () => Promise.reject(new Error('offline')),
            () => {
                throw new Error('offline');
            },
        ]) {
            const errorHandler = vi.fn();
            await at(fails, errorHandler).trigger('click');
            await expect(answered).resolves.toBeUndefined();
            expect(errorHandler).toHaveBeenCalledTimes(1);
        }
    });

    it('gives the listener back as it was', async () => {
        const listener = vi.fn(async () => {});
        const wrapper = at(listener);
        await wrapper.trigger('click');
        expect(wrapper.vm.$.vnode.props!.onSubmit).toBe(listener);
    });
});
