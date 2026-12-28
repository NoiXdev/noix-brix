import { h, type Component } from 'vue';

/**
 * The element a `CheckboxField`'s box is drawn as, through the box library's `as`, in every
 * state. The library writes its own `aria-disabled` after every attribute it is handed, from its
 * `disabled` alone, so a reason's `aria-disabled="true"` would be dropped: with `reasoned` this
 * button writes it last. It is drawn the same way with a reason and without one, so a reason that
 * arrives or leaves keeps the box mounted and focused. It is the button the library would draw
 * otherwise, `type="button"` and the native `disabled` included. An options object, because the
 * library's `as` takes a string or an object, never a function. Private to the family.
 */
export const FieldBox: Component = {
    name: 'CheckboxFieldBox',
    inheritAttrs: false,
    props: { reasoned: Boolean },
    setup(props: Record<string, unknown>, { attrs, slots }) {
        return () =>
            h(
                'button',
                {
                    ...attrs,
                    type: 'button',
                    ...(props.reasoned ? { 'aria-disabled': 'true' } : {}),
                },
                slots.default?.(),
            );
    },
};
