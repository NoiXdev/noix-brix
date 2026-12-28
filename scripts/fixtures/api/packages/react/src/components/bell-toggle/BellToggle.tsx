import type { ComponentProps, ComponentPropsWithRef, ReactNode, Ref } from 'react';
import type { Popover, Select } from 'radix-ui';
import { BellClapper } from './BellClapper';

export interface BellHandle {
    /** Rings the bell once, as a press would. */
    ring: () => void;
}

export type BellToggleProps = Omit<ComponentPropsWithRef<'button'>, 'value' | 'children' | 'ref'> &
    Pick<ComponentProps<typeof Popover.Content>, 'sideOffset' | 'onEscapeKeyDown' | 'onOpenAutoFocus'> &
    Pick<ComponentProps<typeof Select.Value>, 'placeholder'> & {
    ref?: Ref<BellHandle>;
    /** Whether the bell is on. */
    value?: boolean;
    /** Asked for with the new state after a press. */
    onValueChange?: (value: boolean) => void;
    // The metal the bell is cast in.
    tone?: 'brass' | 'steel';
    label: string;
    /** Drawn beside the label. */
    icon?: ReactNode;
    /** Draws the count badge. */
    renderCount?: (count: number) => ReactNode;
    /** A node, or a function handed the count. */
    badge?: ReactNode | ((count: number) => ReactNode);
};

// A private name for the default: the data records its value, never this name.
const DEFAULT_TONE = 'brass';

/**
 * A bell on the workshop bench that rings when a repair job is done. It stays quiet while
 * the job is open.
 *
 * A second paragraph that the description leaves out.
 *
 * @domTarget <button>
 */
export function BellToggle({
    value = false,
    onValueChange,
    tone = DEFAULT_TONE,
    label,
    icon,
    renderCount,
    badge,
    sideOffset,
    onEscapeKeyDown,
    placeholder,
    ref,
    ...rest
}: BellToggleProps) {
    return (
        <button {...rest} data-tone={tone} data-offset={sideOffset} data-ref={ref ? 1 : 0}
            onKeyDown={(event) => onEscapeKeyDown?.(event.nativeEvent)} onClick={() => onValueChange?.(!value)}>
            <BellClapper />
            {icon}
            {label}
            {placeholder}
            {renderCount?.(1)}
            {typeof badge === 'function' ? badge(1) : badge}
        </button>
    );
}
