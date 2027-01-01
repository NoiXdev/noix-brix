import { describe, expect, it } from 'vitest';
import {
    formatIpAddress,
    formatIpCount,
    type IpKind,
    ipContains,
    ipCount,
    ipExamples,
    ipNetmask,
    ipOverlaps,
    ipPrefixOfMask,
    ipRangeToNetworks,
    ipScope,
    ipUsable,
    cleanIpText,
    ipRangeAsNetwork,
    ipSizeChoices,
    parseIpAddress,
    parseIpEntry,
    readIp,
    type ReadIpOptions,
} from './ipAddress';

const ALL: readonly IpKind[] = ['address', 'network', 'range'];
/** What a text reads as: its clean spelling, or the reason it is refused. */
const read = (text: string, options: ReadIpOptions = { kinds: ALL }) => {
    const reading = readIp(text, options);
    if (reading.kind === 'refused') return reading.reason;
    return reading.kind === 'empty' ? 'empty' : reading.text;
};
const entry = (text: string) => parseIpEntry(text)!;

describe('one address', () => {
    it.each([
        ['192.0.2.1', '192.0.2.1'],
        ['0.0.0.0', '0.0.0.0'],
        ['255.255.255.255', '255.255.255.255'],
        ['2001:DB8:0:0:0:0:0:1', '2001:db8::1'],
        ['2001:0db8:0000:0000:0000:ff00:0042:8329', '2001:db8::ff00:42:8329'],
        ['::', '::'],
        ['::1', '::1'],
        ['1::', '1::'],
        // The longer run is shortened, the first of two equal ones, and never a single zero.
        ['2001:0:0:1:0:0:0:1', '2001:0:0:1::1'],
        ['2001:db8:0:0:1:0:0:1', '2001:db8::1:0:0:1'],
        ['2001:db8:0:1:1:1:1:1', '2001:db8:0:1:1:1:1:1'],
        ['::ffff:192.0.2.1', '::ffff:192.0.2.1'],
        ['::ffff:c000:201', '::ffff:192.0.2.1'],
        ['2001:db8::192.0.2.1', '2001:db8::c000:201'],
    ])('writes %s as %s', (text, clean) => {
        expect(formatIpAddress(parseIpAddress(text)!)).toBe(clean);
    });

    it.each([
        '',
        '192.0.2',
        '192.0.2.1.5',
        '192.0.2.256',
        '192.0.02.1',
        'a.b.c.d',
        ':::',
        '1::2::3',
    ])('refuses %s', (text) => expect(parseIpAddress(text)).toBeNull());

    it.each(['2001:db8', '1:2:3:4:5:6:7:8:9', '1:2:3:4:5:6:7::8', '12345::', 'g::', '::192.0.2'])(
        'refuses %s',
        (text) => expect(parseIpAddress(text)).toBeNull(),
    );
});

