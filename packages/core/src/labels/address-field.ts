// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { cancel } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const addressField = {
    cancel,
    addressFieldTitle: 'Address',
    addressFieldEmpty: 'No address yet',
    addressFieldEdit: 'Edit',
    addressFieldAdd: 'Add',
    addressFieldStreet: 'Street',
    addressFieldHouseNumber: 'Number',
    addressFieldPostalCode: 'Postcode',
    addressFieldCity: 'City',
    addressFieldCountry: 'Country',
    addressFieldSave: 'Save',
    addressFieldAddition: 'Additional line',
} satisfies Partial<UiLabels>;

/** The labels the address field family reads, with their English defaults. */
export const ADDRESS_FIELD_LABELS = Object.freeze(addressField);

/**
 * The address field family's labels, named apart because both component packages name their
 * `labels` prop's type `AddressFieldLabels`.
 */
export type AddressFieldUiLabels = typeof ADDRESS_FIELD_LABELS;
