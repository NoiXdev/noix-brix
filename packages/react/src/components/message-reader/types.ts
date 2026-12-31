import type { ComponentType } from 'react';

/**
 * One action of a message header: the row actions' item shape, with a key in place of a handler.
 * The header calls `onAction` with the key, from the row or from "More".
 */
export interface MessageAction {
    /**
     * What `onAction` is called with when the action is pressed. Keys are unique across the whole
     * header, children included, because a child's choice reports its own key alone.
     */
    key: string;
    /** The button's words, or its accessible name with `iconOnly`. */
    label: string;
    /** A glyph drawn before the label, `aria-hidden`. */
    icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
    /** Draws the action faded and unavailable. */
    disabled?: boolean;
    /**
     * Why it is unavailable: the button stays focusable and says so (the shipped `disabledReason`),
     * and in "More" the reason is the row's hint. Wins over `disabled`.
     */
    disabledReason?: string;
    /** Draws a ghost icon button named by its label, in place of an outline button with words. */
    iconOnly?: boolean;
    /**
     * Emphasis: the action is drawn as the primary (default) button at size `sm`, the others staying
     * outline, or ghost with `iconOnly`. At most one action carries it: the first worded one that
     * sets it, and it is not read on an icon-only action. In "More" it has no look.
     */
    primary?: boolean;
    /**
     * Reports a middle press too: `onAction` is then called with the `auxclick` (`button` of 1). Off by
     * default, because a caller that reads only the key would archive or delete on it. Set it on an
     * action that opens something, a reply in a new tab say. Not read on an action with `children`,
     * which reports nothing itself; a child carries its own.
     */
    middlePress?: boolean;
    /**
     * The actions it opens, one level deep: in "More" the action is a row that opens a sub-panel of
     * them, and as a button it opens a menu of them. Choosing one reports the child's own key; the
     * action itself reports nothing. An empty list draws the action disabled, and with
     * `disabledReason` it opens nothing and is drawn as any reasoned action. A child's own
     * `children`, `iconOnly` and `primary` are not read.
     */
    children?: MessageAction[];
}
