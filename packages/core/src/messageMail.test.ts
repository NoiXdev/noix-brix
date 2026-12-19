import { afterEach, describe, expect, it } from 'vitest';
import {
    MESSAGE_FRAME_ROLES,
    messageBaseStyle,
    messageFrameDocument,
    messageFrameEnvironment,
    messageFramePolicy,
    type MessageRoles,
    nextFrameHeight,
    prepareMessageMail,
    readMessageRoles,
    readThemeLightRule,
    resolveMessageScheme,
} from './messageMail';

const label = 'Blocked image';
const prepare = (html: string, remoteContent = false, inlineImages?: Record<string, string>) => {
    const mail = prepareMessageMail(
        { html },
        { remoteContent, inlineImages, blockedImageLabel: label },
    );
    if (mail === null) throw new Error('no mail');
    return mail;
};

const roles = Object.fromEntries(
    MESSAGE_FRAME_ROLES.map((role, index) => [role, `rgb(${index}, 0, 0)`]),
) as MessageRoles;

describe('prepareMessageMail', () => {
    it('is null with neither content, and a text mail without HTML', () => {
        expect(
            prepareMessageMail({ html: '  ', text: '' }, { blockedImageLabel: label }),
        ).toBeNull();
        const text = prepareMessageMail({ text: 'Hello' }, { blockedImageLabel: label });
        expect(text?.kind).toBe('text');
        expect(text?.text).toBe('Hello');
    });

    it('prefers the HTML when both are given', () => {
        expect(prepare('<p>Hi</p>').kind).toBe('html');
        expect(
            prepareMessageMail({ html: '<p>Hi</p>', text: 'Hi' }, { blockedImageLabel: label })
                ?.kind,
        ).toBe('html');
    });

    it('removes every meta, base and link of the mail', () => {
        const mail = prepare(
            '<html><head><meta http-equiv="refresh" content="0;url=https://x.example">' +
                '<meta name="referrer" content="unsafe-url"><base href="https://x.example/">' +
                '<link rel="prefetch" href="https://x.example/a"><style>p{margin:0}</style></head>' +
                '<body><p>Hi</p><link rel="stylesheet" href="https://x.example/s.css"></body></html>',
        );
        expect(mail.document!.querySelectorAll('meta, base, link')).toHaveLength(0);
        expect(mail.document!.querySelector('style')?.textContent).toBe('p{margin:0}');
    });

    it('takes out a remote picture as a box of its declared size with its alt text, and counts it', () => {
        const mail = prepare(
            '<img src="https://parts.example/logo.png" alt="Ridgeway Parts" width="120" height="28">',
        );
        expect(mail.blocked).toBe(1);
        const box = mail.document!.querySelector('[data-brix-blocked]');
        expect(box?.getAttribute('role')).toBe('img');
        expect(box?.getAttribute('aria-label')).toBe('Ridgeway Parts');
        expect(box?.getAttribute('style')).toBe('width:120px;height:28px');
        expect(box?.textContent).toBe('Ridgeway Parts');
        expect(mail.document!.querySelector('img')).toBeNull();
    });

    it('names a box with no alt by the label, and gives it 24px with no size', () => {
        const box =
            prepare('<img src="/track.gif">').document!.querySelector('[data-brix-blocked]');
        expect(box?.getAttribute('aria-label')).toBe(label);
        expect(box?.getAttribute('style')).toBe('width:24px;height:24px');
    });

    it('treats relative and protocol-relative addresses as remote', () => {
        expect(prepare('<img src="pixel.gif"><img src="//cdn.example/a.png">').blocked).toBe(2);
    });

    it('keeps data: and blob: pictures and maps cid: references', () => {
        const html =
            '<img src="data:image/png;base64,AAAA"><img src="blob:https://app.example/1">' +
            '<img src="cid:part1@mail" alt="Hanger"><img src="cid:missing" alt="Gone">';
        const mail = prepare(html, false, { 'part1@mail': 'blob:https://app.example/2' });
        expect(mail.blocked).toBe(0);
        const sources = Array.from(mail.document!.querySelectorAll('img')).map((i) =>
            i.getAttribute('src'),
        );
        expect(sources).toEqual([
            'data:image/png;base64,AAAA',
            'blob:https://app.example/1',
            'blob:https://app.example/2',
        ]);
        expect(
            mail.document!.querySelector('[data-brix-blocked]')?.getAttribute('aria-label'),
        ).toBe('Gone');
    });

    it('takes out every other kind of remote address', () => {
        const mail = prepare(
            '<style>.band{background:url("https://x.example/b.png") no-repeat}</style>' +
                '<table background="https://x.example/t.png"><tr><td style="background-image:url(https://x.example/c.png)">A</td></tr></table>' +
                '<picture><source srcset="https://x.example/a.webp 1x"><img src="data:image/png;base64,AA" srcset="https://x.example/2x.png 2x"></picture>' +
                '<video poster="https://x.example/p.png"></video>' +
                '<svg><image href="https://x.example/s.png"></image></svg>' +
                '<input type="image" src="https://x.example/i.png">',
        );
        expect(mail.blocked).toBe(8);
        const doc = mail.document!;
        expect(doc.querySelector('style')?.textContent).toBe('.band{background:none no-repeat}');
        expect(doc.querySelector('td')?.getAttribute('style')).toBe('background-image:none');
        expect(doc.querySelector('[background], [poster], source[srcset], img[srcset]')).toBeNull();
        expect(doc.querySelector('image')).toBeNull();
        expect(doc.querySelectorAll('[data-brix-blocked]')).toHaveLength(2);
    });

    it('takes nothing out while remote content is allowed', () => {
        const mail = prepare(
            '<img src="https://x.example/a.png"><p style="background:url(https://x.example/b.png)">B</p>',
            true,
        );
        expect(mail.blocked).toBe(0);
        expect(mail.document!.querySelector('img')?.getAttribute('src')).toBe(
            'https://x.example/a.png',
        );
    });

    it('finds colours of its own in an attribute, a style attribute or a style', () => {
        expect(prepare('<p>Plain</p>').coloured).toBe(false);
        for (const html of [
            '<body bgcolor="#ffffff"><p>A</p></body>',
            '<font color="#20262b">A</font>',
            '<body text="#000"><p>A</p></body>',
            '<p style="color:#20262b">A</p>',
            '<div style="font-size:12px; background-color: #fff">A</div>',
            '<style>td { background: #1f4f6e }</style><p>A</p>',
        ]) {
            expect(prepare(html).coloured, html).toBe(true);
        }
        expect(prepare('<p style="border-color:red">A</p>').coloured).toBe(false);
    });

    it('reads a declared dark scheme from a style and from a meta it removes', () => {
        expect(prepare('<style>:root{color-scheme:light dark}</style><p>A</p>').declaresDark).toBe(
            true,
        );
        expect(
            prepare('<meta name="color-scheme" content="light dark"><p>A</p>').declaresDark,
        ).toBe(true);
        expect(prepare('<style>:root{color-scheme:light}</style>').declaresDark).toBe(false);
    });
});

