import type { UiLabels } from '@noix-dev/brix-core';
import { createContext, useContext, type Context } from 'react';

/**
 * The context `UiLabelsProvider` fills and every label reader in this package takes from: the
 * cleaned overrides in force (`Partial<UiLabels>`), never a merged table, so a reader merges only
 * the keys it draws; its default is an empty object. It is not a door for applications, which
 * set labels through `UiLabelsProvider` and read them through `useUiLabels`.
 *
 * It is created once and kept on `globalThis` under a registry symbol, on purpose: the contract
 * only works if the provider and the consumer hold the same context. If the dependency tree ever
 * resolves two copies of this package, a module-level `createContext()` would give each copy
 * its own, `useContext` would silently return the defaults, and the application's wording would
 * vanish with no error anywhere. A registry symbol is the same slot in every copy.
 */
const REGISTRY_KEY = Symbol.for('noix.brix.ui-label-overrides.react');

const NONE: Partial<UiLabels> = Object.freeze({});

const store = globalThis as unknown as Record<symbol, Context<Partial<UiLabels>> | undefined>;
export const LabelOverridesContext: Context<Partial<UiLabels>> = (store[REGISTRY_KEY] ??=
    createContext<Partial<UiLabels>>(NONE));

/** The overrides an ancestor provided, or an empty object when nothing is provided. */
export function useLabelOverrides(): Partial<UiLabels> {
    return useContext(LabelOverridesContext);
}
