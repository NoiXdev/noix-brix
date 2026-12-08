import { FilterCheckMenu, type FilterCheckOption } from '@noix-dev/brix-react';
import { useState } from 'react';

const options: FilterCheckOption[] = [
    { key: 'intake', label: 'Taken in', values: ['intake'] },
    { key: 'ready', label: 'Ready for collection', values: ['ready'] },
];

export function Example() {
    const [stages, setStages] = useState<string[]>([]);

    return (
        <FilterCheckMenu label="Stage" options={options} value={stages} onValueChange={setStages} />
    );
}
