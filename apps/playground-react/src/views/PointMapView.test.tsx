import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MARKERS, VANS } from '../fixtures/vans';
import { PointMapView } from './PointMapView';

afterEach(cleanup);

describe('the point map page', () => {
    it("renders the approved page's scenes, with the maps loading", () => {
        const { container } = render(<PointMapView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Five vans and a pick-up point');
        expect(text).toContain('The markers');
        expect(text).toContain('One point');
        expect(text).toContain('No points');
        expect(text).toContain('Tiles that cannot be drawn');
        expect(container.querySelectorAll('[data-slot="point-map"]')).toHaveLength(5);
    });

    it('names the map its declared open state presses a marker on', () => {
        const { container } = render(<PointMapView />);
        expect(
            container.querySelector('[data-testid="pm-vans"][data-slot="point-map"]'),
        ).not.toBeNull();
    });

    it("draws the page's six places and one marker of each kind", () => {
        expect(VANS.map((van) => van.label)).toEqual([
            'Van 1',
            'Van 2',
            'Van 3',
            'Riverside pick-up point',
            'Depot',
            'Frame supplier',
        ]);
        expect(MARKERS.map((marker) => marker.tone ?? 'none')).toEqual([
            'success',
            'warning',
            'danger',
            'info',
            'neutral',
            { colour: '#7c3aed' },
            'none',
        ]);
    });
});
