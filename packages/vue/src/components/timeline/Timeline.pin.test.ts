import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import Timeline from './Timeline.vue';
import type { TimelineItem } from './timelineItem';

/*
 * The markup of a timeline whose entries carry no `children` and no `childCount`, recorded from
 * the family before groups and row actions existed. Groups must leave it byte for byte as it is.
 */

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

const mounted: VueWrapper[] = [];
beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

const NOW = Date.parse('2026-12-09T15:00:00Z');

const items: TimelineItem[] = [
    { id: 1, at: '2026-12-09T14:12:00Z', actor: 'Mara Linden', text: 'commented on Job #1042' },
    {
        id: 2,
        at: '2026-12-09T10:40:00Z',
        actor: 'Jonas',
        text: 'changed the status',
        tone: 'info',
        body: 'The freehub is on its way.',
        transition: {
            from: { label: 'Waiting for parts', tone: 'warning' },
            to: { label: 'Ready', tone: 'success' },
        },
    },
    { id: 3, at: '2026-12-08T16:02:00Z', actor: 'Hannah Voss', avatar: { initials: 'HV' } },
];

/** The markup with the generated ids replaced, so the record does not depend on test order. */
function markup(props: Record<string, unknown>, slots: Record<string, unknown> = {}): string {
    const wrapper = mount(Timeline, {
        props: { items, now: NOW, timeZone: 'Europe/Berlin', locale: 'en-GB', ...props },
        slots: slots as never,
    });
    mounted.push(wrapper);
    return wrapper.html().replace(/(id|aria-labelledby|aria-describedby)="[^"]*"/g, '$1="ID"');
}

const slots = {
    icon: () => h('svg', { 'data-glyph': '' }),
    action: ({ item }: { item: TimelineItem }) => ['did ', h('a', { href: '#job' }, item.text)],
    body: ({ item }: { item: TimelineItem }) => (item.body ? h('p', item.body) : null),
};

