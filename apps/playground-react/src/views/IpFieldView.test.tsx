import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { IpFieldView } from './IpFieldView';

afterEach(cleanup);

it('draws its fields, writes a typed text in one clean form and names a refusal', () => {
    const { container } = render(<IpFieldView />);
    expect(container.querySelector('[aria-invalid="true"]')).toBeNull();
    const input = container.querySelector<HTMLInputElement>('[data-slot="ip-field-input"]')!;
    expect(input.value).toBe('192.0.2.1');
    const leave = (value: string) => {
        fireEvent.change(input, { target: { value } });
        fireEvent.blur(input);
    };
    leave('192,0,2,77');
    expect(input.value).toBe('192.0.2.77');
    expect(container.textContent).toContain('Value: 192.0.2.77');
    leave('192.0.2.300');
    expect(container.textContent).toContain('300 is too large. Each part goes up to 255.');
});
