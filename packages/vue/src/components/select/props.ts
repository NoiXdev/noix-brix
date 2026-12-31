// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { SelectFieldOption } from './types';
import type { PortalTarget } from '@noix-dev/brix-core';
import type {
    SelectContentProps as RekaSelectContentProps,
    SelectGroupProps as RekaSelectGroupProps,
    SelectItemProps as RekaSelectItemProps,
    SelectItemTextProps as RekaSelectItemTextProps,
    SelectLabelProps as RekaSelectLabelProps,
    SelectRootProps,
    SelectScrollDownButtonProps as RekaSelectScrollDownButtonProps,
    SelectScrollUpButtonProps as RekaSelectScrollUpButtonProps,
    SelectSeparatorProps as RekaSelectSeparatorProps,
    SelectTriggerProps as RekaSelectTriggerProps,
    SelectValueProps as RekaSelectValueProps,
} from 'reka-ui';
import type { HTMLAttributes } from 'vue';

export type SelectProps = SelectRootProps;

export type SelectContentProps = RekaSelectContentProps & {
    class?: HTMLAttributes['class'];
    /**
     * Where the list is drawn: a selector, an element, or `null` for in place, where it is
     * declared. Unset, the provided target (`createPortalTarget`, `providePortalTarget`), else
     * `document.body`. Give a selector under server rendering, where no element exists yet. Inside a
     * target the stacking layers rank the overlays against one another, and against the rest of the
     * page only if the target is not inside a lower stacking context; in place, an ancestor with
     * `overflow: hidden` clips it.
     */
    portalTarget?: PortalTarget;
};

export interface SelectFieldProps<
    T extends string = string,
    E extends string | undefined = undefined,
> {
    /**
     * The chosen option's value. Left out, the field keeps its own. `null` (with
     * `emptyLabel`) is the empty entry.
     */
    modelValue?: E extends string ? T | null : T;
    /** The options, drawn in this order, or by group where one has a `group`. */
    options: readonly SelectFieldOption[];
    /** The trigger's text while nothing is chosen. Defaults to the label contract's. */
    placeholder?: string;
    /**
     * The label of a leading entry that stands for no value ("All", "None"). Choosing it
     * emits `null`, and the trigger shows it while the value is empty. Left out or blank,
     * there is no such entry. Whether there is one is fixed when the field is created.
     */
    emptyLabel?: E;
    /** Shuts the whole field. */
    disabled?: boolean;
    /** The form field name of the hidden native select. */
    name?: string;
    /** Marks the hidden native select required. */
    required?: boolean;
    /** The trigger's height: `default`, or `sm` for a toolbar. */
    size?: 'sm' | 'default';
}

export type SelectGroupProps = RekaSelectGroupProps & { class?: HTMLAttributes['class'] };

export type SelectItemProps = RekaSelectItemProps & {
    class?: HTMLAttributes['class'];
};

export type SelectItemTextProps = RekaSelectItemTextProps;

export type SelectLabelProps = RekaSelectLabelProps & { class?: HTMLAttributes['class'] };

export type SelectScrollDownButtonProps = RekaSelectScrollDownButtonProps & {
    class?: HTMLAttributes['class'];
};

export type SelectScrollUpButtonProps = RekaSelectScrollUpButtonProps & {
    class?: HTMLAttributes['class'];
};

export type SelectSeparatorProps = RekaSelectSeparatorProps & {
    class?: HTMLAttributes['class'];
};

export type SelectTriggerProps = RekaSelectTriggerProps & {
    class?: HTMLAttributes['class'];
    /**
     * The height: `default` is the compact field of a dense screen, `sm` is for a toolbar.
     */
    size?: 'sm' | 'default';
};

export type SelectValueProps = RekaSelectValueProps;
