import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PinField, type PinFieldProps } from './PinField';

/*
 * The markup `PinField` drew before the confirmation row, generated from that code and held byte
 * for byte: a field without `confirm` (or one that is not interactive) draws exactly this. Ids
 * are renamed in order of appearance.
 */

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

function normalised(html: string): string {
    let out = html;
    const ids = [...out.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
    [...new Set(ids)]
        .sort((a, b) => b.length - a.length)
        .forEach((id) => {
            out = out.replaceAll(id, `ID${ids.indexOf(id)}`);
        });
    return out;
}

function drawn(props: PinFieldProps & Record<string, unknown>): string {
    const { container } = render(<PinField {...props} />);
    const html = container.innerHTML;
    cleanup();
    return normalised(html);
}

describe('PinField without confirm', () => {
    it('draws the default field as it did', () => {
        expect(drawn({ length: 4, defaultValue: '48' })).toMatchInlineSnapshot(
            `"<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"><div role="group" aria-label="Security code" class="flex gap-2"><input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 1 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value="4"><input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 2 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value="8"><input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="0" aria-label="Digit 3 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value=""><input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 4 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value=""></div></div>"`,
        );
    });

    it('draws a labelled field as it did', () => {
        expect(drawn({ length: 4, label: 'Bike locker code' })).toMatchInlineSnapshot(
            `"<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"><label id="ID0" data-slot="label" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Bike locker code</label><div role="group" aria-labelledby="ID0" class="flex gap-2"><input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="0" aria-label="Digit 1 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value=""><input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 2 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value=""><input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 3 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value=""><input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 4 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value=""></div></div>"`,
        );
    });

    it('draws the single input as it did', () => {
        expect(
            drawn({ length: 4, variant: 'single', label: 'Bike locker code', defaultValue: '4' }),
        ).toMatchInlineSnapshot(
            `"<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"><label id="ID0" for="ID1" data-slot="label" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Bike locker code</label><div class="relative flex w-fit gap-2"><input id="ID1" inputmode="numeric" maxlength="4" autocomplete="off" spellcheck="false" class="peer absolute inset-0 size-full cursor-text text-base opacity-0 caret-transparent outline-none disabled:cursor-not-allowed" type="password" value="4"><span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center">•</span><span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center peer-focus-visible:border-ring peer-focus-visible:ring-ring peer-focus-visible:ring-offset-background peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2"></span><span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center"></span><span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center"></span></div></div>"`,
        );
    });

    it('draws the readout as it did, with confirm or without', () => {
        const before = drawn({ length: 4, interactive: false, defaultValue: '48' });
        expect(before).toMatchInlineSnapshot(
            `"<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"><div role="group" aria-label="Security code" class="flex gap-2"><span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-input bg-muted text-foreground grid place-items-center">•</span><span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-input bg-muted text-foreground grid place-items-center">•</span><span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-input bg-muted text-foreground grid place-items-center"></span><span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-input bg-muted text-foreground grid place-items-center"></span><span data-pin-readout="true" class="sr-only">Digits entered: 2 of 4</span></div></div>"`,
        );
        expect(drawn({ length: 4, interactive: false, defaultValue: '48', confirm: true })).toBe(
            before,
        );
    });
});
