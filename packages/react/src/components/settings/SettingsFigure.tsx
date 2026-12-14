import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type SettingsFigureProps = ComponentProps<'span'>;

const FIGURE = 'font-mono text-[11.5px] font-semibold tabular-nums text-foreground';

/**
 * A figure inside a settings row's hint, drawn in monospace tabular numerals so a count that
 * changes does not move the words around it.
 *
 * It steps the hint's ink up to `--foreground`, because the figure is what the line is about:
 * `<SettingsFigure>3</SettingsFigure> of <SettingsFigure>10</SettingsFigure> left.` in a row's
 * `hint`. The other props and `className` land on the span.
 */
export function SettingsFigure({ className, children, ...rest }: SettingsFigureProps) {
    return (
        <span {...rest} data-slot="settings-figure" className={cn(FIGURE, className)}>
            {children}
        </span>
    );
}
