import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { WebAddressFieldView } from './WebAddressFieldView';

afterEach(cleanup);

it('draws its fields, writes a typed text in one clean form and names a refusal', () => {
    const { container } = render(<WebAddressFieldView />);
    expect(container.querySelector('[aria-invalid="true"]')).toBeNull();
    const input = container.querySelector<HTMLInputElement>(
        '[data-slot="web-address-field-input"]',
    )!;
    expect(input.value).toBe('shop.example.com/parts');
    const leave = (value: string) => {
        fireEvent.change(input, { target: { value } });
        fireEvent.blur(input);
    };
    leave('Example.ORG/Bells');
    expect(input.value).toBe('example.org/Bells');
    expect(container.textContent).toContain('Value: https://example.org/Bells');
    leave('example');
    expect(container.textContent).toContain('The ending is missing, such as example.com.');
});
