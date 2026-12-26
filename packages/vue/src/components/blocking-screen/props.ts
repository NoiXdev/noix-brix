// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface BlockingScreenProps {
    /** The heading: "Connection lost", "Back shortly". */
    title: string;
    /** The heading's element; `h1` in the page form, `h2` in the overlay form. */
    titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** The sentence under the title. */
    message?: string;
    /** A line under the message, such as a countdown. Not announced unless `statusLive`. */
    status?: string;
    /**
     * Makes the visible `status` line a polite live region (`role="status"`), so its words
     * are said once. In the page form the hidden region is then drawn only when `announce` is
     * given too.
     */
    statusLive?: boolean;
    /** Draws the 14px spinner before `status`, as beside "Trying again in 12 s". */
    statusSpinner?: boolean;
    /** The tile's tone, drawn when no `logo` slot is given. */
    tone?: 'warning' | 'neutral' | 'info';
    /**
     * A check is running. The action stays mounted (give its `Button` `loading`); without an
     * action, the 28px spinner is drawn in its place.
     */
    busy?: boolean;
    /**
     * Written into a polite status region that exists before it has text, and written again
     * each time `busy` turns on, so the same words are heard once per attempt.
     */
    announce?: string;
    /** The page form's root element. */
    as?: 'main' | 'div';
    /** `page` replaces the page; `overlay` covers it on layer 70 and holds it inert. */
    mode?: 'page' | 'overlay';
    /** False draws nothing but the status region, so an announcement outlives the screen. */
    open?: boolean;
}
