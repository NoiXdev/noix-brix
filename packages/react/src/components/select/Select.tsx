import type { ComponentProps, ReactNode } from 'react';
import { Select as SelectPrimitive } from 'radix-ui';
import { useControllableState } from '../../lib/useControllableState';

type RootProps = ComponentProps<typeof SelectPrimitive.Root>;

/** What the root hands a render function child: the chosen value and whether the list is open. */
export interface SelectState {
    /** The chosen value, `undefined` before one is chosen; `''` is the cleared value. */
    value: string | undefined;
    open: boolean;
}

export type SelectProps = Omit<
    RootProps,
    | 'children'
    | 'value'
    | 'defaultValue'
    | 'onValueChange'
    | 'open'
    | 'defaultOpen'
    | 'onOpenChange'
> & {
    /**
     * The chosen value. Give it and the caller owns it; leave it out and the select keeps its own.
     * Once a defined value has been given the caller keeps owning it, and `undefined` clears it.
     */
    value?: string;
    /** The value the select starts on while it keeps its own. */
    defaultValue?: string;
    /** Called with the value of the option a person chose. */
    onValueChange?: (value: string) => void;
    /** Whether the list is open. Give it and the caller owns it. */
    open?: boolean;
    /** Whether the list starts open while the select keeps its own state. */
    defaultOpen?: boolean;
    /** Called with what the user asked for, whether or not the select is controlled. */
    onOpenChange?: (open: boolean) => void;
    /** The trigger and the list, or a function of the state that returns them. */
    children?: ReactNode | ((state: SelectState) => ReactNode);
};

/**
 * The root of a select: it renders no element of its own, so there is no `data-slot` here. The
 * hooks the density rules and the suites address live on `SelectTrigger`, `SelectContent` and
 * `SelectItem`. `name`, `required`, `disabled`, `form`, `dir` and `autoComplete` go to the
 * library, which draws a hidden native `<select>` beside the trigger for a form.
 *
 * `children` may be a function of `{ value, open }`, which is what the Vue root's default slot
 * hands its content.
 *
 * Library differences from the Vue root, recorded in
 * `docs/decisions/0023-react-primitives-are-radix.md`: there is no `multiple` and no `by`, an
 * option whose value is `''` is accepted (it is the cleared value), and choosing the option that
 * is already chosen reports nothing.
 */
export function Select({
    value,
    defaultValue,
    onValueChange,
    open,
    defaultOpen,
    onOpenChange,
    children,
    ...rest
}: SelectProps) {
    // The state is held here, and the library is always handed it, so that a render function
    // can be given the same figures. `''` is the library's own spelling of "nothing chosen".
    const [model, setModel] = useControllableState<string | undefined>({
        value,
        defaultValue,
        onChange: onValueChange as ((next: string | undefined) => void) | undefined,
        // Once given a value, the caller keeps it: a later `undefined` clears the choice.
        latch: true,
    });
    const [isOpen, setOpen] = useControllableState<boolean>({
        value: open,
        defaultValue: defaultOpen ?? false,
        onChange: onOpenChange,
    });

    return (
        <SelectPrimitive.Root
            {...rest}
            value={model ?? ''}
            onValueChange={setModel}
            open={isOpen}
            onOpenChange={setOpen}
        >
            {typeof children === 'function' ? children({ value: model, open: isOpen }) : children}
        </SelectPrimitive.Root>
    );
}
