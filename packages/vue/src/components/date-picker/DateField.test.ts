import { DEFAULT_UI_LABELS, maskDateKey } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import DateField from './DateField.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/**
 * The shell as a picker drives it: the text, the open state and the error live in the parent,
 * so `update:text` and `update:open` are written back, and `commit` and `clear` are recorded.
 */
function mountField(
    props: Record<string, unknown> = {},
    attrs: Record<string, unknown> = {},
    slots: Record<string, string> = {},
) {
    const wrapper: VueWrapper = mount(DateField, {
        props: {
            slotName: 'date-picker',
            text: '',
            placeholder: 'DD.MM.YYYY',
            open: false,
            narrow: false,
            ...props,
            'onUpdate:text': (text: string) => wrapper.setProps({ text }),
            'onUpdate:open': (open: boolean) => wrapper.setProps({ open }),
        },
        attrs,
        slots,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

function input(wrapper: VueWrapper) {
    return wrapper.get<HTMLInputElement>('input');
}

async function settle(): Promise<void> {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await flushPromises();
}

/** One character at the end, the way a keyboard types: value, caret, then an `insertText` event. */
async function press(wrapper: VueWrapper, char: string): Promise<void> {
    const el = input(wrapper).element;
    el.value += char;
    el.setSelectionRange(el.value.length, el.value.length);
    el.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: char }));
    await flushPromises();
}

async function pressAll(wrapper: VueWrapper, text: string): Promise<void> {
    for (const char of text) {
        await press(wrapper, char);
    }
}

const calendar = { default: '<div data-testid="stub-calendar">calendar</div>' };
const stubCalendar = () => document.body.querySelector('[data-testid="stub-calendar"]');

describe('DateField mask', () => {
    it.each([
        ['9999', '9.9.99'],
        ['10920', '10.9.20'],
        ['01011990', '01.01.1990'],
    ])('applies the mask prop while %j is typed at the end', async (keys, shown) => {
        const wrapper = mountField({ mask: maskDateKey });

        await pressAll(wrapper, keys);

        expect(input(wrapper).element.value).toBe(shown);
        expect(wrapper.emitted('update:text')?.at(-1)).toEqual([shown]);
    });

    it('takes whatever mask the parent passes in, and none without one', async () => {
        const upper = mountField({
            mask: (_state: unknown, text: string) => ({
                text: text.toUpperCase(),
                typedSeparator: false,
            }),
        });
        await pressAll(upper, 'ab');
        expect(input(upper).element.value).toBe('AB');

        const plain = mountField();
        await pressAll(plain, 'ab');
        expect(input(plain).element.value).toBe('ab');
    });

    it('writes the masked text to the element even when the text prop would not change', async () => {
        const wrapper = mountField({ mask: maskDateKey });

        await pressAll(wrapper, '9.');

        expect(input(wrapper).element.value).toBe('9.');
    });

    it('leaves deleting alone, so a backspace can take an automatic dot away', async () => {
        const wrapper = mountField({ mask: maskDateKey });
        await pressAll(wrapper, '9');
        const el = input(wrapper).element;

        el.value = '9';
        el.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentBackward' }));
        await flushPromises();

        expect(el.value).toBe('9');
    });

    it('leaves a paste alone: the mask runs on typing only', async () => {
        const wrapper = mountField({ mask: maskDateKey });

        await input(wrapper).setValue('9999');

        expect(input(wrapper).element.value).toBe('9999');
        expect(wrapper.emitted('update:text')?.at(-1)).toEqual(['9999']);
    });
});

describe('DateField events', () => {
    it('emits commit on blur and on Enter, and Enter is not prevented', async () => {
        const wrapper = mountField({ text: '03.04.2025' });

        await input(wrapper).trigger('blur');
        expect(wrapper.emitted('commit')).toHaveLength(1);

        const enter = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        input(wrapper).element.dispatchEvent(enter);
        expect(wrapper.emitted('commit')).toHaveLength(2);
        expect(enter.defaultPrevented).toBe(false);
    });

    it('emits clear from the clear button and hides it while the text is empty', async () => {
        const wrapper = mountField({ text: '03.04.2025' });
        const button = wrapper.get('[data-testid="date-field-clear"]');
        expect(button.classes()).not.toContain('invisible');

        await button.trigger('click');
        expect(wrapper.emitted('clear')).toHaveLength(1);

        await wrapper.setProps({ text: '' });
        expect(button.classes()).toContain('invisible');
    });
});

