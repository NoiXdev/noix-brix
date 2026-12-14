import { cleanUiLabels, mergeUiLabels, type UiLabels } from '@noix-dev/brix-core';
import { useMemo, type ReactElement, type ReactNode } from 'react';
import { LabelOverridesContext, useLabelOverrides } from './lib/labelOverrides';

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
 * Overrides the English defaults for everything below it. Only the given keys are replaced;
 * a key given as `undefined` keeps its default.
 *
 * A nested provider merges against the defaults, not against its parent's overrides, so it
 * drops whatever an outer provider set. That is deliberate (a provider states the complete
 * wording for its subtree); do not "fix" it into a chain without a design decision.
 *
 * Rendered once at the root of the tree, it is the install-once form, the counterpart of the Vue
 * package's `createUiLabels` plugin: React has no application plugin, and a locale switch is a
 * state change that re-renders this provider with other labels.
 *
 * What it provides is the overrides alone, with every key given as `undefined` dropped, through
 * the context kept under `Symbol.for('noix.brix.ui-label-overrides.react')`; each component lays
 * them over its own family's defaults.
 */
export function UiLabelsProvider({
    labels,
    children,
}: {
    labels: Partial<UiLabels>;
    children: ReactNode;
}): ReactElement {
    // Keyed on the content, so an inline object literal does not re-render every consumer.
    const key = JSON.stringify(labels);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `labels`
    const value = useMemo(() => cleanUiLabels(labels), [key]);

    return <LabelOverridesContext value={value}>{children}</LabelOverridesContext>;
}

/**
 * Every label in force: the overrides an ancestor provided, laid over the whole table of English
 * defaults. Calling it brings that whole table into the caller's bundle; the components never
 * call it.
 *
 * The merge runs once per provided overrides object and is shared by every caller under that
 * provider.
 */
export function useUiLabels(): UiLabels {
    return wholeTable(useLabelOverrides());
}
