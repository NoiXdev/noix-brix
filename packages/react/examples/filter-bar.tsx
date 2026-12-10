import {
    ActiveFilters,
    FilterBar,
    ResultCount,
    SearchField,
    type ActiveFilter,
} from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [query, setQuery] = useState('brake');
    const [filters, setFilters] = useState<ActiveFilter[]>([
        { id: 'mechanic', label: 'Mechanic: Pavel Idris' },
    ]);

    return (
        <FilterBar
            label="Filter jobs"
            activeCount={filters.length}
            search={<SearchField value={query} onValueChange={setQuery} label="Search jobs" />}
            onReset={() => setFilters([])}
            active={
                filters.length > 0 ? (
                    <ActiveFilters
                        filters={filters}
                        onRemove={(id) => setFilters(filters.filter((f) => f.id !== id))}
                    />
                ) : null
            }
            count={filters.length > 0 ? <ResultCount shown={12} total={137} noun="jobs" /> : null}
        />
    );
}
