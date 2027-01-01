import { describe, expect, it } from 'vitest';
import {
    type RichEditorFeature,
    richEditorKitOptions,
    richEditorToolbar,
} from './richEditorFeatures';

/** Every token, in the order the type lists them. */
const EVERY_FEATURE: readonly RichEditorFeature[] = [
    'bold',
    'italic',
    'underline',
    'strike',
    'code',
    'heading1',
    'heading2',
    'heading3',
    'heading4',
    'heading5',
    'heading6',
    'bulletList',
    'orderedList',
    'blockquote',
    'codeBlock',
    'horizontalRule',
    'link',
    'clearFormatting',
];

describe('richEditorKitOptions', () => {
    it('builds the schema from the feature list and the preserve list together', () => {
        const options = richEditorKitOptions(
            ['bold'],
            ['heading2', 'blockquote', 'strike', 'code'],
        );
        expect(options.kit).toMatchObject({
            heading: { levels: [2] },
            italic: false,
            underline: false,
            bulletList: false,
        });
        expect(options.kit).not.toHaveProperty('blockquote');
        expect(options.kit).not.toHaveProperty('strike');
        expect(options.kit).not.toHaveProperty('code');
        expect(options.kit).not.toHaveProperty('bold');
        expect(options.link).toBe(false);
    });

    it('joins the heading levels of both lists and adds the link a preserve list names', () => {
        const options = richEditorKitOptions(['heading3'], ['heading1', 'heading3', 'link']);
        expect(options.kit.heading).toEqual({ levels: [1, 3] });
        expect(options.link).toBe(true);
    });

    it('keeps the list item while a preserve list names a list', () => {
        expect(richEditorKitOptions([], ['orderedList']).kit).not.toHaveProperty('listItem');
        expect(richEditorKitOptions([]).kit.listItem).toBe(false);
    });

    it('says what the preserve list alone brings in, for reading only', () => {
        expect(
            richEditorKitOptions(
                ['bold', 'heading3'],
                ['bold', 'strike', 'heading2', 'heading3', 'link'],
            ).preserved,
        ).toEqual({ kit: ['strike'], headingLevels: [2], link: true });
        expect(richEditorKitOptions(['link'], ['link']).preserved).toEqual({
            kit: [],
            headingLevels: [],
            link: false,
        });
        expect(richEditorKitOptions(['bold'])).not.toHaveProperty('preserved');
    });

    it('changes nothing with a preserve list and no feature list, or one that is not a list', () => {
        expect(richEditorKitOptions(undefined, ['heading2'])).toEqual(richEditorKitOptions());
        expect(richEditorKitOptions(['bold'], 'heading2' as never)).toEqual(
            richEditorKitOptions(['bold']),
        );
    });

    it('keeps the whole kit, with its bundled link off, when no list is given', () => {
        expect(richEditorKitOptions()).toEqual({ kit: { link: false }, link: true });
    });

    it('treats a value that is not a list as not given', () => {
        expect(richEditorKitOptions(null as never)).toEqual(richEditorKitOptions());
        expect(richEditorKitOptions('bold' as never)).toEqual(richEditorKitOptions());
    });

    it('turns off every optional extension the list does not name', () => {
        expect(richEditorKitOptions(['bold', 'heading2', 'heading3', 'link']).kit).toMatchObject({
            link: false,
            italic: false,
            underline: false,
            strike: false,
            code: false,
            codeBlock: false,
            blockquote: false,
            horizontalRule: false,
            bulletList: false,
            orderedList: false,
            listItem: false,
            listKeymap: false,
            heading: { levels: [2, 3] },
        });
    });

    it('leaves a named extension at the kit’s own options', () => {
        const { kit } = richEditorKitOptions(['bold']);
        expect(kit.bold).toBeUndefined();
        // The schema's spine is never named and never switched off.
        for (const spine of ['document', 'paragraph', 'text', 'hardBreak', 'undoRedo']) {
            expect(kit[spine], spine).toBeUndefined();
        }
    });

    it('brings the list item with either list', () => {
        expect(richEditorKitOptions(['bulletList']).kit.listItem).toBeUndefined();
        expect(richEditorKitOptions(['orderedList']).kit.listKeymap).toBeUndefined();
        expect(richEditorKitOptions(['bold']).kit.listItem).toBe(false);
    });

    it('turns headings off altogether when no level is named', () => {
        expect(richEditorKitOptions(['bold']).kit.heading).toBe(false);
    });

    it('sorts the heading levels and counts a repeated one once', () => {
        expect(richEditorKitOptions(['heading3', 'heading1', 'heading3']).kit.heading).toEqual({
            levels: [1, 3],
        });
    });

    it('adds the configured link only when the list names it', () => {
        expect(richEditorKitOptions([]).link).toBe(false);
        expect(richEditorKitOptions(['link']).link).toBe(true);
        // The kit's own link stays off either way.
        expect(richEditorKitOptions(['link']).kit.link).toBe(false);
    });

    it('ignores a token it does not know', () => {
        expect(richEditorKitOptions(['nope' as RichEditorFeature])).toEqual(
            richEditorKitOptions([]),
        );
    });
});

describe('richEditorToolbar', () => {
    it('draws today’s three groups when no list is given', () => {
        expect(richEditorToolbar()).toEqual([
            ['bold', 'italic', 'underline'],
            ['bulletList', 'orderedList'],
            ['link'],
        ]);
    });

    it('treats a value that is not a list as not given', () => {
        expect(richEditorToolbar(null as never)).toEqual(richEditorToolbar());
        expect(richEditorToolbar({} as never)).toEqual(richEditorToolbar());
    });

    it('draws a list in the fixed order, drops empty groups and never draws a rule', () => {
        expect(
            richEditorToolbar(['link', 'heading2', 'strike', 'horizontalRule', 'clearFormatting']),
        ).toEqual([['strike'], ['heading2'], ['link'], ['clearFormatting']]);
    });

    it('counts a repeated token once and ignores an unknown one', () => {
        expect(richEditorToolbar(['bold', 'bold', 'nope' as RichEditorFeature])).toEqual([
            ['bold'],
        ]);
    });

    it('draws nothing for an empty list', () => {
        expect(richEditorToolbar([])).toEqual([]);
    });

    it('lays every token out in the fixed order, whatever order the list has', () => {
        expect(richEditorToolbar([...EVERY_FEATURE].reverse())).toEqual([
            ['bold', 'italic', 'underline', 'strike', 'code'],
            ['heading1', 'heading2', 'heading3', 'heading4', 'heading5', 'heading6'],
            ['bulletList', 'orderedList', 'blockquote', 'codeBlock'],
            ['link'],
            ['clearFormatting'],
        ]);
    });
});
