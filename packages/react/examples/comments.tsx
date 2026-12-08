import {
    Button,
    CommentMessage,
    CommentThread,
    isBlankBody,
    type CommentNode,
} from '@noix-dev/brix-react';
import { useState } from 'react';

const start: CommentNode[] = [
    {
        id: 1,
        author: 'Mara Quist',
        body: '<p>The rear wheel runs out of true.</p>',
        timestamp: 'Today, 9:12',
        answers: [{ id: 2, author: 'Tom Lind', body: '<p>Trued, ready for pickup.</p>' }],
    },
];

export function Example() {
    const [comments, setComments] = useState(start);
    // The draft as an editor reports it: `<p></p>` is what an untouched one holds.
    const [draft, setDraft] = useState('<p>Brake pads ordered.</p>');
    const post = () => {
        if (isBlankBody(draft)) return;
        setComments([...comments, { id: comments.length + 1, author: 'Ines Roos', body: draft }]);
        setDraft('<p></p>');
    };
    return (
        <>
            <CommentThread comments={comments} />
            {isBlankBody(draft) ? null : <CommentMessage author="Ines Roos" body={draft} />}
            <Button disabled={isBlankBody(draft)} onClick={post}>
                Post note
            </Button>
        </>
    );
}
