/** Fills `{name}` placeholders in a label template; an unknown placeholder stays as written. */
export function formatLabel(template: string, values: Record<string, string | number>): string {
    return template.replace(/\{(\w+)\}/g, (match, key: string) =>
        Object.hasOwn(values, key) ? String(values[key]) : match,
    );
}
