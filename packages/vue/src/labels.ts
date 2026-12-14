import { cleanUiLabels, mergeUiLabels, type UiLabels } from '@noix-dev/brix-core';
import {
    computed,
    provide,
    toValue,
    type ComputedRef,
    type MaybeRefOrGetter,
    type Plugin,
} from 'vue';
import { LABEL_OVERRIDES_KEY, useLabelOverrides } from './lib/labelOverrides';

/**
 * The whole table per overrides object, so every caller under one provider value shares one
 * merge (a table with many rows would otherwise merge the whole table once per cell). Keyed on
 * the object's identity: a provider whose value changes hands its readers a new object, which
 * misses here, and an object nothing holds any more is dropped with its entry. No module state
 * a nested or reactive provider could make stale.
 */
const WHOLE_TABLES = new WeakMap<Partial<UiLabels>, UiLabels>();

function wholeTable(overrides: Partial<UiLabels>): UiLabels {
    let table = WHOLE_TABLES.get(overrides);
    if (table === undefined) {
        table = mergeUiLabels(overrides);
        WHOLE_TABLES.set(overrides, table);
    }

    return table;
}

/**
 * Overrides the English defaults for everything below the calling component. Only the given
 * keys are replaced; the source may be reactive.
 *
 * What it provides is the overrides alone, with every key given as `undefined` dropped, under
 * the registry key `Symbol.for('noix.brix.ui-label-overrides')`; each component lays them over
 * its own family's defaults.
 *
 * A nested provider merges against the defaults, not against its parent's overrides, so it
 * drops whatever an outer provider set, the labels `createUiLabels` installed for the whole
 * application included. That is deliberate (a provider states the complete wording for its
 * subtree); do not "fix" it into a chain without a design decision.
 */
export function provideUiLabels(labels: MaybeRefOrGetter<Partial<UiLabels>>): void {
    provide(
        LABEL_OVERRIDES_KEY,
        computed(() => cleanUiLabels(toValue(labels))),
    );
}

/**
 * A Vue plugin that installs the labels for the whole application: `app.use(createUiLabels(
 * labels))` provides the defaults merged with `labels` at application level, under the key
 * `provideUiLabels` uses, so every component reads them through `useUiLabels`. This is the form
 * for a place with no component setup to call `provideUiLabels` in, such as a framework's
 * plugin file. Only the given keys are replaced; a ref or a getter is read inside a `computed`,
 * so switching it (a locale change) updates every component that reads a label.
 *
 * A `provideUiLabels` below it replaces these labels for its subtree: it merges its own over the
 * defaults, not over the application's, exactly as a nested `provideUiLabels` does. Nothing
 * here touches `window` or `document`, so it installs on a server-rendered application too.
 *
 * What it installs is the overrides alone, as `provideUiLabels` provides them; the merge with
 * the defaults happens where a label is read.
 */
export function createUiLabels(labels: MaybeRefOrGetter<Partial<UiLabels>>): Plugin {
    return {
        install(app) {
            app.provide(
                LABEL_OVERRIDES_KEY,
                computed(() => cleanUiLabels(toValue(labels))),
            );
        },
    };
}

/**
 * The defaults merged with whatever an ancestor provided.
 *
 * It returns every key of the table and merges the overrides over the whole table where it is
 * called, so a caller brings the whole table of English defaults into its bundle.
 */
export function useUiLabels(): ComputedRef<UiLabels> {
    const overrides = useLabelOverrides();

    return computed(() => wholeTable(overrides.value));
}
