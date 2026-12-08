import { CodeEditor } from '@noix-dev/brix-react/code-editor';
import { useState } from 'react';

export function Example() {
    const [code, setCode] = useState('const wheel = 28;');
    return (
        <CodeEditor
            value={code}
            onValueChange={setCode}
            contentAttributes={{ 'aria-label': 'Job script' }}
        />
    );
}
