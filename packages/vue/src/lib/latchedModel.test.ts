import { describe, expect, it } from 'vitest';
import { ref } from 'vue';
import { latchedModel } from './latchedModel';

describe('latchedModel', () => {
    it('keeps its own value while the parent has never given one', () => {
        const given = ref<string | undefined>(undefined);
        const model = latchedModel(() => given.value);
        expect(model.current.value).toBeUndefined();
        model.set('b');
        expect(model.current.value).toBe('b');
    });

    it('starts on the given start value', () => {
        const model = latchedModel<boolean>(() => undefined, false);
        expect(model.current.value).toBe(false);
    });

    it('shows the parent value and writes nothing of its own', () => {
        const given = ref<string | undefined>('a');
        const model = latchedModel(() => given.value);
        model.set('b');
        expect(model.current.value).toBe('a');
    });

    it('shows a later undefined as nothing, once the parent has given a value', () => {
        const given = ref<string | undefined>('a');
        const model = latchedModel(() => given.value);
        given.value = undefined;
        expect(model.current.value).toBeUndefined();
        model.set('b');
        expect(model.current.value).toBeUndefined();
    });

    it('does not hand back its own value when the parent takes over and clears it', () => {
        const given = ref<string | undefined>(undefined);
        const model = latchedModel(() => given.value);
        model.set('b');
        // The parent follows the change, as a v-model does, and later resets it.
        given.value = 'b';
        given.value = undefined;
        expect(model.current.value).toBeUndefined();
    });
});
