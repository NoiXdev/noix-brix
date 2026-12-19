import { readDragItems, readDroppedFiles } from '@noix-dev/brix-core';
import type { DataTableColumn } from '@noix-dev/brix-core';
import {
    Breadcrumbs,
    Button,
    DataTable,
    Dialog,
    SearchSelect,
    useUiLabels,
} from '@noix-dev/brix-react';
import type { RowMenuAction } from '@noix-dev/brix-react';
import { useMemo, useState } from 'react';
import {
    crumbTakes,
    documentItems,
    documentsTrail,
    folderName,
    folderTakes,
    isFolder,
    moveDocuments,
    workshopDocuments,
    type WorkshopDocument,
} from '../../../playground/src/fixtures/folders';

const columns: DataTableColumn[] = [
    { key: 'name', label: 'Name' },
    { key: 'kind', label: 'Kind' },
    { key: 'folder', label: 'In' },
];

/**
 * The job's documents, for the data table's "Documents" section and the drop area's page: the
 * documents drag (one, or the whole selection from a chosen row) and a folder takes them, and
 * "Move to…" (a row action and a selection button) is the keyboard way, through a dialog of the
 * page's own. With `files` a folder also takes files from the desktop, which a `DropArea` round
 * the table then leaves to it. The Vue playground's `DocumentsTable.vue` is its twin.
 */
export function DocumentsTable({
    files = false,
    testid = 'documents-table',
}: {
    files?: boolean;
    testid?: string;
}) {
    const labels = useUiLabels();
    const [docs, setDocs] = useState<WorkshopDocument[]>(() =>
        workshopDocuments.map((doc) => ({ ...doc })),
    );
    const [chosen, setChosen] = useState<(string | number)[]>([]);
    const [said, setSaid] = useState('');
    const [moving, setMoving] = useState<string[]>([]);
    const [open, setOpen] = useState(false);
    const [target, setTarget] = useState<string | number | null>(null);

    const items = useMemo(() => documentItems(docs), [docs]);
    const takes = useMemo(() => folderTakes(files), [files]);
    const folders = docs.filter(isFolder).map((doc) => ({ value: doc.id, label: doc.name }));

    function move(ids: string[], folder: string): void {
        const next = moveDocuments(docs, ids, folder);
        setDocs(next);
        setChosen([]);
        setSaid(`Moved ${ids.length} to ${folderName(next, folder)}`);
    }

    async function onRowDrop({ key, event }: { key: string | number; event: DragEvent }) {
        const dragged = readDragItems(event);
        if (dragged !== null) {
            move(
                dragged.items.map((item) => item.id),
                String(key),
            );
            return;
        }
        const dropped = await readDroppedFiles(event);
        setSaid(`${dropped.files.length} uploaded to ${folderName(docs, String(key))}`);
    }

    function askMove(ids: string[]): void {
        setMoving(ids);
        setTarget(null);
        setOpen(true);
    }
    function confirmMove(): void {
        if (target === null) return;
        move(moving, String(target));
        setOpen(false);
    }
    function onCrumbDrop({ index, event }: { index: number; event: DragEvent }): void {
        const count = readDragItems(event)?.items.length ?? 0;
        setChosen([]);
        setSaid(`Moved ${count} to ${documentsTrail[index]!.label}`);
    }
    const menu = (doc: WorkshopDocument): RowMenuAction[] =>
        isFolder(doc) ? [] : [{ label: labels.moveTo, handler: () => askMove([doc.id]) }];
    const dialogId = `${testid}-folder`;

    return (
        <div className="grid gap-3">
            <Breadcrumbs items={documentsTrail} canDrop={crumbTakes} onCrumbDrop={onCrumbDrop} />
            <div className="flex items-center gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    disabled={chosen.length === 0}
                    data-testid={`${testid}-move`}
                    onClick={() => askMove(chosen.map(String))}
                >
                    {labels.moveTo}
                </Button>
                <p className="text-muted-foreground text-xs" role="status">
                    {said}
                </p>
            </div>
            <DataTable<WorkshopDocument>
                selectedKeys={chosen}
                onSelectedKeysChange={setChosen}
                data-testid={testid}
                aria-label="Documents of job #1042"
                columns={columns}
                rows={docs}
                rowKey={(doc) => doc.id}
                rowLabel={(doc) => doc.name}
                sort={null}
                columnMenu={false}
                selectable={(doc) => !isFolder(doc)}
                rowDraggable={(doc) => !isFolder(doc)}
                dragItems={items}
                canDrop={takes}
                rowActions={menu}
                onRowDrop={(payload) => void onRowDrop(payload)}
                cells={{
                    name: ({ row }) => row.name,
                    kind: ({ row }) => (row.kind === 'folder' ? 'Folder' : row.kind),
                    folder: ({ row }) => folderName(docs, row.folder),
                }}
            />
            <Dialog
                open={open}
                onOpenChange={setOpen}
                title={labels.moveTo}
                description="Pick the folder."
                footer={
                    <>
                        <Button variant="outline" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button disabled={target === null} onClick={confirmMove}>
                            Move
                        </Button>
                    </>
                }
            >
                <div className="grid gap-1.5">
                    <label htmlFor={dialogId} className="text-sm font-medium">
                        Folder
                    </label>
                    <SearchSelect
                        id={dialogId}
                        value={target}
                        onValueChange={setTarget}
                        options={folders}
                    />
                </div>
            </Dialog>
        </div>
    );
}
