/**
 * The DOM APIs the `radix-ui` primitives call and jsdom does not implement (ADR 0023). A suite
 * that renders one of those primitives calls `installDomShims()` once, at the top of the file.
 * Each shim is installed only where the API is missing, so a real implementation (or a suite's
 * own spy) is never replaced, and calling it twice changes nothing.
 *
 * This file is test support: it is left out of the tarball and out of the barrel. The list was
 * found by rendering `Checkbox`, `Switch`, `Tabs`, `Dialog`, `Popover`, `DropdownMenu` and
 * `Select` under jsdom and opening each; nothing else they touch is missing.
 */
export function installDomShims(): void {
    // `Checkbox` and `Switch` inside a `<form>` measure their control for the hidden native
    // input they render beside it (`@radix-ui/react-use-size`).
    if (typeof globalThis.ResizeObserver === 'undefined') {
        globalThis.ResizeObserver = class {
            observe(): void {}
            unobserve(): void {}
            disconnect(): void {}
        } as unknown as typeof ResizeObserver;
    }

    // `Select` scrolls the chosen or first option into view when its panel opens.
    if (typeof Element.prototype.scrollIntoView !== 'function') {
        Element.prototype.scrollIntoView = function scrollIntoView(): void {};
    }

    // `Select`'s trigger asks on pointerdown whether it holds the pointer, and releases it only
    // if so. `false` keeps it from calling `releasePointerCapture`, which jsdom lacks as well.
    if (typeof Element.prototype.hasPointerCapture !== 'function') {
        Element.prototype.hasPointerCapture = function hasPointerCapture(): boolean {
            return false;
        };
    }
}
