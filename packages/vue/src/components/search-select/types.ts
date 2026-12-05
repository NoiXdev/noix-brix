/**
 * One entry of a `SearchSelect`'s list.
 *
 * It lives in a plain module rather than inside the SFC because the `exports` map is this
 * package's public API (invariant 9): a type resolved out of a `.vue` file needs the Vue
 * TypeScript plugin on the consumer's side, and every other family puts its public type in a
 * `.ts` of its own.
 */
export interface SearchSelectOption {
    /** The value emitted when this one is chosen. */
    value: string | number;
    label: string;
    disabled?: boolean;
}
