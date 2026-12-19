import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LocationFieldView } from './LocationFieldView';

afterEach(cleanup);

describe('the location field page', () => {
    it('renders its sections', () => {
        const { container } = render(<LocationFieldView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Refused and rounded');
        expect(text).toContain('A place in a form');
        expect(text).toContain('Pick-up point: 50.937531, 6.960279');
    });

    it('writes a typed point and hands a refusal to its form field', () => {
        const { container } = render(<LocationFieldView />);
        const [lat, lng] = [
            ...container.querySelectorAll('[data-slot="location-field-input"]'),
        ] as HTMLInputElement[];
        act(() => {
            fireEvent.change(lat!, { target: { value: '50,95' } });
            fireEvent.change(lng!, { target: { value: '7' } });
            fireEvent.blur(lng!);
        });
        expect(container.textContent).toContain('Pick-up point: 50.95, 7');
        act(() => {
            fireEvent.change(lat!, { target: { value: '95' } });
            fireEvent.blur(lat!);
        });
        expect(container.textContent).toContain('Latitude is between -90 and 90.');
        expect(lat!.getAttribute('aria-invalid')).toBe('true');
    });
});
