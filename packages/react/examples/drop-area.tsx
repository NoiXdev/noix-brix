import { pickFiles } from '@noix-dev/brix-core';
import type { DroppedFiles } from '@noix-dev/brix-core';
import { Button, DropArea, useUiLabels } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const labels = useUiLabels();
    const [documents, setDocuments] = useState(['quote-job-1042.pdf', 'front-wheel.jpg']);
    const add = (dropped: DroppedFiles) =>
        setDocuments((now) => [...now, ...dropped.files.map((entry) => entry.path)]);
    return (
        <DropArea
            target="Job #1042"
            accept="application/pdf,image/*"
            hint="PDF or images"
            onFiles={add}
        >
            <ul>
                {documents.map((name) => (
                    <li key={name}>{name}</li>
                ))}
            </ul>
            <Button onClick={() => void pickFiles({ multiple: true }).then(add)}>
                {labels.uploadFiles}
            </Button>
            <Button onClick={() => void pickFiles({ folder: true }).then(add)}>
                {labels.uploadFolder}
            </Button>
        </DropArea>
    );
}
