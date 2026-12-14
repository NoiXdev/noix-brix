import { DEFAULT_UI_LABELS, type UiLabels } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { computed, createSSRApp, defineComponent, h, nextTick, provide, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it, vi } from 'vitest';
import { createUiLabels, provideUiLabels, useUiLabels } from './labels';

const Reader = defineComponent({
    setup() {
        const labels = useUiLabels();

        return () => h('p', labels.value.updateReload + '|' + labels.value.dismiss);
    },
});

describe('ui labels in a component tree', () => {
    it('returns the English defaults without a provider', () => {
        expect(mount(Reader).text()).toBe('Reload|Dismiss notice');
    });

    it('overrides only the provided keys, and follows a reactive source', async () => {
        const source = ref<Partial<UiLabels>>({ updateReload: 'Neu laden' });
        const Parent = defineComponent({
            setup() {
                provideUiLabels(source);

                return () => h(Reader);
            },
        });
        const wrapper = mount(Parent);

        expect(wrapper.text()).toBe('Neu laden|Dismiss notice');

        source.value = { updateReload: 'Jetzt neu laden', dismiss: 'Schließen' };
        await wrapper.vm.$nextTick();

        expect(wrapper.text()).toBe('Jetzt neu laden|Schließen');
    });

    it('accepts a getter as the source', () => {
        const Parent = defineComponent({
            setup() {
                provideUiLabels(() => ({ dismiss: 'Got it' }));

                return () => h(Reader);
            },
        });

        expect(mount(Parent).text()).toBe('Reload|Got it');
    });

    it('hands a consumer without a provider the whole of the defaults', () => {
        let seen: UiLabels | undefined;
        const Probe = defineComponent({
            setup() {
                seen = useUiLabels().value;

                return () => h('p');
            },
        });
        mount(Probe);

        expect(seen).toEqual(DEFAULT_UI_LABELS);
    });

    it('follows a getter source when what it reads changes', async () => {
        const word = ref('Got it');
        const Parent = defineComponent({
            setup() {
                provideUiLabels(() => ({ dismiss: word.value }));

                return () => h(Reader);
            },
        });
        const wrapper = mount(Parent);
        expect(wrapper.text()).toBe('Reload|Got it');

        word.value = 'Okay';
        await wrapper.vm.$nextTick();

        expect(wrapper.text()).toBe('Reload|Okay');
    });

    it('keeps the default when a provided key is explicitly undefined', () => {
        const Parent = defineComponent({
            setup() {
                provideUiLabels({ dismiss: undefined, updateReload: 'Refresh' });

                return () => h(Reader);
            },
        });

        expect(mount(Parent).text()).toBe('Refresh|Dismiss notice');
    });

    it('merges a nested provider against the defaults, not against its parent (deliberate)', () => {
        const Inner = defineComponent({
            setup() {
                provideUiLabels({ dismiss: 'Inner' });

                return () => h(Reader);
            },
        });
        const Outer = defineComponent({
            setup() {
                provideUiLabels({ updateReload: 'Outer reload' });

                return () => h(Inner);
            },
        });

        // The outer override of updateReload is gone below the inner provider.
        expect(mount(Outer).text()).toBe('Reload|Inner');
    });
});

const CopyReader = defineComponent({
    setup() {
        const labels = useUiLabels();

        return () => h('p', labels.value.copy + '|' + labels.value.copied);
    },
});

describe('labels installed once with createUiLabels', () => {
    // The German values stand for an application's own wording (see CLAUDE.md, Language).
    it('installs the labels for the whole application', () => {
        const wrapper = mount(CopyReader, {
            global: { plugins: [createUiLabels({ copy: 'Kopieren' })] },
        });

        expect(wrapper.text()).toBe('Kopieren|Copied');
    });

    it('follows a ref', async () => {
        const source = ref<Partial<UiLabels>>({ copy: 'Kopieren' });
        const wrapper = mount(CopyReader, { global: { plugins: [createUiLabels(source)] } });
        expect(wrapper.text()).toBe('Kopieren|Copied');

        source.value = { copy: 'Copy it', copied: 'Kopiert' };
        await nextTick();

        expect(wrapper.text()).toBe('Copy it|Kopiert');
    });

    it('follows a getter', async () => {
        const word = ref('Kopieren');
        const wrapper = mount(CopyReader, {
            global: { plugins: [createUiLabels(() => ({ copy: word.value }))] },
        });
        expect(wrapper.text()).toBe('Kopieren|Copied');

        word.value = 'Duplicate';
        await nextTick();

        expect(wrapper.text()).toBe('Duplicate|Copied');
    });

    // Fails if: a nested provider starts layering over the application's labels, which would
    // change what an existing nested provideUiLabels shows (an owner decision, not taken).
    it('is replaced below by provideUiLabels', () => {
        const Inner = defineComponent({
            setup() {
                provideUiLabels({ copied: 'Done' });

                return () => h(CopyReader);
            },
        });
        const wrapper = mount(Inner, {
            global: { plugins: [createUiLabels({ copy: 'Kopieren' })] },
        });

        expect(wrapper.text()).toBe('Copy|Done');
    });

    it('keeps the defaults without it', () => {
        expect(mount(CopyReader).text()).toBe('Copy|Copied');
    });

    it('provides under the shared registry symbol', () => {
        const Probe = defineComponent({
            setup() {
                return () => h('p');
            },
        });
        const wrapper = mount(Probe, {
            global: { plugins: [createUiLabels({ copy: 'Kopieren' })] },
        });
        const provides = wrapper.vm.$.appContext.provides as Record<symbol, unknown>;
        const seen = provides[Symbol.for('noix.brix.ui-label-overrides')] as {
            value: Partial<UiLabels>;
        };

        expect(seen.value.copy).toBe('Kopieren');
    });

    it('renders on the server', async () => {
        const app = createSSRApp(CopyReader).use(createUiLabels({ copied: 'Kopiert' }));

        expect(await renderToString(app)).toBe('<p>Copy|Kopiert</p>');
    });
});

describe('the injection key', () => {
    it('is the shared registry symbol, so a second copy of the package still finds the labels', async () => {
        const Parent = defineComponent({
            setup() {
                // What another copy of this module would provide under.
                provide(
                    Symbol.for('noix.brix.ui-label-overrides'),
                    computed(() => ({ dismiss: 'Provided elsewhere' })),
                );

                return () => h(Reader);
            },
        });

        expect(mount(Parent).text()).toBe('Reload|Provided elsewhere');
    });

    // This holds only while Vitest externalises `vue`, so `resetModules` re-evaluates
    // `./labels` but both copies share one Vue. If Vue were inlined, the reset would create a
    // second Vue and `provide`/`inject` would fail outright: a false failure here, not a false
    // pass, but worth knowing before debugging the key.
    it('survives a fresh module instance: provided by one copy, read by another', async () => {
        vi.resetModules();
        const other = await import('./labels');
        expect(other.useUiLabels).not.toBe(useUiLabels);

        const Parent = defineComponent({
            setup() {
                other.provideUiLabels({ dismiss: 'From the other copy' });

                return () => h(Reader);
            },
        });

        expect(mount(Parent).text()).toBe('Reload|From the other copy');
    });

    it('uses the registry symbol, so two copies of the package share one key', () => {
        const source = readFileSync(resolve(__dirname, 'lib/labelOverrides.ts'), 'utf8');
        expect(source).toContain("Symbol.for('noix.brix.ui-label-overrides')");
    });
});