describe('resolveMessageScheme', () => {
    it('follows for text and a plain mail, puts a coloured one on paper, and obeys a force', () => {
        const text = prepareMessageMail({ text: 'Hi' }, { blockedImageLabel: label })!;
        expect(resolveMessageScheme(text, 'auto')).toBe('follow');
        expect(resolveMessageScheme(text, 'paper')).toBe('paper');
        expect(resolveMessageScheme(prepare('<p>Hi</p>'), 'auto')).toBe('follow');
        const coloured = prepare('<p style="color:#123">Hi</p>');
        expect(resolveMessageScheme(coloured, 'auto')).toBe('paper');
        expect(resolveMessageScheme(coloured, 'follow')).toBe('follow');
        const aware = prepare(
            '<style>:root{color-scheme:light dark} p{color:#123}</style><p>Hi</p>',
        );
        expect(resolveMessageScheme(aware, 'auto')).toBe('follow');
    });
});

describe('the frame document', () => {
    it('writes the policy exactly, with https: pictures only while shown', () => {
        expect(messageFramePolicy(false)).toBe(
            "default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'",
        );
        expect(messageFramePolicy(true)).toContain('img-src data: blob: https:;');
    });

    it('opens the head with the policy, the referrer rule and the base style, then the mail', () => {
        const mail = prepare(
            '<html lang="en"><head><style>p{color:red}</style></head><body class="m"><p>Hi</p></body></html>',
        );
        const html = messageFrameDocument(mail, {
            roles,
            colorScheme: 'light',
            remoteContent: false,
        });
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const head = Array.from(doc.head.children).map(
            (e) =>
                e.tagName.toLowerCase() +
                (e.getAttribute('http-equiv') ??
                    e.getAttribute('name') ??
                    (e.hasAttribute('data-brix-base') ? 'base' : '')),
        );
        expect(head).toEqual(['metaContent-Security-Policy', 'metareferrer', 'stylebase', 'style']);
        expect(doc.head.querySelector('meta[name="referrer"]')?.getAttribute('content')).toBe(
            'no-referrer',
        );
        expect(doc.documentElement.getAttribute('lang')).toBe('en');
        expect(doc.body.className).toBe('m');
        expect(html.startsWith('<!doctype html>')).toBe(true);
    });

    it('escapes a plain-text mail and keeps its line breaks in one block', () => {
        const mail = prepareMessageMail(
            { text: '<b>Hi</b>\n> quoted & kept' },
            { blockedImageLabel: label },
        )!;
        const html = messageFrameDocument(mail, {
            roles,
            colorScheme: 'dark',
            remoteContent: false,
        });
        const doc = new DOMParser().parseFromString(html, 'text/html');
        expect(doc.querySelector('b')).toBeNull();
        expect(doc.querySelector('[data-brix-text]')?.textContent).toBe(
            '<b>Hi</b>\n> quoted & kept',
        );
    });

    it('writes the roles under their own names, the scheme, and the paper ground', () => {
        const css = messageBaseStyle(roles, 'dark');
        expect(css).toContain('color-scheme:dark');
        expect(css).toContain('--brix-foreground:rgb(0, 0, 0)');
        expect(css).toContain('--brix-link:rgb(2, 0, 0)');
        expect(css).toContain(':where(html){background:transparent}');
        expect(css).toContain(':where(a):focus-visible{outline:2px solid var(--brix-ring)');
        expect(messageBaseStyle(roles, 'light', true)).toContain(
            ':where(html){background:var(--brix-background)}',
        );
        expect(messageBaseStyle({ ...roles, '--ring': 'red;}body{x:y' }, 'light')).toContain(
            '--brix-ring:redbodyx:y',
        );
    });
});

