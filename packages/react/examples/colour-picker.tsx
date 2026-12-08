import { ColourPicker } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [frame, setFrame] = useState('#0f766e');
    return <ColourPicker value={frame} onValueChange={setFrame} label="Frame colour" />;
}
