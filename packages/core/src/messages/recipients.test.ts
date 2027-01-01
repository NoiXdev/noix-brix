import { describe, expect, it } from 'vitest';
import {
    RECIPIENT_SEPARATORS,
    isRecipientAddress,
    parseRecipients,
    readRecipient,
    recipientKey,
    recipientDropIndex,
    recipientLabel,
    recipientTextIsOpen,
    replaceRecipientGroup,
    splitRecipientText,
    stepRecipientField,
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

describe('replaceRecipientGroup', () => {
    const mara = { name: 'Mara Linden', address: 'mara.linden@example.test' };
    const team = { name: 'Workshop team', address: 'team@example.test', group: { count: 3 } };
    const hannah = { name: 'Hannah Voss', address: 'hannah.voss@example.test' };
    const jonas = { name: 'Jonas Brecht', address: 'jonas.brecht@example.test' };
    const lena = { name: 'Lena Hartwig', address: 'lena.hartwig@example.test' };

    it('puts the members in the group place, in order', () => {
        const result = replaceRecipientGroup([mara, team, hannah], 1, [jonas, lena])!;
        expect(result.next).toEqual([mara, jonas, lena, hannah]);
        expect(result.added).toEqual([jonas, lena]);
        expect(result.dropped).toBe(0);
    });

    it('drops members already there, ignoring case, and repeats among the members', () => {
        const result = replaceRecipientGroup([mara, team], 1, [
            { address: 'MARA.linden@example.test' },
            jonas,
            { ...jonas, name: 'J. Brecht' },
        ])!;
        expect(result.next).toEqual([mara, jonas]);
        expect(result.added).toEqual([jonas]);
        expect(result.dropped).toBe(2);
    });

    it('keeps no more than max, and counts the rest as not read', () => {
        const result = replaceRecipientGroup([mara, team], 1, [jonas, lena, hannah], 3)!;
        expect(result.next).toEqual([mara, jonas, lena]);
        expect(result.unread).toBe(1);
    });

    it('answers nothing for an index that holds no recipient', () => {
        expect(replaceRecipientGroup([mara], 4, [jonas])).toBeUndefined();
    });

    it('leaves out members held in another field, ignoring case, and counts them', () => {
        const result = replaceRecipientGroup([team, hannah], 0, [mara, jonas, lena], undefined, [
            'MARA.linden@example.test',
        ])!;
        expect(result.next).toEqual([jonas, lena, hannah]);
        expect(result.added).toEqual([jonas, lena]);
        expect(result.elsewhere).toBe(1);
        expect(result.dropped).toBe(0);
    });

    it('counts a member already in this field as dropped, not as held elsewhere', () => {
        const result = replaceRecipientGroup([mara, team], 1, [mara, jonas], undefined, [
            mara.address,
        ])!;
        expect(result.next).toEqual([mara, jonas]);
        expect(result.dropped).toBe(1);
        expect(result.elsewhere).toBe(0);
    });

    it('holds nothing elsewhere when no other field is named', () => {
        expect(replaceRecipientGroup([team], 0, [mara])!.elsewhere).toBe(0);
    });
});

describe('stepRecipientField', () => {
    const all = () => true;

    it('goes to the next or the previous field', () => {
        expect(stepRecipientField(3, 0, 1, all)).toBe(1);
        expect(stepRecipientField(3, 2, -1, all)).toBe(1);
    });

    it('clamps at the first and the last field', () => {
        expect(stepRecipientField(3, 0, -1, all)).toBe(-1);
        expect(stepRecipientField(3, 2, 1, all)).toBe(-1);
    });

    it('skips a field that cannot take the recipient', () => {
        expect(stepRecipientField(3, 0, 1, (field) => field !== 1)).toBe(2);
        expect(stepRecipientField(3, 0, 1, (field) => field === 0)).toBe(-1);
    });
});

describe('recipientDropIndex', () => {
    // Two lines of chips: three on the first, two on the second, 26px high with a 4px gap.
    const rect = (left: number, top: number, width = 60) => ({
        left,
        top,
        right: left + width,
        bottom: top + 26,
        width,
        height: 26,
    });
    const rects = [rect(0, 0), rect(64, 0), rect(128, 0), rect(0, 30), rect(64, 30)];

    it('answers 0 for a field with no chips', () => {
        expect(recipientDropIndex({ x: 10, y: 10 }, [])).toBe(0);
    });

    it('lands before the chip whose midpoint the pointer has not passed', () => {
        expect(recipientDropIndex({ x: 5, y: 10 }, rects)).toBe(0);
        expect(recipientDropIndex({ x: 40, y: 10 }, rects)).toBe(1);
        expect(recipientDropIndex({ x: 100, y: 10 }, rects)).toBe(2);
    });

    it('lands after the last chip of a line the pointer is past', () => {
        expect(recipientDropIndex({ x: 300, y: 10 }, rects)).toBe(3);
        expect(recipientDropIndex({ x: 300, y: 40 }, rects)).toBe(5);
    });

    it('reads the line nearest the pointer on the block axis', () => {
        expect(recipientDropIndex({ x: 5, y: 40 }, rects)).toBe(3);
        expect(recipientDropIndex({ x: 5, y: 200 }, rects)).toBe(3);
        expect(recipientDropIndex({ x: 40, y: -50 }, rects)).toBe(1);
    });

    it('reads the midpoints from the right in a right-to-left field', () => {
        const rtl = [rect(128, 0), rect(64, 0), rect(0, 0)];
        expect(recipientDropIndex({ x: 180, y: 10 }, rtl, 'rtl')).toBe(0);
        expect(recipientDropIndex({ x: 140, y: 10 }, rtl, 'rtl')).toBe(1);
        expect(recipientDropIndex({ x: 10, y: 10 }, rtl, 'rtl')).toBe(3);
    });
});
