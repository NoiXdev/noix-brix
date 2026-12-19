import { LOCATION_FIELD_LABELS } from '@noix-dev/brix-core';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LocationBoxes } from './LocationBoxes';

afterEach(cleanup);

const base = {
    precision: 6,
    text: LOCATION_FIELD_LABELS,
    disabled: false,
    readOnly: false,
    invalid: false,
    onValueChange: () => {},
    onRefusalChange: () => {},
    onStatus: () => {},
};

const values = (root: HTMLElement) =>
    [...root.querySelectorAll('input')].map((input) => (input as HTMLInputElement).value);

describe('LocationBoxes', () => {
    it('shows a holdable point in its shortest form and anything else empty', () => {
        expect(
            values(render(<LocationBoxes {...base} value={{ lat: 50.5, lng: -0 }} />).container),
        ).toEqual(['50.5', '0']);
        expect(
            values(
                render(<LocationBoxes {...base} value={{ lat: Number.NaN, lng: 1 }} />).container,
            ),
        ).toEqual(['', '']);
    });

    it('follows a new value from the parent', () => {
        const view = render(<LocationBoxes {...base} value={null} />);
        view.rerender(<LocationBoxes {...base} value={{ lat: 1.25, lng: 2 }} />);
        expect(values(view.container)).toEqual(['1.25', '2']);
    });

    it('marks a read-only box dashed and its input read-only', () => {
        const view = render(<LocationBoxes {...base} readOnly value={null} />);
        expect(
            view.container.querySelector('[data-slot="location-field-box"]')!.className,
        ).toContain('border-dashed');
        expect(view.container.querySelector('input')!.readOnly).toBe(true);
    });

    it("overwrites typed text with a parent value equal to the boxes' last write", () => {
        const written: unknown[] = [];
        const view = render(
            <LocationBoxes {...base} value={null} onValueChange={(v) => written.push(v)} />,
        );
        const [lat, lng] = [...view.container.querySelectorAll('input')] as HTMLInputElement[];
        fireEvent.change(lat!, { target: { value: '50.95' } });
        fireEvent.change(lng!, { target: { value: '7' } });
        fireEvent.keyDown(lng!, { key: 'Enter' });
        expect(written).toEqual([{ lat: 50.95, lng: 7 }]);
        fireEvent.change(lat!, { target: { value: '51' } });
        view.rerender(<LocationBoxes {...base} value={{ lat: 50.95, lng: 7 }} />);
        expect(lat!.value).toBe('50.95');
    });
});
