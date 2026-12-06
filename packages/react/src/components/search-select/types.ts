/**
 * One entry of a `SearchSelect`'s list.
 *
 * It lives in a plain module of its own, as the Vue family's does, so the public type is
 * resolved from a `.ts` file rather than out of a component.
 */
export interface SearchSelectOption {
    /** The value reported when this one is chosen. */
    value: string | number;
    label: string;
    disabled?: boolean;
}
