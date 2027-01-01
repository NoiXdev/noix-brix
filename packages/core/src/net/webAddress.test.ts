import { describe, expect, it } from 'vitest';
import {
    readWebAddress,
    webAddressFieldText,
    webSchemeOf,
    type ReadWebAddressOptions,
} from './webAddress';

/** What a text reads as: its value, or the reason it is refused. */
const read = (text: string, options: ReadWebAddressOptions = {}) => {
    const reading = readWebAddress(text, options);
    if (reading.kind === 'refused') return reading.reason;
    return reading.kind === 'empty' ? 'empty' : reading.text;
};
const domain = (text: string, options: ReadWebAddressOptions = {}) =>
    read(text, { kind: 'domain', ...options });

describe('a domain', () => {
    it.each([
        ['example.com', 'example.com'],
        ['Shop.Example.COM.', 'shop.example.com'],
        ['a.b.c.d.example.com', 'a.b.c.d.example.com'],
        ['fahrräder.example', 'xn--fahrrder-4za.example'],
        ['xn--fahrrder-4za.example', 'xn--fahrrder-4za.example'],
        ['  example.com  ', 'example.com'],
        ['example.com/', 'example.com'],
        ['', 'empty'],
    ])('reads %s as %s', (text, value) => expect(domain(text)).toBe(value));

    it.each([
        ['example', 'short'],
        ['localhost', 'short'],
        ['shop..example.com', 'empty-part'],
        ['.example.com', 'empty-part'],
        ['-shop.example.com', 'hyphen'],
        ['shop-.example.com', 'hyphen'],
        ['shop_north.example.com', 'character'],
        ['shop north.example.com', 'space'],
        [`${'a'.repeat(64)}.com`, 'part-length'],
        [`${'abcdefgh.'.repeat(29)}com`, 'length'],
        ['192.0.2.1', 'ip'],
        // Wide digits are an address once the platform has folded them.
        ['１９２.0.2.1', 'ip'],
        ['999.0.2.1', 'unreadable'],
        ['shop.123', 'unreadable'],
        ['[2001:db8::1]', 'ip'],
        ['*.example.com', 'wildcard'],
        ['user:pw@example.com', 'credentials'],
        ['javascript:alert(1)', 'character'],
        ['ftp://example.com', 'scheme'],
    ])('refuses %s: %s', (text, reason) => expect(domain(text)).toBe(reason));

    it('takes the domain of a whole address, and says so, or refuses it', () => {
        const whole = 'https://www.example.com:8443/parts?id=4';
        expect(readWebAddress(whole, { kind: 'domain' })).toMatchObject({
            text: 'www.example.com',
            changed: 'domain',
        });
        expect(readWebAddress('www.example.com/', { kind: 'domain' })).toMatchObject({
            changed: null,
        });
        expect(readWebAddress(whole, { kind: 'domain', wholeAddress: 'refuse' })).toMatchObject({
            reason: 'domain-only',
            values: { domain: 'www.example.com' },
        });
    });

    it('takes a wildcard as the whole first part alone', () => {
        expect(domain('*.Example.com', { wildcard: true })).toBe('*.example.com');
        expect(domain('shop.*.example.com', { wildcard: true })).toBe('wildcard-place');
        expect(domain('s*.example.com', { wildcard: true })).toBe('wildcard-place');
        expect(read('https://*.example.com', { wildcard: true })).toBe('wildcard');
    });
});

describe('the levels in front of a domain', () => {
    const within = 'example.com';

    it('counts them under the domain given', () => {
        expect(readWebAddress('kiel.north.example.com', { kind: 'domain', within })).toMatchObject({
            subdomain: 'kiel.north',
            levels: 2,
            domain: 'example.com',
        });
        expect(readWebAddress('example.com', { kind: 'domain', within })).toMatchObject({
            subdomain: '',
            levels: 0,
        });
        expect(domain('badexample.com', { within })).toBe('within');
        expect(domain('example.com.evil.net', { within })).toBe('within');
    });

    it('knows nothing of them without one, and asks a caller who does', () => {
        expect(readWebAddress('shop.example.co.uk', { kind: 'domain' })).not.toHaveProperty(
            'levels',
        );
        const registrable = () => 'example.co.uk';
        expect(readWebAddress('shop.example.co.uk', { kind: 'domain', registrable })).toMatchObject(
            { subdomain: 'shop', levels: 1 },
        );
        expect(domain('shop.example.co.uk', { registrable, maxLevels: 0 })).toBe('no-subdomain');
    });

    it('holds the most levels', () => {
        expect(domain('b.c.example.com', { within, maxLevels: 2 })).toBe('b.c.example.com');
        expect(domain('a.b.c.example.com', { within, maxLevels: 2 })).toBe('levels');
        expect(domain('www.example.com', { within, maxLevels: 0 })).toBe('no-subdomain');
        expect(domain('example.com', { within, maxLevels: 0 })).toBe('example.com');
    });

    it('takes the front part alone, or the whole, where the domain stands fixed', () => {
        const front = { within, suffix: true };
        expect(domain('shop', front)).toBe('shop.example.com');
        expect(domain('kiel.shop', front)).toBe('kiel.shop.example.com');
        expect(domain('https://kiel.example.com/x', front)).toBe('kiel.example.com');
        expect(domain('example.com', front)).toBe('front');
        expect(domain('shop!', front)).toBe('character');
    });
});

