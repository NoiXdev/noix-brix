import { createContext, use, type Context } from 'react';

/**
 * Whether a tab bar is drawn in a frame's flow: true inside `FrameSidebar`'s `tabBar` region and
 * nowhere else, so a `NavTabBar` placed anywhere outside it is `fixed` at the foot of the
 * viewport. Private to the package. Created once and kept on `globalThis` under a registry symbol,
 * as the label context is (invariant 7), so two copies of the package still meet; it does not
 * meet the Vue package's key.
 */
const REGISTRY_KEY = Symbol.for('noix.brix.tab-bar-in-frame.react');

const store = globalThis as unknown as Record<symbol, Context<boolean> | undefined>;
export const TabBarInFrame: Context<boolean> = (store[REGISTRY_KEY] ??= createContext(false));

/** Whether the calling component is drawn in a frame's `tabBar` region. */
export function useTabBarInFrame(): boolean {
    return use(TabBarInFrame);
}
