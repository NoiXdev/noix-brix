import { act, cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Button } from '../button';
import { BlockingScreen } from './BlockingScreen';

type Props = ComponentProps<typeof BlockingScreen>;

const CONTENT = '[data-slot="blocking-screen-content"]';
const NOTICE = '[data-slot="blocking-screen-notice"]';
const MESSAGE = '[data-slot="blocking-screen-message"]';

/** The approved look (stage 17, S1-2 C) and its two widths (S1-3 W1). */
const NOTICE_CLASSES =
    'bg-muted text-foreground w-full rounded-lg px-3 py-2.5 text-start text-[13px] leading-[1.45] [&_p+p]:mt-1.5 [&_a]:text-primary-on-wash [&_a]:underline [&_a]:underline-offset-2 [&_a]:rounded-xs [&_a]:outline-none [&_a:focus-visible]:ring-2 [&_a:focus-visible]:ring-ring [&_a:focus-visible]:ring-offset-2 [&_a:focus-visible]:ring-offset-background'.split(
        ' ',
    );

const note = (
    <>
        <p>Bookings made before 9:00 are safe.</p>
        <p>
            <a href="/status">See the workshop&apos;s status page</a>
        </p>
    </>
);
const tryNow = <Button>Try now</Button>;

const at = (selector: string) => document.querySelector<HTMLElement>(selector);
const slots = (selector: string) =>
    [...at(CONTENT)!.querySelectorAll<HTMLElement>(selector)].map((el) => el.dataset.slot);
const PARTS =
    '[data-slot="blocking-screen-message"],[data-slot="blocking-screen-notice"],[data-slot="blocking-screen-status"],[data-slot="blocking-screen-action"]';

function draw(props: Partial<Props> = {}) {
    const app = document.createElement('div');
    app.id = 'app';
    app.innerHTML = '<button id="opener" type="button">Save job</button>';
    document.body.append(app);
    at('#opener')!.focus();
    const host = document.createElement('div');
    app.append(host);
    return render(
        <BlockingScreen
            title="Back shortly"
            message="The booking calendar is being moved to a new server."
            status="Expected back at 14:00"
            notice={note}
            action={tryNow}
            {...props}
        />,
        { container: host },
    );
}

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

describe('BlockingScreen, the notice', () => {
    it('draws the note between the message and the status in the page form, describing nothing', () => {
        draw();
        const notice = at(NOTICE)!;
        expect(notice.tagName).toBe('DIV');
        expect([...notice.classList]).toEqual([...NOTICE_CLASSES, 'mt-3.5', 'max-w-[44ch]']);
        expect(notice.querySelectorAll('p')).toHaveLength(2);
        expect(slots(PARTS)).toEqual([
            'blocking-screen-message',
            'blocking-screen-notice',
            'blocking-screen-status',
            'blocking-screen-action',
        ]);
        expect(at(CONTENT)!.hasAttribute('aria-describedby')).toBe(false);
        expect(notice.closest('[aria-live]')).toBeNull();
        // The prop is the part's, never an attribute on the root.
        expect(at('[data-slot="blocking-screen"]')!.hasAttribute('notice')).toBe(false);
    });

    it('draws it in the overlay, described by the message and then the notice', () => {
        draw({ mode: 'overlay' });
        const notice = at(NOTICE)!;
        expect([...notice.classList]).toEqual([...NOTICE_CLASSES, 'mt-1']);
        expect(slots(PARTS)).toEqual([
            'blocking-screen-message',
            'blocking-screen-notice',
            'blocking-screen-status',
            'blocking-screen-action',
        ]);
        expect(at(CONTENT)!.getAttribute('aria-describedby')).toBe(
            `${at(MESSAGE)!.id} ${notice.id}`,
        );
        expect(notice.id).not.toBe(at(MESSAGE)!.id);
    });

    it('is described by the notice alone when there is no message', () => {
        draw({ mode: 'overlay', message: undefined });
        expect(at(CONTENT)!.getAttribute('aria-describedby')).toBe(at(NOTICE)!.id);
    });

    it('keeps the opening focus on the action with a link in the note', () => {
        const { unmount } = draw({ mode: 'overlay' });
        expect(document.activeElement?.textContent).toBe('Try now');
        act(() => unmount());
        expect(document.activeElement?.id).toBe('opener');
    });

    it('focuses the panel, not the link, without an action or while busy without one', () => {
        const { unmount } = draw({ mode: 'overlay', action: null });
        expect(document.activeElement).toBe(at(CONTENT));
        act(() => unmount());
        document.body.innerHTML = '';

        draw({ mode: 'overlay', busy: true, action: null });
        expect(document.activeElement).toBe(at(CONTENT));
    });

    it('keeps the opening focus off a link in the logo: on the action, else the panel', () => {
        const logo = <a href="/">Spoke &amp; Chain</a>;
        const { unmount } = draw({ mode: 'overlay', logo, notice: undefined });
        expect(document.activeElement?.textContent).toBe('Try now');
        act(() => unmount());
        document.body.innerHTML = '';

        draw({ mode: 'overlay', logo, notice: undefined, action: null });
        expect(document.activeElement).toBe(at(CONTENT));
    });

    it('draws nothing and describes by the message alone for a notice of nothing', () => {
        for (const empty of [null, false, '', '   ']) {
            const { unmount } = draw({ mode: 'overlay', notice: empty });
            expect(at(NOTICE)).toBeNull();
            expect(at(CONTENT)!.getAttribute('aria-describedby')).toBe(at(MESSAGE)!.id);
            act(() => unmount());
            document.body.innerHTML = '';
        }
    });

    it('keeps the hidden region in the overlay with statusLive and a notice', () => {
        draw({ mode: 'overlay', statusLive: true });
        expect(at('[data-slot="blocking-screen-announce"]')).not.toBeNull();
        expect(at('[data-slot="blocking-screen-status"]')!.getAttribute('role')).toBe('status');
    });

    it('changes nothing without the prop', () => {
        draw({ mode: 'overlay', notice: undefined });
        expect(at(NOTICE)).toBeNull();
        expect(slots(':scope > *')).toEqual([
            'blocking-screen-tile',
            'blocking-screen-title',
            'blocking-screen-message',
            'blocking-screen-status',
            'blocking-screen-action',
        ]);
        expect(at(CONTENT)!.getAttribute('aria-describedby')).toBe(at(MESSAGE)!.id);
    });
});
