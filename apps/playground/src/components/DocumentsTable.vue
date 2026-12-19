<script setup lang="ts">
import { readDragItems, readDroppedFiles } from '@noix-dev/brix-core';
import type { DataTableColumn } from '@noix-dev/brix-core';
import {
    Breadcrumbs,
    Button,
    DataTable,
    Dialog,
    SearchSelect,
    useUiLabels,
} from '@noix-dev/brix-vue';
import type { RowMenuAction } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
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
} from '../fixtures/folders';

/**
 * The job's documents, for the data table's "Documents" section and the drop area's page: the
 * documents drag (one, or the whole selection from a chosen row) and a folder takes them, and
 * "Move to…" (a row action and a selection button) is the keyboard way, through a dialog of the
 * page's own (the approved page's R4). With `files` a folder also takes files from the desktop,
 * which a `DropArea` round the table then leaves to it.
 */
const props = withDefaults(defineProps<{ files?: boolean; testid?: string }>(), {
    files: false,
    testid: 'documents-table',
});

const labels = useUiLabels();
const docs = ref<WorkshopDocument[]>(workshopDocuments.map((doc) => ({ ...doc })));
const chosen = ref<(string | number)[]>([]);
const said = ref('');

const columns: DataTableColumn[] = [
    { key: 'name', label: 'Name' },
    { key: 'kind', label: 'Kind' },
    { key: 'folder', label: 'In' },
];

const items = computed(() => documentItems(docs.value));
const takes = folderTakes(props.files);

function move(ids: string[], folder: string): void {
    docs.value = moveDocuments(docs.value, ids, folder);
    chosen.value = [];
    said.value = `Moved ${ids.length} to ${folderName(docs.value, folder)}`;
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
    said.value = `${dropped.files.length} uploaded to ${folderName(docs.value, String(key))}`;
}

// "Move to…": the dialog and the folder it is asked for.
const moving = ref<string[]>([]);
const open = ref(false);
const target = ref<string | number | null>(null);
const folders = computed(() =>
    docs.value.filter(isFolder).map((doc) => ({ value: doc.id, label: doc.name })),
);
function askMove(ids: string[]): void {
    moving.value = ids;
    target.value = null;
    open.value = true;
}
function confirmMove(): void {
    if (target.value === null) return;
    move(moving.value, String(target.value));
    open.value = false;
}
function onCrumbDrop({ index, event }: { index: number; event: DragEvent }) {
    const count = readDragItems(event)?.items.length ?? 0;
    chosen.value = [];
    said.value = `Moved ${count} to ${documentsTrail[index]!.label}`;
}
const menu = (doc: WorkshopDocument): RowMenuAction[] =>
    isFolder(doc) ? [] : [{ label: labels.value.moveTo, handler: () => askMove([doc.id]) }];
const dialogId = `${props.testid}-folder`;
</script>

<template>
    <div class="grid gap-3">
        <Breadcrumbs :items="documentsTrail" :can-drop="crumbTakes" @crumb-drop="onCrumbDrop" />
        <div class="flex items-center gap-2">
            <Button
                variant="outline"
                size="sm"
                :disabled="chosen.length === 0"
                :data-testid="`${testid}-move`"
                @click="askMove(chosen.map(String))"
                >{{ labels.moveTo }}</Button
            >
            <p class="text-muted-foreground text-xs" role="status">{{ said }}</p>
        </div>
        <DataTable
            v-model:selected-keys="chosen"
            :data-testid="testid"
            aria-label="Documents of job #1042"
            :columns="columns"
            :rows="docs"
            :row-key="(doc: WorkshopDocument) => doc.id"
            :row-label="(doc: WorkshopDocument) => doc.name"
            :sort="null"
            :column-menu="false"
            :selectable="(doc: WorkshopDocument) => !isFolder(doc)"
            :row-draggable="(doc: WorkshopDocument) => !isFolder(doc)"
            :drag-items="items"
            :can-drop="takes"
            :row-actions="menu"
            @row-drop="onRowDrop"
        >
            <template #cell:name="{ row }">{{ row.name }}</template>
            <template #cell:kind="{ row }">{{
                row.kind === 'folder' ? 'Folder' : row.kind
            }}</template>
            <template #cell:folder="{ row }">{{ folderName(docs, row.folder) }}</template>
        </DataTable>
        <Dialog v-model:open="open" :title="labels.moveTo" description="Pick the folder.">
            <div class="grid gap-1.5">
                <label :for="dialogId" class="text-sm font-medium">Folder</label>
                <SearchSelect :id="dialogId" v-model="target" :options="folders" />
            </div>
            <template #footer>
                <Button variant="outline" @click="open = false">Cancel</Button>
                <Button :disabled="target === null" @click="confirmMove">Move</Button>
            </template>
        </Dialog>
    </div>
</template>
