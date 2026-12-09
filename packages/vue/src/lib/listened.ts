import { getCurrentInstance } from 'vue';

/**
 * Whether the caller gave a listener for one of the component's events, for a part that is drawn
 * only when someone listens (a button that reports a press, a control that starts a timer).
 * `defineEmits` alone cannot say whether a listener was given, so the vnode's props are read: the
 * listener's name (`onPress`) or its `.once` form (`onPressOnce`).
 *
 * Call it in `setup`; the function it returns is read at render. Its limit is Vue's: a component
 * is not rendered again for a change in its listeners alone, so a listener that appears or goes
 * away with no other prop changing shows at the component's next render.
 */
export function useListened(): (name: `on${string}`) => boolean {
    const instance = getCurrentInstance();
    return (name) => {
        const given = instance?.vnode.props;
        return Boolean(given && (given[name] || given[`${name}Once`]));
    };
}
