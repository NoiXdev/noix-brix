// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { BoardCard, BoardColumn, BoardMove, BoardMoveAnswer } from './types';

export interface BoardProps<C extends BoardCard> {
    /** The columns, left to right. */
    columns: readonly BoardColumn[];
    /** Every card; a card's order within its column is its order here. */
    cards: readonly C[];
    /** Asked on every drop that changes a card's place; a string refuses it with that reason. */
    onMove?: (move: BoardMove<C>) => BoardMoveAnswer;
    /** A column's width in pixels. */
    columnWidth?: number;
    /** The heading level of a column's title. */
    titleAs?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** Gives each column a button that folds it to a strip. */
    collapsible?: boolean;
    /** The spoken name of a column's count; the label contract's words when not given. */
    countLabel?: (count: number, limit?: number) => string;
    class?: string;
}
