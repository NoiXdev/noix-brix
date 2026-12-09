import { mergeUiLabels, type UiLabels } from '@noix-dev/brix-core';
import {
    createContext,
    useContext,
    useMemo,
    type Context,
    type ReactElement,
    type ReactNode,
} from 'react';

/**
 * The context an application provides labels through and a component reads them from. It is
 * created once and kept on `globalThis` under a registry symbol, on purpose: the contract only
 * works if the provider and the consumer hold the same context. If the dependency tree ever
 * resolves two copies of this package, a module-level `createContext()` would give each copy
 * its own, `useContext` would silently return the defaults, and the application's wording would
 * vanish with no error anywhere. A registry symbol is the same slot in every copy.
 */
const LABELS_KEY = Symbol.for('noix.brix.ui-labels.react');

const store = globalThis as unknown as Record<symbol, Context<UiLabels> | undefined>;
const LabelsContext: Context<UiLabels> = (store[LABELS_KEY] ??= createContext<UiLabels>(
    mergeUiLabels({}),
));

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
    const value = useMemo(() => mergeUiLabels(labels), [key]);

    return <LabelsContext value={value}>{children}</LabelsContext>;
}

/** The defaults merged with whatever an ancestor provided. */
export function useUiLabels(): UiLabels {
    return useContext(LabelsContext);
}
