import { defineComponent, inject, provide, type InjectionKey } from 'vue';

/**
 * Whether a tab bar is drawn in a frame's flow: provided by `FrameSidebar` round its `tab-bar`
 * slot and nowhere else, so a `NavTabBar` placed anywhere outside that slot is `fixed` at the
 * foot of the viewport. Private to the package. The key is taken from the global symbol registry
 * for the reason the label key is (invariant 7): two copies of the package still meet.
 */
const TAB_BAR_IN_FRAME: InjectionKey<boolean> = Symbol.for('noix.brix.tab-bar-in-frame');

/** Whether the calling component is drawn in a frame's `tab-bar` slot. */
export function useTabBarInFrame(): boolean {
    return inject(TAB_BAR_IN_FRAME, false);
}

/** The frame's wrapper round its `tab-bar` slot: renders the slot and nothing of its own. */
export const TabBarInFrame = defineComponent({
    name: 'TabBarInFrame',
    setup(_props, { slots }) {
        provide(TAB_BAR_IN_FRAME, true);
        return () => slots.default?.();
    },
});