describe('DateField markup', () => {
    it('names the open and clear buttons from the contract', () => {
        const wrapper = mountField({ text: '03.04.2025' });

        expect(wrapper.get('[data-testid="date-field-open"]').attributes('aria-label')).toBe(
            DEFAULT_UI_LABELS.dateOpen,
        );
        expect(wrapper.get('[data-testid="date-field-clear"]').attributes('aria-label')).toBe(
            DEFAULT_UI_LABELS.dateClear,
        );
    });

    it('follows a provided catalogue for the button name and the error text', () => {
        const Harness = defineComponent({
            setup() {
                provideUiLabels({ dateOpen: 'Show the month', dateInvalid: 'That is not a date.' });
                return () =>
                    h(DateField, {
                        slotName: 'date-picker',
                        text: '',
                        placeholder: '',
                        open: false,
                        narrow: false,
                        error: true,
                    });
            },
        });
        const wrapper = mount(Harness, { attachTo: document.body });
        mounted.push(wrapper);

        expect(wrapper.get('[data-testid="date-field-open"]').attributes('aria-label')).toBe(
            'Show the month',
        );
        expect(wrapper.get('[data-testid="date-field-error"]').text()).toBe('That is not a date.');
    });

    it('shows the parent text and placeholder, and names the outer element by slotName', () => {
        const wrapper = mountField({ text: '03.04.2025', slotName: 'my-field' });

        expect(input(wrapper).element.value).toBe('03.04.2025');
        expect(input(wrapper).attributes('placeholder')).toBe('DD.MM.YYYY');
        expect(wrapper.attributes('data-slot')).toBe('my-field');
    });

    it('shows the error the parent raises and points the input at it', async () => {
        const wrapper = mountField();
        expect(wrapper.find('[data-testid="date-field-error"]').exists()).toBe(false);
        expect(input(wrapper).attributes('aria-invalid')).toBeUndefined();

        await wrapper.setProps({ error: true });

        const error = wrapper.get('[data-testid="date-field-error"]');
        expect(error.text()).toBe(DEFAULT_UI_LABELS.dateInvalid);
        expect(input(wrapper).attributes('aria-invalid')).toBe('true');
        expect(input(wrapper).attributes('aria-describedby')).toBe(error.attributes('id'));
    });

    it('draws the calendar glyph by default and lets a consumer replace it', () => {
        const plain = mountField();
        expect(plain.find('[data-testid="date-field-open"] svg').exists()).toBe(true);

        const custom = mountField({}, {}, { 'calendar-icon': '<i data-testid="custom-glyph" />' });
        expect(custom.find('[data-testid="custom-glyph"]').exists()).toBe(true);
        expect(custom.find('[data-testid="date-field-open"] svg').exists()).toBe(false);
    });

    it('draws the clear glyph by default and lets a consumer replace it', () => {
        const plain = mountField({ text: '03.04.2025' });
        expect(plain.find('[data-testid="date-field-clear"] svg').exists()).toBe(true);

        const custom = mountField(
            { text: '03.04.2025' },
            {},
            { 'clear-icon': '<i data-testid="custom-clear" />' },
        );
        expect(custom.find('[data-testid="custom-clear"]').exists()).toBe(true);
        expect(custom.find('[data-testid="date-field-clear"] svg').exists()).toBe(false);
    });

    it('forwards attributes to the input, with the keyboard prop and text type winning', () => {
        const wrapper = mountField(
            {},
            { id: 'start', name: 'start', required: true, type: 'date', inputmode: 'text' },
        );

        expect(input(wrapper).attributes('id')).toBe('start');
        expect(input(wrapper).attributes('name')).toBe('start');
        expect(input(wrapper).attributes('required')).toBeDefined();
        expect(input(wrapper).attributes('type')).toBe('text');
        expect(input(wrapper).attributes('inputmode')).toBe('numeric');
        expect(input(wrapper).attributes('autocomplete')).toBe('off');
    });

    it('switches to the text keyboard when the parent asks for it', () => {
        const wrapper = mountField({ keyboard: 'text' });
        expect(input(wrapper).attributes('inputmode')).toBe('text');
    });

    it('disables the input and both buttons, and a readonly field locks the buttons', () => {
        const disabled = mountField({ text: '03.04.2025', disabled: true });
        expect(input(disabled).element.disabled).toBe(true);
        for (const id of ['open', 'clear']) {
            expect(
                disabled.get<HTMLButtonElement>(`[data-testid="date-field-${id}"]`).element
                    .disabled,
            ).toBe(true);
        }

        const readonly = mountField({ text: '03.04.2025' }, { readonly: true });
        expect(input(readonly).attributes('readonly')).toBeDefined();
        for (const id of ['open', 'clear']) {
            expect(
                readonly.get<HTMLButtonElement>(`[data-testid="date-field-${id}"]`).element
                    .disabled,
            ).toBe(true);
        }
    });

    it('exposes the input element', () => {
        const wrapper = mountField();
        const exposed = wrapper.vm as unknown as { input: HTMLInputElement | null };
        expect(exposed.input).toBe(input(wrapper).element);
    });
});

