/** The three sizes of a callout. */
export type CalloutSize = 'md' | 'lg' | 'display';

/**
 * What each size adds to a part's own classes. `md` adds nothing: it is the callout's own drawing,
 * so a callout that sets no size renders what it rendered before the scale existed.
 */
export const CALLOUT_SIZE = {
    root: {
        md: undefined,
        lg: 'gap-3.5 text-[15px] leading-normal px-4.5 py-4',
        display: 'gap-5 text-[22px] leading-[1.4] rounded-[14px] px-7 py-6',
    },
    icon: {
        md: undefined,
        lg: '[&_svg]:size-5',
        display: '[&_svg]:size-8 [&_svg]:stroke-[2.2]',
    },
    title: {
        md: undefined,
        lg: undefined,
        display: 'font-heading text-[28px] leading-[1.2] tracking-[-0.01em]',
    },
    body: {
        md: undefined,
        lg: '[:where(&>p+p)]:mt-2',
        display: 'not-first:mt-1.5 [:where(&>p+p)]:mt-3',
    },
} as const;
