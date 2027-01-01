import { describe, expect, it } from 'vitest';
import {
    anchorAttributes,
    currentLink,
    isExternalHref,
    isInAppPath,
    linkKey,
    planLink,
    staysInPlace,
    type LinkPlanDoor,
} from './linkDoor';

const component: LinkPlanDoor = { component: true, navigate: false };
const navigate: LinkPlanDoor = { component: false, navigate: true };

describe('isExternalHref', () => {
    // Fails if: an address a router cannot route is handed to one.
    it.each([
        'https://parts.example/7',
        'HTTP://parts.example',
        'mailto:bench@example.com',
        'tel:+4930123456',
        'blob:https://example.com/0b7c2f',
        '//parts.example/7',
        '\\\\parts.example\\7',
        '/\\parts.example/7',
        '  https://parts.example/7',
    ])('reads %j as an address outside the application', (href) => {
        expect(isExternalHref(href)).toBe(true);
    });

    // Fails if: a path inside the application stops reaching the router.
    it.each(['/jobs/42', 'jobs/42', '?page=2', '#notes', '', '/'])(
        'reads %j as the application’s own',
        (href) => {
            expect(isExternalHref(href)).toBe(false);
        },
    );
});

describe('isInAppPath', () => {
    it('takes one leading slash and not two', () => {
        expect(isInAppPath('/jobs')).toBe(true);
        expect(isInAppPath('//parts.example')).toBe(false);
        expect(isInAppPath('jobs')).toBe(false);
    });
});

describe('staysInPlace', () => {
    // Fails if: a new-tab link or a download is handed to a router.
    it('is true only for no target but _self and no download', () => {
        expect(staysInPlace({})).toBe(true);
        expect(staysInPlace({ target: '' })).toBe(true);
        expect(staysInPlace({ target: '_SELF' })).toBe(true);
        expect(staysInPlace({ download: false })).toBe(true);
        expect(staysInPlace({ target: '_blank' })).toBe(false);
        expect(staysInPlace({ target: 'parts' })).toBe(false);
        expect(staysInPlace({ download: true })).toBe(false);
        expect(staysInPlace({ download: 'job.pdf' })).toBe(false);
    });
});

describe('anchorAttributes', () => {
    // Fails if: a new tab is opened with access to this page, or a download loses its name.
    it('writes href, an other target with rel, and download', () => {
        expect(anchorAttributes('/jobs', {})).toEqual({ href: '/jobs' });
        expect(anchorAttributes('/jobs', { target: '_self' })).toEqual({ href: '/jobs' });
        expect(anchorAttributes('/x', { target: '_blank' })).toEqual({
            href: '/x',
            target: '_blank',
            rel: 'noopener',
        });
        expect(anchorAttributes('/x', { target: 'parts' })).toEqual({
            href: '/x',
            target: 'parts',
        });
        expect(anchorAttributes('/x.pdf', { download: true })).toEqual({
            href: '/x.pdf',
            download: '',
        });
        expect(anchorAttributes('/x.pdf', { download: 'job.pdf' })).toEqual({
            href: '/x.pdf',
            download: 'job.pdf',
        });
    });
});

describe('planLink', () => {
    // Fails if: a part draws a dead link for nothing.
    it('plans no link for no destination', () => {
        expect(planLink(undefined, component)).toBeNull();
        expect(planLink(null, component)).toBeNull();
        expect(planLink('', component)).toBeNull();
    });

    // Fails if: the behaviour with no door moves.
    it('draws a string as a plain anchor where there is no door', () => {
        expect(planLink('/jobs', null)).toEqual({ kind: 'anchor', href: '/jobs' });
        expect(planLink('https://parts.example', null)).toEqual({
            kind: 'anchor',
            href: 'https://parts.example',
        });
    });

    // Fails if: a route object is drawn as a link nobody can follow.
    it('draws no link for an object where there is no door', () => {
        expect(planLink({ name: 'job', params: { id: 7 } }, null)).toBeNull();
    });

    // Fails if: the door's component stops taking the application's own destinations.
    it('hands an in-app string and an object to the door’s component', () => {
        expect(planLink('/jobs', component)).toEqual({ kind: 'component' });
        expect(planLink('jobs/7', component)).toEqual({ kind: 'component' });
        expect(planLink({ name: 'job' }, component)).toEqual({ kind: 'component' });
    });

    // Fails if: an outside address, a new tab or a download reaches a router.
    it('draws a plain anchor for an outside address, an other target or a download', () => {
        for (const door of [component, navigate]) {
            expect(planLink('https://parts.example', door)).toEqual({
                kind: 'anchor',
                href: 'https://parts.example',
            });
            expect(planLink('mailto:bench@example.com', door)).toEqual({
                kind: 'anchor',
                href: 'mailto:bench@example.com',
            });
            expect(planLink('//parts.example', door)).toEqual({
                kind: 'anchor',
                href: '//parts.example',
            });
            expect(planLink('/jobs', door, { target: '_blank' })).toEqual({
                kind: 'anchor',
                href: '/jobs',
            });
            expect(planLink('/jobs.csv', door, { download: true })).toEqual({
                kind: 'anchor',
                href: '/jobs.csv',
            });
        }
    });

    // Fails if: a destination that is data (a record's address) stops needing a leading slash.
    it('routes only a path with a leading slash when the destination is data', () => {
        expect(planLink('/jobs', component, { pathOnly: true })).toEqual({ kind: 'component' });
        expect(planLink('jobs', component, { pathOnly: true })).toEqual({
            kind: 'anchor',
            href: 'jobs',
        });
    });

    // Fails if: a door with no component stops handing the press to `navigate`.
    it('draws an anchor for navigate, its address from href or the string itself', () => {
        expect(planLink('/jobs', navigate)).toEqual({ kind: 'navigate', href: '/jobs' });
        const based: LinkPlanDoor = {
            ...navigate,
            href: (to) => (typeof to === 'string' ? `/bench${to}` : `/bench/job/${String(to.id)}`),
        };
        expect(planLink('/jobs', based)).toEqual({ kind: 'navigate', href: '/bench/jobs' });
        expect(planLink({ id: 7 }, based)).toEqual({ kind: 'navigate', href: '/bench/job/7' });
        const blank: LinkPlanDoor = { ...navigate, href: () => null };
        expect(planLink('/jobs', blank)).toEqual({ kind: 'navigate', href: '/jobs' });
    });

    // Fails if: an object with no way to an address is drawn as an anchor with no href.
    it('draws no link for an object when navigate has no href for it', () => {
        expect(planLink({ id: 7 }, navigate)).toBeNull();
        expect(planLink({ id: 7 }, { ...navigate, href: () => '' })).toBeNull();
    });

    // Fails if: a door with only href stops giving a plain anchor its address.
    it('draws a plain anchor from href for a door with neither component nor navigate', () => {
        const door: LinkPlanDoor = { component: false, navigate: false, href: () => '/job/7' };
        expect(planLink({ id: 7 }, door)).toEqual({ kind: 'anchor', href: '/job/7' });
    });

    // Fails if: an object leaving in place loses its link, or reaches a router it can skip.
    it('draws an object with an other target as an anchor where it has an address', () => {
        const door: LinkPlanDoor = { ...component, href: () => '/job/7' };
        expect(planLink({ id: 7 }, door, { target: '_blank' })).toEqual({
            kind: 'anchor',
            href: '/job/7',
        });
        expect(planLink({ id: 7 }, component, { target: '_blank' })).toEqual({
            kind: 'component',
        });
        expect(planLink({ id: 7 }, navigate, { target: '_blank' })).toBeNull();
    });
});

