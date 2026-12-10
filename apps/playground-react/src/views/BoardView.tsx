import { useState } from 'react';
import {
    Board,
    Label,
    Switch,
    cn,
    stateToneClasses,
    type BoardCard,
    type BoardColumn,
    type BoardMove,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

interface Job extends BoardCard {
    customer: string;
    work: string;
    due: string;
    rush?: boolean;
}

const COLUMNS: BoardColumn[] = [
    { id: 'waiting', title: 'Waiting' },
    { id: 'bench', title: 'On the bench', limit: 4 },
    { id: 'parts', title: 'Waiting for parts', emptyText: 'No jobs are waiting for parts.' },
    { id: 'ready', title: 'Ready for pick-up' },
    { id: 'collected', title: 'Collected' },
];

const job = (
    id: string,
    columnId: string,
    customer: string,
    work: string,
    due: string,
    rush = false,
): Job => ({ id, columnId, label: `#${id}`, customer, work, due, rush });

const JOBS: Job[] = [
    job('1046', 'waiting', 'Hannah Voss', 'Gravel bike, tubeless set-up', 'Due Fri'),
    job('1047', 'waiting', 'Ilse Okafor', "Kids' bike, new chain", 'Due Mon'),
    job('1044', 'waiting', 'Pavel Idris', 'Road bike, bar tape', 'Due today'),
    job('1042', 'bench', 'Mara Linden', 'City bike, brake service', 'Due today', true),
    job('1043', 'bench', 'Tomás Oyelaran', 'E-bike, motor check', 'Due today'),
    job('1040', 'bench', 'Jonas Brandt', 'Tandem, wheel true', 'Due Thu'),
    job('1041', 'bench', 'Mara Linden', 'Folding bike, hinge', 'Due Thu'),
    job('1045', 'bench', 'Hannah Voss', 'Commuter, new saddle', 'Due Fri'),
    job('1038', 'ready', 'Hannah Voss', 'Cargo bike, service', 'Since Tue'),
    job('1039', 'ready', 'Pavel Idris', 'Road bike, fitting', 'Since Tue'),
    job('1031', 'collected', 'Ilse Okafor', 'City bike, lights', 'Mon'),
];

/** Moves a card in the caller's data, where the board said. */
function apply(cards: Job[], { card, to, toIndex }: BoardMove): Job[] {
    const moved = cards.find((entry) => entry.id === card.id)!;
    const rest = cards.filter((entry) => entry.id !== card.id);
    const anchor = rest.filter((entry) => entry.columnId === to)[toIndex];
    const at = anchor ? rest.indexOf(anchor) : rest.length;
    return [...rest.slice(0, at), { ...moved, columnId: to }, ...rest.slice(at)];
}

const PLAIN_COLUMNS = COLUMNS.filter((column) => ['waiting', 'ready'].includes(column.id));
const FORM_COLUMNS = COLUMNS.filter((column) => column.id !== 'bench');

export function BoardView() {
    const [jobs, setJobs] = useState(JOBS);
    const [collapsed, setCollapsed] = useState(['collected']);
    const [plain, setPlain] = useState(() =>
        JOBS.filter((entry) => ['waiting', 'ready'].includes(entry.columnId)),
    );
    const [foldable, setFoldable] = useState(true);
    const [formJobs, setFormJobs] = useState(() =>
        JOBS.filter((entry) => entry.columnId !== 'bench'),
    );

    // Waiting for parts takes only a job with parts on order, which none of these has.
    const move = (next: BoardMove): string | void => {
        if (next.to === 'parts') return 'it has no parts on order.';
        setJobs((was) => apply(was, next));
    };

    return (
        <FamilyPage
            family="board"
            crumb="Data · Board"
            title="Board"
            lead="Columns with a heading and a count, and cards the caller draws. Space picks a card up,
              the arrow keys carry it within its column and across columns, Space drops it and
              Escape puts it back. Every drop asks the caller, who may refuse it with a reason.
              A pointer drags a card by its grip the same way, and a dashed slot shows where it lands."
            variants={
                <>
                    <DemoBlock
                        title="The workshop board"
                        note="Each column is a tray, a 40% `--muted` wash. On the bench is over its limit of 4:
                      the count takes the warning tone, a line says so, and the tray a 1px `--warning`
                      edge. Waiting for parts refuses every job, and the reason shows at its foot for
                      6 seconds. Collected is folded to a strip."
                    >
                        <Board
                            columns={COLUMNS}
                            cards={jobs}
                            collapsible
                            collapsed={collapsed}
                            onCollapsedChange={setCollapsed}
                            onMove={move}
                            renderCard={(card) => (
                                <>
                                    <span className="font-semibold">
                                        {card.label} · {card.customer}
                                    </span>
                                    <span>{card.work}</span>
                                    <span className="text-muted-foreground flex items-center gap-2 text-xs">
                                        {card.rush ? (
                                            <span
                                                className={cn(
                                                    stateToneClasses.danger,
                                                    'rounded-full px-1.5 text-[10.5px] font-bold',
                                                )}
                                            >
                                                Rush
                                            </span>
                                        ) : null}
                                        {card.due}
                                    </span>
                                </>
                            )}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Cards with their label only"
                        note="Without `renderCard` the shell draws the card's label. The family's shell is the
                      `Card` surface at 10px radius, with its 10% ring and a 2px shadow."
                    >
                        <Board
                            columns={PLAIN_COLUMNS}
                            cards={plain}
                            columnWidth={220}
                            onMove={(next) => setPlain((was) => apply(was, next))}
                        />
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Moving by keyboard or by pointer"
                    note="Tab to a card in the board above, press Space, then the arrow keys. A carried card
                      takes a 2px `--primary` edge, a slight turn and a deeper shadow. ArrowLeft and
                      ArrowRight skip a folded column. A move into a full column is allowed and
                      announced; the board never refuses on its own. Or drag a card by its grip: it
                      stays as a ghost at 40%, a copy follows the pointer, and a dashed `--primary`
                      slot as tall as the card opens where it lands."
                >
                    <p className="text-muted-foreground text-sm">
                        The board above is the live example; its announcements are read in a polite
                        live region inside the board, and a refusal assertively.
                    </p>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Beside a setting"
                    note="A board is not a form control; a setting beside it decides whether its columns
                      fold."
                >
                    <div className="grid gap-3">
                        <div className="flex items-center gap-2">
                            <Switch
                                id="board-foldable"
                                value={foldable}
                                onValueChange={setFoldable}
                            />
                            <Label htmlFor="board-foldable">Columns can be folded</Label>
                        </div>
                        <Board
                            columns={FORM_COLUMNS}
                            cards={formJobs}
                            collapsible={foldable}
                            columnWidth={220}
                            onMove={(next) => setFormJobs((was) => apply(was, next))}
                        />
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<Board
    columns={columns}
    cards={jobs}
    onMove={move}
    renderCard={(card) => card.label}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
