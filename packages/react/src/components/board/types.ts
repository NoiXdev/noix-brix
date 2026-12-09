/** A column of a board. */
export interface BoardColumn {
    id: string;
    /** The column's heading, and its name in every announcement. */
    title: string;
    /** Past this many cards the column takes the warning tone; the board never refuses on it. */
    limit?: number;
    /** What the column says while it holds no card; the label contract's line when not given. */
    emptyText?: string;
}

/** A card of a board. Its order within a column is its order in `cards`. */
export interface BoardCard {
    id: string;
    /** The column the card is in. */
    columnId: string;
    /** The card's name in announcements. */
    label: string;
}

/** A move the board asks the caller to make, with the caller's own card. */
export interface BoardMove<C extends BoardCard = BoardCard> {
    card: C;
    /** The column the card was in. */
    from: string;
    /** The column it was dropped in, which may be the same one. */
    to: string;
    /** Its index in that column once it is there. */
    toIndex: number;
}

/** The caller's answer to a move: a string refuses it with that reason. */
export type BoardMoveAnswer = string | void | Promise<string | void>;
