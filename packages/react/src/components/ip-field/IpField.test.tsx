import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import * as barrel from '../../index';
import { FormField } from '../form-field';
import { IpField, type IpFieldProps } from './IpField';

afterEach(cleanup);

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

/** The field under a parent that owns its value. */
function mountField(props: IpFieldProps = {}, start = '') {
    const values: string[] = [];
    const refusals: (string | null)[] = [];
    let give: (next: string) => void = () => undefined;
    function Parent() {
        const [value, setValue] = useState(start);
        give = setValue;
        return (
            <IpField
                locale="en"
                value={value}
                onValueChange={(next) => {
                    values.push(next);
                    setValue(next);
                }}
                onRefusalChange={(message) => refusals.push(message)}
                {...props}
            />
        );
    }
    const { container } = render(
        <StrictMode>
            <Parent />
        </StrictMode>,
    );
    const slot = (name: string) =>
        container.querySelector<HTMLElement>(`[data-slot="ip-field-${name}"]`);
    const input = slot('input') as HTMLInputElement;
    const type = (value: string) => fireEvent.change(input, { target: { value } });
    return {
        container,
        input,
        values,
        refusals,
        type,
        slot,
        leave: (text: string) => {
            type(text);
            fireEvent.blur(input);
        },
        part: (name: string) => slot(name)?.textContent ?? null,
        give: (next: string) => act(() => give(next)),
    };
}

const NETWORK: IpFieldProps = { kinds: ['network'] };

describe('IpField', () => {
    it('is on the root barrel', () => expect(barrel.IpField).toBe(IpField));

    it('reads the text when the field is left, and on Enter', () => {
        const { input, values, type, leave } = mountField();
        type('2001:DB8:0::1');
        expect(values).toEqual([]);
        fireEvent.keyDown(input, { key: 'Enter' });
        expect(values).toEqual(['2001:db8::1']);
        expect(input.value).toBe('2001:db8::1');
        leave('192.0.2.1');
        expect(values).toEqual(['2001:db8::1', '192.0.2.1']);
    });

    it('keeps its own value where no parent gives one', () => {
        const values: string[] = [];
        render(<IpField defaultValue="192.0.2.1" onValueChange={(next) => values.push(next)} />);
        const input = screen.getByRole<HTMLInputElement>('textbox');
        expect(input.value).toBe('192.0.2.1');
        fireEvent.change(input, { target: { value: '192,0,2,2' } });
        fireEvent.blur(input);
        expect(input.value).toBe('192.0.2.2');
        expect(values).toEqual(['192.0.2.2']);
    });

    it('writes nothing when it is only passed through', () => {
        const { input, values, refusals } = mountField({}, '192.0.02.1');
        fireEvent.blur(input);
        expect(values).toEqual([]);
        expect(refusals).toEqual([]);
        expect(input.value).toBe('192.0.02.1');
    });

    it('keeps a refused text with its sentence, and its value empty', () => {
        const { container, input, values, refusals, type, leave, slot } = mountField(
            {},
            '192.0.2.1',
        );
        leave('192.0.2.300');
        const said = '300 is too large. Each part goes up to 255.';
        expect(values).toEqual(['']);
        expect(refusals).toEqual([said]);
        expect(input.value).toBe('192.0.2.300');
        expect(slot('error')!.textContent).toBe(said);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toBe(slot('error')!.id);
        expect(input.validationMessage).toBe(said);
        expect(container.querySelector('[role="status"]')!.textContent).toBe(said);

        type('192.0.2.30');
        expect(refusals).toEqual([said, null]);
        expect(slot('error')).toBeNull();
        expect(input.checkValidity()).toBe(true);
    });

    it('gives way to a new value from the parent, a refused text included', () => {
        const { input, refusals, leave, give, part } = mountField();
        leave('nowhere');
        give('192.0.2.7');
        expect(input.value).toBe('192.0.2.7');
        expect(part('error')).toBeNull();
        expect(refusals.at(-1)).toBeNull();
        expect(input.checkValidity()).toBe(true);
    });

    it('makes an address its network and says so, past the echo of its own value', () => {
        const { input, values, type, leave, part } = mountField(NETWORK);
        leave('192.0.2.37/24');
        expect(values).toEqual(['192.0.2.0/24']);
        expect(input.value).toBe('192.0.2.0/24');
        expect(part('changed')).toBe('Masked to 192.0.2.0/24 (typed 192.0.2.37/24).');
        expect(part('line')).toBe('192.0.2.0 – 192.0.2.255 · Usable: 254');
        type('192.0.2.0/2');
        expect(part('changed')).toBeNull();
    });

    it('refuses or keeps that address where the caller says so', () => {
        const refuse = mountField({ ...NETWORK, hostPart: 'refuse' });
        refuse.leave('192.0.2.37/24');
        expect(refuse.part('error')).toContain('Type 192.0.2.0/24.');
        const keep = mountField({ ...NETWORK, hostPart: 'keep' });
        keep.leave('192.0.2.37/24');
        expect(keep.values).toEqual(['192.0.2.37/24']);
    });

    it('draws a line, a table or nothing under a value', () => {
        const line = mountField({ kinds: ['range'] }, '192.0.2.0-192.0.2.127');
        expect(line.part('line')).toBe('Addresses: 128 · The same as 192.0.2.0/25');
        const table = mountField({ ...NETWORK, preview: 'details' }, '192.0.2.0/24');
        expect(table.part('line')).toBeNull();
        expect([...table.container.querySelectorAll('dt')].map((each) => each.textContent)).toEqual(
            ['Network', 'Mask', 'Broadcast', 'First', 'Last', 'Usable', 'Kind'],
        );
        const none = mountField({ ...NETWORK, preview: 'none' }, '192.0.2.0/24');
        expect(none.part('line')).toBeNull();
        expect(none.part('details')).toBeNull();
    });

    it('names the version only where both are taken', () => {
        expect(mountField({}, '::1').part('version')).toBe('IPv6');
        expect(mountField({ versions: [6] }, '::1').part('version')).toBeNull();
    });

    it('drops what no address holds while typing, and leaves a pasted text whole', () => {
        const { input } = mountField();
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
        const put = (text: string, caret: number, inputType: string) => {
            set.call(input, text);
            input.setSelectionRange(caret, caret);
            fireEvent(input, new InputEvent('input', { inputType, bubbles: true }));
        };
        put('192,0', 4, 'insertText');
        expect(input.value).toBe('192.0');
        expect(input.selectionStart).toBe(4);
        put('192x.0', 4, 'insertText');
        expect(input.value).toBe('192.0');
        expect(input.selectionStart).toBe(3);
        put('192.0.2.1x5', 11, 'insertFromPaste');
        expect(input.value).toBe('192.0.2.1x5');
    });

    it('posts the value and never the text', () => {
        const { container, leave } = mountField({ name: 'gateway' }, '192.0.2.1');
        const hidden = container.querySelector<HTMLInputElement>('input[type="hidden"]')!;
        expect(hidden.value).toBe('192.0.2.1');
        leave('192.0.2');
        expect(hidden.value).toBe('');
        expect(container.querySelectorAll('[name="gateway"]')).toHaveLength(1);
    });

    it('takes no edit while it is read-only', () => {
        const { values, leave } = mountField({ readOnly: true }, '192.0.2.1');
        leave('192.0.2.9');
        expect(values).toEqual([]);
    });

    it('runs a consumer’s handler before its own', () => {
        const order: string[] = [];
        const { leave } = mountField({
            onBlur: () => order.push('blur'),
            onValueChange: () => order.push('value'),
        });
        leave('192.0.2.1');
        expect(order).toEqual(['blur', 'value']);
    });

    it('takes a form field’s label, hint and description', () => {
        render(
            <FormField label="Gateway" hint="Of the bench network">
                {({ attrs }) => <IpField {...attrs} />}
            </FormField>,
        );
        expect(screen.getByLabelText('Gateway').getAttribute('aria-describedby')).toBe(
            screen.getByText('Of the bench network').id,
        );
    });
});

