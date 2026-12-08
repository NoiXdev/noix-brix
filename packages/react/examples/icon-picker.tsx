import { IconPicker } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [symbol, setSymbol] = useState('');
    return <IconPicker value={symbol} onValueChange={setSymbol} label="Job symbol" />;
}
