// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { PortalTarget } from '@noix-dev/brix-core';
import type {
    DropdownMenuCheckboxItemProps,
    DropdownMenuContentProps,
    DropdownMenuGroupProps,
    DropdownMenuItemProps,
    DropdownMenuLabelProps,
    DropdownMenuRadioGroupProps,
    DropdownMenuRadioItemProps,
    DropdownMenuRootProps,
    DropdownMenuSeparatorProps,
    DropdownMenuSubContentProps,
    DropdownMenuSubProps,
    DropdownMenuSubTriggerProps,
    DropdownMenuTriggerProps,
} from 'reka-ui';
import type { HTMLAttributes } from 'vue';

export type MenuCheckboxItemProps = DropdownMenuCheckboxItemProps & {
    class?: HTMLAttributes['class'];
};

export type MenuContentProps = DropdownMenuContentProps & {
    class?: HTMLAttributes['class'];
    /**
     * Where the panel is drawn: a selector, an element, or `null` for in place, where it is
     * declared. Unset, the provided target (`createPortalTarget`, `providePortalTarget`), else
     * `document.body`. Give a selector under server rendering, where no element exists yet. Inside a
     * target the stacking layers rank the overlays against one another, and against the rest of the
     * page only if the target is not inside a lower stacking context; in place, an ancestor with
     * `overflow: hidden` clips it.
     */
    portalTarget?: PortalTarget;
};

export type MenuGroupProps = DropdownMenuGroupProps;

export type MenuItemProps = DropdownMenuItemProps & {
    class?: HTMLAttributes['class'];
    /** `destructive` draws the row in the destructive ink at rest: a delete, a revoke. */
    tone?: 'destructive';
};

export type MenuLabelProps = DropdownMenuLabelProps;

export type MenuRadioGroupProps = DropdownMenuRadioGroupProps;

export type MenuRadioItemProps = DropdownMenuRadioItemProps & {
    class?: HTMLAttributes['class'];
};

export type MenuRootProps = DropdownMenuRootProps;

export type MenuSeparatorProps = DropdownMenuSeparatorProps & {
    class?: HTMLAttributes['class'];
};

export type MenuSubProps = DropdownMenuSubProps;

export type MenuSubContentProps = DropdownMenuSubContentProps & {
    class?: HTMLAttributes['class'];
    /**
     * Where the sub-panel is drawn: a selector or an element moves it there. Unset or `null`,
     * it is drawn where the menu's own panel is, beside it and never inside it (see above),
     * whatever target that panel took. Give a selector under server rendering.
     */
    portalTarget?: PortalTarget;
};

export type MenuSubTriggerProps = DropdownMenuSubTriggerProps & {
    class?: HTMLAttributes['class'];
};

export type MenuTriggerProps = DropdownMenuTriggerProps;
