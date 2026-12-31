import { readDragItems } from '@noix-dev/brix-core';
import {
    Button,
    FormField,
    SearchField,
    SegmentedChoice,
    SelectionBar,
    TileGrid,
    type RowMenuAction,
} from '@noix-dev/brix-react';
import { InboxIcon, DownloadIcon, Trash2Icon } from '@noix-dev/brix-react/icons';
import { useLayoutEffect, useRef, useState } from 'react';
import {
    BENCH_FOLDERS,
    benchPhotos,
    type BenchItem,
} from '../../../playground/src/fixtures/benchPhotos';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

type Key = string | number;
const keyOf = (item: BenchItem): string => item.id;
const labelOf = (item: BenchItem): string => item.name;
const noteOf = (item: BenchItem): string => item.note;
const dayOf = (item: BenchItem): string => item.day;
const isFolder = (item: BenchItem): boolean => item.kind === 'folder';
const isPhoto = (item: BenchItem): boolean => item.kind === 'photo';
const pictureOf = (item: BenchItem) =>
    item.picture ? (
        <img src={item.picture} alt="" className="size-full object-cover" />
    ) : (
        <InboxIcon />
    );

const widths = [
    { value: 'full', label: 'Full' },
    { value: '640px', label: '640' },
    { value: '360px', label: '360' },
];
const few = benchPhotos(1, 3);
const none: BenchItem[] = [];

