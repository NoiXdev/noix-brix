// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface CopyButtonProps {
    /** What is copied. */
    value?: string;
    /** Where the text comes from instead of `value`: awaited; a throw or rejection is a failure. */
    getValue?: () => string | Promise<string>;
    /** The button's name. It never changes. */
    label?: string;
    /** Draws the label as text beside the glyph, in an outlined small button. */
    labelled?: boolean;
    /** The icon-only button's size. A labelled button is always small. */
    size?: 'default' | 'sm' | 'xs';
    /** `code` re-inks the button for the code surface. */
    surface?: 'default' | 'code';
    /**
     * The wording of a failure in place of "Copying did not work.", with `{keys}` where the
     * shortcut goes. Give it only where the caller has selected the text for the user, as the
     * field and the snippet do. It is what is announced and what a sighted user is shown for
     * two seconds.
     */
    failedLabel?: string;
    /** Takes the button out of use. */
    disabled?: boolean;
}

export interface CopyFieldProps {
    /** The value shown and copied. */
    value: string;
    /**
     * The text drawn in place of `value`, which stays what is copied and what `copied`
     * carries. Not given, `value` is drawn; any string, the empty one too, is drawn as given.
     */
    display?: string;
    /** The copy button's name. */
    label?: string;
    /** Shows bullets in place of the value until it is revealed. */
    masked?: boolean;
    /** Draws the shown-once warning strip. */
    once?: boolean;
    /** Lets the value wrap onto more lines instead of being cut with an ellipsis. */
    wrap?: boolean;
}

export interface CodeSnippetProps {
    /** The code, as it is drawn and copied. */
    code: string;
    /** The copy button's name. */
    label?: string;
}
