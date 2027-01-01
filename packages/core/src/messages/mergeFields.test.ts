import { describe, expect, it } from 'vitest';
import {
    createMergeFieldElement,
    formatMergeField,
    isMergeFieldToken,
    MERGE_FIELD_PATTERN,
    type MergeField,
    splitMergeFields,
    wrapMergeFields,
} from './mergeFields';
import { RICH_EDITOR_LABELS } from '../labels/rich-editor';
import { PROSE_LABELS } from '../labels/prose';
import { mergeFieldName, mergeFieldUnknown } from '../labels/common';

// The bicycle workshop's pick-up notice fields, as the approved page lists them.
const FIELDS: readonly MergeField[] = [
    { token: 'first_name', label: 'First name', group: 'Customer' },
    { token: 'last_name', label: 'Last name', group: 'Customer' },
    { token: 'job_number', label: 'Job number', group: 'Job' },
    { token: 'bike', label: 'Bike', group: 'Job' },
    { token: 'total', label: 'Total', group: 'Job' },
];

const WORDS = { name: '{label}, field', unknown: '{token}, unknown field' };

describe('merge fields', () => {
    it('reads a token by its shape', () => {
        for (const token of ['first_name', '_x', 'job.number', 'a1']) {
            expect(isMergeFieldToken(token)).toBe(true);
        }
        for (const token of ['', '1a', 'first name', 'first-name', '{{a}}', 'a}']) {
            expect(isMergeFieldToken(token)).toBe(false);
        }
    });

    it('shares a pattern without flags, so no caller carries state into another', () => {
        expect(MERGE_FIELD_PATTERN.flags).toBe('');
        const text = 'A {{first_name}} and {{bike}}';
        expect(splitMergeFields(text)).toEqual(splitMergeFields(text));
    });

    it('splits text into runs and tokens', () => {
        expect(splitMergeFields('Hello {{first_name}}, your {{ bike }} is ready.')).toEqual([
            'Hello ',
            { token: 'first_name' },
            ', your ',
            { token: 'bike' },
            ' is ready.',
        ]);
        for (const text of ['{{}}', '{{first name}}', '{{1a}}', '{first_name}']) {
            expect(splitMergeFields(text)).toEqual([text]);
        }
        expect(splitMergeFields('{{{total}}}')).toEqual(['{', { token: 'total' }, '}']);
        expect(splitMergeFields('{{a}}{{b}}')).toEqual([{ token: 'a' }, { token: 'b' }]);
        expect(splitMergeFields('')).toEqual([]);
    });

    it('writes a token with no spaces', () => {
        expect(formatMergeField('total')).toBe('{{total}}');
    });

    it('wraps tokens in text outside code, once', () => {
        const root = document.createElement('div');
        root.innerHTML =
            '<p>Hi {{a}} <code>{{b}}</code></p><pre>{{c}}</pre><p><strong>{{d}}</strong></p>';
        const make = (token: string) => {
            const element = document.createElement('span');
            element.setAttribute('data-type', 'merge-field');
            element.setAttribute('data-token', token);
            return element;
        };
        expect(wrapMergeFields(root, make)).toBe(2);
        const made = [...root.querySelectorAll('[data-type="merge-field"]')].map((element) =>
            element.getAttribute('data-token'),
        );
        expect(made).toEqual(['a', 'd']);
        expect(root.querySelector('strong [data-token="d"]')).not.toBeNull();
        expect(root.querySelector('code')?.textContent).toBe('{{b}}');
        expect(root.querySelector('pre')?.textContent).toBe('{{c}}');
        expect(wrapMergeFields(root, make)).toBe(0);
    });

    it('draws a chip for a known field, an unknown token and a raw token', () => {
        const known = createMergeFieldElement(document, 'bike', FIELDS, WORDS);
        expect(known.tagName).toBe('SPAN');
        expect(known.getAttribute('data-type')).toBe('merge-field');
        expect(known.getAttribute('data-token')).toBe('bike');
        expect(known.hasAttribute('data-unknown')).toBe(false);
        expect(known.hasAttribute('class')).toBe(false);
        const [braces, shown, name] = [...known.children];
        expect(braces?.tagName.toLowerCase()).toBe('svg');
        for (const [attribute, value] of [
            ['aria-hidden', 'true'],
            ['focusable', 'false'],
            ['viewBox', '0 0 24 24'],
            ['fill', 'none'],
            ['stroke', 'currentColor'],
            ['stroke-width', '2'],
            ['stroke-linecap', 'round'],
            ['stroke-linejoin', 'round'],
        ]) {
            expect(braces?.getAttribute(attribute as string)).toBe(value);
        }
        expect(braces?.querySelectorAll('path')).toHaveLength(1);
        expect(shown?.getAttribute('aria-hidden')).toBe('true');
        expect(shown?.textContent).toBe('Bike');
        expect(name?.hasAttribute('data-merge-field-name')).toBe(true);
        expect(name?.textContent).toBe('Bike, field');

        const unknown = createMergeFieldElement(document, 'frame_size', FIELDS, WORDS);
        expect(unknown.hasAttribute('data-unknown')).toBe(true);
        const [alert, unknownShown, unknownName] = [...unknown.children];
        expect(alert?.querySelectorAll('circle')).toHaveLength(1);
        expect(alert?.querySelectorAll('path')).toHaveLength(1);
        expect(unknownShown?.textContent).toBe('frame_size');
        expect(unknownName?.textContent).toBe('frame_size, unknown field');

        const raw = createMergeFieldElement(document, 'bike', true, WORDS);
        expect(raw.hasAttribute('data-raw')).toBe(true);
        expect(raw.textContent).toBe('{{bike}}');
        expect(raw.children).toHaveLength(0);
    });

    it('reads the chip in the order the words give', () => {
        const chip = createMergeFieldElement(document, 'bike', FIELDS, {
            name: '{label}, Feld',
            unknown: 'Unbekannt: {token}',
        });
        expect(chip.querySelector('[data-merge-field-name]')?.textContent).toBe('Bike, Feld');
    });

    it('holds its words in the label contract, shared by the editor and Prose', () => {
        expect(RICH_EDITOR_LABELS).toMatchObject({
            editorMergeField: 'Insert field',
            editorMergeFieldButton: 'Field',
            editorMergeFieldInserted: 'Field {label} inserted',
            editorMergeFieldUnknownInserted: 'Unknown field {token}',
            mergeFieldName: '{label}, field',
            mergeFieldUnknown: '{token}, unknown field',
        });
        expect(PROSE_LABELS).toMatchObject({
            mergeFieldName: '{label}, field',
            mergeFieldUnknown: '{token}, unknown field',
        });
        expect(mergeFieldName).toBe('{label}, field');
        expect(mergeFieldUnknown).toBe('{token}, unknown field');
    });
});
