import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { computed } from 'vue';
import RecurrenceField from './RecurrenceField.vue';

// No provider sets the date defaults yet, so the suite stands one in where the date fields read
// them, as a root setting would.
vi.mock('../date-picker/dateDefaults', async (original) => ({
    ...(await original<typeof import('../date-picker/dateDefaults')>()),
    useDateDefaults: () => computed(() => ({ weekStart: 'sun' as const })),
}));

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

// The bicycle workshop's bench clean starts on Monday 18 January 2027.
const START = '2027-01-18';

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 40));

function mountField(props: Record<string, unknown>) {
    const wrapper = mount(RecurrenceField, {
        props: { start: START, locale: 'en-GB', ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const trigger = (): HTMLElement => document.body.querySelector('[role="combobox"]')!;

describe('RecurrenceField, the date defaults', () => {
    it('starts its week on the date defaults, as the date fields do', async () => {
        mountField({ modelValue: 'FREQ=WEEKLY;BYDAY=MO,SU' });
        await settle();
        expect(trigger().textContent).toContain('Every week on Sunday and Monday');
    });

    it('lets its own weekStart win over the defaults', async () => {
        mountField({ modelValue: 'FREQ=WEEKLY;BYDAY=MO,SU', weekStart: 'mon' });
        await settle();
        expect(trigger().textContent).toContain('Every week on Monday and Sunday');
    });
});
