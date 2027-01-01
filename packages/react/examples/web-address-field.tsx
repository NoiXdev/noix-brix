import { FormField, WebAddressField } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [page, setPage] = useState('https://example.com');
    return (
        <FormField label="Page of the workshop">
            {(field) => <WebAddressField {...field.attrs} value={page} onValueChange={setPage} />}
        </FormField>
    );
}
