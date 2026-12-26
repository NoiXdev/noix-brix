// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { AddressFieldPart, PostalAddress } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface AddressFieldLabels {
    addressFieldTitle: string;
    addressFieldEmpty: string;
    addressFieldEdit: string;
    addressFieldAdd: string;
    addressFieldStreet: string;
    addressFieldHouseNumber: string;
    addressFieldPostalCode: string;
    addressFieldCity: string;
    addressFieldCountry: string;
    addressFieldSave: string;
    addressFieldAddition: string;
}

export interface AddressFieldProps {
    /** The address, or `null` for none. */
    modelValue?: PostalAddress | null;
    /** The address as the consumer rendered it, one line per line of text. It wins while given. */
    summary?: string | null;
    /**
     * Disables the edit button; a dialog that is open when this turns on closes without saving.
     */
    disabled?: boolean;
    /** The refusal of the address as a whole. */
    error?: string;
    /** The refusal of single parts, each shown beside its own input. */
    fieldErrors?: Partial<Record<AddressFieldPart, string>>;
    /**
     * Adds the extra line (`addition`): a textarea in the dialog, its lines in the summary, a
     * sixth key in what is saved. Off by default.
     */
    withAddition?: boolean;
    /**
     * The country an empty country starts on when the dialog opens. An address holding only
     * this country is read and saved as no address.
     */
    defaultCountry?: string;
    /** The field's heading and its dialog's title; the contract's `addressFieldTitle` when not given. */
    label?: string;
    /** Overrides the contract's wording member by member; the rest keep the contract's. */
    labels?: Partial<AddressFieldLabels>;
    class?: HTMLAttributes['class'];
}
