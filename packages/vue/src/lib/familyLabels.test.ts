import { DEFAULT_UI_LABELS, type UiLabels } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import { createUiLabels, provideUiLabels, useUiLabels } from '../labels';
import { useFamilyLabels } from './familyLabels';
import { useLabelOverrides } from './labelOverrides';

const FAMILY = Object.freeze({ toastOpen: DEFAULT_UI_LABELS.toastOpen });

const Reader = defineComponent({
    setup() {
        const labels = useFamilyLabels(FAMILY);

        return () => h('p', labels.value.toastOpen);
    },
});

function under(labels: Parameters<typeof provideUiLabels>[0], child = Reader) {
    return defineComponent({
        setup() {
            provideUiLabels(labels);

            return () => h(child);
        },
    });
}

describe('useFamilyLabels', () => {
    it('reads the default with no provider', () => {
        expect(mount(Reader).text()).toBe(DEFAULT_UI_LABELS.toastOpen);
    });

    it('reads an override through the provider', () => {
        expect(mount(under({ toastOpen: 'Show' })).text()).toBe('Show');
    });

    it('reads an override installed with createUiLabels', () => {
        const wrapper = mount(Reader, {
            global: { plugins: [createUiLabels({ toastOpen: 'Show' })] },
        });
        expect(wrapper.text()).toBe('Show');
    });

    it('shows the default again below a nested provider with other keys', () => {
        const Inner = under({ dismiss: 'Gone' });
        expect(mount(under({ toastOpen: 'Show' }, Inner)).text()).toBe(DEFAULT_UI_LABELS.toastOpen);
    });

    it('follows a ref that is swapped', async () => {
        const source = ref<Partial<UiLabels>>({ toastOpen: 'Show' });
        const wrapper = mount(under(source));
        expect(wrapper.text()).toBe('Show');

        source.value = { toastOpen: 'View' };
        await nextTick();
        expect(wrapper.text()).toBe('View');

        source.value = {};
        await nextTick();
        expect(wrapper.text()).toBe(DEFAULT_UI_LABELS.toastOpen);
    });

    it('keeps the default for an override given as undefined', () => {
        expect(mount(under({ toastOpen: undefined })).text()).toBe(DEFAULT_UI_LABELS.toastOpen);
    });

    it('returns exactly the keys of the family', () => {
        let seen: object | undefined;
        const Probe = defineComponent({
            setup() {
                seen = useFamilyLabels(FAMILY).value;

                return () => h('p');
            },
        });
        mount(under({ toastOpen: 'Show', dismiss: 'Gone' }, Probe));
        expect(seen).toEqual({ toastOpen: 'Show' });
    });

    it('leaves useUiLabels() the whole table under the same provider, the override applied', () => {
        let seen: UiLabels | undefined;
        const Probe = defineComponent({
            setup() {
                seen = useUiLabels().value;

                return () => h('p');
            },
        });
        mount(under({ toastOpen: 'Show' }, Probe));
        expect(Object.keys(seen ?? {})).toHaveLength(Object.keys(DEFAULT_UI_LABELS).length);
        expect(seen).toEqual({ ...DEFAULT_UI_LABELS, toastOpen: 'Show' });
    });
});

describe('useLabelOverrides', () => {
    it('is an empty object with no provider', () => {
        let seen: Partial<UiLabels> | undefined;
        const Probe = defineComponent({
            setup() {
                seen = useLabelOverrides().value;

                return () => h('p');
            },
        });
        mount(Probe);
        expect(seen).toEqual({});
    });

    it('carries the cleaned overrides, not a merged table', () => {
        let seen: Partial<UiLabels> | undefined;
        const Probe = defineComponent({
            setup() {
                seen = useLabelOverrides().value;

                return () => h('p');
            },
        });
        mount(under({ toastOpen: 'Show', dismiss: undefined }, Probe));
        expect(seen).toEqual({ toastOpen: 'Show' });
    });
});

describe('useUiLabels, merged once per provider value', () => {
    function probes(count: number) {
        const seen: UiLabels[] = [];
        const Probe = defineComponent({
            setup() {
                const labels = useUiLabels();

                return () => {
                    seen.push(labels.value);

                    return h('p', labels.value.toastOpen);
                };
            },
        });
        const Many = defineComponent({
            setup() {
                return () =>
                    h(
                        'div',
                        Array.from({ length: count }, () => h(Probe)),
                    );
            },
        });

        return { seen, Many };
    }

    it('hands two callers under one provider the identical object', () => {
        const { seen, Many } = probes(2);
        mount(under({ toastOpen: 'Show' }, Many));
        expect(seen).toHaveLength(2);
        expect(seen[0]).toBe(seen[1]);
    });

    it('hands callers with no provider one shared object', () => {
        const { seen, Many } = probes(2);
        mount(Many);
        expect(seen[0]).toBe(seen[1]);
        expect(seen[0]).toEqual(DEFAULT_UI_LABELS);
    });

    it('gives a new object when the provider value changes', async () => {
        const source = ref<Partial<UiLabels>>({ toastOpen: 'Show' });
        const { seen, Many } = probes(2);
        const wrapper = mount(under(source, Many));
        const before = seen[0];

        source.value = { toastOpen: 'View' };
        await nextTick();
        expect(wrapper.text()).toBe('ViewView');
        const after = seen.slice(2);
        expect(after).toHaveLength(2);
        expect(after[0]).not.toBe(before);
        expect(after[0]).toBe(after[1]);
        expect(after[0]?.toastOpen).toBe('View');
    });
});
