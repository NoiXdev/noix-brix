import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { createCommentVNode, h, nextTick } from 'vue';
import { Button } from '../button';
import BlockingScreen from './BlockingScreen.vue';

enableAutoUnmount(afterEach);

const CONTENT = '[data-slot="blocking-screen-content"]';
const NOTICE = '[data-slot="blocking-screen-notice"]';
const MESSAGE = '[data-slot="blocking-screen-message"]';

/** The approved look (stage 17, S1-2 C) and its two widths (S1-3 W1). */
const NOTICE_CLASSES =
    'bg-muted text-foreground w-full rounded-lg px-3 py-2.5 text-start text-[13px] leading-[1.45] [&_p+p]:mt-1.5 [&_a]:text-primary-on-wash [&_a]:underline [&_a]:underline-offset-2 [&_a]:rounded-xs [&_a]:outline-none [&_a:focus-visible]:ring-2 [&_a:focus-visible]:ring-ring [&_a:focus-visible]:ring-offset-2 [&_a:focus-visible]:ring-offset-background'.split(
        ' ',
    );

const note = () => [
    h('p', 'Bookings made before 9:00 are safe.'),
    h('p', [h('a', { href: '/status' }, "See the workshop's status page")]),
];
const tryNow = () => h(Button, () => 'Try now');

const at = (selector: string) => document.querySelector<HTMLElement>(selector);
const slots = (selector: string) =>
    [...at(CONTENT)!.querySelectorAll<HTMLElement>(selector)].map((el) => el.dataset.slot);
const PARTS =
    '[data-slot="blocking-screen-message"],[data-slot="blocking-screen-notice"],[data-slot="blocking-screen-status"],[data-slot="blocking-screen-action"]';

function draw(
    props: Record<string, unknown> = {},
    given: Record<string, () => unknown> = { notice: note, action: tryNow },
) {
    const app = document.createElement('div');
    app.id = 'app';
    app.innerHTML = '<button id="opener" type="button">Save job</button>';
    document.body.append(app);
    at('#opener')!.focus();
    const host = document.createElement('div');
    app.append(host);
    return mount(BlockingScreen, {
        props: {
            title: 'Back shortly',
            message: 'The booking calendar is being moved to a new server.',
            status: 'Expected back at 14:00',
            ...props,
        },
        slots: given,
        attachTo: host,
    });
}

afterEach(() => {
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
    });

    it('draws it in the overlay, described by the message and then the notice', async () => {
        draw({ mode: 'overlay' });
        await nextTick();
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

    it('is described by the notice alone when there is no message', async () => {
        draw({ mode: 'overlay', message: undefined });
        await nextTick();
        expect(at(CONTENT)!.getAttribute('aria-describedby')).toBe(at(NOTICE)!.id);
    });

    it('keeps the opening focus on the action with a link in the note', async () => {
        const wrapper = draw({ mode: 'overlay' });
        await nextTick();
        expect(document.activeElement?.textContent).toBe('Try now');
        wrapper.unmount();
        expect(document.activeElement?.id).toBe('opener');
    });

    it('focuses the panel, not the link, without an action or while busy without one', async () => {
        const bare = draw({ mode: 'overlay' }, { notice: note });
        await nextTick();
        expect(document.activeElement).toBe(at(CONTENT));
        bare.unmount();
        document.body.innerHTML = '';

        draw({ mode: 'overlay', busy: true }, { notice: note });
        await nextTick();
        expect(document.activeElement).toBe(at(CONTENT));
    });

    it('keeps the opening focus off a link in the logo: on the action, else the panel', async () => {
        const logo = () => h('a', { href: '/' }, 'Spoke & Chain');
        const withAction = draw({ mode: 'overlay' }, { logo, action: tryNow });
        await nextTick();
        expect(document.activeElement?.textContent).toBe('Try now');
        withAction.unmount();
        document.body.innerHTML = '';

        draw({ mode: 'overlay' }, { logo });
        await nextTick();
        expect(document.activeElement).toBe(at(CONTENT));
    });

    it('draws nothing and describes by the message alone for a slot that renders nothing', async () => {
        for (const empty of [() => createCommentVNode('no note today'), () => '   ']) {
            const wrapper = draw({ mode: 'overlay' }, { notice: empty, action: tryNow });
            await nextTick();
            expect(at(NOTICE)).toBeNull();
            expect(at(CONTENT)!.getAttribute('aria-describedby')).toBe(at(MESSAGE)!.id);
            wrapper.unmount();
            document.body.innerHTML = '';
        }
    });

    it('keeps the hidden region in the overlay with statusLive and a notice', async () => {
        draw({ mode: 'overlay', statusLive: true });
        await nextTick();
        expect(at('[data-slot="blocking-screen-announce"]')).not.toBeNull();
        expect(at('[data-slot="blocking-screen-status"]')!.getAttribute('role')).toBe('status');
    });

    it('changes nothing without the slot', async () => {
        draw({ mode: 'overlay' }, { action: tryNow });
        await nextTick();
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
