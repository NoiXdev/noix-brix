// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { ButtonVariants } from '.';
import type { PrimitiveProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';

export interface ButtonProps extends PrimitiveProps {
    /**
     * How the button is drawn: `default`, `outline`, `secondary`, `ghost`, `destructive`,
     * `destructive-solid`, `warning`, `link` or `brand`. `destructive-solid`, and `destructive`
     * under the pointer, draw `--destructive-foreground` on a solid `--destructive`, an optional
     * role a theme may bind; unbound it is `--background`.
     */
    variant?: ButtonVariants['variant'];
    /**
     * The button's height and padding; the `icon` sizes make a square button for a single glyph.
     */
    size?: ButtonVariants['size'];
    /**
     * A request the button started is running: busy, presses ignored, a leading spinner, full
     * strength and still focusable.
     */
    loading?: boolean;
    /**
     * Shows the button's `aria-label` in a tooltip on hover and on keyboard focus, as its name,
     * for an icon-only button. Without an `aria-label` it draws nothing.
     */
    tooltip?: boolean;
    /**
     * Disables the button and says why: focusable, presses refused, faded at half strength, the
     * reason a description shown in a tooltip. Wins over `disabled` and `loading`.
     */
    disabledReason?: string;
    class?: HTMLAttributes['class'];
}
