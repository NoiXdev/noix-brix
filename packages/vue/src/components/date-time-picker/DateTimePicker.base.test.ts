import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DateTimePicker from './DateTimePicker.vue';

/*
 * The markup `DateTimePicker` drew before the zone could be shown in the field, generated from
 * that code and held byte for byte: a picker whose zone is the reader's, or that has none, draws
 * exactly this. Ids are renamed in order of appearance and comments are dropped.
 *
 * A zone that is not the reader's is left out on purpose: showing it is the new default, and the
 * zone prop itself was never released before it.
 */

process.env.TZ = 'Europe/Berlin';

const mounted: ReturnType<typeof mount>[] = [];
beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 10, 3, 12));
    document.documentElement.lang = 'en';
});
afterEach(() => {
    while (mounted.length > 0) mounted.pop()?.unmount();
    document.body.innerHTML = '';
    vi.useRealTimers();
    document.documentElement.lang = '';
});

function normalised(html: string): string {
    let out = html.replace(/<!--[^]*?-->/g, '');
    const ids = [...out.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
    [...new Set(ids)]
        .sort((a, b) => b.length - a.length)
        .forEach((id) => {
            out = out.replaceAll(id, `ID${ids.indexOf(id)}`);
        });
    return out;
}

function drawn(props: Record<string, unknown>, attrs: Record<string, unknown> = {}): string {
    const wrapper = mount(DateTimePicker, {
        props: { modelValue: null, ...props },
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return normalised(wrapper.element.outerHTML);
}

describe('DateTimePicker without a foreign zone', () => {
    it('draws the empty field as it did', () => {
        expect(drawn({})).toMatchInlineSnapshot(
            `"<div data-slot="date-time-picker" class="w-full"><div class="border-muted-foreground dark:bg-input/30 flex h-8 w-full min-w-0 items-center rounded-lg border bg-transparent pr-0.5 transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3"><input type="text" inputmode="text" autocomplete="off" placeholder="DD.MM.YYYY HH:MM" class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent px-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm" value=""><button type="button" tabindex="-1" data-testid="date-field-clear" aria-label="Clear" class="text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none invisible"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3.5"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button><button id="ID0" type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed" data-testid="date-field-open" aria-label="Open calendar" class="text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"></path></svg></button></div></div>"`,
        );
    });

    it('draws a value as it did', () => {
        expect(drawn({ modelValue: '2026-11-05T13:30:00.000Z' })).toMatchInlineSnapshot(
            `"<div data-slot="date-time-picker" class="w-full"><div class="border-muted-foreground dark:bg-input/30 flex h-8 w-full min-w-0 items-center rounded-lg border bg-transparent pr-0.5 transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3"><input type="text" inputmode="text" autocomplete="off" placeholder="DD.MM.YYYY HH:MM" class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent px-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm" value="05.11.2026 14:30"><button type="button" tabindex="-1" data-testid="date-field-clear" aria-label="Clear" class="text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3.5"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button><button id="ID0" type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed" data-testid="date-field-open" aria-label="Open calendar" class="text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"></path></svg></button></div></div>"`,
        );
    });

    it("draws a value in the reader's own zone as it did", () => {
        expect(
            drawn({ modelValue: '2026-11-05T13:30:00.000Z', timeZone: 'Europe/Berlin' }),
        ).toMatchInlineSnapshot(
            `"<div data-slot="date-time-picker" class="w-full"><div class="border-muted-foreground dark:bg-input/30 flex h-8 w-full min-w-0 items-center rounded-lg border bg-transparent pr-0.5 transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3"><input type="text" inputmode="text" autocomplete="off" placeholder="DD.MM.YYYY HH:MM" class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent px-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm" value="05.11.2026 14:30"><button type="button" tabindex="-1" data-testid="date-field-clear" aria-label="Clear" class="text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3.5"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button><button id="ID0" type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed" data-testid="date-field-open" aria-label="Open calendar" class="text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"></path></svg></button></div></div>"`,
        );
    });

    it('draws a wall time as it did', () => {
        expect(drawn({ modelValue: '2026-11-05T14:30', model: 'wall' })).toMatchInlineSnapshot(
            `"<div data-slot="date-time-picker" class="w-full"><div class="border-muted-foreground dark:bg-input/30 flex h-8 w-full min-w-0 items-center rounded-lg border bg-transparent pr-0.5 transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3"><input type="text" inputmode="text" autocomplete="off" placeholder="DD.MM.YYYY HH:MM" class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent px-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm" value="05.11.2026 14:30"><button type="button" tabindex="-1" data-testid="date-field-clear" aria-label="Clear" class="text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3.5"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button><button id="ID0" type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed" data-testid="date-field-open" aria-label="Open calendar" class="text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"></path></svg></button></div></div>"`,
        );
    });

    it('draws a disabled, invalid field as it did', () => {
        expect(
            drawn({ modelValue: null }, { disabled: true, 'aria-invalid': 'true', id: 'when' }),
        ).toMatchInlineSnapshot(
            `"<div data-slot="date-time-picker" class="w-full"><div class="border-muted-foreground flex h-8 w-full min-w-0 items-center rounded-lg border pr-0.5 transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3 bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50"><input id="ID0" aria-invalid="true" type="text" inputmode="text" autocomplete="off" placeholder="DD.MM.YYYY HH:MM" disabled="" class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent px-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm" value=""><button type="button" tabindex="-1" data-testid="date-field-clear" aria-label="Clear" disabled="" class="text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none invisible"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3.5"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button><button id="ID1" type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed" data-testid="date-field-open" aria-label="Open calendar" disabled="" class="text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"></path></svg></button></div></div>"`,
        );
    });
});
