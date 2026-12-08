import { Button } from '@noix-dev/brix-react';
import { ImageCropDialog } from '@noix-dev/brix-react/image-crop-dialog';
import { useState } from 'react';

export function Example() {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button onClick={() => setOpen(true)}>Crop the bike photo</Button>
            <ImageCropDialog
                open={open}
                src="/photos/city-bike.jpg"
                onApply={() => setOpen(false)}
                onCancel={() => setOpen(false)}
            />
        </>
    );
}
