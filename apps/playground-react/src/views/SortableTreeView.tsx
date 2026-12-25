import { moveTreeRow } from '@noix-dev/brix-core';
import { useState } from 'react';
import {
    Card,
    CardContent,
    FormField,
    SortableTree,
    type SortableTreeAction,
    type SortableTreeMoveRequest,
    type SortableTreeNode,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    categoryMovable,
    partCategories,
    partCategoriesOpen,
    refuseIntoBrakes,
    storageAreas,
} from '../../../playground/src/fixtures/partCategories';

/** A row action's glyph: one 24px stroke path, as the page draws it. */
const glyph = (d: string) =>
    function Glyph({ className }: { className?: string }) {
        return (
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                aria-hidden="true"
                className={className}
            >
                <path d={d} />
            </svg>
        );
    };
const AddIcon = glyph('M12 5v14M5 12h14');
const RemoveIcon = glyph('M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13');

/** One tree's state: its rows, its open rows and its selection, and the caller that keeps moves. */
function useTree(start: SortableTreeNode[], opened: string[], chosen: string | null = null) {
    const [rows, setRows] = useState(start);
    const [open, setOpen] = useState(opened);
    const [selected, setSelected] = useState<string | null>(chosen);
    return {
        rows,
        setRows,
        props: {
            rows,
            open,
            onOpenChange: setOpen,
            selected,
            onSelectedChange: setSelected,
            onMove: (move: SortableTreeMoveRequest) => setRows((now) => moveTreeRow(now, move)),
        },
    };
}

export function SortableTreeView() {
    const page = useTree(partCategories, partCategoriesOpen, 'pads');
    const card = useTree(partCategories, partCategoriesOpen, 'pads');
    const rtl = useTree(partCategories, partCategoriesOpen);
    const refused = useTree(partCategories, partCategoriesOpen);
    const waiting = useTree(partCategories, partCategoriesOpen);
    const storage = useTree(storageAreas, ['front', 'back']);
    const form = useTree(partCategories.slice(0, 7), partCategoriesOpen);
    const [lastAction, setLastAction] = useState('');

    const actions = (row: SortableTreeNode): SortableTreeAction[] => [
        {
            key: 'add',
            label: 'Add a sub-category',
            icon: AddIcon,
            onSelect: () => setLastAction(`Add a sub-category under ${row.label}`),
        },
        {
            key: 'remove',
            label: 'Remove',
            icon: RemoveIcon,
            danger: true,
            onSelect: () => setLastAction(`Remove ${row.label}`),
        },
    ];

    /** Brakes holds brake parts only: a row from elsewhere is refused there, with the reason. */
    const refuse = (move: SortableTreeMoveRequest): string | void => {
        const reason = refuseIntoBrakes(refused.rows, move);
        if (reason !== undefined) return reason;
        refused.setRows((now) => moveTreeRow(now, move));
    };
    /** A caller that takes a second and a half to answer, as a server would. */
    const wait = (move: SortableTreeMoveRequest): Promise<boolean> =>
        new Promise((resolve) =>
            setTimeout(() => {
                waiting.setRows((now) => moveTreeRow(now, move));
                resolve(true);
            }, 1500),
        );

    return (
        <FamilyPage
            family="sortable-tree"
            crumb="Data · Sortable tree"
            title="Sortable tree"
            lead="A tree on a page or in a card whose rows a person reorders and moves under any other
              row, a leaf included. The tree is one tab stop: the arrows walk it, Enter selects a
              row, and Space lifts it, the arrows carry it and Space drops it. A pointer drags a row
              by its handle: the top and bottom quarters of a row place it beside, the middle half
              takes it in. Every drop asks the caller, who keeps it, refuses it with a reason or
              answers later."
            variants={
                <>
                    <DemoBlock
                        title="On the page"
                        note="Pads is selected: the opaque `--muted` and a 3px `--primary` bar. A row's
                      buttons are pointer targets with no tab stop, mirrored in its menu (Shift+F10),
                      which `Move` heads. Tools cannot be lifted: a lock in the handle's place, and
                      it still takes rows into it."
                    >
                        <div className="max-w-md">
                            <SortableTree
                                {...page.props}
                                label="Part categories"
                                actions={actions}
                                movable={categoryMovable}
                            />
                            <p
                                data-testid="sortable-tree-last-action"
                                className="mt-2 text-xs text-muted-foreground"
                            >
                                {lastAction}
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="In a card"
                        note="`surface='card'` gives the copy a pointer drags the card's ground. The rows
                      read the same on `--card`."
                    >
                        <Card className="max-w-md">
                            <CardContent>
                                <SortableTree
                                    {...card.props}
                                    label="Part categories, in a card"
                                    surface="card"
                                    actions={actions}
                                    movable={categoryMovable}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Right to left"
                        note="The indent, the chevron, the drop line's dot and the into arrow all start from
                      the start edge; ArrowLeft goes into the row above and ArrowRight out."
                    >
                        <div dir="rtl" className="max-w-md">
                            <SortableTree {...rtl.props} label="Part categories, right to left" />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="A refused move"
                        note="Brakes holds brake parts only. A row from elsewhere dropped in it goes back
                      home, the reason is said and drawn under the tree for 6 seconds or until the
                      next lift."
                    >
                        <div className="max-w-md">
                            <SortableTree
                                {...refused.props}
                                label="Part categories, Brakes refuses"
                                onMove={refuse}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="An answer that waits"
                        note="The caller answers after a second and a half. Meanwhile the row is drawn at its
                      new place, `aria-busy`, with the spinner in its buttons' place, and no row can
                      be lifted."
                    >
                        <div className="max-w-md">
                            <SortableTree
                                {...waiting.props}
                                label="Part categories, answered later"
                                actions={actions}
                                onMove={wait}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="An empty tree"
                        note="One line in the sortable list's empty look, or the caller's `empty`."
                    >
                        <div className="max-w-md">
                            <SortableTree label="Storage areas, none yet" rows={[]} />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="At 360px and the touch size"
                        note="Under `data-brix-control-size='touch'` a row is 44px and a button 36px. Below
                      `sm`, and where there is no hover, the buttons fold into the kebab, which opens
                      the row's menu."
                    >
                        <div data-brix-control-size="touch" className="max-w-[360px]">
                            <SortableTree
                                {...storage.props}
                                label="Storage areas"
                                actions={actions}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="In a form"
                    note="A field's label names the tree through `label`, the way a radio group takes
                      its `groupLabel`: a tree is not a labelable element."
                >
                    <div className="max-w-md">
                        <FormField label="Where the new part goes">
                            {() => <SortableTree {...form.props} label="Where the new part goes" />}
                        </FormField>
                    </div>
                </DemoBlock>
            }
        />
    );
}
