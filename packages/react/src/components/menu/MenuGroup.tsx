import { useId, useMemo, useState, type ComponentPropsWithRef } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { GroupLabelId, withoutChildState, withoutState } from './menuContext';

export type MenuGroupProps = ComponentPropsWithRef<typeof MenuPrimitive.Group>;

/** What the group writes, which a consumer's prop must not replace. */
const GROUP_STATE = ['role', 'aria-labelledby'] as const;

/**
 * The id a group is named by, for a group and the label inside it: the label's own id when it
 * has one, otherwise one generated here, and none while no label is inside. Shared by `MenuGroup` and `MenuRadioGroup`, which is a
 * group as well.
 */
export function useGroupLabel() {
    const generated = useId();
    const [claimed, claim] = useState<string | undefined>(undefined);
    const value = useMemo(() => ({ generated, claimed, claim }), [generated, claimed]);
    return { value, labelledBy: claimed };
}

/**
 * A group of rows inside a `MenuContent`. Put a `MenuLabel` first inside it and the group is
 * named by that heading (`role="group"`, `aria-labelledby`); a `MenuLabel` outside a group takes
 * no generated id and labels nothing, so the two are used together. `role` and
 * `aria-labelledby` are the group's, on its props and on an `asChild` child alike.
 *
 * The library joins neither end, so this part does: the group points `aria-labelledby` at its
 * label's id, which is the label's own `id` when it has one. Without a label inside it writes no
 * `aria-labelledby`, so an `aria-label` of yours names it. It adds no styling; every other prop passes through.
 */
export function MenuGroup({ asChild, children, ...consumer }: MenuGroupProps) {
    const rest = withoutState(consumer, GROUP_STATE);
    const { value, labelledBy } = useGroupLabel();

    return (
        <GroupLabelId.Provider value={value}>
            <MenuPrimitive.Group {...rest} asChild={asChild} aria-labelledby={labelledBy}>
                {withoutChildState(asChild, children, GROUP_STATE)}
            </MenuPrimitive.Group>
        </GroupLabelId.Provider>
    );
}
