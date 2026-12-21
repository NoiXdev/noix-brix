import { formatLabel } from '@noix-dev/brix-core';

/** A leading noun slot and the separator after it: `{noun}: `, `{noun}, ` or `{noun} `. */
const LEADING_NOUN = /^\s*\{noun\}\s*[:;,]?\s*/;

/**
 * The count's sentence split around the shown number, so that number can be drawn in its own ink:
 * the text before `{shown}`, the number, and the text after it, with `{total}` and `{noun}` filled
 * in. With no noun the space it leaves is taken out, and a template that leads with `{noun}` loses
 * it together with the separator after it ("{noun}: {shown} van {total}" reads "12 van 137"), so
 * no stray colon opens the line. A template without `{shown}` is all `before`.
 * The React package restates this in its own `countParts.ts`. The module is not named
 * `resultCount.ts`: on a case-insensitive filesystem `./ResultCount` resolves to it in React.
 */
export function countParts(
    template: string,
    shown: number,
    total: number,
    noun: string | undefined,
): { before: string; shown: string; after: string } {
    const fill = (part: string) => formatLabel(part, { total, noun: noun ?? '' });
    const text = noun ? template : template.replace(LEADING_NOUN, '');
    const at = text.indexOf('{shown}');
    const tidy = (part: string) => part.replace(/\s+/g, ' ');
    if (at < 0) return { before: tidy(fill(text)).trim(), shown: '', after: '' };
    return {
        before: tidy(fill(text.slice(0, at))).trimStart(),
        shown: String(shown),
        after: tidy(fill(text.slice(at + '{shown}'.length))).trimEnd(),
    };
}
