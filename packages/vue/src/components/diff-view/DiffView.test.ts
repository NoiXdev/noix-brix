import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick, ref } from 'vue';
import DiffView from './DiffView.vue';

// A counting stand-in that still diffs: it says how often the family runs the search.
const search = vi.hoisted(() => ({ calls: 0 }));
vi.mock('@noix-dev/brix-core', async (original) => {
    const core = await original<typeof import('@noix-dev/brix-core')>();
    return {
        ...core,
        diffLines: (...args: Parameters<typeof core.diffLines>) => {
            search.calls++;
            return core.diffLines(...args);
        },
    };
});

const mounted: VueWrapper[] = [];

/** The width every observer reports on `observe`, in place of a layout engine. */
let reportedWidth = 1200;
class Observer {
    constructor(public callback: ResizeObserverCallback) {}
    observe(target: Element): void {
        this.callback(
            [{ target, contentRect: { width: reportedWidth } } as unknown as ResizeObserverEntry],
            this as unknown as ResizeObserver,
        );
    }
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    reportedWidth = 1200;
    vi.stubGlobal('ResizeObserver', Observer);
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const steps = Array.from({ length: 20 }, (_, i) => `Step ${i + 1} of the service`);
const before = [
    'Check the tyre pressure, front and rear',
    'Clean and oil the chain',
    ...steps,
    'Wipe the frame',
    'Hang the bike on the pick-up rail',
].join('\n');
const after = [
    'Check the tyre pressure, front and rear',
    'Clean the chain; measure wear with the gauge',
    'Oil the chain after the test ride, not before',
    ...steps,
    'Wipe the frame and the rims',
    'Hang the bike on the pick-up rail',
].join('\n');

const prepared = [
    '--- a/checklist.txt',
    '+++ b/checklist.txt',
    '@@ -1,3 +1,3 @@ Service checklist',
    ' Check the tyre pressure',
    '-Clean and oil the chain',
    '+Clean the chain',
    ' Check both brakes',
    '@@ -19,2 +19,2 @@ Before pick-up',
    '-Wipe the frame',
    '+Wipe the frame and the rims',
    ' Hang the bike on the rail',
].join('\n');

function render(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(DiffView, {
        props: { before, after, label: 'Changes to the service checklist', ...props },
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const rows = (wrapper: VueWrapper, kind?: string) =>
    wrapper.findAll(
        kind ? `[data-slot="diff-view-line"][data-kind="${kind}"]` : '[data-slot="diff-view-line"]',
    );

describe('DiffView', () => {
    it('draws removed and added lines on their washes', () => {
        const wrapper = render();
        expect(rows(wrapper, 'removed')).toHaveLength(2);
        expect(rows(wrapper, 'added')).toHaveLength(3);
        expect(rows(wrapper, 'removed')[0]!.classes()).toContain('bg-(color:--destructive)/10');
        expect(rows(wrapper, 'added')[0]!.classes()).toContain('bg-(color:--success)/10');
        expect(rows(wrapper, 'kept')[0]!.classes()).not.toContain('bg-(color:--success)/10');
        expect(wrapper.find('[data-slot="diff-view-counts"]').text()).toBe('2 removed, 3 added');
    });

    it('puts the marker in the text with a hidden word', () => {
        const wrapper = render();
        const removed = rows(wrapper, 'removed')[0]!;
        const marker = removed.find('[data-slot="diff-view-marker"]');
        expect(marker.text().startsWith('−')).toBe(true);
        expect(marker.find('.sr-only').text()).toBe('removed');
        expect(removed.text()).toContain('Clean and oil the chain');
        expect(rows(wrapper, 'added')[0]!.find('[data-slot="diff-view-marker"]').text()).toContain(
            '+added',
        );
        const gutters = removed.findAll('[data-slot="diff-view-gutter"]');
        expect(gutters).toHaveLength(2);
        for (const gutter of gutters) expect(gutter.attributes('aria-hidden')).toBe('true');
        expect(gutters[0]!.text()).toBe('2');
        expect(gutters[1]!.text()).toBe('');
    });

    // The words after the markers are absolutely positioned. Fails if: the region that clips them is
    // not their containing block, and the split layout's far side widens the page.
    it('holds the hidden words inside its scrolling region', () => {
        const region = render().get('[data-slot="diff-view-surface"] [role="region"]');
        expect(region.findAll('.sr-only').length).toBeGreaterThan(0);
        expect(region.classes()).toEqual(expect.arrayContaining(['relative', 'overflow-auto']));
    });

    it('is one named region', () => {
        const region = render().find('[data-slot="diff-view-surface"] [role="region"]');
        expect(region.attributes('aria-label')).toBe('Changes to the service checklist');
        expect(region.attributes('tabindex')).toBe('0');
        expect(region.classes()).toContain('focus-visible:ring-offset-2');
    });

    it('folds a long unchanged run and opens it', async () => {
        const wrapper = render();
        const fold = wrapper.find('[data-slot="diff-view-fold"]');
        expect(fold.text()).toBe('Show unchanged lines: 14');
        expect(fold.attributes('aria-expanded')).toBe('false');
        expect(fold.attributes('type')).toBe('button');
        const before = rows(wrapper).length;
        await fold.trigger('click');
        await nextTick();
        expect(rows(wrapper).length).toBe(before + 14);
        expect(wrapper.find('[data-slot="diff-view-fold"]').exists()).toBe(false);
        expect(document.activeElement).toBe(wrapper.find('[role="region"]').element);
        expect(wrapper.find('[data-slot="diff-view-status"]').text()).toBe('Lines shown: 14');
        expect(wrapper.find('[data-slot="diff-view-status"]').attributes('role')).toBe('status');
    });

    it('takes a prepared diff', () => {
        const wrapper = render({ before: undefined, after: undefined, diff: prepared });
        const hunks = wrapper.findAll('[data-slot="diff-view-hunk"]');
        expect(hunks.map((hunk) => hunk.text())).toEqual([
            '@@ -1,3 +1,3 @@ Service checklist',
            '@@ -19,2 +19,2 @@ Before pick-up',
        ]);
        expect(wrapper.find('[data-slot="diff-view-fold"]').exists()).toBe(false);
        expect(
            rows(wrapper, 'removed')[1]!.findAll('[data-slot="diff-view-gutter"]')[0]!.text(),
        ).toBe('19');
    });

    it('prefers the prepared diff over two texts', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = render({ diff: prepared });
        expect(rows(wrapper, 'removed')).toHaveLength(2);
        expect(rows(wrapper, 'added')).toHaveLength(2);
        expect(rows(wrapper).map((row) => row.text())).not.toContain(
            expect.stringContaining('Step 1'),
        );
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('`diff`'));
    });

    it('says there are no changes', () => {
        for (const props of [
            { before: 'a\nb', after: 'a\nb' },
            { before: undefined, after: undefined },
        ]) {
            const wrapper = render(props);
            expect(wrapper.find('[data-slot="diff-view-surface"]').text()).toBe('No changes');
            expect(rows(wrapper)).toHaveLength(0);
        }
    });

    const drawnRows = (wrapper: VueWrapper) =>
        wrapper.findAll('[data-slot="diff-view-line"], [data-slot="diff-view-hunk"]').length;

    it('stops at the visible-line limit', async () => {
        const long = Array.from({ length: 127 }, (_, i) => `Part ${i + 1}`).join('\n');
        const wrapper = render({ before: '', after: long, visibleLines: 40 });
        expect(drawnRows(wrapper)).toBe(40);
        const limit = wrapper.find('[data-slot="diff-view-limit"]');
        expect(limit.text()).toContain('Lines shown: 40 of 128.');
        const showAll = limit.find('button');
        expect(showAll.text()).toBe('Show all');
        await showAll.trigger('click');
        await nextTick();
        expect(drawnRows(wrapper)).toBe(128);
        expect(wrapper.find('[data-slot="diff-view-limit"]').exists()).toBe(false);
        expect(document.activeElement).toBe(wrapper.find('[role="region"]').element);
        expect(wrapper.find('[data-slot="diff-view-status"]').text()).toBe('Lines shown: 88');
    });

    it('offers more past the cap with the defaults, and says what is true', () => {
        const file = Array.from({ length: 20_001 }, (_, i) => `Part ${i + 1}`).join('\n');
        const wrapper = render({ before: '', after: file });
        expect(drawnRows(wrapper)).toBe(400);
        const callout = wrapper.find('[data-slot="diff-view-callout"]');
        expect(callout.text()).toContain('This diff is too large to show');
        expect(callout.text()).toContain('Changed lines: 20001, more than 20000.');
        const limit = wrapper.find('[data-slot="diff-view-limit"]');
        expect(limit.text()).toContain('Lines shown: 400 of 20002.');
        expect(limit.find('button').text()).toBe('Show 19600 more');
    });

    it('never ends on held-back rows when the rows, not the changes, pass the cap', async () => {
        const context = Array.from({ length: 30 }, (_, i) => ` Part ${i + 1}`);
        const long = ['@@ -1,31 +1,31 @@', '-Old part', '+New part', ...context].join('\n');
        const wrapper = render({
            before: undefined,
            after: undefined,
            diff: long,
            visibleLines: 10,
            maxLines: 20,
        });
        expect(wrapper.find('[data-slot="diff-view-callout"]').exists()).toBe(false);
        expect(drawnRows(wrapper)).toBe(10);
        const button = () => wrapper.find('[data-slot="diff-view-limit"] button');
        expect(button().text()).toBe('Show 10 more');
        await button().trigger('click');
        await nextTick();
        expect(drawnRows(wrapper)).toBe(20);
        expect(document.activeElement).toBe(wrapper.find('[role="region"]').element);
        expect(wrapper.find('[data-slot="diff-view-status"]').text()).toBe('Lines shown: 10');
        expect(button().text()).toBe('Show all');
        await button().trigger('click');
        expect(drawnRows(wrapper)).toBe(33);
        expect(wrapper.find('[data-slot="diff-view-limit"]').exists()).toBe(false);
    });

    it('says when the comparison was simplified', () => {
        // Every line has a counterpart, so the search runs and passes the distance bound.
        const lines = Array.from({ length: 60 }, (_, i) => `Part ${i}`);
        const old = lines.join('\n');
        const next = [...lines].reverse().join('\n');
        const callout = render({ before: old, after: next, maxLines: 50 }).find(
            '[data-slot="diff-view-callout"]',
        );
        expect(callout.text()).toContain('Changed lines: 120, more than 50.');
        expect(callout.text()).toContain(
            'Past the common start and end, the changed lines are shown as one removed block',
        );
    });

    it.each([3_200, 50_000])(
        'never calls a new, deleted or replaced file of %i lines simplified',
        (size) => {
            const file = Array.from({ length: size }, (_, i) => `Part ${i + 1}`).join('\n');
            const other = Array.from({ length: size }, (_, i) => `Spare ${i + 1}`).join('\n');
            for (const [old, next] of [
                ['', file],
                [file, ''],
                [file, other],
            ]) {
                const wrapper = render({ before: old, after: next });
                const callout = wrapper.find('[data-slot="diff-view-callout"]');
                expect(callout.exists()).toBe(size * (next === other ? 2 : 1) > 20_000);
                expect(wrapper.text()).not.toContain('The comparison was simplified');
                expect(wrapper.text()).not.toContain('Past the common start and end');
                wrapper.unmount();
                mounted.splice(mounted.indexOf(wrapper), 1);
            }
        },
    );

    it('runs the line diff once, not on every unfold', async () => {
        const wrapper = render();
        const runs = search.calls;
        await wrapper.find('[data-slot="diff-view-fold"]').trigger('click');
        await nextTick();
        expect(search.calls).toBe(runs);
        await wrapper.setProps({ after: `${after}\nOne more line` });
        expect(search.calls).toBe(runs + 1);
    });

    it('says what an unfold drew when the limit cuts the run', async () => {
        const wrapper = render({ visibleLines: 11 });
        // Rows: a header and seven lines, then the fold at index 8, so 3 of its 14 fit.
        await wrapper.find('[data-slot="diff-view-fold"]').trigger('click');
        expect(wrapper.find('[data-slot="diff-view-status"]').text()).toBe('Lines shown: 3');
    });

    it('draws split with filler rows', () => {
        const wrapper = render({ layout: 'split' });
        expect(wrapper.attributes('data-layout')).toBe('split');
        const row = wrapper.find('[data-slot="diff-view-row"]');
        expect(row.findAll('[data-slot="diff-view-line"]')).toHaveLength(2);
        // One removal against two additions: the second addition has a filler opposite.
        const fillers = wrapper.findAll('[data-slot="diff-view-filler"]');
        expect(fillers).toHaveLength(1);
        const fillerRow = fillers[0]!.element.closest('[data-slot="diff-view-row"]')!;
        expect(fillerRow.querySelector('[data-kind="added"]')?.textContent).toContain(
            'Oil the chain after the test ride',
        );
        expect(fillers[0]!.classes()).toContain('bg-(color:--code-foreground)/4');
    });

    it('reads an unchanged split line once and names each side', () => {
        const wrapper = render({ layout: 'split' });
        const kept = wrapper.findAll('[data-slot="diff-view-row"]')[0]!;
        const [oldHalf, newHalf] = kept.findAll('[data-slot="diff-view-line"]');
        expect(oldHalf!.attributes('data-kind')).toBe('kept');
        expect(oldHalf!.attributes('aria-hidden')).toBeUndefined();
        expect(oldHalf!.find('.sr-only').text()).toBe('old and new');
        expect(newHalf!.attributes('aria-hidden')).toBe('true');
        const changed = wrapper.findAll('[data-slot="diff-view-row"]')[1]!;
        const [removed, added] = changed.findAll('[data-slot="diff-view-line"]');
        expect(removed!.find('.sr-only').text()).toBe('old removed');
        expect(added!.find('.sr-only').text()).toBe('new added');
        expect(added!.attributes('aria-hidden')).toBeUndefined();
    });

    it('draws a note on the split grid and keeps the pair across it', () => {
        const note = ['@@ -1,1 +1,1 @@', '-b', '\\ No newline at end of file', '+b'].join('\n');
        const wrapper = render({
            before: undefined,
            after: undefined,
            diff: note,
            layout: 'split',
        });
        const pair = wrapper.find('[data-slot="diff-view-row"]');
        expect(pair.find('[data-kind="removed"]').exists()).toBe(true);
        expect(pair.find('[data-kind="added"]').exists()).toBe(true);
        const meta = wrapper.find('[data-kind="meta"]');
        expect(meta.classes()).toContain('grid-cols-[4.4ch_2.2ch_minmax(0,1fr)]');
        expect(meta.findAll('[data-slot="diff-view-gutter"]')).toHaveLength(1);
    });

    it('falls back to unified when narrow', async () => {
        reportedWidth = 600;
        const wrapper = render({ layout: 'split' });
        await nextTick();
        expect(wrapper.attributes('data-layout')).toBe('unified');
        expect(wrapper.find('[data-slot="diff-view-row"]').exists()).toBe(false);
        expect(wrapper.find('[role="radio"][aria-checked="true"]').text()).toBe('Split');
    });

    it('switches the layout, controlled and uncontrolled', async () => {
        const free = render();
        await free.find('[role="radio"]:not([aria-checked="true"])').trigger('click');
        expect(free.attributes('data-layout')).toBe('split');
        expect(free.emitted('update:layout')).toEqual([['split']]);

        const layout = ref<'unified' | 'split'>('unified');
        const host = mount(
            () =>
                h(DiffView, {
                    before,
                    after,
                    label: 'Checklist',
                    layout: layout.value,
                    'onUpdate:layout': () => {},
                }),
            { attachTo: document.body },
        );
        mounted.push(host);
        await host.find('[role="radio"]:not([aria-checked="true"])').trigger('click');
        expect(host.find('[data-slot="diff-view"]').attributes('data-layout')).toBe('unified');
        layout.value = 'split';
        await flushPromises();
        expect(host.find('[data-slot="diff-view"]').attributes('data-layout')).toBe('split');
    });

    it('hides the toolbar', () => {
        const wrapper = render({ toolbar: false });
        expect(wrapper.find('[data-slot="diff-view-toolbar"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="diff-view-counts"]').exists()).toBe(false);
    });

    it('draws no line numbers', () => {
        const wrapper = render({ lineNumbers: false });
        expect(wrapper.find('[data-slot="diff-view-gutter"]').exists()).toBe(false);
        expect(rows(wrapper)[0]!.classes()).toContain('grid-cols-[2.2ch_minmax(0,1fr)]');
    });

    it('keeps the focus ring inset on a fold row', () => {
        const classes = render().find('[data-slot="diff-view-fold"]').classes();
        expect(classes).toContain('focus-visible:ring-inset');
        expect(classes).toContain('focus-visible:ring-(color:--code-foreground)');
        expect(classes.some((name) => name.startsWith('focus-visible:ring-offset'))).toBe(false);
    });

    it('merges a consumer class', () => {
        const wrapper = render({}, { class: 'mt-4 min-w-full' });
        expect(wrapper.classes()).toContain('mt-4');
        expect(wrapper.classes()).toContain('min-w-full');
        expect(wrapper.classes()).not.toContain('min-w-0');
    });
});
