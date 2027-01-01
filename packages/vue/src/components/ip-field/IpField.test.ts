import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import * as barrel from '../../index';
import { FormField } from '../form-field';
import IpField from './IpField.vue';

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** Vue drops a synthetic event dispatched in the render's own tick: wait real time first. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

/** The field under a parent that owns its value, as `v-model` does. */
async function mountField(props: Record<string, unknown> = {}, start = '') {
    const values: string[] = [];
    const refusals: (string | null)[] = [];
    const value = ref(start);
    const wrapper = mount(
        defineComponent(
            () => () =>
                h(IpField, {
                    locale: 'en',
                    modelValue: value.value,
                    'onUpdate:modelValue': (next: string) => {
                        values.push(next);
                        value.value = next;
                    },
                    onRefusalChange: (message: string | null) => refusals.push(message),
                    ...props,
                }),
        ),
        { attachTo: document.body },
    );
    mounted.push(wrapper);
    await settle();
    const input = wrapper.get<HTMLInputElement>('[data-slot="ip-field-input"]');
    const leave = async (text: string) => {
        await input.setValue(text);
        await input.trigger('blur');
        await flushPromises();
    };
    const part = (slot: string) => {
        const found = wrapper.find(`[data-slot="ip-field-${slot}"]`);
        return found.exists() ? found.text() : null;
    };
    return { wrapper, input, values, refusals, value, leave, part };
}

const NETWORK = { kinds: ['network'] };

