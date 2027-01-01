import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import * as barrel from '../../index';
import WebAddressField from './WebAddressField.vue';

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
                h(WebAddressField, {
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
    const root = wrapper.element as HTMLElement;
    const all = (slot: string) => [
        ...root.querySelectorAll<HTMLElement>(`[data-slot="web-address-field-${slot}"]`),
    ];
    const input = all('input')[0] as HTMLInputElement;
    return {
        input,
        values,
        refusals,
        hidden: () => root.querySelector<HTMLInputElement>('input[type="hidden"]')!,
        slot: (name: string) => all(name)[0] ?? null,
        part: (name: string) => all(name)[0]?.textContent?.trim() ?? null,
        lines: () => all('line').map((each) => each.textContent!.trim()),
        give: async (next: string) => {
            value.value = next;
            await flushPromises();
        },
        press: async (name: string) => {
            all(name)[0]!.click();
            await flushPromises();
        },
        leave: async (text: string) => {
            input.value = text;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new FocusEvent('blur'));
            await flushPromises();
        },
    };
}

const DOMAIN = { kind: 'domain' } as const;
const SHOP = { kind: 'domain', within: 'example.com' } as const;
const BOTH = { schemes: ['https', 'http'] } as const;

describe('WebAddressField', () => {
    it('is on the root barrel', () => expect(barrel.WebAddressField).toBe(WebAddressField));

    it('takes an address with the scheme that stands in front of it', async () => {
        const { input, values, leave, part, slot } = await mountField();
        expect(part('scheme')).toBe('https://');
        expect(input.getAttribute('aria-describedby')).toBe(slot('scheme')!.id);
        await leave('Shop.Example.com/Parts');
        expect(values).toEqual(['https://shop.example.com/Parts']);
        expect(input.value).toBe('shop.example.com/Parts');
        // A pasted address loses its own.
        await leave('https://example.com/');
        expect(values.at(-1)).toBe('https://example.com');
        expect(input.value).toBe('example.com');
        expect(part('changed')).toBeNull();
    });

    it('changes a scheme that is not taken and says so, or refuses it', async () => {
        const change = await mountField();
        await change.leave('http://example.com');
        expect(change.values).toEqual(['https://example.com']);
        expect(change.part('changed')).toBe('Changed to https (typed http://example.com).');
        const refuse = await mountField({ otherScheme: 'refuse' });
        await refuse.leave('http://example.com');
        expect(refuse.part('error')).toBe('Only https is allowed. Type https://example.com.');
    });

    it('keeps a refused text with its sentence, and its value empty', async () => {
        const { input, values, refusals, leave, part, hidden, give } = await mountField(
            { name: 'site' },
            'https://example.com',
        );
        expect(hidden().value).toBe('https://example.com');
        await leave('example');
        const said = 'The ending is missing, such as example.com.';
        expect(values).toEqual(['']);
        expect(refusals).toEqual([said]);
        expect(part('error')).toBe(said);
        expect(input.value).toBe('example');
        expect(input.validationMessage).toBe(said);
        expect(hidden().value).toBe('');
        await give('https://example.org');
        expect(input.value).toBe('example.org');
        expect(refusals).toEqual([said, null]);
        expect(part('error')).toBeNull();
    });

    it('changes the scheme by a press where both are taken', async () => {
        const { input, values, leave, press, part, slot } = await mountField(BOTH);
        expect(slot('scheme')).toBeNull();
        await press('scheme-button');
        expect(part('scheme-button')).toBe('http://');
        expect(values).toEqual([]);
        await leave('printer.example.com');
        expect(values).toEqual(['http://printer.example.com']);
        await press('scheme-button');
        expect(values.at(-1)).toBe('https://printer.example.com');
        expect(input.value).toBe('printer.example.com');
        expect(slot('scheme-button')!.getAttribute('aria-label')).toBe('Scheme, https');
        // A typed scheme wins, and a refused text does not lose it.
        await leave('http://example.com');
        expect(part('scheme-button')).toBe('http://');
        await leave('nowhere');
        expect(part('scheme-button')).toBe('http://');
    });

    it('shows the scheme a value has, also one it would not take', async () => {
        const { part, input } = await mountField({}, 'http://example.com');
        expect(part('scheme')).toBe('http://');
        expect(input.value).toBe('example.com');
    });

    it('takes the domain of a whole address and says so', async () => {
        const { values, leave, part, slot } = await mountField(DOMAIN);
        expect(slot('scheme')).toBeNull();
        await leave('https://www.example.com/parts');
        expect(values).toEqual(['www.example.com']);
        expect(part('changed')).toBe(
            'Only the domain was taken (typed https://www.example.com/parts).',
        );
    });

    it('keeps the letters as typed past the echo, and names what is stored', async () => {
        const { input, values, leave, lines, give } = await mountField(DOMAIN);
        await leave('Fahrräder.example');
        expect(values).toEqual(['xn--fahrrder-4za.example']);
        expect(input.value).toBe('fahrräder.example');
        expect(lines()).toEqual(['Stored as xn--fahrrder-4za.example']);
        await give('example.com');
        expect(lines()).toEqual([]);
    });

    it('says the subdomain where it knows the domain', async () => {
        const { leave, lines, part } = await mountField({ ...SHOP, maxLevels: 2 });
        await leave('kiel.shop.example.com');
        expect(lines()).toEqual(['Subdomain kiel.shop · levels under example.com: 2']);
        await leave('example.com');
        expect(lines()).toEqual(['No subdomain']);
        await leave('a.b.c.example.com');
        expect(part('error')).toBe('Levels before example.com: at most 2, here 3.');
        expect(lines()).toEqual([]);
        const off = await mountField({ ...SHOP, subdomainLine: false }, 'shop.example.com');
        expect(off.lines()).toEqual([]);
        expect((await mountField(DOMAIN, 'shop.example.com')).lines()).toEqual([]);
        const known = { ...DOMAIN, registrable: () => 'example.co.uk' };
        expect((await mountField(known, 'shop.example.co.uk')).lines()).toEqual([
            'Subdomain shop · levels under example.co.uk: 1',
        ]);
    });

    it('takes the front part alone where the domain stands fixed', async () => {
        const { input, values, leave, part, give } = await mountField({ ...SHOP, suffix: true });
        expect(part('suffix')).toBe('.example.com');
        expect(input.placeholder).toBe('shop');
        await leave('Kiel');
        expect(values).toEqual(['kiel.example.com']);
        expect(input.value).toBe('kiel');
        // A value the fixed end would misstate stands whole.
        await give('shop.example.net');
        expect(part('suffix')).toBeNull();
        expect(input.value).toBe('shop.example.net');
    });
});
