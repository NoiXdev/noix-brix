import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { STAND_IN_TILES } from '../fixtures/standInTiles';
import { LocationMapView } from './LocationMapView';

afterEach(cleanup);

describe('the location map page', () => {
    it('renders its sections, with the maps loading', () => {
        const { container } = render(<LocationMapView />);
        const text = container.textContent ?? '';
        expect(text).toContain("In the field's dialog");
        expect(text).toContain('Under the boxes');
        expect(text).toContain('Tiles that cannot be drawn');
        expect(text).toContain('Delivery point: 50.9413, 6.9583');
        expect(container.querySelectorAll('[data-slot="location-map"]').length).toBeGreaterThan(3);
    });

    it('draws the map inside the field, under its boxes', () => {
        const { container } = render(<LocationMapView />);
        const inline = container.querySelector('[data-slot="location-field-map"]')!;
        expect(inline.querySelector('[data-slot="location-map"]')).not.toBeNull();
    });

    it('opens the field dialog with the map and its line on how to set a point', () => {
        const { container } = render(<LocationMapView />);
        const pick = [...container.querySelectorAll('button')].find((b) =>
            b.textContent?.includes('Pick on map'),
        )!;
        act(() => {
            fireEvent.click(pick);
        });
        const dialog = document.querySelector('[data-slot="location-field-dialog"]')!;
        expect(dialog.querySelector('[data-slot="location-map"]')).not.toBeNull();
        expect(dialog.querySelector('[data-slot="location-map-empty"]')).not.toBeNull();
    });

    it('names tiles drawn on the page, so the page asks no server for a tile', () => {
        expect(STAND_IN_TILES.startsWith('data:image/svg+xml,')).toBe(true);
        expect(STAND_IN_TILES).toContain('{z}%2F{x}%2F{y}');
    });
});
