/**
 * The attribute names a strict template check (`strictTemplates`, or `checkUnknownProps` alone)
 * asks the package's own templates to declare, and which Vue's attribute types leave out.
 *
 * The package ships its `.vue` sources, so a consuming application's `vue-tsc` checks them under
 * that application's options. Vue's types declare no `data-*` attribute on an element, and a
 * component receives an attribute it does not declare as an unknown prop, so a strict check reports
 * every `data-slot` and `data-testid` the package writes, and every `aria-*` it hands a component.
 *
 * - `data-*` on any HTML or SVG element, with any value.
 * - On any component, `data*` as a template hands it over (`data-testid` arrives as `dataTestid`)
 *   and `aria-*` (which arrives hyphenated), with any value. Both fall through as attributes.
 *
 * These are index signatures, not named members, so no component gains a prop in its API data, and
 * the `aria-*` values are not checked. **They loosen the consumer's own templates in the same
 * way**: once the package is imported, a template anywhere in the program may write these names on
 * an element or on any component without an error. Every entry of the package (the barrel and each
 * door) imports this file as a type, which is what puts it in a consumer's program (ADR 0037).
 */
export {};

declare module 'vue' {
    interface HTMLAttributes {
        [key: `data-${string}`]: unknown;
    }
    interface SVGAttributes {
        [key: `data-${string}`]: unknown;
    }
    interface AllowedComponentProps {
        [key: `data${Capitalize<string>}`]: unknown;
        [key: `aria-${string}`]: unknown;
    }
}
