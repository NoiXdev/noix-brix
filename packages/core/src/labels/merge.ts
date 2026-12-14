// Type-only on purpose: a family's reader imports this module, and its module graph must not
// reach the module that holds the whole table of defaults.
import type { UiLabels } from '../labels';

/**
 * The given overrides without the keys whose value is `undefined`. An explicit `undefined` must
 * not win over a default: it would render as the text "undefined". The providers carry what this
 * returns, and every merge lays it over the defaults.
 */
export function cleanUiLabels(overrides: Partial<UiLabels>): Partial<UiLabels> {
    return Object.fromEntries(
        Object.entries(overrides).filter(([, value]) => value !== undefined),
    ) as Partial<UiLabels>;
}

/**
 * One family's defaults with the overrides in force laid over them: an object with exactly the
 * keys of `defaults`, an override winning where it is not `undefined`. A key of `overrides` the
 * family does not read is left out, so a component never carries words it does not draw.
 */
export function mergeFamilyLabels<T extends Partial<UiLabels>>(
    defaults: Readonly<T>,
    overrides: Partial<UiLabels>,
): T {
    const out = { ...defaults } as Record<string, unknown>;
    for (const key of Object.keys(out)) {
        const value = (overrides as Record<string, unknown>)[key];
        if (value !== undefined) out[key] = value;
    }
    return out as T;
}
