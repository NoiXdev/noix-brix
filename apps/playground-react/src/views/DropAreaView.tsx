import { pickFiles } from '@noix-dev/brix-core';
import type { DroppedFiles } from '@noix-dev/brix-core';
import { Button, DropArea, SegmentedChoice, Switch, useUiLabels } from '@noix-dev/brix-react';
import type { DropAreaRefusal } from '@noix-dev/brix-react';
import { useEffect, useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { DocumentsTable } from '../components/DocumentsTable';
import { FamilyPage } from '../components/FamilyPage';
import {
    dropAreaOpenStates,
    endFilesDrag,
    holdFilesOver,
    holdReading,
    VIDEOS,
} from '../../../playground/src/lib/dropAreaDrive';

const stateOptions = [
    { value: 'rest', label: 'At rest' },
    { value: 'over', label: 'Over' },
    { value: 'refused', label: 'Refused' },
    { value: 'reading', label: 'Reading' },
];

const openStates = dropAreaOpenStates('drop-area-job', 'drop-area-closed');

/**
 * The drop area over the job's documents (the approved page's D1) and over a page-high region
 * beside a navigation column (D2). Its edge and panel exist only while files are over it, so the
 * "Show state" choice drives them with the same events an engine sends, on a real timer, and the
 * four `?dev` states do the same for the contrast walk.
 */
export function DropAreaView() {
    const labels = useUiLabels();
    const [documents, setDocuments] = useState([
        'quote-job-1042.pdf',
        'front-wheel.jpg',
        'parts-sheet.pdf',
    ]);
    const [lastDrop, setLastDrop] = useState('nothing yet');
    const [closed, setClosed] = useState(false);
    const [shown, setShown] = useState('rest');

    const take = (dropped: DroppedFiles) => {
        setDocuments((now) => [...now, ...dropped.files.map((entry) => entry.path)]);
        setLastDrop(`${dropped.files.length} taken`);
    };
    const refuse = (refused: DropAreaRefusal[]) =>
        setLastDrop(
            `${refused.length} refused: ${refused.map((entry) => entry.reason).join(', ')}`,
        );

    function showState(value: string): void {
        setShown(value);
        setTimeout(() => {
            if (value === 'over') void holdFilesOver('drop-area-job');
            else if (value === 'refused') void holdFilesOver('drop-area-job', VIDEOS);
            else if (value === 'reading') void holdReading('drop-area-job');
            else void endFilesDrag();
        }, 20);
    }
    useEffect(() => () => void endFilesDrag(), []);

    return (
        <FamilyPage
            family="drop-area"
            crumb="Files & media · Drop area"
            title="Drop area"
            openStates={openStates}
            lead="A region that takes files and folders dropped from the desktop. While files are over
              it, a dashed edge and an opaque message panel say what happens; an inner target that
              takes the drag wins; a dropped folder is walked; what was refused is said under it."
            variants={
                <>
                    <DemoBlock
                        title="Over the job's documents"
                        note="The edge is a 2px dashed `--primary` outline inside the area's own box, and
                      the panel is `--popover` with no wash over the region. With `accept` of type
                      tokens only, typed files of another type are refused while they hover: the
                      edge turns `--muted-foreground`. Choose a state to see it drawn."
                    >
                        <div className="grid max-w-2xl gap-3">
                            <div className="flex flex-wrap items-center gap-4 text-sm">
                                <SegmentedChoice
                                    value={shown}
                                    options={stateOptions}
                                    groupLabel="Show state"
                                    testidPrefix="drop-area-show"
                                    onValueChange={showState}
                                />
                                <label className="flex items-center gap-2">
                                    <Switch
                                        id="drop-area-closed-switch"
                                        value={closed}
                                        onValueChange={setClosed}
                                        size="sm"
                                    />
                                    Disabled with a reason
                                </label>
                            </div>
                            <DropArea
                                data-testid="drop-area-job"
                                className="bg-card ring-foreground/10 rounded-xl p-4 ring-1"
                                target="Job #1042"
                                accept="application/pdf,image/*"
                                hint="PDF or images"
                                disabledReason={closed ? 'Job #1042 is closed.' : undefined}
                                onFiles={take}
                                onReject={refuse}
                            >
                                <ul
                                    className="grid gap-1 text-sm"
                                    data-testid="drop-area-documents"
                                >
                                    {documents.map((name) => (
                                        <li key={name}>{name}</li>
                                    ))}
                                </ul>
                                <div className="mt-3 flex gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            void pickFiles({ multiple: true }).then(take)
                                        }
                                    >
                                        {labels.uploadFiles}
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => void pickFiles({ folder: true }).then(take)}
                                    >
                                        {labels.uploadFolder}
                                    </Button>
                                </div>
                            </DropArea>
                            <p className="text-muted-foreground text-xs">Last drop: {lastDrop}</p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A page-high region beside a navigation column"
                        note="The panel sits 16px above the visible bottom of the area, so it stays in
                      sight while a screen-high region scrolls. The area's radius is inherited, so
                      a region flush with the screen draws a square edge."
                    >
                        <DropArea
                            data-testid="drop-area-page"
                            className="ring-border grid min-h-[360px] grid-cols-[180px_minmax(0,1fr)] overflow-hidden rounded-xl ring-1"
                            target="Customers"
                        >
                            <nav className="bg-sidebar text-sidebar-foreground p-3 text-sm">
                                <p className="font-semibold">Customers</p>
                                <p className="mt-2">Mara Linden</p>
                                <p>Job #1042</p>
                            </nav>
                            <div className="p-4 text-sm">
                                <p className="font-semibold">Mara Linden</p>
                                <p className="text-muted-foreground">Three jobs on file.</p>
                            </div>
                        </DropArea>
                    </DemoBlock>
                    <DemoBlock
                        title="Around a table whose folders take files"
                        note="A folder row that takes the files (`canDrop`) claims the drop: the area draws no edge, its message names the folder, and the row is marked. Over any other row the area takes the files as usual."
                    >
                        <DropArea
                            data-testid="drop-area-table"
                            className="max-w-2xl rounded-xl"
                            target="Job #1042"
                            onFiles={take}
                        >
                            <DocumentsTable files testid="drop-area-documents-table" />
                        </DropArea>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Disabled with a reason"
                    note="With `disabledReason` the panel shows the lock and the reason while files are
                      over the area, and draws no edge. Nothing fades: the region is the caller's.
                      Plain `disabled` draws nothing at all."
                >
                    <DropArea
                        data-testid="drop-area-closed"
                        className="bg-card ring-foreground/10 max-w-2xl rounded-xl p-4 ring-1"
                        target="Job #1038"
                        disabledReason="Job #1038 is closed. Reopen it to add documents."
                    >
                        <p className="text-sm">invoice-1038.pdf</p>
                    </DropArea>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Around a form's attachments"
                    note="The area wraps any region: here a field list and its attachments. The
                      buttons are the caller's, and pick through core's `pickFiles`."
                >
                    <DropArea
                        className="max-w-xl rounded-xl"
                        target="the service sheet"
                        accept="application/pdf"
                        hint="PDF only"
                        onFiles={take}
                    >
                        <form
                            className="grid gap-3 p-2"
                            onSubmit={(event) => event.preventDefault()}
                        >
                            <p className="text-sm">Attachments: {documents.length}</p>
                            <Button
                                type="button"
                                onClick={() =>
                                    void pickFiles({ accept: 'application/pdf' }).then(take)
                                }
                            >
                                {labels.uploadFiles}
                            </Button>
                        </form>
                    </DropArea>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {`import { DropArea } from '@noix-dev/brix-react';

<DropArea target="Job #1042" accept="application/pdf,image/*" onFiles={upload} onReject={tell}>
  …the region…
</DropArea>

An inner target that takes the drag claims it with core's claimDrop, and the area stands back.`}
                        </code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