describe('a text', () => {
    it.each([
        ['192.0.2.0/24', '192.0.2.0/24'],
        ['192.0.2.0 / 24', '192.0.2.0/24'],
        ['192.0.2.0/255.255.255.0', '192.0.2.0/24'],
        ['192.0.2.0 255.255.255.128', '192.0.2.0/25'],
        ['192.0.2.37/24', '192.0.2.0/24'],
        ['0.0.0.0/0', '0.0.0.0/0'],
        ['192.0.2.1/32', '192.0.2.1/32'],
        ['2001:db8::42/64', '2001:db8::/64'],
        ['::/0', '::/0'],
        ['192.0.2.10-50', '192.0.2.10-192.0.2.50'],
        ['192.0.2.10 – 192.0.2.50', '192.0.2.10-192.0.2.50'],
        ['2001:db8::1-2001:db8::ff', '2001:db8::1-2001:db8::ff'],
        ['192,0,2,1', '192.0.2.1'],
        ['  192.0.2.1  ', '192.0.2.1'],
        ['   ', 'empty'],
    ])('reads %s as %s', (text, clean) => expect(read(text)).toBe(clean));

    it.each([
        ['192.0.2.300', 'part'],
        ['192.0.02.1', 'leading-zero'],
        ['192.0.2.0/33', 'prefix'],
        ['2001:db8::/129', 'prefix'],
        ['2001:db8::/255.255.0.0', 'prefix'],
        ['192.0.2.0/255.0.255.0', 'mask'],
        ['192.0.2.0/0.0.0.255', 'mask'],
        ['192.0.2.50-10', 'reversed'],
        ['192.0.2.1-2001:db8::1', 'mixed'],
        ['192.0.2.10-300', 'part'],
        ['fe80::1%en0', 'zone'],
        ['workshop', 'unreadable'],
        ['192.0.2.0/24/8', 'unreadable'],
    ])('refuses %s: %s', (text, reason) => expect(read(text)).toBe(reason));

    it('takes one address alone when nothing else is asked for', () => {
        expect(read('192.0.2.1', {})).toBe('192.0.2.1');
        expect(read('192.0.2.0/24', {})).toBe('kind');
        expect(read('192.0.2.1-9', {})).toBe('kind');
        expect(read('192.0.2.1', { kinds: ['range'] })).toBe('kind');
    });

    it('asks for the size where a network is wanted, and names one', () => {
        expect(readIp('192.0.2.1', { kinds: ['network'] })).toMatchObject({
            reason: 'needs-prefix',
            values: { example: '192.0.2.1/24' },
        });
        expect(readIp('2001:db8::', { kinds: ['network'] })).toMatchObject({
            values: { example: '2001:db8::/64' },
        });
    });

    it('masks, refuses or keeps an address inside its network', () => {
        const network = (hostPart?: ReadIpOptions['hostPart']) =>
            readIp('192.0.2.37/24', { kinds: ['network'], hostPart });
        expect(network()).toMatchObject({ text: '192.0.2.0/24', masked: true });
        expect(network('keep')).toMatchObject({ text: '192.0.2.37/24', masked: false });
        expect(network('refuse')).toMatchObject({
            reason: 'host-part',
            values: { address: '192.0.2.37', network: '192.0.2.0/24' },
        });
        expect(readIp('192.0.2.0/24', { kinds: ['network'] })).toMatchObject({ masked: false });
    });

    it('holds the version, the bounds and the size', () => {
        expect(read('192.0.2.1', { versions: [6] })).toBe('version');
        expect(read('2001:db8::1', { versions: [4] })).toBe('version');
        expect(read('192.0.2.9', { within: '192.0.2.0/24' })).toBe('192.0.2.9');
        expect(read('192.0.3.9', { within: '192.0.2.0/24' })).toBe('within');
        expect(read('192.0.3.9', { within: ['192.0.2.0/24', '192.0.3.0/24'] })).toBe('192.0.3.9');
        // A bound nobody can read holds nothing, so it lets nothing through.
        expect(read('192.0.3.9', { within: 'the workshop' })).toBe('within');
        expect(read('192.0.2.0/24', { kinds: ALL, exclude: '192.0.2.1' })).toBe('excluded');
        expect(read('192.0.2.2', { exclude: '192.0.2.1' })).toBe('192.0.2.2');
        // `keep` leaves one address in the network, so that one is held against `exclude`.
        const kept = { kinds: ALL, hostPart: 'keep', exclude: '192.0.2.1' } as const;
        expect(read('192.0.2.37/24', kept)).toBe('192.0.2.37/24');
        expect(read('192.0.2.1/24', kept)).toBe('excluded');
        const size = { kinds: ALL, minPrefix: 16, maxPrefix: { 4: 30 } };
        expect(read('10.0.0.0/8', size)).toBe('too-large');
        expect(read('10.0.0.0/31', size)).toBe('too-small');
        expect(read('2001:db8::/64', size)).toBe('2001:db8::/64');
    });

    it('names an example of every kind it takes', () => {
        expect(ipExamples({ kinds: ALL })).toEqual(['192.0.2.10', '192.0.2.0/24', '192.0.2.10-50']);
        expect(ipExamples({ versions: [6] })).toEqual(['2001:db8::10']);
        for (const versions of [[4], [6]] as const) {
            for (const text of ipExamples({ kinds: ALL, versions })) {
                expect(parseIpEntry(text), text).not.toBeNull();
            }
        }
    });
});

describe('masks and blocks', () => {
    it('turns a prefix into a mask and back', () => {
        expect(ipNetmask(0)).toBe('0.0.0.0');
        expect(ipNetmask(26)).toBe('255.255.255.192');
        for (let prefix = 0; prefix <= 32; prefix += 1) {
            expect(ipPrefixOfMask(ipNetmask(prefix))).toBe(prefix);
        }
        expect(ipPrefixOfMask('255.0.255.0')).toBeNull();
        expect(ipPrefixOfMask('24')).toBeNull();
    });

    it('asks how two blocks lie to each other', () => {
        expect(ipContains(entry('192.0.2.0/24'), entry('192.0.2.10-50'))).toBe(true);
        expect(ipContains(entry('192.0.2.0/25'), entry('192.0.2.10-200'))).toBe(false);
        expect(ipOverlaps(entry('192.0.2.0/25'), entry('192.0.2.10-200'))).toBe(true);
        expect(ipOverlaps(entry('192.0.2.0/25'), entry('192.0.2.128/25'))).toBe(false);
        expect(ipOverlaps(entry('0.0.0.0/0'), entry('::/0'))).toBe(false);
        expect(ipContains(entry('::/0'), entry('0.0.0.0'))).toBe(false);
    });

    it('counts what a device can take', () => {
        const usable = (text: string) => ipCount(ipUsable(entry(text)));
        expect(usable('192.0.2.0/24')).toBe(254n);
        expect(usable('192.0.2.0/30')).toBe(2n);
        expect(usable('192.0.2.0/31')).toBe(2n);
        expect(usable('192.0.2.0/32')).toBe(1n);
        expect(usable('2001:db8::/64')).toBe(1n << 64n);
        expect(usable('192.0.2.0-255')).toBe(256n);
    });

    it('splits a range into the fewest networks', () => {
        const split = (text: string) => ipRangeToNetworks(entry(text)).map((each) => each.text);
        expect(split('192.0.2.0-127')).toEqual(['192.0.2.0/25']);
        expect(split('192.0.2.10-20')).toEqual([
            '192.0.2.10/31',
            '192.0.2.12/30',
            '192.0.2.16/30',
            '192.0.2.20/32',
        ]);
        expect(split('0.0.0.0-255.255.255.255')).toEqual(['0.0.0.0/0']);
        expect(split('::/0')).toEqual(['::/0']);
    });

    it.each([
        ['10.1.2.3', 'private'],
        ['172.32.0.1', 'public'],
        ['127.0.0.1', 'loopback'],
        ['169.254.1.1', 'link-local'],
        ['239.1.1.1', 'multicast'],
        ['192.0.2.0/24', 'documentation'],
        ['255.255.255.255', 'reserved'],
        ['fd00::1', 'private'],
        ['fe80::1', 'link-local'],
        ['::1', 'loopback'],
        ['2606:4700::1', 'public'],
        ['10.0.0.0/7', null],
        ['0.0.0.0/0', null],
    ])('says what %s is for: %s', (text, scope) => expect(ipScope(entry(text))).toBe(scope));
});

