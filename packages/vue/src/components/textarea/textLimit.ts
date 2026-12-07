export type TextLimitState = 'none' | 'ok' | 'reached' | 'over';

/**
 * Length as a server counts it. Most backends measure code points (PHP's `mb_strlen`, for
 * one), so an emoji is one character and `String#length`, which counts UTF-16 units, would
 * be off.
 */
export function textLength(text: string): number {
    return [...text].length;
}

/**
 * Where a count stands against a limit: `none` without a limit, `ok` under it, `reached` at it
 * and `over` past it.
 */
export function textLimitState(count: number, limit: number | null): TextLimitState {
    if (limit === null) {
        return 'none';
    }
    if (count > limit) {
        return 'over';
    }
    return count === limit ? 'reached' : 'ok';
}

/**
 * Classes that colour a field by its limit state. Its one host is `LimitedTextarea`.
 *
 * Both states carry meaning, so both name a role: the warning wash and edge at the limit,
 * and the same wash with the destructive edge over it. The roles flip with the mode on
 * their own, which is why there is no `dark:` twin here, and `bg-warning/10` is exactly the
 * wash `--warning-on-wash` is measured against.
 *
 * The base field's `aria-invalid:` classes carry a variant, so they out-rank these plain
 * border classes and a server-side error still reads as an error. The `focus-visible:`
 * ones replace the base field's focus border: a field that has just been pasted into still
 * has focus and must show its state.
 */
export function textLimitFieldClass(state: TextLimitState): string {
    if (state === 'reached') {
        return 'bg-warning/10 border-warning focus-visible:border-warning';
    }
    if (state === 'over') {
        return 'bg-warning/10 border-destructive focus-visible:border-destructive';
    }
    return '';
}
