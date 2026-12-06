export interface FilterCheckOption {
    /** Stable identity for keying and tests. Unique across the whole tree. */
    key: string;
    label: string;
    /** The filter values this entry stands for. A leaf has one; a group has its children's union. */
    values: string[];
    count?: number;
    /** One level only: a child's own `children` are not rendered. */
    children?: FilterCheckOption[];
}