describe('Timeline markup without groups', () => {
    it('is unchanged at comfortable density', () => {
        expect(markup({})).toMatchInlineSnapshot(`
          "<div data-slot="timeline" data-density="comfortable" tabindex="-1">
            <h3 id="ID" data-slot="timeline-day" class="mt-4 mb-2 text-[11.5px] font-bold tracking-[0.06em] uppercase text-muted-foreground first:mt-0">Today</h3>
            <ol data-slot="timeline-list" aria-labelledby="ID" class="m-0 grid list-none p-0">
              <li data-slot="timeline-item" class="relative pb-4"><span aria-hidden="true" class="absolute start-[13px] top-8 bottom-0.5 w-0.5 rounded-[1px] bg-border"></span>
                <div data-slot="timeline-entry" data-density="comfortable" data-tone="neutral" class="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3"><span data-slot="timeline-marker" aria-hidden="true" class="grid size-7 place-items-center rounded-full [&amp;_svg]:size-3.5 bg-muted text-foreground"><span class="size-1.5 rounded-full bg-muted-foreground"></span></span>
                  <div class="min-w-0">
                    <div class="flex min-h-7 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-1 text-[13.5px] leading-5"><span data-slot="timeline-actor" class="font-semibold">Mara Linden</span> <span data-slot="timeline-action" class="[&amp;_a]:rounded-[3px] [&amp;_a]:font-medium [&amp;_a]:text-primary-on-wash [&amp;_a]:underline [&amp;_a]:underline-offset-3">commented on Job #1042</span>
                      <!--v-if--> <span data-slot="timeline-time" class="text-xs text-muted-foreground"><time data-state="closed" data-grace-area-trigger="" data-slot="relative-time" datetime="2026-12-09T14:12:00.000Z" tabindex="0" class="rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">48 min ago</time><!--v-if--><!--v-if--></span>
                    </div>
                    <!--v-if-->
                  </div>
                </div>
              </li>
              <li data-slot="timeline-item" class="relative pb-4">
                <!--v-if-->
                <div data-slot="timeline-entry" data-density="comfortable" data-tone="info" class="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3"><span data-slot="timeline-marker" aria-hidden="true" class="grid size-7 place-items-center rounded-full [&amp;_svg]:size-3.5 bg-primary/10 text-primary-on-wash"><span class="size-1.5 rounded-full bg-primary"></span></span>
                  <div class="min-w-0">
                    <div class="flex min-h-7 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-1 text-[13.5px] leading-5"><span data-slot="timeline-actor" class="font-semibold">Jonas</span> <span data-slot="timeline-action" class="[&amp;_a]:rounded-[3px] [&amp;_a]:font-medium [&amp;_a]:text-primary-on-wash [&amp;_a]:underline [&amp;_a]:underline-offset-3">changed the status</span> <span data-slot="timeline-transition" class="inline-flex items-center gap-1.5"><span data-slot="badge" data-tone="warning" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-warning/10 text-warning-on-wash"><!--v-if-->Waiting for parts</span><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3 text-muted-foreground">
                        <path d="M5 12h14M13 6l6 6-6 6"></path>
                      </svg><span class="sr-only"> to </span><span data-slot="badge" data-tone="success" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-success/10 text-success-on-wash"><!--v-if-->Ready</span></span> <span data-slot="timeline-time" class="text-xs text-muted-foreground"><time data-state="closed" data-grace-area-trigger="" data-slot="relative-time" datetime="2026-12-09T10:40:00.000Z" data-absolute="" tabindex="0" class="rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">11:40</time><!--v-if--><!--v-if--></span></div>
                    <div data-slot="timeline-body" class="mt-1.5 max-w-[60ch] rounded-lg bg-muted/40 px-2.5 py-2 text-[13px] text-foreground">The freehub is on its way.</div>
                  </div>
                </div>
              </li>
            </ol>
            <h3 id="ID" data-slot="timeline-day" class="mt-4 mb-2 text-[11.5px] font-bold tracking-[0.06em] uppercase text-muted-foreground first:mt-0">Yesterday</h3>
            <ol data-slot="timeline-list" aria-labelledby="ID" class="m-0 grid list-none p-0">
              <li data-slot="timeline-item" class="relative pb-4">
                <!--v-if-->
                <div data-slot="timeline-entry" data-density="comfortable" data-tone="neutral" class="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3"><span data-slot="timeline-marker" aria-hidden="true" class="grid size-7 place-items-center"><div data-testid="ID" data-slot="record-avatar" class="text-primary-foreground flex shrink-0 items-center justify-center overflow-hidden font-bold rounded-full size-7 text-[10.5px]" style="background: linear-gradient(
                          135deg,
                          var(--primary),
                          color-mix(in oklab, var(--primary) 65%, var(--brand-alt))
                      );">HV</div></span>
                  <div class="min-w-0">
                    <div class="flex min-h-7 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-1 text-[13.5px] leading-5"><span data-slot="timeline-actor" class="font-semibold">Hannah Voss</span>
                      <!--v-if-->
                      <!--v-if--> <span data-slot="timeline-time" class="text-xs text-muted-foreground"><time data-state="closed" data-grace-area-trigger="" data-slot="relative-time" datetime="2026-12-08T16:02:00.000Z" data-absolute="" tabindex="0" class="rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">17:02</time><!--v-if--><!--v-if--></span>
                    </div>
                    <!--v-if-->
                  </div>
                </div>
              </li>
            </ol>
            <!--v-if--><span role="status" data-slot="timeline-status" class="sr-only"></span>
          </div>"
        `);
    });

    it('is unchanged at comfortable density with the slots', () => {
        expect(markup({ groupByDay: false, label: 'Activity' }, slots)).toMatchInlineSnapshot(`
          "<div data-slot="timeline" data-density="comfortable" tabindex="-1">
            <!--v-if-->
            <ol data-slot="timeline-list" aria-label="Activity" class="m-0 grid list-none p-0">
              <li data-slot="timeline-item" class="relative pb-4"><span aria-hidden="true" class="absolute start-[13px] top-8 bottom-0.5 w-0.5 rounded-[1px] bg-border"></span>
                <div data-slot="timeline-entry" data-density="comfortable" data-tone="neutral" class="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3"><span data-slot="timeline-marker" aria-hidden="true" class="grid size-7 place-items-center rounded-full [&amp;_svg]:size-3.5 bg-muted text-foreground"><svg data-glyph=""></svg></span>
                  <div class="min-w-0">
                    <div class="flex min-h-7 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-1 text-[13.5px] leading-5"><span data-slot="timeline-actor" class="font-semibold">Mara Linden</span> <span data-slot="timeline-action" class="[&amp;_a]:rounded-[3px] [&amp;_a]:font-medium [&amp;_a]:text-primary-on-wash [&amp;_a]:underline [&amp;_a]:underline-offset-3">did <a href="#job">commented on Job #1042</a></span>
                      <!--v-if--> <span data-slot="timeline-time" class="text-xs text-muted-foreground"><time data-state="closed" data-grace-area-trigger="" data-slot="relative-time" datetime="2026-12-09T14:12:00.000Z" tabindex="0" class="rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">48 min ago</time><!--v-if--><!--v-if--></span>
                    </div>
                    <!--v-if-->
                  </div>
                </div>
              </li>
              <li data-slot="timeline-item" class="relative pb-4"><span aria-hidden="true" class="absolute start-[13px] top-8 bottom-0.5 w-0.5 rounded-[1px] bg-border"></span>
                <div data-slot="timeline-entry" data-density="comfortable" data-tone="info" class="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3"><span data-slot="timeline-marker" aria-hidden="true" class="grid size-7 place-items-center rounded-full [&amp;_svg]:size-3.5 bg-primary/10 text-primary-on-wash"><svg data-glyph=""></svg></span>
                  <div class="min-w-0">
                    <div class="flex min-h-7 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-1 text-[13.5px] leading-5"><span data-slot="timeline-actor" class="font-semibold">Jonas</span> <span data-slot="timeline-action" class="[&amp;_a]:rounded-[3px] [&amp;_a]:font-medium [&amp;_a]:text-primary-on-wash [&amp;_a]:underline [&amp;_a]:underline-offset-3">did <a href="#job">changed the status</a></span> <span data-slot="timeline-transition" class="inline-flex items-center gap-1.5"><span data-slot="badge" data-tone="warning" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-warning/10 text-warning-on-wash"><!--v-if-->Waiting for parts</span><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3 text-muted-foreground">
                        <path d="M5 12h14M13 6l6 6-6 6"></path>
                      </svg><span class="sr-only"> to </span><span data-slot="badge" data-tone="success" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-success/10 text-success-on-wash"><!--v-if-->Ready</span></span> <span data-slot="timeline-time" class="text-xs text-muted-foreground"><time data-state="closed" data-grace-area-trigger="" data-slot="relative-time" datetime="2026-12-09T10:40:00.000Z" tabindex="0" class="rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">4 hr ago</time><!--v-if--><!--v-if--></span></div>
                    <div data-slot="timeline-body" class="mt-1.5 max-w-[60ch] rounded-lg bg-muted/40 px-2.5 py-2 text-[13px] text-foreground">
                      <p>The freehub is on its way.</p>
                    </div>
                  </div>
                </div>
              </li>
              <li data-slot="timeline-item" class="relative pb-4">
                <!--v-if-->
                <div data-slot="timeline-entry" data-density="comfortable" data-tone="neutral" class="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3"><span data-slot="timeline-marker" aria-hidden="true" class="grid size-7 place-items-center"><div data-testid="ID" data-slot="record-avatar" class="text-primary-foreground flex shrink-0 items-center justify-center overflow-hidden font-bold rounded-full size-7 text-[10.5px]" style="background: linear-gradient(
                          135deg,
                          var(--primary),
                          color-mix(in oklab, var(--primary) 65%, var(--brand-alt))
                      );">HV</div></span>
                  <div class="min-w-0">
                    <div class="flex min-h-7 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-1 text-[13.5px] leading-5"><span data-slot="timeline-actor" class="font-semibold">Hannah Voss</span> <span data-slot="timeline-action" class="[&amp;_a]:rounded-[3px] [&amp;_a]:font-medium [&amp;_a]:text-primary-on-wash [&amp;_a]:underline [&amp;_a]:underline-offset-3">did <a href="#job"></a></span>
                      <!--v-if--> <span data-slot="timeline-time" class="text-xs text-muted-foreground"><time data-state="closed" data-grace-area-trigger="" data-slot="relative-time" datetime="2026-12-08T16:02:00.000Z" tabindex="0" class="rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">22 hr ago</time><!--v-if--><!--v-if--></span>
                    </div>
                    <!--v-if-->
                  </div>
                </div>
              </li>
            </ol>
            <!--v-if--><span role="status" data-slot="timeline-status" class="sr-only"></span>
          </div>"
        `);
    });

    it('is unchanged at compact density', () => {
        expect(markup({ density: 'compact', label: 'Activity' })).toMatchInlineSnapshot(`
          "<div data-slot="timeline" data-density="compact" tabindex="-1">
            <!--v-if-->
            <ol data-slot="timeline-list" aria-label="Activity" class="m-0 grid list-none p-0">
              <li data-slot="timeline-item" class="relative pb-1.5"><span aria-hidden="true" class="absolute start-[7.5px] top-4 -bottom-0.5 w-px bg-border"></span>
                <div data-slot="timeline-entry" data-density="compact" data-tone="neutral" class="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2"><span data-slot="timeline-marker" aria-hidden="true" class="grid h-5 w-4 place-items-center"><span class="size-2 rounded-full bg-muted-foreground"></span></span>
                  <div class="min-w-0">
                    <div class="truncate text-[12.5px] leading-5"><span data-slot="timeline-actor" class="font-semibold">Mara Linden</span> <span data-slot="timeline-action" class="[&amp;_a]:rounded-[3px] [&amp;_a]:font-medium [&amp;_a]:text-primary-on-wash [&amp;_a]:underline [&amp;_a]:underline-offset-3">commented on Job #1042</span>
                      <!--v-if--> <span data-slot="timeline-time" class="text-xs text-muted-foreground"><time data-state="closed" data-grace-area-trigger="" data-slot="relative-time" datetime="2026-12-09T14:12:00.000Z" tabindex="0" class="rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">48 min ago</time><!--v-if--><!--v-if--></span>
                    </div>
                    <!--v-if-->
                  </div>
                </div>
              </li>
              <li data-slot="timeline-item" class="relative pb-1.5"><span aria-hidden="true" class="absolute start-[7.5px] top-4 -bottom-0.5 w-px bg-border"></span>
                <div data-slot="timeline-entry" data-density="compact" data-tone="info" class="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2"><span data-slot="timeline-marker" aria-hidden="true" class="grid h-5 w-4 place-items-center"><span class="size-2 rounded-full bg-primary"></span></span>
                  <div class="min-w-0">
                    <div class="truncate text-[12.5px] leading-5"><span data-slot="timeline-actor" class="font-semibold">Jonas</span> <span data-slot="timeline-action" class="[&amp;_a]:rounded-[3px] [&amp;_a]:font-medium [&amp;_a]:text-primary-on-wash [&amp;_a]:underline [&amp;_a]:underline-offset-3">changed the status</span> <span data-slot="timeline-transition">Waiting for parts<span aria-hidden="true"> → </span><span class="sr-only">to</span>Ready</span> <span data-slot="timeline-time" class="text-xs text-muted-foreground"><time data-state="closed" data-grace-area-trigger="" data-slot="relative-time" datetime="2026-12-09T10:40:00.000Z" tabindex="0" class="rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">4 hr ago</time><!--v-if--><!--v-if--></span></div>
                    <!--v-if-->
                  </div>
                </div>
              </li>
              <li data-slot="timeline-item" class="relative pb-1.5">
                <!--v-if-->
                <div data-slot="timeline-entry" data-density="compact" data-tone="neutral" class="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2"><span data-slot="timeline-marker" aria-hidden="true" class="grid h-5 w-4 place-items-center"><span class="size-2 rounded-full bg-muted-foreground"></span></span>
                  <div class="min-w-0">
                    <div class="truncate text-[12.5px] leading-5"><span data-slot="timeline-actor" class="font-semibold">Hannah Voss</span>
                      <!--v-if-->
                      <!--v-if--> <span data-slot="timeline-time" class="text-xs text-muted-foreground"><time data-state="closed" data-grace-area-trigger="" data-slot="relative-time" datetime="2026-12-08T16:02:00.000Z" tabindex="0" class="rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">22 hr ago</time><!--v-if--><!--v-if--></span>
                    </div>
                    <!--v-if-->
                  </div>
                </div>
              </li>
            </ol>
            <!--v-if--><span role="status" data-slot="timeline-status" class="sr-only"></span>
          </div>"
        `);
    });

    it('is unchanged at compact density with the slots', () => {
        expect(markup({ density: 'compact', label: 'Activity' }, slots)).toMatchInlineSnapshot(`
          "<div data-slot="timeline" data-density="compact" tabindex="-1">
            <!--v-if-->
            <ol data-slot="timeline-list" aria-label="Activity" class="m-0 grid list-none p-0">
              <li data-slot="timeline-item" class="relative pb-1.5"><span aria-hidden="true" class="absolute start-[7.5px] top-4 -bottom-0.5 w-px bg-border"></span>
                <div data-slot="timeline-entry" data-density="compact" data-tone="neutral" class="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2"><span data-slot="timeline-marker" aria-hidden="true" class="grid h-5 w-4 place-items-center"><span class="size-2 rounded-full bg-muted-foreground"></span></span>
                  <div class="min-w-0">
                    <div class="truncate text-[12.5px] leading-5"><span data-slot="timeline-actor" class="font-semibold">Mara Linden</span> <span data-slot="timeline-action" class="[&amp;_a]:rounded-[3px] [&amp;_a]:font-medium [&amp;_a]:text-primary-on-wash [&amp;_a]:underline [&amp;_a]:underline-offset-3">did <a href="#job">commented on Job #1042</a></span>
                      <!--v-if--> <span data-slot="timeline-time" class="text-xs text-muted-foreground"><time data-state="closed" data-grace-area-trigger="" data-slot="relative-time" datetime="2026-12-09T14:12:00.000Z" tabindex="0" class="rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">48 min ago</time><!--v-if--><!--v-if--></span>
                    </div>
                    <!--v-if-->
                  </div>
                </div>
              </li>
              <li data-slot="timeline-item" class="relative pb-1.5"><span aria-hidden="true" class="absolute start-[7.5px] top-4 -bottom-0.5 w-px bg-border"></span>
                <div data-slot="timeline-entry" data-density="compact" data-tone="info" class="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2"><span data-slot="timeline-marker" aria-hidden="true" class="grid h-5 w-4 place-items-center"><span class="size-2 rounded-full bg-primary"></span></span>
                  <div class="min-w-0">
                    <div class="truncate text-[12.5px] leading-5"><span data-slot="timeline-actor" class="font-semibold">Jonas</span> <span data-slot="timeline-action" class="[&amp;_a]:rounded-[3px] [&amp;_a]:font-medium [&amp;_a]:text-primary-on-wash [&amp;_a]:underline [&amp;_a]:underline-offset-3">did <a href="#job">changed the status</a></span> <span data-slot="timeline-transition">Waiting for parts<span aria-hidden="true"> → </span><span class="sr-only">to</span>Ready</span> <span data-slot="timeline-time" class="text-xs text-muted-foreground"><time data-state="closed" data-grace-area-trigger="" data-slot="relative-time" datetime="2026-12-09T10:40:00.000Z" tabindex="0" class="rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">4 hr ago</time><!--v-if--><!--v-if--></span></div>
                    <!--v-if-->
                  </div>
                </div>
              </li>
              <li data-slot="timeline-item" class="relative pb-1.5">
                <!--v-if-->
                <div data-slot="timeline-entry" data-density="compact" data-tone="neutral" class="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2"><span data-slot="timeline-marker" aria-hidden="true" class="grid h-5 w-4 place-items-center"><span class="size-2 rounded-full bg-muted-foreground"></span></span>
                  <div class="min-w-0">
                    <div class="truncate text-[12.5px] leading-5"><span data-slot="timeline-actor" class="font-semibold">Hannah Voss</span> <span data-slot="timeline-action" class="[&amp;_a]:rounded-[3px] [&amp;_a]:font-medium [&amp;_a]:text-primary-on-wash [&amp;_a]:underline [&amp;_a]:underline-offset-3">did <a href="#job"></a></span>
                      <!--v-if--> <span data-slot="timeline-time" class="text-xs text-muted-foreground"><time data-state="closed" data-grace-area-trigger="" data-slot="relative-time" datetime="2026-12-08T16:02:00.000Z" tabindex="0" class="rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">22 hr ago</time><!--v-if--><!--v-if--></span>
                    </div>
                    <!--v-if-->
                  </div>
                </div>
              </li>
            </ol>
            <!--v-if--><span role="status" data-slot="timeline-status" class="sr-only"></span>
          </div>"
        `);
    });
});
