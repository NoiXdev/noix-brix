import { describe, expect, it } from 'vitest';
import { documentText, isBlankDocument, sameBody } from './commentJson';

const doc = (...content: object[]) => ({ type: 'doc', content });
const paragraph = (...content: object[]) => ({ type: 'paragraph', content });
const text = (value: string) => ({ type: 'text', text: value });

describe('isBlankDocument', () => {
    it.each([
        ['nothing', null],
        ['no document', undefined],
        ['an empty document', doc()],
        ['an empty paragraph', doc({ type: 'paragraph' })],
        ['spaces of every kind', doc(paragraph(text(' \u00a0\u200b\n')))],
        ['a line break', doc(paragraph({ type: 'hardBreak' }))],
        ['a rule', doc({ type: 'horizontalRule' }, { type: 'paragraph' })],
        [
            'an empty list',
            doc({
                type: 'orderedList',
                attrs: { start: 3 },
                content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }],
            }),
        ],
        [
            'an empty table',
            doc({
                type: 'table',
                content: [
                    {
                        type: 'tableRow',
                        content: [{ type: 'tableCell', content: [{ type: 'paragraph' }] }],
                    },
                ],
            }),
        ],
    ])('is true for %s', (_name, value) => {
        expect(isBlankDocument(value)).toBe(true);
    });

    it.each([
        ['a word', doc(paragraph(text('True')))],
        ['a picture', doc({ type: 'image', attrs: { src: '/hub.svg' } })],
        ['a mention', doc(paragraph({ type: 'mention', attrs: { id: 'ml' } }))],
        ['a merge field', doc(paragraph({ type: 'mergeField', attrs: { token: 'job' } }))],
        ['a node of the consumer’s', doc({ type: 'partSheet' })],
    ])('is false for %s', (_name, value) => {
        expect(isBlankDocument(value)).toBe(false);
    });

    it('asks the schema about a node of the consumer’s that holds nothing', () => {
        const kinds = { partSheet: { isAtom: true }, callout: { isAtom: false } };
        expect(isBlankDocument(doc({ type: 'partSheet' }), kinds)).toBe(false);
        expect(isBlankDocument(doc({ type: 'callout' }), kinds)).toBe(true);
    });
});

describe('documentText', () => {
    it('joins the text of every node, and nothing else', () => {
        expect(
            documentText(
                doc(paragraph(text('True '), { type: 'hardBreak' }), {
                    type: 'blockquote',
                    content: [paragraph(text('the wheel'))],
                }),
            ),
        ).toBe('True the wheel');
        expect(documentText(null)).toBe('');
    });
});

describe('sameBody', () => {
    it('compares documents by structure', () => {
        expect(sameBody(doc(paragraph(text('a'))), doc(paragraph(text('a'))))).toBe(true);
        expect(
            sameBody(
                { type: 'doc', attrs: { a: 1, b: 2 } },
                { attrs: { b: 2, a: 1 }, type: 'doc' },
            ),
        ).toBe(true);
        expect(sameBody(doc(paragraph(text('a'))), doc(paragraph(text('b'))))).toBe(false);
        expect(sameBody(doc(), doc(paragraph()))).toBe(false);
        expect(sameBody(null, doc())).toBe(false);
        expect(sameBody('<p>a</p>', '<p>a</p>')).toBe(true);
    });
});
