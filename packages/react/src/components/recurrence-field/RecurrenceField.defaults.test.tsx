import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RecurrenceField } from './RecurrenceField';

// No provider sets the date defaults yet, so the suite stands one in where the date fields read
// them, as a root setting would.
vi.mock('../date-picker/dateDefaults', async (original) => ({
    ...(await original<typeof import('../date-picker/dateDefaults')>()),
    useDateDefaults: () => ({ weekStart: 'sun' as const }),
}));

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

// The bicycle workshop's bench clean starts on Monday 18 January 2027.
const START = '2027-01-18';

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));
const trigger = (): HTMLElement => document.querySelector('[data-slot="select-trigger"]')!;

describe('RecurrenceField, the date defaults', () => {
    it('starts its week on the date defaults, as the date fields do', async () => {
        render(<RecurrenceField start={START} locale="en-GB" value="FREQ=WEEKLY;BYDAY=MO,SU" />);
        await settle();
        expect(trigger().textContent).toContain('Every week on Sunday and Monday');
    });

    it('lets its own weekStart win over the defaults', async () => {
        render(
            <RecurrenceField
                start={START}
                locale="en-GB"
                weekStart="mon"
                value="FREQ=WEEKLY;BYDAY=MO,SU"
            />,
        );
        await settle();
        expect(trigger().textContent).toContain('Every week on Monday and Sunday');
    });
});
