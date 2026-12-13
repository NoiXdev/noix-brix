/**
 * The matching and grouping of an option list, shared by the families that draw `SearchSelect`'s
 * panel: the single select itself, the multi-select and the tag input's suggestions, in both
 * component packages. It is framework-free and lives here so that the packages hold one copy, and
 * a fix reaches every list.
 */

import { foldSearch } from './searchFold';

/** What the matching and the grouping read of an option. Every option type of the panel has it. */
export interface OptionLike {
    label: string;
    /** A second line under the label. Matched. */
    description?: string;
    /** A short text at the row's end. Matched. */
    hint?: string;
    /** The heading of the option's group. An empty string is no group. Not matched. */
    group?: string;
    /** The option's place in a tree. Matched. */
    path?: string;
}

/** One run of options under one heading, or the unheaded run. */
export interface OptionSection<T extends OptionLike> {
    /** `group-<heading>` for a group, `run` for the unheaded run: unique within one list. */
    key: string;
    /** The group's heading, or `undefined` for the unheaded run. */
    heading?: string;
    options: T[];
}

/**
 * Whether the option matches a typed term: its label, description, hint or path holds the term,
 * in any case and with or without accents (`muller` finds `Müller`, and `müller` finds `Muller`).
 * The term is trimmed, and a blank term matches every option.
 */
export function matchesOption(option: OptionLike, term: string): boolean {
    const needle = foldSearch(term.trim());
    if (needle === '') {
        return true;
    }
    return [option.label, option.description, option.hint, option.path].some(
        (text) => text !== undefined && foldSearch(text).includes(needle),
    );
}

function groupOf(option: OptionLike): string | undefined {
    return option.group === undefined || option.group === '' ? undefined : option.group;
}

/**
 * The options cut into the sections they are drawn in: one per group, in the order of the
 * group's first option, and the options without a group (or with an empty one) as one unheaded
 * run at the place of the first of them. Within a section the options keep their order.
 */
export function optionSections<T extends OptionLike>(options: readonly T[]): OptionSection<T>[] {
    const runs = new Map<string | undefined, OptionSection<T>>();
    for (const option of options) {
        const heading = groupOf(option);
        const run = runs.get(heading);
        if (run === undefined) {
            runs.set(heading, {
                key: heading === undefined ? 'run' : `group-${heading}`,
                heading,
                options: [option],
            });
        } else {
            run.options.push(option);
        }
    }
    return [...runs.values()];
}
