import { PointMap, type PointMapPoint } from '@noix-dev/brix-react/point-map';
import { useState } from 'react';

const vans: PointMapPoint[] = [
    { id: 'van-1', label: 'Van 1', lat: 50.9413, lng: 6.9583, tone: 'success', status: 'On a job' },
    { id: 'van-2', label: 'Van 2', lat: 50.9301, lng: 6.9502, tone: 'danger', status: 'Flat tyre' },
    { id: 'depot', label: 'Depot', lat: 50.9375, lng: 6.9603, tone: 'neutral', status: 'Closed' },
];

export function Example() {
    const [chosen, setChosen] = useState<string | null>(null);
    return (
        <>
            <PointMap
                label="Vans on the road"
                tileUrl="https://tiles.example/{z}/{x}/{y}.png"
                attribution="Tiles © Example Maps"
                points={vans}
                onSelect={setChosen}
                popup={(point) => <a href={`/vans/${point.id}`}>Open the jobs of {point.label}</a>}
            />
            <p>Chosen: {chosen ?? 'none'}</p>
        </>
    );
}
