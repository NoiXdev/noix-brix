/**
 * The workshop's vans and places for the point map pages: the six markers of the approved page
 * (stage 19, T4), in the order a list beside the map would draw them.
 */

import type { PointMapPoint } from '@noix-dev/brix-react/point-map';

export const VANS: PointMapPoint[] = [
    { id: 'van-1', label: 'Van 1', lat: 50.9413, lng: 6.9583, tone: 'success', status: 'On a job' },
    { id: 'van-2', label: 'Van 2', lat: 50.9301, lng: 6.9502, tone: 'danger', status: 'Flat tyre' },
    { id: 'van-3', label: 'Van 3', lat: 50.9452, lng: 6.9781, tone: 'info', status: 'On the way' },
    {
        id: 'riverside',
        label: 'Riverside pick-up point',
        lat: 50.9346,
        lng: 6.9719,
        tone: 'warning',
        status: 'Full until 16:00',
    },
    { id: 'depot', label: 'Depot', lat: 50.9375, lng: 6.9603, tone: 'neutral', status: 'Closed' },
    {
        id: 'supplier',
        label: 'Frame supplier',
        lat: 50.9262,
        lng: 6.9655,
        tone: { colour: '#7c3aed' },
        status: 'Open',
    },
];

/** One of each marker: the five state tones, a colour tone and no tone, in a row. */
export const MARKERS: PointMapPoint[] = [
    {
        id: 'm-success',
        label: 'Success',
        lat: 50.9375,
        lng: 6.945,
        tone: 'success',
        status: 'Fine',
    },
    { id: 'm-warning', label: 'Warning', lat: 50.9375, lng: 6.95, tone: 'warning', status: 'Slow' },
    { id: 'm-danger', label: 'Danger', lat: 50.9375, lng: 6.955, tone: 'danger', status: 'Down' },
    { id: 'm-info', label: 'Info', lat: 50.9375, lng: 6.96, tone: 'info', status: 'Moving' },
    { id: 'm-neutral', label: 'Neutral', lat: 50.9375, lng: 6.965, tone: 'neutral', status: 'Off' },
    { id: 'm-colour', label: 'Colour', lat: 50.9375, lng: 6.97, tone: { colour: '#7c3aed' } },
    { id: 'm-none', label: 'No tone', lat: 50.9375, lng: 6.975 },
];
