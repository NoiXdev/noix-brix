import { RichEditor } from '@noix-dev/brix-react/rich-editor';
import { useState } from 'react';

export function Example() {
    const [note, setNote] = useState('<p>New rear tyre, 28 inch.</p>');
    return (
        <RichEditor
            value={note}
            onValueChange={setNote}
            contentAttributes={{ 'aria-label': 'Job notes' }}
        />
    );
}
