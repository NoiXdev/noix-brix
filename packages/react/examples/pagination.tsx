import { Pagination } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [page, setPage] = useState(1);

    return (
        <Pagination
            currentPage={page}
            lastPage={3}
            total={42}
            perPage={20}
            onPageChange={setPage}
        />
    );
}