describe('IpField', () => {
    it('is on the root barrel', () => expect(barrel.IpField).toBe(IpField));

    it('reads the text when the field is left, and on Enter', async () => {
        const { input, values, leave } = await mountField();
        await input.setValue('2001:DB8:0::1');
        expect(values).toEqual([]);
        await input.trigger('keydown', { key: 'Enter' });
        expect(values).toEqual(['2001:db8::1']);
        expect(input.element.value).toBe('2001:db8::1');
        await leave('192.0.2.1');
        expect(values).toEqual(['2001:db8::1', '192.0.2.1']);
    });

    it('writes nothing when it is only passed through', async () => {
        const { input, values, refusals } = await mountField({}, '192.0.02.1');
        await input.trigger('blur');
        expect(values).toEqual([]);
        expect(refusals).toEqual([]);
        // What the parent gives is shown as it is.
        expect(input.element.value).toBe('192.0.02.1');
    });

    it('keeps a refused text with its sentence, and its value empty', async () => {
        const { wrapper, input, values, refusals, leave, part } = await mountField({}, '192.0.2.1');
        await leave('192.0.2.300');
        const said = '300 is too large. Each part goes up to 255.';
        expect(values).toEqual(['']);
        expect(refusals).toEqual([said]);
        expect(input.element.value).toBe('192.0.2.300');
        expect(part('error')).toBe(said);
        expect(input.attributes('aria-invalid')).toBe('true');
        expect(input.attributes('aria-describedby')).toBe(
            wrapper.get('[data-slot="ip-field-error"]').attributes('id'),
        );
        expect(input.element.validationMessage).toBe(said);
        expect(wrapper.get('[role="status"]').text()).toBe(said);

        await input.setValue('192.0.2.30');
        expect(refusals).toEqual([said, null]);
        expect(part('error')).toBeNull();
        expect(input.element.checkValidity()).toBe(true);
    });

    it('gives way to a new value from the parent, a refused text included', async () => {
        const { input, refusals, value, leave, part } = await mountField();
        await leave('nowhere');
        value.value = '192.0.2.7';
        await flushPromises();
        expect(input.element.value).toBe('192.0.2.7');
        expect(part('error')).toBeNull();
        expect(refusals.at(-1)).toBeNull();
    });

    it('makes an address its network and says so, past the echo of its own value', async () => {
        const { input, values, leave, part } = await mountField(NETWORK);
        await leave('192.0.2.37/24');
        expect(values).toEqual(['192.0.2.0/24']);
        expect(input.element.value).toBe('192.0.2.0/24');
        expect(part('changed')).toBe('Masked to 192.0.2.0/24 (typed 192.0.2.37/24).');
        expect(part('line')).toBe('192.0.2.0 – 192.0.2.255 · Usable: 254');
        await input.setValue('192.0.2.0/2');
        expect(part('changed')).toBeNull();
    });

    it('refuses or keeps that address where the caller says so', async () => {
        const refuse = await mountField({ ...NETWORK, hostPart: 'refuse' });
        await refuse.leave('192.0.2.37/24');
        expect(refuse.part('error')).toContain('Type 192.0.2.0/24.');
        const keep = await mountField({ ...NETWORK, hostPart: 'keep' });
        await keep.leave('192.0.2.37/24');
        expect(keep.values).toEqual(['192.0.2.37/24']);
    });

    it('draws a line, a table or nothing under a value', async () => {
        const range = { kinds: ['range'] };
        const line = await mountField(range, '192.0.2.0-192.0.2.127');
        expect(line.part('line')).toBe('Addresses: 128 · The same as 192.0.2.0/25');
        const table = await mountField({ ...NETWORK, preview: 'details' }, '192.0.2.0/24');
        expect(table.part('line')).toBeNull();
        expect(table.wrapper.findAll('dt').map((each) => each.text())).toEqual([
            'Network',
            'Mask',
            'Broadcast',
            'First',
            'Last',
            'Usable',
            'Kind',
        ]);
        const none = await mountField({ ...NETWORK, preview: 'none' }, '192.0.2.0/24');
        expect(none.part('line')).toBeNull();
        expect(none.part('details')).toBeNull();
    });

    it('names the version only where both are taken', async () => {
        expect((await mountField({}, '::1')).part('version')).toBe('IPv6');
        expect((await mountField({ versions: [6] }, '::1')).part('version')).toBeNull();
    });

    it('drops what no address holds while typing, and leaves a pasted text whole', async () => {
        const { input } = await mountField();
        const put = async (text: string, caret: number, inputType: string) => {
            input.element.value = text;
            input.element.setSelectionRange(caret, caret);
            input.element.dispatchEvent(new InputEvent('input', { inputType, bubbles: true }));
            await flushPromises();
        };
        await put('192,0', 4, 'insertText');
        expect(input.element.value).toBe('192.0');
        expect(input.element.selectionStart).toBe(4);
        // The same text again: nothing for a render to write, so the field writes it itself.
        await put('192x.0', 4, 'insertText');
        expect(input.element.value).toBe('192.0');
        expect(input.element.selectionStart).toBe(3);
        await put('192.0.2.1x5', 11, 'insertFromPaste');
        expect(input.element.value).toBe('192.0.2.1x5');
    });

    it('posts the value and never the text', async () => {
        const { wrapper, leave } = await mountField({ name: 'gateway' }, '192.0.2.1');
        const hidden = wrapper.get<HTMLInputElement>('input[type="hidden"]');
        expect(hidden.element.value).toBe('192.0.2.1');
        await leave('192.0.2');
        expect(hidden.element.value).toBe('');
        expect(wrapper.findAll('[name="gateway"]')).toHaveLength(1);
    });

    it('takes no edit while it is read-only', async () => {
        const { values, leave } = await mountField({ readonly: true }, '192.0.2.1');
        await leave('192.0.2.9');
        expect(values).toEqual([]);
    });

    it('takes a form field’s label, hint and description', async () => {
        const wrapper = mount(
            () =>
                h(
                    FormField,
                    { label: 'Gateway', hint: 'Of the bench network' },
                    {
                        default: ({ attrs }: { attrs: Record<string, string> }) =>
                            h(IpField, { ...attrs }),
                    },
                ),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle();
        const input = wrapper.get('[data-slot="ip-field-input"]');
        expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'));
        expect(input.attributes('aria-describedby')).toBe(
            wrapper.get('[data-slot="form-field-hint"]').attributes('id'),
        );
    });
});

describe('the sizes of an IpField', () => {
    const rows = () => [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
    const open = async (wrapper: VueWrapper) => {
        await wrapper.get('[data-slot="ip-field-size"]').trigger('click');
        await settle();
    };

    it('are there only where a network is taken, and can be left out', async () => {
        expect((await mountField()).part('size')).toBeNull();
        expect((await mountField({ ...NETWORK, prefixMenu: false })).part('size')).toBeNull();
        const { wrapper } = await mountField(NETWORK);
        const button = wrapper.get<HTMLButtonElement>('[data-slot="ip-field-size"]');
        expect(button.element.disabled).toBe(true);
        expect(button.attributes('aria-label')).toBe('Size of the network, /');
    });

    it('open on the size in use and rewrite the text', async () => {
        const { wrapper, values, part, input } = await mountField(NETWORK, '192.0.2.0/24');
        expect(part('size')).toBe('/24');
        await open(wrapper);
        expect(rows()).toHaveLength(25);
        expect(document.activeElement?.textContent).toContain('255.255.255.0');
        expect(document.activeElement?.getAttribute('aria-checked')).toBe('true');
        rows()
            .find((row) => row.textContent?.startsWith('/26'))!
            .click();
        await settle();
        expect(values).toEqual(['192.0.2.0/26']);
        expect(input.element.value).toBe('192.0.2.0/26');
    });

    it('give an address the size it lacks, without refusing it on the way there', async () => {
        const { wrapper, input, values, refusals } = await mountField(NETWORK);
        await input.setValue('192.0.2.37');
        const button = wrapper.get('[data-slot="ip-field-size"]').element;
        await input.trigger('blur', { relatedTarget: button });
        expect(refusals).toEqual([]);
        await open(wrapper);
        rows()
            .find((row) => row.textContent?.startsWith('/24'))!
            .click();
        await settle();
        expect(values).toEqual(['192.0.2.0/24']);
        expect(refusals).toEqual([]);
    });

    it('read the text when they are left without a choice', async () => {
        const { wrapper, input, part } = await mountField(NETWORK);
        await input.setValue('192.0.2.37');
        const button = wrapper.get('[data-slot="ip-field-size"]');
        await input.trigger('blur', { relatedTarget: button.element });
        await button.trigger('blur');
        expect(part('error')).toBe('Add the size of the network, such as 192.0.2.37/24.');
    });
});

it('says nothing to the console', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await mountField({ ...NETWORK, preview: 'details' }, '192.0.2.0/24');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
});
