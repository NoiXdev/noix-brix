import de from '@noix-dev/brix-core/catalogues/de.json';
import fr from '@noix-dev/brix-core/catalogues/fr.json';
import nl from '@noix-dev/brix-core/catalogues/nl.json';
import pl from '@noix-dev/brix-core/catalogues/pl.json';
import ro from '@noix-dev/brix-core/catalogues/ro.json';
import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, type Ref } from 'vue';
import DatePicker from './DatePicker.vue';
import { provideDateFieldGuard, type DateFieldGuard } from './dateFieldGuard';
import { useBreakpoint } from '../../lib/useBreakpoint';

// A transparent spy: every suite below runs the real composable, and the breakpoint case reads
// which query the picker handed it.
vi.mock('../../lib/useBreakpoint', async (actual) => {
    const real = await actual<typeof import('../../lib/useBreakpoint')>();
    return { useBreakpoint: vi.fn(real.useBreakpoint) };
});

const ERROR_TEXT = 'Enter a valid date (DD.MM.YYYY).';

const mounted: VueWrapper[] = [];

beforeEach(() => {
    // Only Date is faked: reka's focus handling and dismiss listeners run on real timers. The
    // clock keeps moving: Vue drops a bubbling event whose stamp is not newer than the time
    // a listener was attached, which a frozen Date.now() makes every event.
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 10, 3, 12));
});

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