export function TileGridView() {
    const [items, setItems] = useState<BenchItem[]>(() => [
        ...BENCH_FOLDERS,
        ...benchPhotos(1, 16),
    ]);
    const [chosen, setChosen] = useState<Key[]>([]);
    const [open, setOpen] = useState<string | null>('photo-2');
    const [said, setSaid] = useState('');
    const [width, setWidth] = useState('full');
    // The grids below bring their current tile into view as they mount, which scrolled the whole page.
    useLayoutEffect(() => {
        document.documentElement.scrollTop = 0;
    }, []);
    const list = useRef<HTMLDivElement>(null);

    const remove = (keys: Key[], word: string): void => {
        setItems((now) => now.filter((item) => !keys.includes(item.id)));
        setChosen((now) => now.filter((id) => !keys.includes(id)));
        setSaid(`${word} ${keys.length}`);
    };
    const drop = (folder: Key, event: DragEvent): void => {
        // A folder can be chosen, and so be among what is dragged: only photos move.
        const photos = new Set(items.filter(isPhoto).map(keyOf));
        const moved = (readDragItems(event)?.items ?? [])
            .map((item) => item.id)
            .filter((id) => photos.has(id));
        remove(moved, `Moved to ${folder}:`);
    };
    const actions: RowMenuAction[] = [
        { label: 'Download', icon: DownloadIcon, handler: () => setSaid('Downloaded') },
        {
            label: 'Delete',
            icon: Trash2Icon,
            danger: true,
            testid: 'delete',
            handler: () => remove(chosen, 'Deleted'),
        },
    ];
    const menu = (item: BenchItem): RowMenuAction[] =>
        isFolder(item)
            ? []
            : [
                  { label: 'Download', handler: () => setSaid(`Downloaded ${item.name}`) },
                  { label: 'Delete', danger: true, handler: () => remove([item.id], 'Deleted') },
              ];

    const [long, setLong] = useState<BenchItem[]>(() => benchPhotos(1, 600, 24));
    const [longChosen, setLongChosen] = useState<Key[]>([]);
    const [loadingMore, setLoadingMore] = useState(false);
    const more = (): void => {
        if (loadingMore || long.length >= 2000) return;
        setLoadingMore(true);
        setTimeout(() => {
            setLong((now) => [...now, ...benchPhotos(now.length + 1, 200, 24)]);
            setLoadingMore(false);
        }, 800);
    };

    const [marked, setMarked] = useState<Key[]>(['photo-1', 'photo-3']);
    const [term, setTerm] = useState('');
    const found = benchPhotos(1, 8).filter((item) =>
        item.name.toLowerCase().includes(term.toLowerCase()),
    );

    return (
        <FamilyPage
            family="tile-grid"
            crumb="Data · Tile grid"
            title="Tile grid"
            lead="A collection as tiles, a picture and two lines each: chosen, opened, grouped, dragged and windowed as the data table's rows are, with the same prop names."
            variants={
                <>
                    <DemoBlock
                        title="Photos of the bench"
                        note="A press opens a tile; its box, Ctrl or Cmd, Shift and Space choose. The arrows move by the drawn columns. A right press opens a photo's menu, and a photo, or everything chosen, can be dropped on a folder."
                    >
                        <div className="mb-3">
                            <SegmentedChoice
                                value={width}
                                onValueChange={setWidth}
                                options={widths}
                                groupLabel="Width of the box"
                            />
                        </div>
                        <div
                            data-testid="tile-demo"
                            style={{ maxWidth: width === 'full' ? undefined : width }}
                        >
                            <SelectionBar
                                count={chosen.length}
                                total={items.length}
                                actions={actions}
                                returnFocus={list}
                                onClear={() => setChosen([])}
                                onSelectAll={() => setChosen(items.map(keyOf))}
                            >
                                <div>
                                    <Button>Add photos</Button>
                                </div>
                            </SelectionBar>
                            <div ref={list} className="mt-3">
                                <TileGrid
                                    aria-label="Photos of the bench"
                                    rows={items}
                                    rowKey={keyOf}
                                    rowLabel={labelOf}
                                    renderPreview={pictureOf}
                                    tileSecondary={noteOf}
                                    selectedKeys={chosen}
                                    onSelectedKeysChange={setChosen}
                                    rowActions={menu}
                                    currentKey={open}
                                    onRowActivate={(item) => setOpen(item.id)}
                                    groupKey={dayOf}
                                    rowDraggable={isPhoto}
                                    canDrop={isFolder}
                                    onRowDrop={({ key, event }) => drop(key, event)}
                                />
                            </div>
                            <p className="text-muted-foreground mt-3 text-xs">{said}</p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A long list"
                        note="Only the lines in view are drawn, headings included; 200 more arrive near the end, up to 2000."
                    >
                        <TileGrid
                            aria-label="All photos"
                            virtual
                            virtualHeight="28rem"
                            rows={long}
                            rowCount={2000}
                            rowKey={keyOf}
                            rowLabel={labelOf}
                            renderPreview={pictureOf}
                            tileSecondary={noteOf}
                            selectedKeys={longChosen}
                            onSelectedKeysChange={setLongChosen}
                            groupKey={dayOf}
                            loadingMore={loadingMore}
                            onEndReached={more}
                        />
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Chosen, current, and neither"
                        note="The first tile is chosen, the second open, the third both."
                    >
                        {['photo-2', 'photo-3'].map((current) => (
                            <TileGrid
                                key={current}
                                className="mb-3"
                                aria-label={`Marked photos, ${current} open`}
                                rows={few}
                                rowKey={keyOf}
                                rowLabel={labelOf}
                                renderPreview={pictureOf}
                                tileSecondary={noteOf}
                                selectedKeys={marked}
                                onSelectedKeysChange={setMarked}
                                rowActions={menu}
                                currentKey={current}
                            />
                        ))}
                    </DemoBlock>
                    <DemoBlock title="Loading" note="Shapes of the tiles' size hold the place.">
                        <TileGrid aria-label="Loading photos" loading rows={none} rowKey={keyOf} />
                    </DemoBlock>
                    <DemoBlock title="Empty">
                        <TileGrid
                            aria-label="No photos"
                            emptyText="Photos of a repair appear here."
                            rows={none}
                            rowKey={keyOf}
                        />
                    </DemoBlock>
                    <DemoBlock title="Failed" note="In the tiles' place, and below them.">
                        <TileGrid
                            aria-label="Failed photos"
                            error="The photos could not be loaded."
                            rows={none}
                            rowKey={keyOf}
                            onRetry={() => setSaid('Asked again')}
                        />
                        <TileGrid
                            className="mt-3"
                            aria-label="Some photos"
                            error="The rest could not be loaded."
                            rows={few}
                            rowKey={keyOf}
                            rowLabel={labelOf}
                            onRetry={() => setSaid('Asked again')}
                        />
                    </DemoBlock>
                </>
            }
            form={
                <>
                    <FormField
                        label="Search photos"
                        hint="The grid stands below a field, never in one."
                    >
                        {({ id, describedBy }) => (
                            <SearchField
                                id={id}
                                aria-describedby={describedBy}
                                value={term}
                                onValueChange={setTerm}
                            />
                        )}
                    </FormField>
                    <TileGrid
                        aria-label="Photos found"
                        emptyText="No photo has that name."
                        rows={found}
                        rowKey={keyOf}
                        rowLabel={labelOf}
                    />
                </>
            }
            usage={
                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                    <code>
                        {`<TileGrid
    rows={photos}
    rowKey={(photo) => photo.id}
    renderPreview={(photo) => <img src={photo.src} alt="" />}
    selectedKeys={chosen}
    onSelectedKeysChange={setChosen}
    onRowActivate={open}
/>`}
                    </code>
                </pre>
            }
        />
    );
}
