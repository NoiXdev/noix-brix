import { describe, expect, it } from 'vitest';
import {
    RECIPIENT_SEPARATORS,
    isRecipientAddress,
    parseRecipients,
    readRecipient,
    recipientKey,
    recipientLabel,
    recipientTextIsOpen,
    splitRecipientText,
} from './recipients';

const CLIPBOARD =
    'Mara Linden <mara.linden@example.test>, t.oyelaran@example.test; Hannah Voss <hannah.voss@example>, "Brecht, Jonas" <jonas.brecht@example.test>; spokes@example.test';

describe('isRecipientAddress', () => {
    it.each(['mara.linden@example.test', 'a@b.c', 'a@b..c'])('takes %s', (text) => {
        expect(isRecipientAddress(text)).toBe(true);
    });

    it.each([
        '',
        'jonas.brecht@example',
        'pavel.idris@',
        'a b@example.test',
        'a@@example.test',
        '@example.test',
        'a@.test',
        'a@test.',
        ' a@b.c',
        '<ann@example.test',
        'ann@example.test>',
        'a<b@c.d',
        '<a@b.c>x',
        '<ann@example.test,',
        'a;b@example.test',
        'a"b@example.test',
    ])('refuses %j', (text) => {
        expect(isRecipientAddress(text)).toBe(false);
    });
});

describe('recipientKey and recipientLabel', () => {
    it('compares addresses trimmed and ignoring case', () => {
        expect(recipientKey({ address: ' Hannah.Voss@Example.TEST ' })).toBe(
            'hannah.voss@example.test',
        );
    });

    it('labels a recipient by its trimmed name, else by its address', () => {
        expect(recipientLabel({ address: 'a@b.c', name: '  Mara Linden ' })).toBe('Mara Linden');
        expect(recipientLabel({ address: 'a@b.c', name: '   ' })).toBe('a@b.c');
        expect(recipientLabel({ address: 'a@b.c' })).toBe('a@b.c');
    });
});

describe('splitRecipientText', () => {
    it('splits the clipboard into five parts outside quotes and angle brackets', () => {
        const parts = splitRecipientText(CLIPBOARD);
        expect(parts).toHaveLength(5);
        expect(parts[3]).toBe(' "Brecht, Jonas" <jonas.brecht@example.test>');
    });

    it('splits on line breaks and keeps empty parts', () => {
        expect(splitRecipientText('a@b.c\r\nd@e.f\n\ng@h.i,')).toEqual([
            'a@b.c',
            'd@e.f',
            '',
            'g@h.i',
            '',
        ]);
    });

    it('splits on the given separators only, ignoring empty ones', () => {
        expect(splitRecipientText('a@b.c; d@e.f, g@h.i', [';', ''])).toEqual([
            'a@b.c',
            ' d@e.f, g@h.i',
        ]);
        expect(RECIPIENT_SEPARATORS).toEqual([',', ';']);
        expect(Object.isFrozen(RECIPIENT_SEPARATORS)).toBe(true);
    });

    it('keeps a separator inside angle brackets', () => {
        expect(splitRecipientText('Ann <a,b@c.d>, e@f.g')).toEqual(['Ann <a,b@c.d>', ' e@f.g']);
    });
});

describe('recipientTextIsOpen', () => {
    it.each([
        ['"Brecht', true],
        ['Ann <ann@example.test', true],
        ['"Brecht, Jonas" <a@b.c>', false],
        ['ann', false],
        ['"<"', false],
    ] as const)('reads %j as open: %s', (text, open) => {
        expect(recipientTextIsOpen(text)).toBe(open);
    });
});

describe('readRecipient', () => {
    it('reads nothing from an empty part', () => {
        expect(readRecipient('   ')).toBeUndefined();
    });

    it('reads a bare address', () => {
        expect(readRecipient(' spokes@example.test ')).toEqual({ address: 'spokes@example.test' });
    });

    it('reads a name and an address without validating', () => {
        expect(readRecipient('Hannah Voss <hannah.voss@example>')).toEqual({
            name: 'Hannah Voss',
            address: 'hannah.voss@example',
        });
    });

    it('strips quotes round a name and unescapes it', () => {
        expect(readRecipient('"Brecht, Jonas" < jonas.brecht@example.test >')).toEqual({
            name: 'Brecht, Jonas',
            address: 'jonas.brecht@example.test',
        });
        expect(readRecipient('"Ole \\"Spokes\\" Brandt \\\\" <ole@example.test>')).toEqual({
            name: 'Ole "Spokes" Brandt \\',
            address: 'ole@example.test',
        });
    });

    it('omits an empty name', () => {
        expect(readRecipient('"" <ole@example.test>')).toEqual({ address: 'ole@example.test' });
        expect(readRecipient('<ole@example.test>')).toEqual({ address: 'ole@example.test' });
    });

    it('keeps a part with text after the bracket, or an unclosed one, whole', () => {
        expect(readRecipient('Ole <ole@example.test> extra')).toEqual({
            address: 'Ole <ole@example.test> extra',
        });
        expect(readRecipient('Ole <ole@example.test')).toEqual({
            address: 'Ole <ole@example.test',
        });
    });

    it('keeps a part whose brackets hold no address whole, so the check refuses it', () => {
        expect(readRecipient('Ann <>')).toEqual({ address: 'Ann <>' });
        expect(readRecipient('"Ann" <  >')).toEqual({ address: '"Ann" <  >' });
        expect(readRecipient('<>')).toEqual({ address: '<>' });
    });
});

describe('parseRecipients', () => {
    it('reads the clipboard into four recipients and one refused part', () => {
        expect(parseRecipients(CLIPBOARD)).toEqual({
            recipients: [
                { name: 'Mara Linden', address: 'mara.linden@example.test' },
                { address: 't.oyelaran@example.test' },
                { name: 'Brecht, Jonas', address: 'jonas.brecht@example.test' },
                { address: 'spokes@example.test' },
            ],
            rest: ['Hannah Voss <hannah.voss@example>'],
        });
    });

    it('refuses unbalanced brackets, stray structure and an empty address', () => {
        expect(
            parseRecipients('<ann@example.test, ann@example.test>; a<b@c.d, <a@b.c>x, Ann <>'),
        ).toEqual({
            recipients: [],
            // An open bracket holds the separators after it, up to its close.
            rest: ['<ann@example.test, ann@example.test>', 'a<b@c.d, <a@b.c>x', 'Ann <>'],
        });
    });

    it('keeps duplicates and skips empty parts', () => {
        expect(parseRecipients('a@b.c,, A@B.C;\n')).toEqual({
            recipients: [{ address: 'a@b.c' }, { address: 'A@B.C' }],
            rest: [],
        });
    });

    it('splits on the separators it is given', () => {
        expect(parseRecipients('a@b.c; d@e.f', [','])).toEqual({
            recipients: [],
            rest: ['a@b.c; d@e.f'],
        });
    });
});
