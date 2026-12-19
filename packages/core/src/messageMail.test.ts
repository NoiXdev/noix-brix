import { afterEach, describe, expect, it } from 'vitest';
import {
    MESSAGE_FRAME_ROLES,
    MESSAGE_PAPER_ROLES,
    messageBaseStyle,
    messageFrameDocument,
    messageFrameEnvironment,
    messageFrameLook,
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
        expect(doc.querySelector('svg')?.innerHTML).toBe('');
        expect(doc.querySelectorAll('[data-brix-blocked]')).toHaveLength(1);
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

    it('removes every template, so no declarative shadow root reaches the frame', () => {
        const mail = prepare(
            '<p>x</p><div><template shadowrootmode="open"><meta http-equiv="refresh" ' +
                'content="0;url=https://t.example/"><img src="https://t.example/p.gif">' +
                '<a href="/logout">go</a></template><template shadowroot="closed"><p>y</p>' +
                '</template></div>',
        );
        const out = mail.document!.body.outerHTML;
        expect(mail.document!.querySelector('template')).toBeNull();
        expect(out).not.toContain('t.example');
        expect(out).not.toContain('shadowroot');
    });

    it('removes every nested document, counting none of it', () => {
        const mail = prepare(
            '<iframe srcdoc="&lt;meta http-equiv=refresh content=\'0;url=https://t.example/\'&gt;"></iframe>' +
                '<frameset><frame src="https://t.example/f"></frameset>' +
                '<object data="https://t.example/o"></object><embed src="https://t.example/e">' +
                '<applet code="x"></applet><portal src="https://t.example/p"></portal><p>Kept</p>',
        );
        expect(mail.blocked).toBe(0);
        expect(
            mail.document!.querySelector('iframe, frame, frameset, object, embed, applet, portal'),
        ).toBeNull();
        expect(mail.document!.body.textContent).toBe('Kept');
    });

    it('removes scripts and event attributes, so the loaded frame can be checked for them', () => {
        const mail = prepare(
            '<p onclick="x()" ONmouseover="y()" title="t">A</p><script>z()</script>',
        );
        expect(mail.document!.body.innerHTML).toBe('<p title="t">A</p>');
    });

    it('while shown, keeps only https: pictures of another origin', () => {
        const mail = prepareMessageMail(
            {
                html:
                    '<img src="https://parts.example/a.png"><img src="//cdn.example/b.png">' +
                    '<img src="/api/read?id=1"><img src="pixel.gif">' +
                    '<img src="https://app.example/c.png"><img src="http://parts.example/d.png">' +
                    '<img src="ftp://parts.example/e.png">',
            },
            {
                remoteContent: true,
                blockedImageLabel: label,
                pageUrl: 'https://app.example/inbox/1',
            },
        )!;
        const sources = Array.from(mail.document!.querySelectorAll('img')).map((i) =>
            i.getAttribute('src'),
        );
        expect(sources).toEqual(['https://parts.example/a.png', 'https://cdn.example/b.png']);
        expect(mail.blocked).toBe(5);
        expect(mail.document!.querySelectorAll('[data-brix-blocked]')).toHaveLength(5);
    });

    it('while shown, judges every other kind of address the same way', () => {
        const mail = prepareMessageMail(
            {
                html:
                    '<style>.a{background:url(/x.png)}.b{background:url("https://parts.example/b.png")}</style>' +
                    '<div style="background:url(//app.example/x)">A</div>' +
                    '<table background="/t.png"><tr><td>T</td></tr></table>' +
                    '<video poster="https://parts.example/p.png"></video>' +
                    '<picture><source srcset="/a.webp 1x, https://parts.example/a.webp 2x"></picture>' +
                    '<img src="data:image/png;base64,AA" srcset="http://parts.example/2x.png 2x">' +
                    '<svg><image href="/s.png"></image><image xlink:href="https://parts.example/s.png"></image></svg>',
            },
            {
                remoteContent: true,
                blockedImageLabel: label,
                pageUrl: 'https://app.example/inbox/1',
            },
        )!;
        const doc = mail.document!;
        expect(doc.querySelector('style')?.textContent).toBe(
            '.a{background:none}.b{background:url("https://parts.example/b.png")}',
        );
        expect(doc.querySelector('div')?.getAttribute('style')).toBe('background:none');
        expect(doc.querySelector('[background]')).toBeNull();
        expect(doc.querySelector('video')?.getAttribute('poster')).toBe(
            'https://parts.example/p.png',
        );
        expect(doc.querySelector('source')?.getAttribute('srcset')).toBe(
            'https://parts.example/a.webp 2x',
        );
        expect(doc.querySelector('img')?.hasAttribute('srcset')).toBe(false);
        expect(
            Array.from(doc.querySelectorAll('image')).map((i) => i.getAttribute('href')),
        ).toEqual(['https://parts.example/s.png']);
        expect(mail.blocked).toBe(6);
    });

    it('counts @import, image-set and an address spelled with escapes, and maps cid: in CSS', () => {
        const mail = prepare(
            '<style>@import "https://t.example/a.css";p{color:red}</style>' +
                '<p style="background:image-set(url(https://t.example/a.png) 1x, &quot;https://t.example/b.png&quot; 2x)">A</p>' +
                '<p style="background:u\\72l(https://t.example/c.png)">B</p>' +
                '<p style="content:&quot;\\201C&quot;">C</p>' +
                '<table background="cid:band@mail"><tr><td style="background:url(cid:gone@mail)">D</td></tr></table>',
            false,
            { 'band@mail': 'blob:https://app.example/band' },
        );
        const doc = mail.document!;
        expect(doc.querySelector('style')?.textContent).toBe('p{color:red}');
        const [a, b, c] = Array.from(doc.querySelectorAll('p'));
        expect(a!.getAttribute('style')).toBe('background:none');
        expect(b!.getAttribute('style')).toBe('');
        expect(c!.getAttribute('style')).toBe('content:"\\201C"');
        expect(doc.querySelector('table')?.getAttribute('background')).toBe(
            'blob:https://app.example/band',
        );
        expect(doc.querySelector('td')?.getAttribute('style')).toBe('background:none');
        expect(mail.blocked).toBe(3);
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
            "default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; " +
                "frame-src 'none'; child-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'",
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

    it('draws paper on fixed light roles where no light rule can be read, never the dark ones', () => {
        document.body.innerHTML = '<div class="dark"><div id="host"></div></div>';
        const host = document.getElementById('host')!;
        const coloured = prepare('<p style="color:#222">Hi</p>');
        const look = messageFrameLook(host, coloured, 'auto');
        expect(look).toEqual({ paper: true, colorScheme: 'light', roles: MESSAGE_PAPER_ROLES });
        expect(MESSAGE_PAPER_ROLES['--background']).toBe('#ffffff');
        expect(MESSAGE_PAPER_ROLES['--foreground']).toBe('#1a1a1a');
        const style = messageBaseStyle(look.roles, look.colorScheme, look.paper);
        expect(style).toContain('--brix-background:#ffffff');
        expect(style).toContain(':where(html){background:var(--brix-background)}');
    });

    it("takes the theme's light rule for paper where it can be read, and follows otherwise", () => {
        const style = document.createElement('style');
        style.textContent = "[data-brix-theme='harbor'] { --background: #fdfdfd; }";
        document.head.appendChild(style);
        document.body.innerHTML =
            '<div class="dark" data-brix-theme="harbor"><div id="host"></div></div>';
        const host = document.getElementById('host')!;
        const seen: string[] = [];
        const original = window.getComputedStyle;
        window.getComputedStyle = ((element: Element) => {
            seen.push((element as HTMLElement).style.getPropertyValue('--background'));
            return { color: 'rgb(9, 9, 9)' } as CSSStyleDeclaration;
        }) as typeof window.getComputedStyle;
        try {
            const look = messageFrameLook(host, prepare('<p style="color:#222">Hi</p>'), 'auto');
            expect(look.paper).toBe(true);
            expect(look.roles['--background']).toBe('rgb(9, 9, 9)');
            expect(seen[0]).toBe('#fdfdfd');
            const plain = messageFrameLook(host, prepare('<p>Hi</p>'), 'auto');
            expect(plain).toMatchObject({ paper: false, colorScheme: 'dark' });
        } finally {
            window.getComputedStyle = original;
        }
    });
});

describe('nextFrameHeight', () => {
    const fresh = (height: number) => ({ height, run: 0, width: 600, stopped: false });
    const echo = { width: 600, own: true };

    /** A window-sized mail: each height the frame takes makes its content `grow(height)` tall. */
    function loop(grow: (height: number) => number) {
        let state = fresh(400);
        const heights: number[] = [];
        let stopped = false;
        for (let round = 0; round < 12 && !stopped; round += 1) {
            const next = nextFrameHeight(state, grow(state.height), echo);
            heights.push(next.height);
            stopped = next.stopped;
            state = next.state;
        }
        return { heights, stopped, state };
    }

    it('follows the content up and down', () => {
        let next = nextFrameHeight(fresh(0), 300.2, { width: 600, own: false });
        expect(next).toMatchObject({ height: 301, stopped: false });
        next = nextFrameHeight(next.state, 200, echo);
        expect(next).toMatchObject({ height: 200, stopped: false });
    });

    it('stops on the third echo in a row that grows by the same step, keeping the last height', () => {
        const { heights, stopped } = loop((height) => height + 40);
        expect(heights).toEqual([440, 480, 480]);
        expect(stopped).toBe(true);
    });

    it('stops a mail of min-height: 110vh, which grows by a larger step each time', () => {
        const { heights, stopped } = loop((height) => Math.round(height * 1.1));
        expect(heights).toEqual([440, 484, 484]);
        expect(stopped).toBe(true);
    });

    it('stops a mail of min-height: calc(100vh + 10%), and stays stopped', () => {
        const { heights, stopped, state } = loop((height) => height + Math.ceil(height / 10) + 3);
        expect(heights).toHaveLength(3);
        expect(stopped).toBe(true);
        expect(nextFrameHeight(state, 9000, echo)).toMatchObject({ height: 491, stopped: true });
    });

    it('does not stop on pictures that load one after another, which are no echo', () => {
        let state = fresh(100);
        for (const measured of [140, 190, 230, 300, 310]) {
            const next = nextFrameHeight(state, measured, { width: 600, own: false });
            expect(next.stopped).toBe(false);
            state = next.state;
        }
        expect(state.height).toBe(310);
    });

    it('starts the count again after anything but a growth', () => {
        let state = fresh(400);
        for (const measured of [440, 480, 470, 510, 550]) {
            const next = nextFrameHeight(state, measured, echo);
            expect(next.stopped).toBe(false);
            state = next.state;
        }
    });

    it('follows the content again once the width changes', () => {
        const { state } = loop((height) => height * 2);
        expect(state.stopped).toBe(true);
        const next = nextFrameHeight(state, 900, { width: 480, own: true });
        expect(next).toMatchObject({ height: 900, stopped: false });
        expect(next.state).toMatchObject({ run: 0, width: 480, stopped: false });
    });
});
