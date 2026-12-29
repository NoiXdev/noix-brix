import { toast } from '@noix-dev/brix-core';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, type Component } from 'vue';
import { Breadcrumbs, NavItem, PageHeader, StatTile, Tabs, TimerChip, ToastHost } from '../index';

// The markup every link family drew with NO link door provided, recorded before the door existed:
// the door must leave it exactly as it was, with a registered `RouterLink` and without one.

/** Stands in for the application's registered `RouterLink`, drawn as vue-router draws it. */
const RouterLink = defineComponent({
    name: 'RouterLink',
    props: { to: { type: [String, Object], required: true } },
    setup(props, { slots }) {
        return () =>
            h(
                'a',
                {
                    href: typeof props.to === 'string' ? `#router${props.to}` : '#router-object',
                    'data-router': '',
                },
                slots.default?.(),
            );
    },
});

const TeleportInPlace = defineComponent({
    setup(_props, { slots }) {
        return () => h('div', slots.default?.());
    },
});

const mounted: VueWrapper[] = [];
afterEach(() => {
    while (mounted.length > 0) mounted.pop()!.unmount();
    toast.clear();
});

function draw(
    component: Component,
    routed: boolean,
    props: Record<string, unknown>,
    slots: Record<string, () => unknown> = {},
): VueWrapper {
    const wrapper = mount(component as never, {
        attachTo: document.body,
        props: props as never,
        slots: slots as never,
        global: {
            components: routed ? { RouterLink } : {},
            stubs: { teleport: TeleportInPlace },
        },
    });
    mounted.push(wrapper);
    return wrapper;
}

/** The link elements a family drew, as markup. */
function links(wrapper: VueWrapper): string[] {
    return [...wrapper.element.querySelectorAll('a')].map((a) => a.outerHTML);
}

// Each case draws its family twice, routed and not, and records both in one snapshot.
async function both(drawOne: (routed: boolean) => Promise<string | string[] | undefined>) {
    const routed = await drawOne(true);
    const plain = await drawOne(false);
    return { routed, plain };
}

