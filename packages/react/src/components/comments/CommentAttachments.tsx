import type { ComponentProps } from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';

type CommentAttachmentsProps = ComponentProps<'ul'> & {
    /** The list's accessible name; the contract's `commentAttachments` when not given. */
    label?: string;
};

/**
 * The attachments of one message, as a list of `CommentAttachment` boxes that wrap. It goes into a
 * message's `attachments`, which places what it is given; the list is named by the label
 * contract's `commentAttachments`, or by `label`.
 *
 * Attributes and `className` land on the list.
 */
export function CommentAttachments({
    label,
    className,
    children,
    ...rest
}: CommentAttachmentsProps) {
    const labels = useUiLabels();
    return (
        <ul
            {...rest}
            data-slot="comment-attachment-list"
            aria-label={label ?? labels.commentAttachments}
            className={cn('m-0 flex list-none flex-wrap gap-2.5 p-0', className)}
        >
            {children}
        </ul>
    );
}
