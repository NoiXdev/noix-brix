import type { MergeField } from '@noix-dev/brix-core';

/**
 * The workshop's merge fields: what a pick-up notice for a repair job can name, in three groups.
 * Both playgrounds' rich editor and prose pages take them from here.
 */
export const workshopFields: readonly MergeField[] = [
    { token: 'first_name', label: 'First name', group: 'Customer' },
    { token: 'last_name', label: 'Last name', group: 'Customer' },
    { token: 'job_number', label: 'Job number', group: 'Job' },
    { token: 'bike', label: 'Bike', group: 'Job' },
    { token: 'total', label: 'Total', group: 'Job' },
    { token: 'ready_on', label: 'Ready on', group: 'Job' },
    { token: 'workshop_name', label: 'Workshop name', group: 'Workshop' },
    { token: 'opening_hours', label: 'Opening hours', group: 'Workshop' },
];

/**
 * The pick-up notice as the application stores it: plain `{{token}}` text, one of them
 * (`frame_size`) a token the list does not name.
 */
export const pickUpNotice =
    '<p>Hello {{first_name}}, your {{bike}} (frame {{frame_size}}) is ready for pick-up at ' +
    '{{workshop_name}}.</p><p>Job {{job_number}}, total <strong>{{total}}</strong>.</p>';
