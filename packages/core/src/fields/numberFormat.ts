/**
 * A number format in `locale` with `options`, or in the runtime's own locale when `locale` is left
 * out, empty or a tag `Intl` refuses (`en_US`, with an underscore). A family that groups numbers in
 * a provided language builds its format through this, so a malformed tag from a provider or a
 * prop writes the runtime's numbers rather than throwing while the family renders. Any other
 * error, an option `Intl` refuses among them, is thrown as it was.
 */
export function createNumberFormat(
    locale?: string,
    options?: Intl.NumberFormatOptions,
): Intl.NumberFormat {
    if (locale === undefined || locale === '') {
        return new Intl.NumberFormat(undefined, options);
    }
    try {
        return new Intl.NumberFormat(locale, options);
    } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        return new Intl.NumberFormat(undefined, options);
    }
}