describe('reading the theme', () => {
    afterEach(() => {
        document.head.innerHTML = '';
        document.body.innerHTML = '';
    });

    it("finds a theme's light rule in either quote and inside a layer, and null without", () => {
        const style = document.createElement('style');
        style.textContent =
            "[data-brix-theme='harbor'] { --background: #ffffff; --foreground: #20262b; }" +
            '.dark [data-brix-theme="harbor"], [data-brix-theme="harbor"].dark { --background: #000; }' +
            '@layer theme { [data-brix-theme="harbor"] { --ring: #1d5fa8; } }';
        document.head.appendChild(style);
        const rule = readThemeLightRule(document, 'harbor');
        expect(rule?.['--background']).toBe('#ffffff');
        expect(rule?.['--foreground']).toBe('#20262b');
        expect(rule?.['--ring']).toBe('#1d5fa8');
        expect(readThemeLightRule(document, 'other')).toBeNull();
    });

    it('reads where a body sits: the closest theme, and dark under any .dark', () => {
        document.body.innerHTML =
            '<div class="dark"><div data-brix-theme="harbor"><p id="in">x</p></div></div><p id="out">y</p>';
        expect(messageFrameEnvironment(document.getElementById('in')!)).toEqual({
            dark: true,
            theme: 'harbor',
        });
        expect(messageFrameEnvironment(document.getElementById('out')!)).toEqual({
            dark: false,
            theme: null,
        });
    });

    it('reads every role through a probe it removes again, with the overrides inline', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        const seen: string[] = [];
        const original = window.getComputedStyle;
        window.getComputedStyle = ((element: Element) => {
            const probe = element as HTMLElement;
            seen.push(`${probe.style.color}|${probe.style.getPropertyValue('--foreground')}`);
            return { color: 'rgb(1, 2, 3)' } as CSSStyleDeclaration;
        }) as typeof window.getComputedStyle;
        try {
            const read = readMessageRoles(host, { '--foreground': '#20262b' });
            expect(Object.keys(read)).toEqual([...MESSAGE_FRAME_ROLES]);
            expect(read['--ring']).toBe('rgb(1, 2, 3)');
        } finally {
            window.getComputedStyle = original;
        }
        expect(seen[0]).toBe('var(--foreground)|#20262b');
        expect(host.children).toHaveLength(0);
    });
});

describe('nextFrameHeight', () => {
    it('follows the content up and down', () => {
        let state = { height: 0, step: 0, run: 0 };
        let next = nextFrameHeight(state, 300.2);
        expect(next).toMatchObject({ height: 301, stopped: false });
        state = next.state;
        next = nextFrameHeight(state, 200);
        expect(next).toMatchObject({ height: 200, stopped: false });
    });

    it('stops on the third growth in a row by the same step and keeps the last height', () => {
        let state = { height: 400, step: 0, run: 0 };
        const heights: number[] = [];
        let stopped = false;
        for (let round = 0; round < 3 && !stopped; round += 1) {
            const next = nextFrameHeight(state, state.height + 40);
            heights.push(next.height);
            stopped = next.stopped;
            state = next.state;
        }
        expect(heights).toEqual([440, 480, 480]);
        expect(stopped).toBe(true);
    });

    it('does not stop on growths by different steps', () => {
        let state = { height: 100, step: 0, run: 0 };
        for (const measured of [140, 190, 230, 300, 310]) {
            const next = nextFrameHeight(state, measured);
            expect(next.stopped).toBe(false);
            state = next.state;
        }
    });
});
