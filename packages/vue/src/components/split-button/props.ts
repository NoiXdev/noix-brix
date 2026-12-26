// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { SplitButtonItem } from './splitButtonItem';

export interface SplitButtonProps {
    /** What the main part of the button runs: a `value` and a `label`. */
    primary: SplitButtonItem;
    /**
     * The alternatives the arrow's menu offers, each a `value` and a `label`, optionally with a
     * hint or `danger`. With none it is one plain button.
     */
    items: SplitButtonItem[];
    /** Greys both parts out; nothing can be chosen. */
    disabled?: boolean;
    /**
     * A request the main part started is running: the main part is busy and ignores presses,
     * and the arrow fades and opens nothing.
     */
    loading?: boolean;
    /**
     * Disables both parts and says why: focusable, presses refused, faded at half strength,
     * the reason a description. Wins over `disabled` and `loading`.
     */
    disabledReason?: string;
    /** Prefix of the test ids: `{testid}`, `{testid}-menu`, `{testid}-item-{value}`. */
    testid: string;
    /** Accessible name of the arrow, which has no text of its own. Defaults to the contract's `moreActions`. */
    menuLabel?: string;
}
