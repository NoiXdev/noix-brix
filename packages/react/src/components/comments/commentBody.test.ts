import { describe, expect, it } from 'vitest';
import { isBlankBody } from './commentBody';

const blank = (html: string | null | undefined) => isBlankBody(html);

describe('isBlankBody', () => {
    // Fails if: the check goes back to `trim()`, which is what one of the two source
    // implementations uses and which lets an untouched editor post an empty comment: a rich
    // editor holds `<p></p>` before anything is typed, and that string is truthy.
    it('reads an untouched editor as blank', () => {
        for (const html of [
            '',
            '   ',
            '\n\t',
            '<p></p>',
            '<p><br></p>',
            '<p><br /></p>',
            '<p><br class="x" /></p>',
            '<p> </p><p></p>',
            '<div><p>\n</p></div>',
        ]) {
            expect(blank(html), `${html} should be blank`).toBe(true);
        }
    });

    // Fails if: a body that carries content but no text is called blank, which would refuse a
    // comment whose whole content is one image. One case per name in the embedded set, so no
    // alternative can be deleted unnoticed — `picture` is tested without an `img` inside it,
    // because an `img` would match first and hide it.
    it('does not read embedded content as blank, one case per element it knows', () => {
        for (const html of [
            '<p><img src="x" alt="" /></p>',
            '<p><img src="x"></p>',
            '<video src="x"></video>',
            '<audio src="x"></audio>',
            '<iframe src="x"></iframe>',
            '<picture></picture>',
            '<svg></svg>',
            '<canvas></canvas>',
            '<object data="x"></object>',
            '<embed src="x" />',
            '<IMG SRC="x">',
        ]) {
            expect(blank(html), `${html} should not be blank`).toBe(false);
        }
    });

    // Fails if: text is counted as blank. Keeps the embedded rule from swallowing everything.
    it('reads text as text', () => {
        for (const html of ['<p>a</p>', '<p>&amp;</p>', '<ul><li>x</li></ul>', 'bare text']) {
            expect(blank(html), `${html} should not be blank`).toBe(false);
        }
    });

    // Fails if: a tag's end is found at the first `>` rather than at the first `>` outside a
    // quoted attribute value. That is what `<[^>]*>` does, and it left `b">` behind as text.
    it('steps over a greater-than sign inside an attribute value', () => {
        expect(blank('<p title="a > b"></p>')).toBe(true);
        expect(blank("<p title='a > b'></p>")).toBe(true);
        expect(blank('<p title="a > b">seen</p>')).toBe(false);
    });

    // Fails if: attribute text is counted as content. Nothing in the flow means nothing is shown.
    it('does not count attribute values as text', () => {
        expect(blank('<p><a href="/x" title="a title"></a></p>')).toBe(true);
    });

    // Fails if: an embedded element is looked for in the raw string instead of among the tags,
    // which fired on an attribute value and on a comment holding the same characters.
    it('does not mistake an embed named outside the markup for content', () => {
        expect(blank('<a title="<img>"></a>')).toBe(true);
        expect(blank('<!-- <img src="x"> -->')).toBe(true);
    });

    // Fails if: the tag name stops at the hyphen, so a custom element reads as an image.
    it('does not read a hyphenated custom element as an embed', () => {
        expect(blank('<img-x></img-x>')).toBe(true);
        expect(blank('<video-player></video-player>')).toBe(true);
    });

    // Fails if: a comment's or a script's contents are left in the text, which stripping tags
    // alone does.
    it('drops what a reader cannot see: comments, scripts, styles and a doctype', () => {
        expect(blank('<!-- a > b -->')).toBe(true);
        expect(blank('<p><!-- note --></p>')).toBe(true);
        expect(blank('<script>x()</script>')).toBe(true);
        expect(blank('<SCRIPT>x()</SCRIPT>')).toBe(true);
        expect(blank('<style>p{color:red}</style>')).toBe(true);
        expect(blank('<!doctype html>')).toBe(true);
        // A script beside real text does not hide the text.
        expect(blank('<script>x()</script><p>seen</p>')).toBe(false);
    });

    // Fails if: a reference that renders as a space stops being decoded. One case per entry in
    // the map and both numeric forms, so no alternative can be dropped unnoticed.
    it('reads every space reference it knows as a space', () => {
        for (const entity of [
            '&nbsp;',
            '&NonBreakingSpace;',
            '&ensp;',
            '&emsp;',
            '&numsp;',
            '&puncsp;',
            '&thinsp;',
            '&hairsp;',
            '&ZeroWidthSpace;',
            '&Tab;',
            '&NewLine;',
            '&#160;',
            '&#00160;',
            '&#x00A0;',
            '&#xa0;',
            '&#32;',
            '&#8203;',
            '&nbsp',
        ]) {
            expect(blank(`<p>${entity}</p>`), `${entity} should be blank`).toBe(true);
        }
    });

    // Fails if: the named references are matched case-insensitively. HTML's are case-sensitive
    // and `&NBSP;` is not one of them, so a reader sees those six letters.
    it('treats a reference that is not a reference as text', () => {
        expect(blank('<p>&NBSP;</p>')).toBe(false);
        expect(blank('<p>&nope;</p>')).toBe(false);
    });

    // Fails if: a zero-width character is read as content. `trim()` does not strip one.
    it('reads a character of no visible width as blank', () => {
        for (const char of ['\u200b', '\u00a0', '\u2009', '\ufeff', '\u3000']) {
            expect(
                blank(`<p>${char}</p>`),
                'a zero-width or fixed-width space should be blank',
            ).toBe(true);
        }
    });

    // Fails if: a bare `<` stops being text, which would make an unescaped comparison vanish.
    it('reads a bare less-than sign as text', () => {
        expect(blank('<p>3 < 5</p>')).toBe(false);
    });

    // Fails if: an unterminated tag is left in the text. A browser drops it.
    it('drops an unterminated tag', () => {
        expect(blank('<p')).toBe(true);
        expect(blank('<p class="x')).toBe(true);
    });

    // Fails if: undefined or null stop being blank, which is what an unset model value is.
    it('reads nothing at all as blank', () => {
        expect(blank(undefined)).toBe(true);
        expect(blank(null)).toBe(true);
    });
});
