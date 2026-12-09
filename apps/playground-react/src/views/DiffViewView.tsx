import { Button, DiffView, FormField, Textarea, type DiffLayout } from '@noix-dev/brix-react';
import { useState } from 'react';
import {
    checklistAfter,
    checklistBefore,
    checklistPatch,
    largeCount,
    partsAfter,
    partsBefore,
} from '../../../playground/src/fixtures/documents';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const saved = 'Replace the brake pads, front\nTrue the rear wheel';

export function DiffViewView() {
    const [split, setSplit] = useState<DiffLayout>('split');
    const [large, setLarge] = useState<{ before: string; after: string } | null>(null);
    const [draft, setDraft] = useState(
        'Replace the brake pads, front and rear\nTrue the rear wheel\nTest ride',
    );
    return (
        <FamilyPage
            family="diff-view"
            crumb="Data · Diff view"
            title="Diff view"
            lead="Two versions of a text, line by line, on the code surface. Removed and added lines sit
              on a wash, the marker in the text says which, and runs of unchanged lines fold to a row
              that opens them."
            variants={
                <>
                    <DemoBlock
                        title="Unified"
                        note="The service checklist before and after an edit: two hunks and one folded run of unchanged lines between them. The counts and the layout switch sit above the surface."
                    >
                        <DiffView
                            before={checklistBefore}
                            after={checklistAfter}
                            label="Changes to the service checklist"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Split"
                        note="Old on the left, new on the right, removals paired against additions; an empty filler stands opposite a line with no counterpart. Under 40rem of its own width the diff draws unified, and the switch keeps the choice."
                    >
                        <DiffView
                            layout={split}
                            onLayoutChange={setSplit}
                            before={checklistBefore}
                            after={checklistAfter}
                            label="Changes to the service checklist, side by side"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="A prepared diff"
                        note="A unified diff string, as a version control tool writes it: the hunks carry their section text, and there is nothing to fold."
                    >
                        <DiffView diff={checklistPatch} label="Changes to service-checklist.txt" />
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Limits"
                        note="A parts list of 1 280 lines with every third line changed draws its first 400 rows and offers Show all. The button below builds two stock counts of 24 000 lines in which every line changed: past the 20 000-line cap a warning says so, the comparison is simplified, and the button below the surface draws 20 000 rows at a time."
                    >
                        <DiffView
                            before={partsBefore}
                            after={partsAfter}
                            label="Changes to the parts list"
                        />
                        <div className="mt-4">
                            {large ? (
                                <DiffView
                                    before={large.before}
                                    after={large.after}
                                    label="Changes to the stock count"
                                />
                            ) : (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setLarge(largeCount())}
                                >
                                    Build the large stock count
                                </Button>
                            )}
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="No changes"
                        note="Two equal texts draw one line on the surface, and no counts."
                    >
                        <DiffView
                            before={checklistBefore}
                            after={checklistBefore}
                            label="Changes to the service checklist"
                        />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Reviewing an edit"
                    note="The diff follows the field as it is typed in, against the saved text, without its toolbar."
                >
                    <FormField label="Work to do">
                        {({ id, describedBy }) => (
                            <Textarea
                                id={id}
                                value={draft}
                                onValueChange={setDraft}
                                aria-describedby={describedBy}
                            />
                        )}
                    </FormField>
                    <DiffView
                        className="mt-3"
                        before={saved}
                        after={draft}
                        toolbar={false}
                        label="Changes to the work to do"
                    />
                </DemoBlock>
            }
        />
    );
}
