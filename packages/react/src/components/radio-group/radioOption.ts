/** One option of a `RadioGroup` or of `ChoiceCards`. */
export interface RadioOption {
    /** The value given back when this option is chosen. */
    value: string;
    /** The option's name, drawn as its title. */
    label: string;
    /** A line under the label that says more about the option. */
    description?: string;
    /** Takes the option out of use: it stays drawn and is skipped by the keys. */
    disabled?: boolean;
    /** Why the option is disabled. It is read with the option and never faded. */
    reason?: string;
    /** `ChoiceCards` only: a short word drawn in an info badge after the title. */
    badge?: string;
}
