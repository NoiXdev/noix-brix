import { DATA_TABLE_LABELS, formatLabel } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { InfoIcon } from '../icon';
import { Tooltip } from '../tooltip';
import { HINT_BUTTON, HINT_ICON } from './hintClasses';

export interface ColumnHintProps {
    /** The column's label, which the button's name says. */
    label: string;
    /** The column's hint, which the tooltip says. */
    hint: string;
}

/**
 * The info button a column head draws beside its label when the column has a `hint` (issue #267's
 * approved page, 1-1 A and 1-2 A). Private to the family: `SortableHead` draws it in a plain head
 * and over a sortable one.
 *
 * It is a 24px button holding a 14px info glyph, named "About {label}" (`tableColumnHint`) and
 * described by the hint through a `Tooltip` (`as="description"`), which opens on hover, at once on
 * keyboard focus and, with `openOnPress`, on a press or a tap, when a polite live region says it
 * (2-1 A, 5-1 A). While its tooltip is open the button keeps its hover look. Its focus ring is the
 * inset one the sort button beside it draws, for the sort button's reason (3-3 A). At the touch
 * size it is 48 by 48 (`control-size.css`, `data-table-hint`), at every table density 24 (5-3 A).
 */
export function ColumnHint({ label, hint }: ColumnHintProps) {
    const labels = useFamilyLabels(DATA_TABLE_LABELS);
    return (
        <Tooltip
            openOnPress
            as="description"
            trigger={
                <button
                    type="button"
                    data-slot="data-table-hint"
                    aria-label={formatLabel(labels.tableColumnHint, { label })}
                    className={HINT_BUTTON}
                >
                    <InfoIcon className={HINT_ICON} />
                </button>
            }
            content={hint}
        />
    );
}