describe('the sizes of an IpField', () => {
    const row = (size: string) =>
        screen.getAllByRole('menuitemradio').find((each) => each.textContent!.startsWith(size))!;
    const open = async (button: HTMLElement) => {
        fireEvent.pointerDown(button, { button: 0, ctrlKey: false });
        await settle();
    };

    it('are there only where a network is taken, and can be left out', () => {
        expect(mountField().slot('size')).toBeNull();
        expect(mountField({ ...NETWORK, prefixMenu: false }).slot('size')).toBeNull();
        const button = mountField(NETWORK).slot('size') as HTMLButtonElement;
        expect(button.disabled).toBe(true);
        expect(button.getAttribute('aria-label')).toBe('Size of the network, /');
    });

    it('open on the size in use and rewrite the text', async () => {
        const { slot, values, part, input } = mountField(NETWORK, '192.0.2.0/24');
        expect(part('size')).toBe('/24');
        await open(slot('size')!);
        expect(screen.getAllByRole('menuitemradio')).toHaveLength(25);
        expect(document.activeElement).toBe(row('/24'));
        fireEvent.click(row('/26'));
        await settle();
        expect(values).toEqual(['192.0.2.0/26']);
        expect(input.value).toBe('192.0.2.0/26');
    });

    it('give an address the size it lacks, without refusing it on the way there', async () => {
        const { slot, input, type, values, refusals } = mountField(NETWORK);
        type('192.0.2.37');
        fireEvent.blur(input, { relatedTarget: slot('size') });
        expect(refusals).toEqual([]);
        await open(slot('size')!);
        fireEvent.click(row('/24'));
        await settle();
        expect(values).toEqual(['192.0.2.0/24']);
        expect(refusals).toEqual([]);
    });

    it('read the text when they are left without a choice', () => {
        const { slot, input, type, part } = mountField(NETWORK);
        type('192.0.2.37');
        fireEvent.blur(input, { relatedTarget: slot('size') });
        fireEvent.blur(slot('size')!);
        expect(part('error')).toBe('Add the size of the network, such as 192.0.2.37/24.');
    });
});
