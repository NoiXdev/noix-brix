import type { JSX } from 'react';

/** The two ways a tally counts. */
type TallyUnit = 'pieces' | 'boxes';

type TallyProps<U extends TallyUnit = 'pieces'> = {
    /** What the tally counts in. */
    unit?: U;
    /** The count, a number of pieces or a label of boxes. */
    count?: U extends 'boxes' ? string : number;
    /** How many parts make one. */
    size?: number;
};

/** Counts the parts of one kind on the shelf. */
export function PartTally(props: TallyProps<'boxes'> & { unit: 'boxes' }): JSX.Element;
export function PartTally(props: TallyProps<'pieces'> & { unit?: 'pieces' }): JSX.Element;
export function PartTally({
    count,
    size = 1,
}: TallyProps<'pieces'> | TallyProps<'boxes'>): JSX.Element {
    return (
        <span>
            {String(count)} {size}
        </span>
    );
}