describe('DateField error text', () => {
    it('draws the given error text', () => {
        const wrapper = mountField({ error: true, errorText: 'Enter a valid date (MM/DD/YYYY).' });

        expect(wrapper.get('[data-testid="date-field-error"]').text()).toBe(
            'Enter a valid date (MM/DD/YYYY).',
        );
    });

    it('draws the dateInvalid label without one', () => {
        const wrapper = mountField({ error: true });

        expect(wrapper.get('[data-testid="date-field-error"]').text()).toBe(
            DEFAULT_UI_LABELS.dateInvalid,
        );
    });
});

describe('DateField layer', () => {
    it('opens on ArrowDown and shows its slot as a popover', async () => {
        const wrapper = mountField({}, {}, calendar);
        const down = new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
            cancelable: true,
        });
        input(wrapper).element.dispatchEvent(down);

        expect(down.defaultPrevented).toBe(true);
        expect(wrapper.emitted('update:open')?.at(-1)).toEqual([true]);
        await settle();
        expect(stubCalendar()).not.toBeNull();
        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).toBeNull();
    });

    it('caps the popover at the height the engine leaves it, and lets it scroll there', async () => {
        // A short window (a repair-bench tablet on its side, 260px high) leaves the calendar less
        // room than it is tall on either side of its field; flip and shift only move a panel, so
        // the cap is what keeps it on the screen. The engine publishes the room it measured.
        mountField({ open: true }, {}, calendar);
        await settle();
        const tokens = stubCalendar()!.parentElement!.className.split(/\s+/);

        expect(tokens).toContain('max-h-(--reka-popover-content-available-height)');
        expect(tokens).toContain('overflow-y-auto');
        expect(tokens).toContain('overflow-x-hidden');
    });

    it('closes on Escape in the input and claims the key', async () => {
        const wrapper = mountField({ open: true }, {}, calendar);
        await settle();
        expect(stubCalendar()).not.toBeNull();

        const escape = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        input(wrapper).element.dispatchEvent(escape);
        await settle();

        expect(escape.defaultPrevented).toBe(true);
        expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
        expect(stubCalendar()).toBeNull();
    });

    it('leaves Escape alone while closed, for a surrounding dialog', () => {
        const wrapper = mountField({}, {}, calendar);
        const escape = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        input(wrapper).element.dispatchEvent(escape);

        expect(escape.defaultPrevented).toBe(false);
        expect(wrapper.emitted('update:open')).toBeUndefined();
    });

    it('opens from the open button', async () => {
        const wrapper = mountField({}, {}, calendar);
        await wrapper.get('[data-testid="date-field-open"]').trigger('click');
        await settle();

        expect(wrapper.emitted('update:open')?.at(-1)).toEqual([true]);
        expect(stubCalendar()).not.toBeNull();
    });

    it('does not open while disabled or readonly', async () => {
        const disabled = mountField({ disabled: true }, {}, calendar);
        input(disabled).element.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
        await settle();
        expect((disabled.emitted('update:open') ?? []).flat()).not.toContain(true);
        expect(stubCalendar()).toBeNull();

        const readonly = mountField({}, { readonly: true }, calendar);
        input(readonly).element.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
        await settle();
        expect((readonly.emitted('update:open') ?? []).flat()).not.toContain(true);
        expect(stubCalendar()).toBeNull();
    });

    it('announces `opened` once the layer is up', async () => {
        const wrapper = mountField({}, {}, calendar);
        await wrapper.setProps({ open: true });
        await settle();

        expect(wrapper.emitted('opened')).toHaveLength(1);
    });

    it('shows the same slot as a bottom sheet named by the contract when narrow', async () => {
        mountField({ narrow: true, open: true }, {}, calendar);
        await settle();

        // One calendar in the document: a regression that rendered the popover beside the
        // sheet would draw two.
        expect(document.body.querySelectorAll('[data-testid="stub-calendar"]')).toHaveLength(1);
        const sheet = document.body.querySelector('[data-testid="date-field-sheet"]');
        expect(sheet).not.toBeNull();
        expect(sheet?.querySelector('[data-testid="stub-calendar"]')).not.toBeNull();
        expect(sheet?.textContent).toContain(DEFAULT_UI_LABELS.dateCalendar);
    });

    it('keeps the keyboard on the sheet: announces `opened` and closes on Escape', async () => {
        const wrapper = mountField({ narrow: true }, {}, calendar);
        await wrapper.setProps({ open: true });
        await settle();
        expect(wrapper.emitted('opened')).toHaveLength(1);

        const sheet = document.body.querySelector<HTMLElement>('[data-testid="date-field-sheet"]');
        sheet?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await settle();

        expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    });
});

