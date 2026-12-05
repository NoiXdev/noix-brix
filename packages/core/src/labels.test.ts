import { mount } from '@vue/test-utils';
import { computed, defineComponent, h, provide, ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import {
    DEFAULT_UI_LABELS,
    formatLabel,
    provideUiLabels,
    useUiLabels,
    type UiLabels,
} from './labels';

const Reader = defineComponent({
    setup() {
        const labels = useUiLabels();

        return () => h('p', labels.value.updateReload + '|' + labels.value.dismiss);
    },
});

describe('ui labels', () => {
    it('returns the English defaults without a provider', () => {
        const wrapper = mount(Reader);

        expect(wrapper.text()).toBe('Reload|Dismiss notice');
        expect(DEFAULT_UI_LABELS.toastOpen).toBe('Open →');
        expect(DEFAULT_UI_LABELS.idleTimerMinutes).toBe('min');
        expect(DEFAULT_UI_LABELS.idleTimerSeconds).toBe('s');
    });

    // An error toast that is given no words of its own shows this; the toast module holds no copy.
    it('ships the wording of the fallback an error toast shows', () => {
        expect(DEFAULT_UI_LABELS.writeError).toBe('Something went wrong. Please try again.');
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

    it('ships the English pager copy as defaults', () => {
        expect(DEFAULT_UI_LABELS.pagerRange).toBe('{from}–{to} of {total}');
        expect(DEFAULT_UI_LABELS.pagerEmpty).toBe('0 entries');
        expect(DEFAULT_UI_LABELS.pagerPerPage).toBe('{size} per page');
        expect(DEFAULT_UI_LABELS.pagerShowAll).toBe('Show all (max. 500)');
        expect(DEFAULT_UI_LABELS.pagerShowAllConfirm).toBe('Load all');
        expect(DEFAULT_UI_LABELS.pagerShowAllCancel).toBe('Cancel');
    });

    // The two arrows show a glyph and no words, so the contract has to hold their names, and
    // the position text takes its two numbers from a template like the range does.
    it('ships the pager position and the names of its two arrows', () => {
        expect(DEFAULT_UI_LABELS.pagerPage).toBe('Page {current} / {last}');
        expect(DEFAULT_UI_LABELS.pagerPrevious).toBe('Previous page');
        expect(DEFAULT_UI_LABELS.pagerNext).toBe('Next page');
        expect(formatLabel(DEFAULT_UI_LABELS.pagerPage, { current: 2, last: 4 })).toBe(
            'Page 2 / 4',
        );
    });

    it('ships the shared button and menu copy as defaults', () => {
        expect(DEFAULT_UI_LABELS).toMatchObject({
            cancel: 'Cancel',
            close: 'Close',
            reset: 'Reset',
            moreActions: 'More actions',
            revealMore: 'Show more',
            hideMore: 'Show fewer',
        });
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

    it('freezes the defaults so nobody can rewrite them for every consumer', () => {
        expect(Object.isFrozen(DEFAULT_UI_LABELS)).toBe(true);
        expect(() => {
            (DEFAULT_UI_LABELS as UiLabels).dismiss = 'hacked';
        }).toThrow(TypeError);
        expect(DEFAULT_UI_LABELS.dismiss).toBe('Dismiss notice');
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

    // UntilDatePicker's button text: the English default, and the German catalogue's wording.
    it('ships the open-end label of the until picker in both languages', async () => {
        expect(DEFAULT_UI_LABELS.dateOpenEnd).toBe('until today');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.dateOpenEnd).toBe('bis heute');
    });

    it('ships the crop-variant wording', () => {
        expect(DEFAULT_UI_LABELS.cropVariants).toBe('Variants');
        expect(DEFAULT_UI_LABELS.cropAspectRatio).toBe('Aspect ratio');
        expect(DEFAULT_UI_LABELS.cropRatioOnly).toBe('Only {ratio}');
        expect(DEFAULT_UI_LABELS.cropVariantAuto).toBe('auto');
        expect(DEFAULT_UI_LABELS.cropVariantsStatus).toBe('{set} of {total} set');
        expect(DEFAULT_UI_LABELS.cropVariantsPending).toBe(
            'Not set: {names}. Each is cropped centred.',
        );
        expect(DEFAULT_UI_LABELS.cropApplyAll).toBe('Apply {count} crops');
    });

    // The file-upload wording that is not the crop dialog's: the dropzone, the preview and the
    // actions under it. The crop dialog's own strings were already in the contract.
    it('ships the file-upload copy in both languages', async () => {
        expect(DEFAULT_UI_LABELS).toMatchObject({
            uploadHint: 'JPG, PNG or PDF · max. {max}',
            uploadRecrop: 'Adjust crop',
            uploadRemove: 'Remove',
            uploadConverting: 'Converting PDF…',
            uploadConvertError: 'PDF conversion failed.',
            uploadDropzone: 'Choose a file or drag it here',
            uploadPreviewPending: 'Creating preview…',
        });
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.uploadDropzone).toBe('Datei wählen oder hierher ziehen');
        expect(de.uploadRemove).toBe('Entfernen');
    });

    // This case asserts only what nothing else can, and the rest is deliberately left to the
    // generic cases in `catalogues.test.ts`, which are stronger because they cover every key:
    // "covers every contract key in both languages" (presence), "mirrors the English defaults
    // exactly" (en.json against the defaults), "keeps the same placeholders in both languages"
    // and "has no empty string in either catalogue". A first form of this case restated all four
    // per key, and one of those restatements could not fail for what its name claimed — it read
    // the placeholder off the defaults and off German while asserting that a rename "on one side
    // only" would be caught, which left English unchecked.
    //
    // A key in the INTERFACE and nowhere else is `pnpm typecheck`'s: `DEFAULT_UI_LABELS` is
    // annotated `Readonly<UiLabels>` over an object literal, so a missing or an excess key is a
    // type error, and Vitest does not typecheck.
    //
    // Fails if: a comment key is dropped from the defaults (the count), the warning loses its
    // placeholder, or its English sentence changes.
    it('ships eleven comment keys, and one warning that carries the level label inside it', () => {
        const keys = Object.keys(DEFAULT_UI_LABELS).filter((key) => key.startsWith('comments'));

        expect(keys).toHaveLength(11);
        expect(DEFAULT_UI_LABELS.commentsExternalWarning).toContain('{label}');
        expect(
            formatLabel(DEFAULT_UI_LABELS.commentsExternalWarning, { label: 'Everyone involved' }),
        ).toBe('Leaves the house. Everyone involved sees this comment.');
    });

    it('ships no German in the defaults', () => {
        expect(Object.values(DEFAULT_UI_LABELS).join(' ')).not.toMatch(/[äöüß]/i);
    });
});

describe('the injection key', () => {
    it('is the shared registry symbol, so a second copy of the package still finds the labels', async () => {
        const Parent = defineComponent({
            setup() {
                // What another copy of this module would provide under.
                provide(
                    Symbol.for('noix.brix.ui-labels'),
                    computed(() => ({ ...DEFAULT_UI_LABELS, dismiss: 'Provided elsewhere' })),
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
});

describe('formatLabel', () => {
    it('fills every placeholder, repeats included', () => {
        expect(formatLabel('{from}–{to} of {total}', { from: 26, to: 50, total: 312 })).toBe(
            '26–50 of 312',
        );
        expect(formatLabel('{n}/{n}', { n: 1 })).toBe('1/1');
    });

    it('leaves an unknown placeholder as written', () => {
        expect(formatLabel('{size} per page', {})).toBe('{size} per page');
    });

    it('does not resolve a placeholder from the prototype chain', () => {
        expect(formatLabel('{toString}|{constructor}', {})).toBe('{toString}|{constructor}');
    });

    it('does not expand a placeholder that a value itself contains', () => {
        expect(formatLabel('{a} {b}', { a: '{b}', b: 'x' })).toBe('{b} x');
    });

    it('fills the shipped templates', () => {
        expect(formatLabel(DEFAULT_UI_LABELS.pagerRange, { from: 1, to: 25, total: 40 })).toBe(
            '1–25 of 40',
        );
        expect(
            formatLabel(DEFAULT_UI_LABELS.uploadTooLarge, {
                name: 'a.png',
                size: '9 MB',
                max: '5 MB',
            }),
        ).toBe('“a.png” is too large (9 MB) – the maximum is 5 MB.');
    });
});