describe('linkKey', () => {
    // Fails if: two route objects with the same content read as two destinations, or none.
    it('gives a string as it is and an object by its content', () => {
        expect(linkKey('/jobs')).toBe('/jobs');
        expect(linkKey(undefined)).toBe('');
        expect(linkKey({ name: 'job', params: { id: 7 } })).toBe(
            linkKey({ name: 'job', params: { id: 7 } }),
        );
        expect(linkKey({ name: 'job' })).not.toBe(linkKey({ name: 'jobs' }));
    });
});

describe('currentLink', () => {
    const rows = ['/', '/jobs', '/settings', '/settings/users', { name: 'bench' }];

    // Fails if: the default stops being an exact match.
    it('matches exactly by default', () => {
        expect(currentLink(rows, '/settings')).toBe('/settings');
        expect(currentLink(rows, '/settings/users/7')).toBeUndefined();
        expect(currentLink(rows, { name: 'bench' })).toEqual({ name: 'bench' });
        expect(currentLink(rows, undefined)).toBeUndefined();
        expect(currentLink(rows, '')).toBeUndefined();
    });

    // Fails if: a section is not current below itself, or matches across a segment boundary.
    it('matches a parent at a segment boundary with prefix', () => {
        expect(currentLink(rows, '/jobs/42', 'prefix')).toBe('/jobs');
        expect(currentLink(rows, '/jobs/', 'prefix')).toBe('/jobs');
        expect(currentLink(rows, '/jobs?open=1#notes', 'prefix')).toBe('/jobs');
        expect(currentLink(rows, '/jobsheet', 'prefix')).toBeUndefined();
        expect(currentLink(['/settings'], '/settingsx', 'prefix')).toBeUndefined();
    });

    // Fails if: two rows could be current, or the root row is current on every page.
    it('takes the longest prefix and matches the root exactly only', () => {
        expect(currentLink(rows, '/settings/users/7', 'prefix')).toBe('/settings/users');
        expect(currentLink(rows, '/settings/parts', 'prefix')).toBe('/settings');
        expect(currentLink(rows, '/', 'prefix')).toBe('/');
        expect(currentLink(rows, '/bench/7', 'prefix')).toBeUndefined();
        expect(currentLink(['/jobs', '/jobs/'], '/jobs/1', 'prefix')).toBe('/jobs');
    });

    // Fails if: of two rows that differ only by query, the one the current query holds loses.
    it('prefers the equal row whose query the current page holds', () => {
        const queried = ['/jobs?state=open', '/jobs?state=done'];
        expect(currentLink(queried, '/jobs?state=done&page=2', 'prefix')).toBe('/jobs?state=done');
        expect(currentLink(queried, '/jobs/7?state=open', 'prefix')).toBe('/jobs?state=open');
        expect(currentLink(queried, '/jobs/7', 'prefix')).toBe('/jobs?state=open');
        expect(currentLink(['/jobs?state=open', '/jobs'], '/jobs/7', 'prefix')).toBe('/jobs');
    });

    // Fails if: a route object is matched by anything but its content.
    it('matches a route object exactly under prefix too', () => {
        expect(currentLink(rows, { name: 'bench' }, 'prefix')).toEqual({ name: 'bench' });
        expect(currentLink(rows, { name: 'jobs' }, 'prefix')).toBeUndefined();
    });
});
