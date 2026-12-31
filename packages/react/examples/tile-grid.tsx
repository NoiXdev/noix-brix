import { TileGrid } from '@noix-dev/brix-react';
import { useState } from 'react';

const photos = [
    { id: 1, name: 'Rear derailleur', taken: 'Monday', src: '/photos/derailleur.jpg' },
    { id: 2, name: 'Brake lever', taken: 'Monday', src: '/photos/lever.jpg' },
    { id: 3, name: 'Front wheel', taken: 'Tuesday', src: '/photos/wheel.jpg' },
];

export function Example() {
    const [chosen, setChosen] = useState<(string | number)[]>([]);
    const [open, setOpen] = useState<number | null>(null);
    return (
        <TileGrid
            aria-label="Photos of the repair"
            rows={photos}
            rowKey={(photo) => photo.id}
            rowLabel={(photo) => photo.name}
            renderPreview={(photo) => <img src={photo.src} alt="" />}
            tileSecondary={(photo) => photo.taken}
            selectedKeys={chosen}
            onSelectedKeysChange={setChosen}
            currentKey={open}
            onRowActivate={(photo) => setOpen(photo.id)}
        />
    );
}