describe('the link markup with no door', () => {
    it('NavItem', async () => {
        expect(
            await both(
                async (routed) =>
                    draw(NavItem, routed, { to: '/jobs' }, { default: () => 'Jobs' }).element
                        .outerHTML,
            ),
        ).toMatchInlineSnapshot(`
          {
            "plain": "<a href="/jobs" data-slot="nav-item" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer"><!--v-if--><span class="min-w-0 flex-1 truncate text-start">Jobs</span></a>",
            "routed": "<a href="#router/jobs" data-router="" data-slot="nav-item" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer"><!--v-if--><span class="min-w-0 flex-1 truncate text-start">Jobs</span></a>",
          }
        `);
    });

    it('Breadcrumbs', async () => {
        expect(
            await both(async (routed) =>
                links(
                    draw(Breadcrumbs, routed, {
                        items: [
                            { label: 'Workshop', to: '/' },
                            { label: 'Jobs', to: '/jobs' },
                            { label: 'Brake service' },
                        ],
                    }),
                ),
            ),
        ).toMatchInlineSnapshot(`
          {
            "plain": [
              "<a data-state="closed" data-grace-area-trigger="" href="/" data-slot="breadcrumbs-link" class="max-w-[16ch] truncate rounded-[5px] px-[5px] py-0.5 text-muted-foreground no-underline underline-offset-[3px] hover:text-foreground hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background" aria-labelledby="v-0">Workshop</a>",
              "<a data-state="closed" data-grace-area-trigger="" href="/jobs" data-slot="breadcrumbs-link" class="max-w-[16ch] truncate rounded-[5px] px-[5px] py-0.5 text-muted-foreground no-underline underline-offset-[3px] hover:text-foreground hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background" aria-labelledby="v-3">Jobs</a>",
            ],
            "routed": [
              "<a href="#router/" data-router="" data-state="closed" data-grace-area-trigger="" data-slot="breadcrumbs-link" class="max-w-[16ch] truncate rounded-[5px] px-[5px] py-0.5 text-muted-foreground no-underline underline-offset-[3px] hover:text-foreground hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background" aria-labelledby="v-0">Workshop</a>",
              "<a href="#router/jobs" data-router="" data-state="closed" data-grace-area-trigger="" data-slot="breadcrumbs-link" class="max-w-[16ch] truncate rounded-[5px] px-[5px] py-0.5 text-muted-foreground no-underline underline-offset-[3px] hover:text-foreground hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background" aria-labelledby="v-3">Jobs</a>",
            ],
          }
        `);
    });

    it('StatTile', async () => {
        expect(
            await both(
                async (routed) =>
                    draw(StatTile, routed, { label: 'Open jobs', value: 23, to: '/jobs' }).element
                        .outerHTML,
            ),
        ).toMatchInlineSnapshot(`
          {
            "plain": "<a aria-label="Open jobs, 23" href="/jobs" data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10 hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span class="m-0 grid gap-1"><span class="grid gap-1"><span data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Open jobs</span><!--v-if--></span><span data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">23<!--v-if--></span></span></span><!--v-if--><!--v-if--></a>",
            "routed": "<a href="#router/jobs" data-router="" aria-label="Open jobs, 23" data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10 hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span class="m-0 grid gap-1"><span class="grid gap-1"><span data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Open jobs</span><!--v-if--></span><span data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">23<!--v-if--></span></span></span><!--v-if--><!--v-if--></a>",
          }
        `);
    });

    // Its label has since taken a tooltip, whose trigger attributes it carries, and `dir="auto"`.
    it('TimerChip', async () => {
        expect(
            await both(async (routed) =>
                links(
                    draw(TimerChip, routed, {
                        state: 'paused',
                        elapsed: 60_000,
                        label: 'Job #1042',
                        to: '/jobs/1042',
                    }),
                ),
            ),
        ).toMatchInlineSnapshot(`
          {
            "plain": [
              "<a data-state="closed" data-grace-area-trigger="" href="/jobs/1042" data-slot="timer-chip-label" dir="auto" class="max-w-[16ch] truncate rounded-[3px] text-inherit underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">Job #1042</a>",
            ],
            "routed": [
              "<a href="#router/jobs/1042" data-router="" data-state="closed" data-grace-area-trigger="" data-slot="timer-chip-label" dir="auto" class="max-w-[16ch] truncate rounded-[3px] text-inherit underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">Job #1042</a>",
            ],
          }
        `);
    });

    it('PageHeader', async () => {
        expect(
            await both(async (routed) =>
                links(
                    draw(PageHeader, routed, {
                        title: 'Brake service',
                        backTo: '/jobs',
                        backLabel: 'Jobs',
                    }),
                ),
            ),
        ).toMatchInlineSnapshot(`
          {
            "plain": [
              "<a href="/jobs" data-slot="page-header-back" class="text-muted-foreground hover:text-foreground mb-1.5 inline-flex items-center gap-1 rounded text-[12.5px] no-underline hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" class="size-3.5"><path d="m15 18-6-6 6-6"></path></svg>Jobs</a>",
            ],
            "routed": [
              "<a href="#router/jobs" data-router="" data-slot="page-header-back" class="text-muted-foreground hover:text-foreground mb-1.5 inline-flex items-center gap-1 rounded text-[12.5px] no-underline hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" class="size-3.5"><path d="m15 18-6-6 6-6"></path></svg>Jobs</a>",
            ],
          }
        `);
    });

    it('Tabs as links', async () => {
        expect(
            await both(async (routed) =>
                links(
                    draw(Tabs, routed, {
                        kind: 'links',
                        listLabel: 'Repair job',
                        modelValue: 'parts',
                        items: [
                            { value: 'overview', label: 'Overview', to: '/jobs/1042' },
                            { value: 'parts', label: 'Parts', to: '/jobs/1042/parts' },
                        ],
                    }),
                ),
            ),
        ).toMatchInlineSnapshot(`
          {
            "plain": [
              "<a href="/jobs/1042" data-state="inactive" data-slot="tabs-trigger" data-testid="tab-overview" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50"><!--v-if--><span>Overview</span><!--v-if--><!--v-if--></a>",
              "<a href="/jobs/1042/parts" data-state="active" aria-current="page" data-slot="tabs-trigger" data-testid="tab-parts" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50"><!--v-if--><span>Parts</span><!--v-if--><!--v-if--></a>",
            ],
            "routed": [
              "<a href="#router/jobs/1042" data-router="" data-state="inactive" data-slot="tabs-trigger" data-testid="tab-overview" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50"><!--v-if--><span>Overview</span><!--v-if--><!--v-if--></a>",
              "<a href="#router/jobs/1042/parts" data-router="" data-state="active" aria-current="page" data-slot="tabs-trigger" data-testid="tab-parts" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50"><!--v-if--><span>Parts</span><!--v-if--><!--v-if--></a>",
            ],
          }
        `);
    });

    // The one deliberate change: with no router the toast drew a dead `<routerlink>` element (the
    // name a missing component resolves to) and warned; it draws a plain anchor now, as the other
    // families always did.
    it('ToastHost', async () => {
        expect(
            await both(async (routed) => {
                const wrapper = draw(ToastHost, routed, {});
                toast.success('Job saved', { to: '/jobs/7', label: 'To the job' });
                await nextTick();
                const html = wrapper.element.querySelector('[data-testid="toast-link"]')?.outerHTML;
                toast.clear();
                return html;
            }),
        ).toMatchInlineSnapshot(`
          {
            "plain": "<a href="/jobs/7" data-testid="toast-link" class="text-primary focus-visible:ring-ring focus-visible:ring-offset-background mt-1 block rounded-sm text-xs font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2">To the job</a>",
            "routed": "<a href="#router/jobs/7" data-router="" data-testid="toast-link" class="text-primary focus-visible:ring-ring focus-visible:ring-offset-background mt-1 block rounded-sm text-xs font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2">To the job</a>",
          }
        `);
    });
});
