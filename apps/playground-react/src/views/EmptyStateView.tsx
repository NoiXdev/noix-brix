import { useState } from 'react';
import {
    Button,
    Card,
    EmptyState,
    Skeleton,
    SkeletonGroup,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const columns = ['Job', 'Customer', 'Part', 'Status'];
// the width of each cell's bar, by row: the shape of what will arrive
const rows = [
    ['70%', '85%', '40%'],
    ['55%', '60%', '30%'],
    ['80%', '75%', '45%'],
    ['62%', '50%', '35%'],
];

export function EmptyStateView() {
    const [resets, setResets] = useState(0);
    const [retries, setRetries] = useState(0);

    return (
        <FamilyPage
            family="empty-state"
            crumb="Display · Empty state"
            title="Empty state"
            lead="One block for there is nothing to show here, in two sizes and five variants: empty,
              no results, error, no access and not found. The glyph, the words and the tone come
              with the variant; the title is a real heading. Loading is a skeleton, never a spinner."
            variants={
                <DemoBlock
                    title="Inside a card"
                    note="The glyph sits in a tile, under a title and a description in the secondary
                      ink. The built-in button is drawn only when the page listens for it: Reset
                      filters for no results, Try again for an error. The caller's own actions
                      come after it. The words are generic; a page passes its own through `title`
                      and `description`. With `hideTitle` no heading is drawn at all, for a card
                      whose own title already says what is empty."
                >
                    <div className="grid max-w-5xl gap-3 md:grid-cols-3">
                        <Card className="py-0">
                            <EmptyState
                                title="No jobs yet"
                                description="Jobs appear here as soon as a bike is booked in."
                                actions={<Button size="sm">Book in a bike</Button>}
                            />
                        </Card>
                        <Card className="py-0">
                            <EmptyState
                                variant="no-results"
                                title="No jobs match"
                                description='Nothing matches "derailleur" with the status Ready.'
                                onReset={() => setResets((n) => n + 1)}
                            />
                            <p className="text-muted-foreground pb-3 text-center text-xs">
                                Reset pressed {resets} times
                            </p>
                        </Card>
                        <Card className="py-0">
                            <EmptyState
                                variant="error"
                                title="The jobs could not be loaded"
                                description="The connection was lost. What you had open is unchanged."
                                onRetry={() => setRetries((n) => n + 1)}
                            />
                            <p className="text-muted-foreground pb-3 text-center text-xs">
                                Try again pressed {retries} times
                            </p>
                        </Card>
                        <Card className="gap-0 py-0">
                            <p className="border-border border-b px-4 py-2.5 text-sm font-semibold">
                                Parts on order
                            </p>
                            <EmptyState
                                hideTitle
                                description="No parts are on order for this bike."
                            />
                        </Card>
                    </div>
                </DemoBlock>
            }
            states={
                <DemoBlock
                    title="Loading"
                    note="Skeleton bars of `--muted`, in the shape of what will arrive. A line is one
                      line box tall around a 10px bar, so a skeleton in a table cell takes the
                      height its text will and the row does not shift. The group holds the one
                      polite announcement, written into a status line that is already mounted;
                      the end of loading is not announced."
                >
                    <div className="grid max-w-3xl gap-4">
                        <Card className="gap-0 py-0">
                            <div className="text-muted-foreground border-border grid grid-cols-4 gap-4 border-b px-4 py-2.5 text-xs font-medium">
                                {columns.map((column) => (
                                    <span key={column}>{column}</span>
                                ))}
                            </div>
                            <SkeletonGroup label="Loading jobs">
                                {rows.map((row, index) => (
                                    <div
                                        key={index}
                                        className="border-border grid grid-cols-4 gap-4 border-b px-4 py-3 text-sm last:border-b-0"
                                    >
                                        <Skeleton width="60%" />
                                        <Skeleton width={row[0]} />
                                        <Skeleton width={row[1]} />
                                        <Skeleton width={row[2]} />
                                    </div>
                                ))}
                            </SkeletonGroup>
                        </Card>

                        <Table containerClass="border-border rounded-lg border">
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Job</TableHead>
                                    <TableHead>Customer</TableHead>
                                    <TableHead>Part</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                <TableRow>
                                    <TableCell className="font-medium">#1042</TableCell>
                                    <TableCell>Ada Brandt</TableCell>
                                    <TableCell>
                                        <Skeleton width="70%" />
                                    </TableCell>
                                </TableRow>
                                <TableRow>
                                    <TableCell className="font-medium">#1043</TableCell>
                                    <TableCell>
                                        <Skeleton width="50%" />
                                    </TableCell>
                                    <TableCell>Rear derailleur</TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>

                        <div className="flex items-center gap-4">
                            <Skeleton shape="circle" />
                            <Skeleton shape="block" className="max-w-48 flex-1" />
                            <Skeleton lines={3} className="max-w-48 flex-1" />
                        </div>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="As a whole page area"
                    note="At page size the title is an `h1` (these demos pass `titleAs` because the page already has one), the tile and the type are larger, there are
                      72px of room above and below, and the built-in button is solid. A back link
                      is the caller's, in `actions`. Focus is not moved to the title: the page
                      does that."
                >
                    <div className="grid max-w-5xl gap-4 md:grid-cols-2">
                        <Card className="py-0">
                            <EmptyState
                                size="page"
                                titleAs="h2"
                                variant="no-access"
                                title="You cannot open this job"
                                description="It belongs to another branch. Ask whoever runs that branch to share it with you."
                                actions={<Button>Back to your jobs</Button>}
                            />
                        </Card>
                        <Card className="py-0">
                            <EmptyState
                                size="page"
                                titleAs="h2"
                                variant="error"
                                title="This page could not be loaded"
                                description="Something went wrong on our side. Your work is not lost."
                                onRetry={() => setRetries((n) => n + 1)}
                                actions={<Button variant="outline">Back to jobs</Button>}
                            />
                        </Card>
                        <Card className="py-0">
                            <EmptyState
                                size="page"
                                titleAs="h2"
                                variant="not-found"
                                title="This job does not exist"
                                description="It may have been moved or deleted."
                                actions={<Button>Back to your jobs</Button>}
                            />
                        </Card>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { EmptyState, Skeleton, SkeletonGroup } from '@noix-dev/brix-react';

<EmptyState variant="no-results" title="No jobs match" onReset={clearFilters} />

<SkeletonGroup label="Loading jobs">
  <Skeleton lines={3} />
</SkeletonGroup>

\`variant\` is empty (the default), no-results, error, no-access or not-found; \`size\` is block or
page. \`title\` and \`description\` replace the variant's words. The built-in button appears when
\`onReset\` (no-results) or \`onRetry\` (error) is given. There is no role: a state that replaces a
page is yours to announce. A Skeleton is aria-hidden; the group announces once.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
