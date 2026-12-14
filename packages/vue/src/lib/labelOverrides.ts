import type { UiLabels } from '@noix-dev/brix-core';
import { computed, inject, type ComputedRef, type InjectionKey } from 'vue';

type Overrides = ComputedRef<Partial<UiLabels>>;

/**
 * The key an application provides labels under and a component injects them from. It comes
 * from the global symbol registry on purpose: the contract only works if the provider and the
 * consumer, which live in different packages, hold the same key. If the dependency tree ever
 * resolves two copies of this package (two versions hoisted differently, a `link:` in one
 * place and a registry install in another), a plain `Symbol()` would give each copy its own
 * key, `inject` would silently return the defaults, and the application's wording would
 * vanish with no error anywhere. A registry symbol is the same key in every copy.
 *
 * What it carries is the cleaned overrides in force (`Partial<UiLabels>`), never a merged table,
 * so a reader merges only the keys it draws. The key is new with that shape: a copy of the
 * package that still provides a merged table under the older key is not seen here.
 *
 * Private: an application goes through `createUiLabels`, `provideUiLabels` and `useUiLabels`.
 */
const REGISTRY_KEY = Symbol.for('noix.brix.ui-label-overrides');
export const LABEL_OVERRIDES_KEY: InjectionKey<Overrides> = REGISTRY_KEY;

const NONE: ComputedRef<Partial<UiLabels>> = computed(() => ({}));

/** The overrides an ancestor provided, or an empty object when nothing is provided. */
export function useLabelOverrides(): ComputedRef<Partial<UiLabels>> {
    return inject(LABEL_OVERRIDES_KEY, NONE);
}
