import { describe, expect, it } from 'vitest';
import { IP_FIELD_LABELS } from '../labels/ip-field';
import { WEB_ADDRESS_FIELD_LABELS } from '../labels/web-address-field';
import { readIp } from './ipAddress';
import { ipPreview, ipRefusalMessage, webAddressRefusalMessage } from './messages';
import { readWebAddress } from './webAddress';

describe('the words for a refusal', () => {
    it('names the rule and its values', () => {
        const ip = readIp('10.0.0.0/8', { kinds: ['network'], minPrefix: 16 });
        expect(ip.kind === 'refused' && ipRefusalMessage(ip, IP_FIELD_LABELS)).toBe(
            'The network is too large. At least /16.',
        );
        const web = readWebAddress('a.b.example.com', { within: 'example.com', maxLevels: 1 });
        expect(
            web.kind === 'refused' && webAddressRefusalMessage(web, WEB_ADDRESS_FIELD_LABELS),
        ).toBe('Levels before example.com: at most 1, here 2.');
    });
});

describe('what stands under an IP field', () => {
    const preview = (text: string) => {
        const made = ipPreview(text, IP_FIELD_LABELS, 'en')!;
        return [made.line, ...made.details.map(({ label, value }) => `${label} ${value}`)];
    };

    it('words a network', () => {
        expect(preview('192.0.2.0/24')).toEqual([
            '192.0.2.0 – 192.0.2.255 · Usable: 254',
            'Network 192.0.2.0/24',
            'Mask 255.255.255.0',
            'Broadcast 192.0.2.255',
            'First 192.0.2.1',
            'Last 192.0.2.254',
            'Usable 254',
            'Kind Documentation',
        ]);
        // No broadcast of its own, and a size that reads the same whichever address was kept.
        expect(preview('192.0.2.37/31')).toContain('Network 192.0.2.36/31');
        expect(preview('192.0.2.37/31').join()).not.toContain('Broadcast');
        expect(preview('2001:db8::/64').join()).not.toMatch(/Broadcast|Mask/);
    });

    it('words a range, an address, and nothing for a text that is none', () => {
        expect(preview('192.0.2.0-127')).toEqual([
            'Addresses: 128 · The same as 192.0.2.0/25',
            'First 192.0.2.0',
            'Last 192.0.2.127',
            'Addresses 128',
            'Same as 192.0.2.0/25',
            'Kind Documentation',
        ]);
        expect(preview('10.1.2.3')).toEqual([null, 'Address 10.1.2.3', 'Kind Private']);
        expect(preview('0.0.0.0/0').join()).not.toContain('Kind');
        expect(ipPreview('the workshop', IP_FIELD_LABELS, 'en')).toBeNull();
    });
});
