import { formatLabel } from '@noix-dev/brix-core';

/**
 * The count's sentence split around the shown number, so that number can be drawn in its own ink:
 * the text before `{shown}`, the number, and the text after it, with `{total}` and `{noun}` filled
 * in. With no noun the space it leaves is taken out. A template without `{shown}` is all `before`.
 * The React package restates this in its own `countParts.ts`. The module is not named
 * `resultCount.ts`: on a case-insensitive filesystem `./ResultCount` resolves to it in React.
 */
export function countParts(
    template: string,
    shown: number,
    total: number,
    noun: string | undefined,
): { before: string; shown: string; after: string } {
    const fill = (text: string) => formatLabel(text, { total, noun: noun ?? '' });
    const at = template.indexOf('{shown}');
    const tidy = (text: string) => text.replace(/\s+/g, ' ');
    if (at < 0) return { before: tidy(fill(template)).trim(), shown: '', after: '' };
    return {
        before: tidy(fill(template.slice(0, at))).trimStart(),
        shown: String(shown),
        after: tidy(fill(template.slice(at + '{shown}'.length))).trimEnd(),
    };
}