/** Mounted to the document (reka teleports the panel to <body>), with v-model wired back. */
function mountPicker(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const wrapper: VueWrapper = mount(DatePicker, {
        props: {
            modelValue: '',
            ...props,
            'onUpdate:modelValue': (value: string) => wrapper.setProps({ modelValue: value }),
        },
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

function track(wrapper: VueWrapper): VueWrapper {
    mounted.push(wrapper);
    return wrapper;
}

/** Lets reka mount its layers and register its document listeners (a setTimeout(0)). */
async function settle(): Promise<void> {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await flushPromises();
}

function input(wrapper: VueWrapper) {
    return wrapper.get<HTMLInputElement>('input');
}

async function type(wrapper: VueWrapper, text: string): Promise<void> {
    await input(wrapper).setValue(text);
    await input(wrapper).trigger('blur');
}

function emitted(wrapper: VueWrapper): unknown[] {
    return (wrapper.emitted('update:modelValue') ?? []).map((args) => args[0]);
}

function errorText(wrapper: VueWrapper) {
    return wrapper.find('[data-testid="date-field-error"]');
}

function day(iso: string): HTMLButtonElement {
    const cell = document.body.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`);
    if (cell === null) {
        throw new Error(`no day cell for ${iso}`);
    }
    return cell;
}

async function open(wrapper: VueWrapper): Promise<void> {
    await wrapper.get('[data-testid="date-field-open"]').trigger('click');
    await settle();
}

/** A stand-in for window.matchMedia that answers every query with `matches`. */
function stubMatchMedia(matches: boolean) {
    const matchMedia = vi.fn((media: string) => ({
        matches,
        media,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    return matchMedia;
}

describe('DatePicker typing', () => {
    it('normalises a short date on blur and emits the ISO value', async () => {
        const wrapper = mountPicker();
        await type(wrapper, '3.4.25');

        expect(emitted(wrapper)).toEqual(['2025-04-03']);
        expect(input(wrapper).element.value).toBe('03.04.2025');
    });

    it('shows the model as day.month.year', () => {
        const wrapper = mountPicker({ modelValue: '2027-03-31' });
        expect(input(wrapper).element.value).toBe('31.03.2027');
    });

    it('keeps an impossible date as typed, shows the error and emits nothing', async () => {
        const wrapper = mountPicker();
        await type(wrapper, '31.02.2026');

        const error = errorText(wrapper);
        expect(error.text()).toBe(ERROR_TEXT);
        expect(emitted(wrapper)).toEqual([]);
        expect(input(wrapper).element.value).toBe('31.02.2026');
        expect(input(wrapper).attributes('aria-invalid')).toBe('true');
        expect(input(wrapper).attributes('aria-describedby')).toBe(error.attributes('id'));
    });

    it('emits an empty string when the text is cleared', async () => {
        const wrapper = mountPicker({ modelValue: '2025-04-03' });
        await type(wrapper, '');

        expect(emitted(wrapper)).toEqual(['']);
    });

    it('clears the field from the clear button', async () => {
        const wrapper = mountPicker({ modelValue: '2025-04-03' });
        await wrapper.get('[data-testid="date-field-clear"]').trigger('click');

        expect(emitted(wrapper)).toEqual(['']);
        expect(input(wrapper).element.value).toBe('');
    });

    it('does not emit when the text is left unchanged', async () => {
        const wrapper = mountPicker({ modelValue: '2025-04-03' });
        await input(wrapper).trigger('blur');

        expect(emitted(wrapper)).toEqual([]);
    });

    it('commits on Enter before the form submits, without preventing the submit', async () => {
        const submitted: string[] = [];
        const Harness = defineComponent({
            setup() {
                const value = ref('');
                return () =>
                    h(
                        'form',
                        {
                            onSubmit: (event: Event) => {
                                event.preventDefault();
                                submitted.push(value.value);
                            },
                        },
                        [
                            h(DatePicker, {
                                modelValue: value.value,
                                'onUpdate:modelValue': (v: string) => (value.value = v),
                            }),
                        ],
                    );
            },
        });
        const wrapper = track(mount(Harness, { attachTo: document.body }));
        const field = wrapper.get<HTMLInputElement>('input');
        await field.setValue('03.04.2025');

        const enter = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        field.element.dispatchEvent(enter);
        // The browser's implicit submission follows the keydown synchronously.
        await wrapper.get('form').trigger('submit');

        expect(enter.defaultPrevented).toBe(false);
        expect(submitted).toEqual(['2025-04-03']);
    });

    it('takes the placeholder from the ui labels', () => {
        const Harness = defineComponent({
            setup() {
                provideUiLabels({ datePlaceholder: 'YYYY-style' });
                return () => h(DatePicker, { modelValue: '' });
            },
        });
        const wrapper = track(mount(Harness, { attachTo: document.body }));

        expect(wrapper.get('input').attributes('placeholder')).toBe('YYYY-style');
    });

    it('uses the English placeholder and the numeric keypad by default', () => {
        const wrapper = mountPicker();
        expect(input(wrapper).attributes('placeholder')).toBe('DD.MM.YYYY');
        expect(input(wrapper).attributes('inputmode')).toBe('numeric');
    });
});

describe('DatePicker bounds', () => {
    it('rejects a typed date before min: keeps the text, sets the error, leaves the model', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-10', min: '2026-11-03' });
        await type(wrapper, '02.11.2026');

        expect(errorText(wrapper).exists()).toBe(true);
        expect(input(wrapper).element.value).toBe('02.11.2026');
        expect(input(wrapper).attributes('aria-invalid')).toBe('true');
        expect(emitted(wrapper)).toEqual([]);
        expect((wrapper.props() as { modelValue: string }).modelValue).toBe('2026-11-10');
    });

    it('rejects a typed date after max: keeps the text, sets the error, leaves the model', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-01', max: '2026-11-03' });
        await type(wrapper, '04.11.2026');

        expect(errorText(wrapper).exists()).toBe(true);
        expect(input(wrapper).element.value).toBe('04.11.2026');
        expect(emitted(wrapper)).toEqual([]);
        expect((wrapper.props() as { modelValue: string }).modelValue).toBe('2026-11-01');
    });

    // Fails if: a date that reads but lies outside a bound gets the words of a typo.
    it('words a date before min and after max by the limit it broke, and a typo as before', async () => {
        const wrapper = mountPicker({
            modelValue: '2026-11-05',
            min: '2026-11-03',
            max: '2026-11-09',
        });
        await type(wrapper, '02.11.2026');
        expect(errorText(wrapper).text()).toBe('Choose a date on or after 03.11.2026.');
        expect(input(wrapper).element.validationMessage).toBe(
            'Choose a date on or after 03.11.2026.',
        );

        await type(wrapper, '10.11.2026');
        expect(errorText(wrapper).text()).toBe('Choose a date on or before 09.11.2026.');

        await type(wrapper, '99.99.2026');
        expect(errorText(wrapper).text()).toBe('Enter a valid date (DD.MM.YYYY).');
        expect(input(wrapper).element.validationMessage).toBe('Enter a valid date (DD.MM.YYYY).');
    });

    it('falls back to the invalid-date words for a bound that is not a plain date', async () => {
        const wrapper = mountPicker({ modelValue: '2026-11-05', min: '2026-11-03T10:00' });
        await type(wrapper, '02.11.2026');

        expect(errorText(wrapper).text()).toBe(ERROR_TEXT);
        expect(input(wrapper).attributes('aria-invalid')).toBe('true');
        expect(emitted(wrapper)).toEqual([]);
    });

    it('accepts a typed date on the bound itself', async () => {
        const wrapper = mountPicker({ min: '2026-11-03', max: '2026-11-03' });
        await type(wrapper, '03.11.2026');

        expect(errorText(wrapper).exists()).toBe(false);
        expect(emitted(wrapper)).toEqual(['2026-11-03']);
    });

    it('shows a stored value outside min/max without an error until it is edited', async () => {
        const wrapper = mountPicker({ modelValue: '2020-01-01', min: '2026-01-01' });

        expect(input(wrapper).element.value).toBe('01.01.2020');
        expect(errorText(wrapper).exists()).toBe(false);

        await input(wrapper).trigger('blur');
        expect(errorText(wrapper).exists()).toBe(false);
        expect(emitted(wrapper)).toEqual([]);

        await type(wrapper, '2.1.2020');
        expect(errorText(wrapper).exists()).toBe(true);
    });

    it('replaces the text and clears a shown error when the model changes from outside', async () => {
        const wrapper = mountPicker();
        await type(wrapper, '31.02.2026');
        expect(errorText(wrapper).exists()).toBe(true);

        await wrapper.setProps({ modelValue: '2025-01-01' });

        expect(input(wrapper).element.value).toBe('01.01.2025');
        expect(errorText(wrapper).exists()).toBe(false);
        expect(input(wrapper).attributes('aria-invalid')).toBeUndefined();
    });
});

/** Types one character at the end the way a keyboard does: value, caret, then an `insertText` input event. */
async function press(wrapper: VueWrapper, char: string): Promise<void> {
    const el = input(wrapper).element;
    el.value += char;
    el.setSelectionRange(el.value.length, el.value.length);
    el.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: char }));
    await flushPromises();
}

/** Sets the whole text with the caret at its end, then fires one input event of `inputType`. */
async function edit(
    wrapper: VueWrapper,
    text: string,
    inputType: string,
    data: string | null,
): Promise<void> {
    const el = input(wrapper).element;
    el.value = text;
    el.setSelectionRange(text.length, text.length);
    el.dispatchEvent(new InputEvent('input', { inputType, data }));
    await flushPromises();
}

async function pressAll(wrapper: VueWrapper, text: string): Promise<void> {
    for (const char of text) {
        await press(wrapper, char);
    }
}

describe('DatePicker typing mask', () => {
    it.each([
        ['9999', '9.9.99', '1999-09-09'],
        ['10920', '10.9.20', '2020-09-10'],
        ['01011990', '01.01.1990', '1990-01-01'],
    ])('puts in the dots while %j is typed, then normalises on blur', async (keys, shown, iso) => {
        const wrapper = mountPicker();

        await pressAll(wrapper, keys);
        expect(input(wrapper).element.value).toBe(shown);

        await input(wrapper).trigger('blur');
        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([iso]);
    });

    it('swallows a dot typed right after an automatic one', async () => {
        const wrapper = mountPicker();

        await pressAll(wrapper, '9.');

        expect(input(wrapper).element.value).toBe('9.');
    });

    // #261: the mask steps aside at the hyphen after an ISO year.
    it.each([
        [{ format: 'DD.MM.YYYY' }, '01.12.2026'],
        [{ format: 'locale', locale: 'de-DE' }, '01.12.2026'],
        [{ format: 'MM/DD/YYYY' }, '12/01/2026'],
        [{ format: 'DD-MM-YYYY' }, '01-12-2026'],
    ])('reads ISO typed key by key with %j', async (props, shown) => {
        const wrapper = mountPicker(props);

        await pressAll(wrapper, '2026');
        await press(wrapper, '-');
        expect(input(wrapper).element.value).toBe('2026-');
        await pressAll(wrapper, '12-01');
        expect(input(wrapper).element.value).toBe('2026-12-01');

        await input(wrapper).trigger('blur');
        expect(emitted(wrapper)).toEqual(['2026-12-01']);
        expect(input(wrapper).element.value).toBe(shown);
        expect(errorText(wrapper).exists()).toBe(false);
    });

    it('commits ISO typed key by key on Enter', async () => {
        const wrapper = mountPicker({ format: 'DD.MM.YYYY' });

        await pressAll(wrapper, '2026-12-01');
        await input(wrapper).trigger('keydown', { key: 'Enter' });

        expect(emitted(wrapper)).toEqual(['2026-12-01']);
    });

    it.each([
        [{ format: 'DD-MM-YYYY' }, '2012-12-01', '2012-12-01', '01-12-2012'],
        [{ format: 'locale', locale: 'nl-NL' }, '2012-12-01', '2012-12-01', '01-12-2012'],
        [{ format: 'DD-MM-YYYY' }, '2112-3-4', '2112-03-04', '04-03-2112'],
        [{ format: 'MM-DD-YYYY' }, '1231-12-01', '1231-12-01', '12-01-1231'],
        [{ format: 'MM-DD-YYYY' }, '2005-12-01', '2005-12-01', '12-01-2005'],
    ])('reads ISO whose year fills a day and a month with %j', async (props, keys, iso, shown) => {
        const wrapper = mountPicker(props);

        await pressAll(wrapper, keys);
        expect(input(wrapper).element.value).toBe(keys);

        await input(wrapper).trigger('blur');
        expect(emitted(wrapper)).toEqual([iso]);
        expect(input(wrapper).element.value).toBe(shown);
    });

    it.each([
        [{ format: 'DD-MM-YYYY' }, '20-12-2026', '2026-12-20'],
        [{ format: 'locale', locale: 'nl-NL' }, '20-12-2026', '2026-12-20'],
        [{ format: 'MM-DD-YYYY' }, '12-31-2026', '2026-12-31'],
    ])('keeps hand-typed hyphens as the format with %j', async (props, keys, iso) => {
        const wrapper = mountPicker(props);

        await pressAll(wrapper, keys);
        expect(input(wrapper).element.value).toBe(keys);

        await input(wrapper).trigger('blur');
        expect(emitted(wrapper)).toEqual([iso]);
    });

    it('forgets the typing history once the field is emptied or committed', async () => {
        const wrapper = mountPicker({ format: 'DD-MM-YYYY' });

        // A hand-typed hyphen, then the field emptied: ISO typed next is read.
        await pressAll(wrapper, '20-');
        await input(wrapper).setValue('');
        await pressAll(wrapper, '2012-12-01');
        expect(input(wrapper).element.value).toBe('2012-12-01');
        await input(wrapper).trigger('blur');
        expect(emitted(wrapper)).toEqual(['2012-12-01']);
    });

    it('goes on masking after a paste', async () => {
        const wrapper = mountPicker({ format: 'DD-MM-YYYY' });

        await pressAll(wrapper, '20-');
        await edit(wrapper, '20-12-', 'insertFromPaste', '12-');
        await pressAll(wrapper, '2026');
        expect(input(wrapper).element.value).toBe('20-12-2026');
        await input(wrapper).trigger('blur');
        expect(emitted(wrapper)).toEqual(['2026-12-20']);

        await edit(wrapper, '2012-12', 'insertFromPaste', '2012-12');
        await pressAll(wrapper, '-01');
        expect(input(wrapper).element.value).toBe('2012-12-01');
        await input(wrapper).trigger('blur');
        expect(emitted(wrapper)).toEqual(['2026-12-20', '2012-12-01']);
    });

    it('absorbs a hyphen typed over a selection at the end', async () => {
        const wrapper = mountPicker({ format: 'DD-MM-YYYY' });

        await pressAll(wrapper, '20-12-');
        // `12-` selected and typed over with a hand-typed hyphen.
        await edit(wrapper, '20--', 'insertText', '-');
        expect(input(wrapper).element.value).toBe('20-');
        await pressAll(wrapper, '12-2026');
        expect(input(wrapper).element.value).toBe('20-12-2026');
        await input(wrapper).trigger('blur');
        expect(emitted(wrapper)).toEqual(['2026-12-20']);
    });

    it('takes an insertText with no data as the whole text', async () => {
        const wrapper = mountPicker({ format: 'DD-MM-YYYY' });

        await pressAll(wrapper, '20-12-');
        await edit(wrapper, '20-12-2', 'insertText', null);
        expect(input(wrapper).element.value).toBe('20-12-2');
        await pressAll(wrapper, '026');
        expect(input(wrapper).element.value).toBe('20-12-2026');
        await input(wrapper).trigger('blur');
        expect(emitted(wrapper)).toEqual(['2026-12-20']);
    });

    it('still masks four digits typed in the format order', async () => {
        const wrapper = mountPicker({ format: 'DD.MM.YYYY' });

        await pressAll(wrapper, '0112');
        expect(input(wrapper).element.value).toBe('01.12.');
        await pressAll(wrapper, '2026');
        expect(input(wrapper).element.value).toBe('01.12.2026');

        await input(wrapper).trigger('blur');
        expect(emitted(wrapper)).toEqual(['2026-12-01']);
    });

    it('reads pasted digits the way typed ones would have been masked', async () => {
        const wrapper = mountPicker();

        await type(wrapper, '9999');

        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['1999-09-09']);
        expect(input(wrapper).element.value).toBe('09.09.1999');
    });
});

describe('DatePicker attributes', () => {
    it('keeps the number pad against a forwarded inputmode', () => {
        const wrapper = mountPicker({}, { inputmode: 'text' });
        expect(input(wrapper).attributes('inputmode')).toBe('numeric');
    });

    it('forwards id, test id, name, required and aria-invalid to the inner input', () => {
        const wrapper = mountPicker(
            {},
            {
                id: 'birthday',
                'data-testid': 'field-birthday',
                name: 'birthday',
                required: true,
                'aria-invalid': 'true',
            },
        );
        const field = input(wrapper);

        expect(field.attributes('id')).toBe('birthday');
        expect(field.attributes('data-testid')).toBe('field-birthday');
        expect(field.attributes('name')).toBe('birthday');
        expect(field.attributes('required')).toBeDefined();
        expect(field.attributes('aria-invalid')).toBe('true');
        expect(wrapper.attributes('id')).toBeUndefined();
        expect(wrapper.attributes('data-testid')).toBeUndefined();
        // A parent-supplied error gives the red border only, not the component's own text.
        expect(errorText(wrapper).exists()).toBe(false);
    });

    it('puts a caller class on the outer element', () => {
        const wrapper = mountPicker({ class: 'w-40' });
        expect(wrapper.classes()).toContain('w-40');
        expect(input(wrapper).classes()).not.toContain('w-40');
    });

    it('disables the input and both buttons', () => {
        const wrapper = mountPicker({ modelValue: '2025-04-03', disabled: true });

        expect(input(wrapper).element.disabled).toBe(true);
        expect(
            wrapper.get<HTMLButtonElement>('[data-testid="date-field-open"]').element.disabled,
        ).toBe(true);
        expect(
            wrapper.get<HTMLButtonElement>('[data-testid="date-field-clear"]').element.disabled,
        ).toBe(true);
    });
});

describe('DatePicker calendar', () => {
    it('opens from the calendar button, shows the model day and closes on a pick', async () => {
        stubMatchMedia(false);
        const wrapper = mountPicker({ modelValue: '2026-11-03' });
        await open(wrapper);

        expect(day('2026-11-03').className).toContain('h-8');

        day('2026-11-15').click();
        await settle();

        expect(emitted(wrapper)).toEqual(['2026-11-15']);
        expect(input(wrapper).element.value).toBe('15.11.2026');
        expect(document.body.querySelector('[data-date="2026-11-15"]')).toBeNull();
    });

    it('picks today from the footer', async () => {
        stubMatchMedia(false);
        const wrapper = mountPicker();
        await open(wrapper);

        document.body.querySelector<HTMLElement>('[data-testid="date-picker-today"]')!.click();
        await settle();

        expect(emitted(wrapper)).toEqual(['2026-11-03']);
    });

    it('clears from the footer', async () => {
        stubMatchMedia(false);
        const wrapper = mountPicker({ modelValue: '2026-11-03' });
        await open(wrapper);

        document.body.querySelector<HTMLElement>('[data-testid="date-picker-reset"]')!.click();
        await settle();

        expect(emitted(wrapper)).toEqual(['']);
    });

    it('opens the calendar as a bottom sheet with large day cells below 640px', async () => {
        const matchMedia = stubMatchMedia(true);
        const wrapper = mountPicker({ modelValue: '2027-03-31' });
        await open(wrapper);

        expect(matchMedia).toHaveBeenCalledWith('(max-width: 639px)');
        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).not.toBeNull();
        expect(day('2027-03-31').className).toContain('h-10');
    });
});

describe('DatePicker native validity', () => {
    function mountInForm() {
        const value = ref('');
        const Harness = defineComponent({
            setup() {
                return () =>
                    h('form', [
                        h(DatePicker, {
                            modelValue: value.value,
                            'onUpdate:modelValue': (v: string) => (value.value = v),
                        }),
                    ]);
            },
        });
        const wrapper = track(mount(Harness, { attachTo: document.body }));
        return { wrapper, value, form: wrapper.get('form').element as HTMLFormElement };
    }

    it('blocks the form while invalid text is shown, and frees it on a valid commit', async () => {
        const { wrapper, form } = mountInForm();
        const field = wrapper.get<HTMLInputElement>('input');

        await field.setValue('31.02.2026');
        await field.trigger('blur');
        expect(form.checkValidity()).toBe(false);
        expect(field.element.validationMessage).toBe(ERROR_TEXT);

        await field.setValue('28.02.2026');
        await field.trigger('blur');
        expect(form.checkValidity()).toBe(true);
        expect(field.element.validationMessage).toBe('');
    });

    it('keeps a forwarded type="date" from bringing the native input back', () => {
        const wrapper = mountPicker({}, { type: 'date', autocomplete: 'bday' });

        expect(input(wrapper).attributes('type')).toBe('text');
        expect(input(wrapper).attributes('autocomplete')).toBe('off');
    });
});

describe('date field guard', () => {
    /** A host that provides the guard around two pickers ("a" above "b"), with v-model wired back. */
    function mountGuarded(initial: { a?: string; b?: string } = {}) {
        let guard!: DateFieldGuard;
        const a = ref(initial.a ?? '');
        const b = ref(initial.b ?? '');
        const showB = ref('b' in initial);
        const Host = defineComponent({
            setup() {
                guard = provideDateFieldGuard();
                return () =>
                    h('div', [
                        h(DatePicker, {
                            modelValue: a.value,
                            max: '2026-12-31',
                            'data-testid': 'a',
                            'onUpdate:modelValue': (v: string) => (a.value = v),
                        }),
                        showB.value
                            ? h(DatePicker, {
                                  modelValue: b.value,
                                  'data-testid': 'b',
                                  'onUpdate:modelValue': (v: string) => (b.value = v),
                              })
                            : null,
                    ]);
            },
        });
        const wrapper = track(mount(Host, { attachTo: document.body }));
        const field = (id: string) => wrapper.get<HTMLInputElement>(`[data-testid="${id}"]`);
        const typeInto = async (id: string, text: string) => {
            await field(id).setValue(text);
            await field(id).trigger('blur');
        };
        return { wrapper, guard: () => guard, a, showB, field, typeInto };
    }

    it('blocks an impossible typed date and focuses its field', async () => {
        const { guard, field, typeInto, a } = mountGuarded({ a: '2026-11-05' });
        await typeInto('a', '31.02.2026');

        expect(guard().ensureValid()).toBe(false);
        expect(document.activeElement).toBe(field('a').element);
        expect(a.value).toBe('2026-11-05');
    });

    it('blocks a typed date outside max', async () => {
        const { guard, typeInto } = mountGuarded();
        await typeInto('a', '05.01.2027');

        expect(guard().ensureValid()).toBe(false);
    });

    it('passes valid and empty fields, also after an error was corrected', async () => {
        const { guard, typeInto, a } = mountGuarded({ b: '' });
        expect(guard().ensureValid()).toBe(true);

        await typeInto('a', '31.02.2026');
        expect(guard().ensureValid()).toBe(false);
        await typeInto('a', '05.11.2026');
        expect(a.value).toBe('2026-11-05');
        expect(guard().ensureValid()).toBe(true);
    });

    it('no longer counts a field removed by v-if', async () => {
        const { guard, typeInto, showB } = mountGuarded({ b: '' });
        await typeInto('b', '31.02.2026');
        expect(guard().ensureValid()).toBe(false);

        showB.value = false;
        await flushPromises();

        expect(guard().ensureValid()).toBe(true);
    });

    it('re-shows the model and drops the error on reset(), also when the model did not change', async () => {
        const { wrapper, guard, field, typeInto, a } = mountGuarded({ a: '2026-11-05' });
        await typeInto('a', '31.02.2026');

        // An in-place reset to the value the field already holds: Vue sees no change.
        a.value = '2026-11-05';
        guard().reset();
        await flushPromises();

        expect(field('a').element.value).toBe('05.11.2026');
        expect(errorText(wrapper).exists()).toBe(false);
        expect(field('a').element.validationMessage).toBe('');
        expect(guard().ensureValid()).toBe(true);
    });
});

describe('DatePicker locale and format', () => {
    afterEach(() => {
        document.documentElement.lang = '';
    });

    function headerCells(): string[] {
        return Array.from(document.body.querySelectorAll('thead th')).map(
            (cell) => cell.textContent?.trim() ?? '',
        );
    }

    it("keeps today's format, placeholder and error without the new props", async () => {
        const wrapper = mountPicker();
        expect(input(wrapper).attributes('placeholder')).toBe('DD.MM.YYYY');

        await type(wrapper, '31.02.2026');
        expect(errorText(wrapper).text()).toBe(ERROR_TEXT);
        expect(input(wrapper).element.validationMessage).toBe(ERROR_TEXT);

        await type(wrapper, '02.03.2026');
        expect(emitted(wrapper)).toEqual(['2026-03-02']);
        expect(input(wrapper).element.value).toBe('02.03.2026');
    });

    it('reads and shows month first with format MM/DD/YYYY', async () => {
        const wrapper = mountPicker({ format: 'MM/DD/YYYY' });
        expect(input(wrapper).attributes('placeholder')).toBe('MM/DD/YYYY');

        await type(wrapper, '03/05/2026');
        expect(emitted(wrapper)).toEqual(['2026-03-05']);
        expect(input(wrapper).element.value).toBe('03/05/2026');
    });

    it('takes the format from the locale', async () => {
        const wrapper = mountPicker({
            format: 'locale',
            locale: 'en-US',
            modelValue: '2026-12-24',
        });

        expect(input(wrapper).element.value).toBe('12/24/2026');
        expect(input(wrapper).attributes('placeholder')).toBe('MM/DD/YYYY');
    });

    // O3: with typed ISO switched off (the opt-in answer) this case flips.
    it('reads a pasted ISO date in every format', async () => {
        for (const format of [
            'DD.MM.YYYY',
            'DD-MM-YYYY',
            'MM/DD/YYYY',
            'MM-DD-YYYY',
            'YYYY-MM-DD',
        ]) {
            const wrapper = mountPicker({ format });
            await type(wrapper, '2026-03-05');
            expect(emitted(wrapper), format).toEqual(['2026-03-05']);
            expect(errorText(wrapper).exists()).toBe(false);
        }
    });

    it('reads a pasted ISO date with format="locale" under a hyphen locale', async () => {
        const wrapper = mountPicker({ format: 'locale', locale: 'nl-NL' });
        expect(input(wrapper).attributes('placeholder')).toBe('DD-MM-YYYY');

        await type(wrapper, '2026-03-05');
        expect(emitted(wrapper)).toEqual(['2026-03-05']);
        expect(input(wrapper).element.value).toBe('05-03-2026');
    });

    it('refuses six digits under a year-first format instead of reading a year below 1000', async () => {
        const wrapper = mountPicker({ format: 'YYYY-MM-DD' });
        await type(wrapper, '050326');
        expect(emitted(wrapper)).toEqual([]);
        expect(errorText(wrapper).exists()).toBe(true);
    });

    it('takes the default format for a locale the runtime has no data for', () => {
        const wrapper = mountPicker({ format: 'locale', locale: 'xx', modelValue: '2026-03-05' });
        expect(input(wrapper).element.value).toBe('05.03.2026');
    });

    it('starts the week on Sunday for en-US with weekStart locale', async () => {
        const wrapper = mountPicker({ locale: 'en-US', weekStart: 'locale' });
        await open(wrapper);

        expect(headerCells()[0]).toBe('Sun');
    });

    it('keeps Monday for en-US without weekStart', async () => {
        const wrapper = mountPicker({ locale: 'en-US' });
        await open(wrapper);

        expect(headerCells()[0]).toBe('Mon');
    });

    it('re-shows the value when the format changes', async () => {
        const wrapper = mountPicker({ modelValue: '2026-03-05' });
        expect(input(wrapper).element.value).toBe('05.03.2026');

        await wrapper.setProps({ format: 'YYYY/MM/DD' });
        expect(input(wrapper).element.value).toBe('2026/03/05');
        expect(emitted(wrapper)).toEqual([]);
    });

    it('refuses month-first text outside max', async () => {
        const wrapper = mountPicker({ format: 'MM/DD/YYYY', max: '2026-03-01' });
        await type(wrapper, '03/05/2026');

        expect(errorText(wrapper).text()).toBe('Choose a date on or before 03/01/2026.');
        expect(input(wrapper).element.validationMessage).toBe(
            'Choose a date on or before 03/01/2026.',
        );
        expect(input(wrapper).element.value).toBe('03/05/2026');
        expect(emitted(wrapper)).toEqual([]);
    });
});

describe('DatePicker limit words follow what is current', () => {
    function mountUnder(
        labels: Ref<Record<string, string>>,
        bounds: Ref<{ min: string; max: string }>,
    ) {
        const Harness = defineComponent({
            setup() {
                provideUiLabels(labels);
                return () => h(DatePicker, { modelValue: '2026-11-05', ...bounds.value });
            },
        });
        return track(mount(Harness, { attachTo: document.body }));
    }

    it('words the limit in German, Polish, French, Dutch and Romanian through the component', async () => {
        for (const [catalogue, before, after] of [
            [
                de,
                'Bitte ein Datum ab dem 03.11.2026 wählen.',
                'Bitte ein Datum bis zum 09.11.2026 wählen.',
            ],
            [
                pl,
                'Wybierz datę nie wcześniejszą niż 03.11.2026.',
                'Wybierz datę nie późniejszą niż 09.11.2026.',
            ],
            [
                fr,
                'Choisissez une date à partir du 03.11.2026.',
                'Choisissez une date jusqu’au 09.11.2026 inclus.',
            ],
            [nl, 'Kies een datum vanaf 03.11.2026.', 'Kies een datum tot en met 09.11.2026.'],
            [
                ro,
                'Alegeți o dată începând cu 03.11.2026.',
                'Alegeți o dată până la 09.11.2026 inclusiv.',
            ],
        ] as const) {
            const wrapper = mountUnder(
                ref({ ...catalogue }),
                ref({ min: '2026-11-03', max: '2026-11-09' }),
            );
            await type(wrapper, '02.11.2026');
            expect(errorText(wrapper).text()).toBe(before);
            await type(wrapper, '10.11.2026');
            expect(errorText(wrapper).text()).toBe(after);
        }
    });

    it('takes both limit words from a label override', async () => {
        const wrapper = mountUnder(
            ref({ dateBeforeMin: 'Too early, from {date}.', dateAfterMax: 'Too late, to {date}.' }),
            ref({ min: '2026-11-03', max: '2026-11-09' }),
        );
        await type(wrapper, '02.11.2026');
        expect(errorText(wrapper).text()).toBe('Too early, from 03.11.2026.');
        await type(wrapper, '10.11.2026');
        expect(errorText(wrapper).text()).toBe('Too late, to 09.11.2026.');
    });

    // Fails if: the sentence is kept as it was worded when the date was refused.
    it('re-words a shown limit error when the language changes', async () => {
        const labels = ref<Record<string, string>>({});
        const wrapper = mountUnder(labels, ref({ min: '2026-11-03', max: '2026-11-09' }));
        await type(wrapper, '02.11.2026');
        expect(errorText(wrapper).text()).toBe('Choose a date on or after 03.11.2026.');

        labels.value = { ...de };
        await flushPromises();
        expect(errorText(wrapper).text()).toBe('Bitte ein Datum ab dem 03.11.2026 wählen.');
        expect(input(wrapper).element.validationMessage).toBe(
            'Bitte ein Datum ab dem 03.11.2026 wählen.',
        );
    });

    it('drops the error, without emitting, when a bound moves past the refused date', async () => {
        for (const next of [
            { min: '2026-11-01', max: '2026-11-09' },
            { min: '', max: '2026-11-09' },
        ]) {
            const bounds = ref({ min: '2026-11-03', max: '2026-11-09' });
            const wrapper = mountUnder(ref({}), bounds);
            await type(wrapper, '02.11.2026');
            expect(errorText(wrapper).exists()).toBe(true);

            bounds.value = next;
            await flushPromises();
            expect(errorText(wrapper).exists()).toBe(false);
            expect(input(wrapper).attributes('aria-invalid')).toBeUndefined();
            expect(input(wrapper).element.validationMessage).toBe('');
            expect(input(wrapper).element.value).toBe('02.11.2026');
            expect(wrapper.findComponent(DatePicker).emitted('update:modelValue')).toBeUndefined();
        }
    });

    it('names the current limit when min or max changes while the error shows', async () => {
        const bounds = ref({ min: '2026-11-03', max: '2026-11-09' });
        const wrapper = mountUnder(ref({}), bounds);
        await type(wrapper, '02.11.2026');
        expect(errorText(wrapper).text()).toBe('Choose a date on or after 03.11.2026.');

        bounds.value = { min: '2026-11-04', max: '2026-11-09' };
        await flushPromises();
        expect(errorText(wrapper).text()).toBe('Choose a date on or after 04.11.2026.');
        expect(input(wrapper).element.validationMessage).toBe(
            'Choose a date on or after 04.11.2026.',
        );
    });
});

describe('DatePicker and the shared breakpoint', () => {
    // Fails if: the narrow screen is asked of a media query of the family's own rather than
    // through useBreakpoint, built from core's BREAKPOINTS.sm.
    it('asks the shared breakpoint', async () => {
        stubMatchMedia(true);
        const wrapper = mountPicker({ modelValue: '2027-03-31' });
        await open(wrapper);

        expect(vi.mocked(useBreakpoint)).toHaveBeenCalledWith('(max-width: 639px)');
        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).not.toBeNull();
    });

    // Fails if: the default moves, which a bare `!useBreakpoint('sm')` does: it answers false
    // without matchMedia (on the server, in jsdom), and the picker would open its sheet there.
    it("keeps today's popover where matchMedia is absent", async () => {
        vi.unstubAllGlobals();
        expect(typeof window.matchMedia).toBe('undefined');
        const wrapper = mountPicker({ modelValue: '2027-03-31' });
        await open(wrapper);

        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).toBeNull();
        expect(document.body.querySelector('[data-date="2027-03-31"]')).not.toBeNull();
    });
});

describe('DatePicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no placeholder, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof DatePicker>['$props']>[] = [
            // @ts-expect-error — the field is given the picker's own `placeholder`, the typed format's
            { placeholder: 'Pick a day' },
        ];
        expect(written).toHaveLength(1);
    });
});

/**
 * Issue 178: a container of the application's own that closes on a `document` keydown and skips a
 * cancelled key. Opening the calendar puts focus on a day, so the Escape starts there, not in the
 * input; the engine closes its layer from the window, after the document, and cancels nothing.
 */
describe('DatePicker Escape in the open calendar, under a container on the document', () => {
    let containerClosed = 0;
    const container = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
    };
    beforeEach(() => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
    });
    // A held key's hold ends on its keyup: released here, so a failed case cannot leak one.
    afterEach(() => {
        document.removeEventListener('keydown', container);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    });

    const escape = (from: Element) => {
        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        from.dispatchEvent(event);
        return event;
    };

    it.each([
        ['popover', false],
        ['bottom sheet', true],
    ])('is claimed on a day of the %s and closes the calendar alone', async (_name, narrow) => {
        stubMatchMedia(narrow);
        const wrapper = mountPicker({ modelValue: '2027-03-31' });
        await open(wrapper);
        expect(document.activeElement).toBe(day('2027-03-31'));
        // Vue drops an event no newer than its listener: let real time pass first.
        await new Promise((resolve) => setTimeout(resolve, 20));

        const event = escape(day('2027-03-31'));
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(document.body.querySelector('[data-date="2027-03-31"]')).toBeNull();
        expect(document.activeElement).toBe(input(wrapper).element);
    });

    it('leaves an Escape a control inside the calendar already cancelled alone', async () => {
        const wrapper = mountPicker({ modelValue: '2027-03-31' });
        await open(wrapper);
        await new Promise((resolve) => setTimeout(resolve, 20));
        day('2027-03-31').addEventListener('keydown', (event) => event.preventDefault(), {
            once: true,
        });

        escape(day('2027-03-31'));
        await settle();
        expect(containerClosed).toBe(0);
        expect(document.body.querySelector('[data-date="2027-03-31"]')).not.toBeNull();
    });

    it.each([
        ['a day', () => day('2027-03-31')],
        ['the input', (wrapper: VueWrapper) => input(wrapper).element],
    ])('swallows the repeats of a held Escape that closed it from %s', async (_name, from) => {
        const wrapper = mountPicker({ modelValue: '2027-03-31' });
        await open(wrapper);
        await new Promise((resolve) => setTimeout(resolve, 20));
        const target = from(wrapper);
        if (target instanceof HTMLInputElement) target.focus();

        escape(target);
        await settle();
        expect(document.body.querySelector('[data-date="2027-03-31"]')).toBeNull();
        const repeat = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
            repeat: true,
        });
        input(wrapper).element.dispatchEvent(repeat);
        expect(repeat.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    });

    it('leaves Escape to the container while the calendar is shut', async () => {
        const wrapper = mountPicker({ modelValue: '2027-03-31' });
        await settle();
        const event = escape(input(wrapper).element);
        expect(event.defaultPrevented).toBe(false);
        expect(containerClosed).toBe(1);
    });
});