describe('a domain with letters beyond ASCII to lie under', () => {
    const within = 'Fahrräder.example';

    it('is compared in its technical form and said as given', () => {
        expect(domain('shop.fahrräder.example', { within })).toBe('shop.xn--fahrrder-4za.example');
        expect(domain('shop.xn--fahrrder-4za.example', { within })).toBe(
            'shop.xn--fahrrder-4za.example',
        );
        expect(domain('shop', { within, suffix: true })).toBe('shop.xn--fahrrder-4za.example');
        expect(domain('xn--fahrrder-4za.example', { within, suffix: true })).toBe('front');
        expect(readWebAddress('shop.example', { kind: 'domain', within })).toMatchObject({
            values: { domain: 'fahrräder.example' },
        });
    });
});

describe('a wildcard under a domain', () => {
    it('is no level, and is not handed to the caller', () => {
        const options = { kind: 'domain', wildcard: true, within: 'example.com' } as const;
        expect(readWebAddress('*.example.com', { ...options, maxLevels: 0 })).toMatchObject({
            text: '*.example.com',
            subdomain: '',
            levels: 0,
        });
        expect(readWebAddress('*.shop.example.com', options)).toMatchObject({ levels: 1 });
        const seen: string[] = [];
        const registrable = (host: string) => (seen.push(host), 'example.com');
        readWebAddress('*.example.com', { kind: 'domain', wildcard: true, registrable });
        expect(seen).toEqual(['example.com']);
    });
});

describe('the text beside a fixed part', () => {
    it('leaves out what stands beside it', () => {
        expect(webAddressFieldText('https://example.com/a')).toBe('example.com/a');
        expect(webAddressFieldText('shop.example.com', { kind: 'domain' })).toBe(
            'shop.example.com',
        );
        const front = { kind: 'domain', within: 'example.com', suffix: true } as const;
        expect(webAddressFieldText('kiel.shop.example.com', front)).toBe('kiel.shop');
        expect(webAddressFieldText('shop.example.net', front)).toBe('shop.example.net');
    });

    it('reads the scheme of a value', () => {
        expect(webSchemeOf('HTTP://example.com')).toBe('http');
        expect(webSchemeOf('example.com')).toBeNull();
    });
});

describe('a web address', () => {
    it.each([
        ['example.com', 'https://example.com'],
        ['HTTPS://Example.com/', 'https://example.com'],
        ['https://example.com/Parts?id=4#top', 'https://example.com/Parts?id=4#top'],
        ['https://example.com?id=4', 'https://example.com/?id=4'],
        ['https://example.com:443/a', 'https://example.com/a'],
        ['https://example.com:8443', 'https://example.com:8443'],
        ['https://example.com/a b/ä', 'https://example.com/a%20b/%C3%A4'],
        ['https://fahrräder.example/a', 'https://xn--fahrrder-4za.example/a'],
    ])('reads %s as %s', (text, value) => expect(read(text)).toBe(value));

    it.each([
        ['https://user:pw@example.com', 'credentials'],
        ['https://example.com\\@evil.net', 'credentials'],
        ['https://example.com:70000', 'port'],
        ['https://', 'unreadable'],
        ['https:///path', 'unreadable'],
        ['ftp://example.com', 'scheme'],
        ['https://192.0.2.1', 'ip'],
        ['https://localhost:3000', 'short'],
    ])('refuses %s: %s', (text, reason) => expect(read(text)).toBe(reason));

    it('changes a scheme that is not taken, or refuses it', () => {
        expect(readWebAddress('http://example.com:80/a')).toMatchObject({
            text: 'https://example.com/a',
            changed: 'scheme',
        });
        expect(readWebAddress('http://example.com/a', { otherScheme: 'refuse' })).toMatchObject({
            reason: 'other-scheme',
            values: { address: 'https://example.com/a' },
        });
        expect(read('http://example.com', { schemes: ['https', 'http'] })).toBe(
            'http://example.com',
        );
        expect(read('example.com', { schemes: ['https', 'http'], scheme: 'http' })).toBe(
            'http://example.com',
        );
    });

    it('takes an IP address or a short name where it may', () => {
        expect(read('http://192.0.2.1:8080', { allowIp: true })).toBe('https://192.0.2.1:8080');
        expect(read('https://[2001:DB8::1]/a', { allowIp: true })).toBe('https://[2001:db8::1]/a');
        expect(read('localhost:3000', { allowShort: true })).toBe('https://localhost:3000');
    });

    it('refuses what stands after the domain where it may not', () => {
        expect(readWebAddress('example.com:8443/v1', { path: false, port: false })).toMatchObject({
            reason: 'rest',
            values: { rest: ':8443/v1' },
        });
        expect(read('example.com:8443', { path: false })).toBe('https://example.com:8443');
        expect(read('example.com/', { path: false })).toBe('https://example.com');
    });

    it('shows the letters as they were typed', () => {
        expect(readWebAddress('https://Fahrräder.example/a')).toMatchObject({
            shown: 'https://fahrräder.example/a',
            international: true,
        });
    });
});
