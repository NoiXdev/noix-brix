// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { TabItem } from './tabItem';
import type { BreakpointName } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface TabsProps {
    /** The tabs, in order: each a `value`, a `label`, and optionally a count, a tag or `disabled`. */
    items: TabItem[];
    /** The active tab's `value`. */
    modelValue: string;
    // Not called `ariaLabel`: TypeScript resolves a template's `aria-label` to the HTML attribute
    // of that name rather than to the prop, so the two silently compete.

    /**
     * The tab list's accessible name. Required: a page with two of them must not
     * have two unnamed lists.
     */
    listLabel: string;
    /**
     * Keep every panel mounted and hide the inactive ones, instead of mounting
     * a panel when its tab is chosen.
     *
     * For a page whose panels fetch on mount, the default costs a request and a
     * loading flash on every switch back. Set this where the page has already
     * loaded what the panels show; leave it alone where a panel is expensive and
     * most readers never open it.
     *
     * reka leaves the hiding to the caller once a panel is force-mounted — it
     * assumes you want to animate it — so the `hidden` attribute is set here.
     * Without it every panel would simply be on screen at once.
     *
     * Only then: reka hides an unselected panel itself, and a `hidden` key present with an
     * `undefined` value would replace that and leave every inactive panel an unhidden tab
     * stop, which is why the attribute is spread conditionally and not bound.
     */
    forceMount?: boolean;
    /**
     * `underline` is the page's own tab bar. `pill` is for a second set nested
     * inside a panel — two underlined bars on one screen read as one bar that
     * has lost its place, so the inner set has to look different in kind.
     */
    variant?: 'underline' | 'pill';
    /** `tabs` is a tab bar over its panels; `links` a bar of links, one per item's `to`. */
    kind?: 'tabs' | 'links';
    /** `automatic` selects the tab the arrows move to; `manual` waits for Enter or Space. */
    activationMode?: 'automatic' | 'manual';
    /** A count above it reads `<cap>+`; the full number is read. A positive integer, or ignored. */
    countCap?: number;
    /** What an underline bar does when its tabs do not fit: scroll (default), wrap, or a menu. */
    overflow?: 'scroll' | 'wrap' | 'menu';
    /** With `overflow="menu"`, the breakpoint below which the bar is a menu. `md` when absent. */
    menuBelow?: BreakpointName;
    /**
     * Classes for the bar, the `div` around the tab list (`data-slot="tabs-bar"`), merged after
     * its own, so a consumer class replaces the underline bar's rule (`border-b-0`, say). While
     * `overflow="menu"` draws the menu button there is no bar, and the class is not applied.
     */
    barClass?: HTMLAttributes['class'];
    class?: string;
}
