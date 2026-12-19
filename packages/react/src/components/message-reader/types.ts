import type { ComponentType } from 'react';

/**
 * One action of a message header: the row actions' item shape, with a key in place of a handler.
 * The header calls `onAction` with the key, from the row or from "More".
 */
export interface MessageAction {
    /** What `onAction` is called with when the action is pressed. */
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
}
