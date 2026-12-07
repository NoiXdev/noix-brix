import type { ComponentPropsWithRef, ElementType, MouseEvent } from 'react';
import { cn } from '../../lib/cn';

export type LabelProps = ComponentPropsWithRef<'label'> & {
    /** The element to draw. A heading that names a group, not one control, asks for `span`. */
    as?: ElementType;
};

/** The text that names a form control, drawn as a `<label>`. */
export function Label({ as: Tag = 'label', onMouseDown, className, ...rest }: LabelProps) {
    // The one behaviour the Vue twin's primitive adds: a double click on a label would select its
    // text, so the press is cancelled from the second click on, unless the consumer's own handler
    // (which runs first) already cancelled it. The primitive makes no exemption for a control
    // inside the label.
    const handleMouseDown = (event: MouseEvent<HTMLLabelElement>) => {
        onMouseDown?.(event);
        if (!event.defaultPrevented && event.detail > 1) event.preventDefault();
    };

    return (
        <Tag
            {...rest}
            onMouseDown={handleMouseDown}
            data-slot="label"
            className={cn(
                'gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed',
                className,
            )}
        />
    );
}
