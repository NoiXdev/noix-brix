import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import PinField from './PinField.vue';

/*
 * The markup `PinField` drew before the confirmation row, generated from that code and held byte
 * for byte: a field without `confirm` (or one that is not interactive) draws exactly this. Ids
 * are renamed in order of appearance and comments are dropped.
 */

const mounted: ReturnType<typeof mount>[] = [];
afterEach(() => {
    while (mounted.length > 0) mounted.pop()?.unmount();
    document.body.innerHTML = '';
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

function drawn(props: Record<string, unknown>): string {
    const wrapper = mount(PinField, { props, attachTo: document.body });
    mounted.push(wrapper);
    return normalised(wrapper.element.outerHTML);
}

describe('PinField without confirm', () => {
    it('draws the default field as it did', () => {
        expect(drawn({ length: 4, modelValue: '48' })).toMatchInlineSnapshot(
            `"<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"><div role="group" aria-label="Security code" class="flex gap-2"><input data-slot="input" type="password" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 1 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" value="4"><input data-slot="input" type="password" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 2 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" value="8"><input data-slot="input" type="password" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="0" aria-label="Digit 3 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" value=""><input data-slot="input" type="password" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 4 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" value=""></div></div>"`,
        );
    });

    it('draws a labelled field as it did', () => {
        expect(drawn({ length: 4, label: 'Bike locker code' })).toMatchInlineSnapshot(
            `"<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"><label data-slot="label" id="ID0" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Bike locker code</label><div role="group" aria-labelledby="ID0" class="flex gap-2"><input data-slot="input" type="password" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="0" aria-label="Digit 1 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" value=""><input data-slot="input" type="password" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 2 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" value=""><input data-slot="input" type="password" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 3 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" value=""><input data-slot="input" type="password" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 4 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" value=""></div></div>"`,
        );
    });

    it('draws the single input as it did', () => {
        expect(
            drawn({ length: 4, variant: 'single', label: 'Bike locker code', modelValue: '4' }),
        ).toMatchInlineSnapshot(
            `"<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"><label data-slot="label" for="ID1" id="ID0" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Bike locker code</label><div class="relative flex w-fit gap-2"><input id="ID1" type="password" inputmode="numeric" maxlength="4" autocomplete="off" spellcheck="false" class="peer absolute inset-0 size-full cursor-text text-base opacity-0 caret-transparent outline-none disabled:cursor-not-allowed" value="4"><span data-pin-box="" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center">•</span><span data-pin-box="" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center peer-focus-visible:border-ring peer-focus-visible:ring-ring peer-focus-visible:ring-offset-background peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2"></span><span data-pin-box="" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center"></span><span data-pin-box="" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center"></span></div></div>"`,
        );
    });

    it('draws the readout as it did, with confirm or without', () => {
        const before = drawn({ length: 4, interactive: false, modelValue: '48' });
        expect(before).toMatchInlineSnapshot(
            `"<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"><div role="group" aria-label="Security code" class="flex gap-2"><span data-pin-box="" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-input bg-muted text-foreground grid place-items-center">•</span><span data-pin-box="" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-input bg-muted text-foreground grid place-items-center">•</span><span data-pin-box="" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-input bg-muted text-foreground grid place-items-center"></span><span data-pin-box="" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-input bg-muted text-foreground grid place-items-center"></span><span data-pin-readout="" class="sr-only">Digits entered: 2 of 4</span></div></div>"`,
        );
        expect(drawn({ length: 4, interactive: false, modelValue: '48', confirm: true })).toBe(
            before,
        );
    });
});
