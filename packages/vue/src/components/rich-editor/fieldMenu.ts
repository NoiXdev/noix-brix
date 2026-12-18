import type { MergeField } from '@noix-dev/brix-core';

/** A run of fields under one heading; `name` is undefined for the fields without a group. */
export interface MergeFieldGroup {
    name: string | undefined;
    fields: MergeField[];
}

/**
 * The fields as the Field menu and the list under the caret show them: those without a group
 * first, under no heading, then each group in the order its first field appears, each in the
 * caller's order.
 */
export function groupMergeFields(fields: readonly MergeField[]): MergeFieldGroup[] {
    const loose: MergeField[] = [];
    const named = new Map<string, MergeField[]>();
    for (const field of fields) {
        if (field.group === undefined || field.group === '') {
            loose.push(field);
            continue;
        }
        const run = named.get(field.group);
        if (run === undefined) named.set(field.group, [field]);
        else run.push(field);
    }
    return [
        ...(loose.length > 0 ? [{ name: undefined, fields: loose }] : []),
        ...[...named].map(([name, run]) => ({ name, fields: run })),
    ];
}