// The phone calendar is the dialog's shared sheet (stage 3c), not a sheet of its own.
describe('DateField on the shared sheet', () => {
    const sheetEl = () =>
        document.body.querySelector<HTMLElement>('[data-testid="date-field-sheet"]');
    const handles = (root: HTMLElement) =>
        Array.from(root.querySelectorAll<HTMLElement>('div')).filter(
            (el) =>
                el.classList.contains('bg-border') && el.closest('[aria-hidden="true"]') !== null,
        );
    const POPOVER =
        'border-border bg-popover z-50 max-h-(--reka-popover-content-available-height) overflow-x-hidden overflow-y-auto rounded-xl border p-2.5 shadow-lg outline-none';

    // Fails if: the wide layer moves onto the dialog as well.
    it("keeps today's popover above the breakpoint", async () => {
        mountField({ open: true }, {}, calendar);
        await settle();
        expect(stubCalendar()!.parentElement!.className).toBe(POPOVER);
        expect(sheetEl()).toBeNull();
    });

    // Fails if: the field draws its own handle beside the shared sheet's.
    it("draws the shared sheet's handle once", async () => {
        mountField({ narrow: true, open: true }, {}, calendar);
        await settle();
        const found = handles(sheetEl()!);
        expect(found).toHaveLength(1);
        expect([...found[0]!.classList].sort()).toEqual([
            'bg-border',
            'h-1',
            'rounded-full',
            'w-10',
        ]);
        expect(found[0]!.parentElement!.classList.contains('pt-2.5')).toBe(true);
    });

    it('caps the sheet at 85dvh and slides it in from the bottom', async () => {
        mountField({ narrow: true, open: true }, {}, calendar);
        await settle();
        const tokens = sheetEl()!.className.split(/\s+/);
        expect(tokens).toContain('max-h-[85dvh]');
        expect(tokens).not.toContain('max-h-[90dvh]');
        expect(tokens).toContain('starting:translate-y-full');
        expect(tokens).toContain('overflow-y-auto');
        expect(document.body.querySelector('[data-testid="dialog-overlay"]')).not.toBeNull();
    });

    it('keeps its test id and its title', async () => {
        mountField({ narrow: true, open: true }, {}, calendar);
        await settle();
        const panel = sheetEl()!;
        expect(panel.getAttribute('role')).toBe('dialog');
        const title = document.getElementById(panel.getAttribute('aria-labelledby')!);
        expect(title?.textContent).toBe(DEFAULT_UI_LABELS.dateCalendar);
        expect(title?.classList.contains('sr-only')).toBe(true);
        expect(panel.hasAttribute('aria-describedby')).toBe(false);
    });
});
