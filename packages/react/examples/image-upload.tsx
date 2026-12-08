import { ImageUpload } from '@noix-dev/brix-react/image-upload';
import { useState } from 'react';

const convertPdf = () => Promise.reject(new Error('Scan the page as an image instead'));

export function Example() {
    const [preview, setPreview] = useState<string | null>(null);
    const [original, setOriginal] = useState<string | null>(null);

    function keep(cropped: File, source?: File) {
        setPreview(URL.createObjectURL(cropped));
        if (source) setOriginal(URL.createObjectURL(source));
    }

    function clear() {
        setPreview(null);
        setOriginal(null);
    }

    return (
        <ImageUpload
            hasFile={preview !== null}
            previewUrl={preview}
            recropUrl={original}
            convertPdf={convertPdf}
            onSelect={(event) => keep(event.cropped, event.original)}
            onRecrop={(event) => keep(event.cropped)}
            onRemove={clear}
        />
    );
}
