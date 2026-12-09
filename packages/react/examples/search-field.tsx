import { SearchField } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [query, setQuery] = useState('');
    const [searched, setSearched] = useState('');

    return (
        <>
            <SearchField
                value={query}
                onValueChange={setQuery}
                label="Search parts"
                onSearch={setSearched}
            />
            <p>Searching for: {searched}</p>
        </>
    );
}
