import { DataTable, type DataTableColumn, type TableSort } from '@noix-dev/brix-react';
import { useState } from 'react';

const columns: DataTableColumn[] = [
    { key: 'tag', label: 'Tag' },
    { key: 'job', label: 'Job' },
];
const rows = [
    { tag: 'W-1043', job: 'New chain' },
    { tag: 'W-1044', job: 'Tyre change' },
];

export function Example() {
    const [visibleKeys, setVisibleKeys] = useState(['tag', 'job']);
    const [sort, setSort] = useState<TableSort>(null);

    return (
        <DataTable
            columns={columns}
            rows={rows}
            rowKey={(row) => row.tag}
            visibleKeys={visibleKeys}
            onVisibleKeysChange={setVisibleKeys}
            sort={sort}
            onSortChange={setSort}
            cells={{
                tag: ({ row }) => row.tag,
                job: ({ row }) => row.job,
            }}
        />
    );
}