describe('the count and the characters', () => {
    it('groups a count, and rounds one nobody reads', () => {
        expect(formatIpCount(254n, 'en')).toBe('254');
        expect(formatIpCount(65534n, 'de')).toBe('65.534');
        expect(formatIpCount(1n << 64n, 'en')).toBe('≈\u00a01.8\u00a0×\u00a010¹⁹');
        expect(formatIpCount(1n << 128n, 'de')).toBe('≈\u00a03,4\u00a0×\u00a010³⁸');
        expect(formatIpCount(99n * 10n ** 18n + 9n * 10n ** 17n, 'en')).toBe(
            '≈\u00a01.0\u00a0×\u00a010²⁰',
        );
    });

    it('takes out of a typed text what no entry can hold', () => {
        expect(cleanIpText('192,0.2.1/24')).toBe('192.0.2.1/24');
        expect(cleanIpText('2001:dB8::g1')).toBe('2001:dB8::1');
        expect(cleanIpText('fe80::1%')).toBe('fe80::1%');
    });
});

describe('the sizes of a network', () => {
    const sizes = (text: string, options = {}) =>
        ipSizeChoices(text, options)?.choices.map((each) => each.prefix);

    it('lists them for an address and a network, and names the one typed', () => {
        const list = ipSizeChoices('192.0.2.37/24')!;
        expect(list.prefix).toBe(24);
        expect(list.choices).toHaveLength(25);
        expect(list.choices[8]).toEqual({
            prefix: 24,
            mask: '255.255.255.0',
            usable: 254n,
            text: '192.0.2.37/24',
        });
        expect(ipSizeChoices('192.0.2.37')).toMatchObject({ prefix: null });
        expect(sizes('2001:db8::')).toEqual([
            128, 120, 112, 104, 96, 88, 80, 72, 64, 60, 56, 52, 48, 44, 40, 36, 32,
        ]);
        expect(ipSizeChoices('2001:db8::/64')!.choices[0]!.mask).toBe('');
    });

    it('keeps to the limits, and still holds the size typed', () => {
        expect(sizes('192.0.2.0', { minPrefix: 24, maxPrefix: 26 })).toEqual([26, 25, 24]);
        expect(sizes('192.0.2.0', { within: '192.0.2.0/30' })).toEqual([32, 31, 30]);
        expect(sizes('10.0.0.0/4', { minPrefix: 30 })).toEqual([32, 31, 30, 4]);
    });

    it('has none for a range, an unreadable text or the other version', () => {
        expect(ipSizeChoices('192.0.2.1-9')).toBeNull();
        expect(ipSizeChoices('192.0.2')).toBeNull();
        expect(ipSizeChoices('')).toBeNull();
        expect(ipSizeChoices('::1', { versions: [4] })).toBeNull();
    });

    it('knows a range that is one network', () => {
        expect(ipRangeAsNetwork(entry('192.0.2.0-127'))?.text).toBe('192.0.2.0/25');
        expect(ipRangeAsNetwork(entry('192.0.2.5-5'))?.text).toBe('192.0.2.5/32');
        expect(ipRangeAsNetwork(entry('192.0.2.1-128'))).toBeNull();
        expect(ipRangeAsNetwork(entry('192.0.2.0-9'))).toBeNull();
        expect(ipRangeAsNetwork(entry('::-ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff'))?.text).toBe(
            '::/0',
        );
    });
});
