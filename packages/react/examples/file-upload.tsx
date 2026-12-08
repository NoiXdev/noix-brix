import { FileUpload } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [received, setReceived] = useState('no photo yet');
    return (
        <>
            <FileUpload onSelect={(file) => setReceived(file.name)} />
            <p>Received: {received}</p>
        </>
    );
}
