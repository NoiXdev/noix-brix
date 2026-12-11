import { getCurrentInstance } from 'vue';

/**
 * Whether the component whose `setup` is running is being hydrated from a server's markup,
 * rather than mounted afresh. Called in `setup`; `false` outside one.
 *
 * It leans on how Vue hydrates: `hydrateNode` gives a component's vnode the server's DOM node
 * (`vnode.el`) before it mounts the component, so the node is already there while `setup` runs,
 * whereas a fresh mount, a component a `v-if` brings in after hydration included, starts with
 * `vnode.el` null and gets its node only once it has rendered. On a server it is null too. If a
 * Vue release stops assigning the node first, the hydration cases in `useBreakpoint.test.ts`
 * fail, and so do the phone and desktop cases of `examples/hydrate.test.ts`.
 */
export function isHydrating(): boolean {
    return (getCurrentInstance()?.vnode.el ?? null) !== null;
}
