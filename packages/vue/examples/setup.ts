import { defineComponent, h } from 'vue';
import type { GlobalMountOptions } from '@vue/test-utils';

/**
 * What an application registers globally and an example takes for granted. `toast` only: the
 * package does not import a router, `ToastHost` resolves `RouterLink` from the application, so
 * the suite mounts that example in an application that has one (a plain anchor). `nav` needs
 * none: its row falls back to a plain anchor without a warning.
 */
export const appGlobal: GlobalMountOptions = {
    components: {
        RouterLink: defineComponent({
            props: { to: { type: [String, Object], default: '' } },
            setup:
                (props, { slots }) =>
                () =>
                    h(
                        'a',
                        { href: typeof props.to === 'string' ? props.to : '#' },
                        slots.default?.(),
                    ),
        }),
    },
};

/**
 * What jsdom lacks and an example needs. Each stand-in names the family that needs it. It never
 * stubs a module of brix or of a peer library, and it never changes an example.
 *
 * Returns the undo, which the suite runs after each mount.
 */
export function installStandIns(): () => void {
    return () => {};
}
