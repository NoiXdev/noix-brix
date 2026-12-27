import { useState } from 'react';
import { CalendarHeatmap, MatrixHeatmap, type HeatmapCategory } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    benchCheckIns,
    benchHours,
    benchWeekdays,
    jobsFinished,
} from '../../../playground/src/fixtures/heatmaps';

const jobs = (value: number) => (value === 1 ? '1 job' : `${value} jobs`);

export function HeatmapView() {
    const [pressed, setPressed] = useState('Nothing pressed yet.');
    const onDay = (date: string, value: number | null) =>
        setPressed(`Pressed ${date}: ${value ?? 'no data'}.`);
    const onCell = (row: HeatmapCategory, column: HeatmapCategory, value: number | null) =>
        setPressed(`Pressed ${row.label} ${column.label}: ${value ?? 'no data'}.`);

    return (
        <FamilyPage
            family="heatmap"
            crumb="Data · Heatmap"
            title="Heatmap"
            lead="A number for each day of a calendar, or for each pair of two categories, on a
              sequential scale of `--sequential` (the primary, while a theme leaves it unbound)
              over its own card, with a data table behind it. Drawn in SVG, in the barrel."
            variants={
                <>
                    <DemoBlock
                        title="A calendar"
                        note="Repair jobs finished a day, July to December, Monday first. Zero is muted,
                      the four steps above it are the caller's thresholds 2, 4 and 6; two days in
                      August have no data and are hatched. The keyboard moves a day, a week with
                      the side arrows and a month with Page Up and Page Down."
                    >
                        <CalendarHeatmap
                            label="Repair jobs finished"
                            days={jobsFinished}
                            start="2026-07-01"
                            end="2026-12-22"
                            thresholds={[2, 4, 6]}
                            formatValue={jobs}
                            valueLabel="Jobs finished"
                            locale="en-GB"
                            data-testid="heatmap-calendar"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="A matrix with its values"
                        note="Bicycles checked in at the bench by weekday and hour, each value on a card
                      plate because no ink reads on every step. Saturday afternoon has no data."
                    >
                        <MatrixHeatmap
                            label="Bench check-ins"
                            rows={benchWeekdays}
                            columns={benchHours}
                            values={benchCheckIns}
                            valueLabel="Bikes checked in"
                            showValues
                            locale="en-GB"
                            data-testid="heatmap-matrix"
                        />
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock title="Loading" note="Every cell muted; the chart is busy.">
                        <MatrixHeatmap
                            label="Bench check-ins"
                            rows={benchWeekdays}
                            columns={benchHours}
                            values={[]}
                            locale="en-GB"
                            loading
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Could not load"
                        note="The caller's words, and Try again because a retry is listened for."
                    >
                        <CalendarHeatmap
                            label="Repair jobs finished"
                            days={{}}
                            start="2026-12-01"
                            end="2026-12-22"
                            locale="en-GB"
                            error="The jobs did not load."
                            data-testid="heatmap-error"
                            onRetry={() => undefined}
                        />
                    </DemoBlock>
                    <DemoBlock title="Nothing to draw" note="No day of the range has a value.">
                        <CalendarHeatmap
                            label="Repair jobs finished"
                            days={{}}
                            start="2026-12-01"
                            end="2026-12-22"
                            locale="en-GB"
                        />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Chart or table, and a press"
                    note='`table="toggle"` adds the Chart and Table choice. Enter on a day or a cell, or
                      a click, calls `onDayPress` or `onCellPress`.'
                >
                    <div className="grid gap-3">
                        <CalendarHeatmap
                            label="Repair jobs finished"
                            days={jobsFinished}
                            start="2026-11-01"
                            end="2026-12-22"
                            locale="en-GB"
                            table="toggle"
                            printTable
                            data-testid="heatmap-toggle"
                            onDayPress={onDay}
                        />
                        <MatrixHeatmap
                            label="Bench check-ins"
                            rows={benchWeekdays.slice(0, 3)}
                            columns={benchHours.slice(0, 6)}
                            values={benchCheckIns}
                            locale="en-GB"
                            data-testid="heatmap-press"
                            onCellPress={onCell}
                        />
                        <p className="text-muted-foreground text-xs" data-testid="heatmap-pressed">
                            {pressed}
                        </p>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { CalendarHeatmap, MatrixHeatmap } from '@noix-dev/brix-react';

<CalendarHeatmap label="Repair jobs finished" days={days} start="2026-07-01"
    end="2026-12-22" thresholds={[2, 4, 6]} onDayPress={openDay} />
<MatrixHeatmap label="Bench check-ins" rows={weekdays} columns={hours}
    values={counts} showValues onCellPress={openSlot} />

\`days\` maps 'YYYY-MM-DD' to a number or null; a missing day is 0. \`values\` are row-major.
\`thresholds\` are three rising upper bounds; equal ranges of the largest value otherwise.
\`table="toggle"\` draws the Chart and Table choice, \`printTable\` prints the table.
\`loading\`, \`error\` and \`onRetry\` draw the states.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
