import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { defineComponent, h, nextTick, ref, type Ref } from 'vue';
import { provideDateFieldGuard, type DateFieldGuard } from './dateFieldGuard';
import { useDateField } from './useDateField';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

interface Field {
    error: Ref<boolean>;
    input: HTMLInputElement | null;
    reseed: Mock<() => void>;
}

const blank = (): Field => ({
    error: undefined as unknown as Ref<boolean>,
    input: null,
    reseed: vi.fn(),
});

// One date field as a picker keeps it: an input, and the state `useDateField` hangs around it.
function fieldComponent(field: Field) {
    return defineComponent({
        setup() {
            const state = useDateField(
                () => field.input,
                () => field.reseed(),
            );
            field.error = state.error;
            return () =>
                h('input', {
                    ref: (el) => {
                        field.input = el as HTMLInputElement | null;
                    },
                });
        },
    });
}

// A host that provides the guard. The fields render in the order given, which is their
// document order and, on first mount, their registration order.
function mountHost(fields: Field[], labels: Record<string, string> = {}) {
    let guard!: DateFieldGuard;
    const children = fields.map(fieldComponent);
    const host = defineComponent({
        setup() {
            provideUiLabels(labels);
            guard = provideDateFieldGuard();
            return () =>
                h(
                    'div',
                    children.map((child) => h(child)),
                );
        },
    });
    mounted.push(mount(host, { attachTo: document.body }));
    return guard;
}

describe('dateFieldGuard', () => {
    it('is valid when no field is registered', () => {
        expect(mountHost([]).ensureValid()).toBe(true);
    });

    it('is valid when every registered field is clear', () => {
        expect(mountHost([blank(), blank()]).ensureValid()).toBe(true);
    });

    it('refuses with two fields in error and focuses the first in document order', async () => {
        const first = blank();
        const second = blank();
        let guard!: DateFieldGuard;
        const showFirst = ref(false);
        const firstChild = fieldComponent(first);
        const secondChild = fieldComponent(second);
        const host = defineComponent({
            setup() {
                guard = provideDateFieldGuard();
                // The earlier field mounts second: it registers last but sits first in the
                // document, so registration order and document order disagree.
                return () => h('div', [showFirst.value ? h(firstChild) : null, h(secondChild)]);
            },
        });
        mounted.push(mount(host, { attachTo: document.body }));
        showFirst.value = true;
        await nextTick();
        first.error.value = true;
        second.error.value = true;

        expect(guard.ensureValid()).toBe(false);
        expect(document.activeElement).toBe(first.input);
        expect(first.input?.compareDocumentPosition(second.input as Node)).toBe(
            Node.DOCUMENT_POSITION_FOLLOWING,
        );
    });

    it('focuses the field in error when only the later one is', () => {
        const first = blank();
        const second = blank();
        const guard = mountHost([first, second]);
        second.error.value = true;

        expect(guard.ensureValid()).toBe(false);
        expect(document.activeElement).toBe(second.input);
    });

    it('reset reseeds every field, and a reseed that drops the error unblocks the guard', () => {
        const first = blank();
        const second = blank();
        const guard = mountHost([first, second]);
        first.error.value = true;
        second.error.value = true;
        for (const field of [first, second]) {
            field.reseed.mockImplementation(() => {
                field.error.value = false;
            });
        }

        expect(guard.ensureValid()).toBe(false);
        guard.reset();

        expect(first.reseed).toHaveBeenCalledTimes(1);
        expect(second.reseed).toHaveBeenCalledTimes(1);
        expect(guard.ensureValid()).toBe(true);
    });

    it('stops counting a field once it is removed', async () => {
        const field = blank();
        const shown = ref(true);
        const child = fieldComponent(field);
        let guard!: DateFieldGuard;
        const host = defineComponent({
            setup() {
                guard = provideDateFieldGuard();
                return () => h('div', shown.value ? [h(child)] : []);
            },
        });
        mounted.push(mount(host, { attachTo: document.body }));
        field.error.value = true;
        expect(guard.ensureValid()).toBe(false);

        shown.value = false;
        await nextTick();

        expect(guard.ensureValid()).toBe(true);
    });
});

describe('useDateField', () => {
    it('sets the input validity synchronously when the error turns true, and clears it', () => {
        const field = blank();
        mountHost([field]);
        const spy = vi.spyOn(field.input as HTMLInputElement, 'setCustomValidity');

        // No await in either step: a prop would reach the input only on the next render, and
        // an Enter that commits invalid text needs the validity in place before the submit.
        field.error.value = true;
        expect(spy).toHaveBeenLastCalledWith(DEFAULT_UI_LABELS.dateInvalid);
        expect(field.input?.validationMessage).toBe(DEFAULT_UI_LABELS.dateInvalid);

        field.error.value = false;
        expect(spy).toHaveBeenLastCalledWith('');
        expect(field.input?.validationMessage).toBe('');
    });

    it('uses the host-provided label for the message', () => {
        const field = blank();
        mountHost([field], { dateInvalid: 'Not a real date' });

        field.error.value = true;

        expect(field.input?.validationMessage).toBe('Not a real date');
    });
});
