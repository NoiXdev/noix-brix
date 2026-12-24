<script setup lang="ts">
import type { ButtonVariants } from '@noix-dev/brix-vue';
import { Button, ConfirmDialog, FormField, Input } from '@noix-dev/brix-vue';
import { reactive, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

type Variant = NonNullable<ButtonVariants['variant']>;
type Size = NonNullable<ButtonVariants['size']>;

const variants: Variant[] = [
    'default',
    'outline',
    'secondary',
    'ghost',
    'destructive',
    'destructive-solid',
    'warning',
    'link',
    'brand',
];

const textSizes: Size[] = ['xs', 'sm', 'default', 'lg', 'xl'];
const iconSizes: Size[] = ['icon-xs', 'icon-sm', 'icon', 'icon-lg'];

/** A 24×24 stroke glyph, as the `d` of each path — a spanner, for a workshop. */
const SPANNER = [
    'M14.7 6.3a4 4 0 1 0 3 6.9l4.3 4.3-2.8 2.8-4.3-4.3a4 4 0 1 1-6.9-3',
    'M9.5 14.5 3 21',
];
const PLUS = ['M12 5v14', 'M5 12h14'];
const KEBAB = ['M12 5h.01', 'M12 12h.01', 'M12 19h.01'];
const SEND = ['M22 2 11 13', 'M22 2 15 22l-4-9-9-4 20-7z'];
const TRASH = ['M3 6h18', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', 'M8 6V4h8v2'];
const REFRESH = ['M21 12a9 9 0 1 1-3-6.7L21 8', 'M21 3v5h-5'];

/** Which of the busy demo's buttons is running its pretend request, two seconds after a press. */
const busy = reactive({ save: false, send: false, remove: false, refresh: false });
function press(key: keyof typeof busy): void {
    busy[key] = true;
    setTimeout(() => (busy[key] = false), 2000);
}

/** The danger confirmation of the solid variant's demo, and what the last answer was. */
const confirming = ref(false);
const confirmed = ref('');
</script>

<template>
    <FamilyPage
        family="button"
        crumb="Display · Button"
        title="Button"
        lead="Nine variants and nine sizes on the role tokens, so every one of them follows the
              theme and the colour mode. Only the `brand` variant carries a gradient, and it is
              built from the gated primary pair rather than from a palette value."
    >
        <template #variants>
            <DemoBlock
                title="Every variant"
                note="Each variant, plain and with a glyph. `link` has no fill by design;
                      `destructive` and `warning` are tinted washes that turn solid under the
                      pointer, and `destructive-solid` is the full fill for the last step of a
                      confirmation."
            >
                <div class="grid gap-3">
                    <div
                        v-for="variant in variants"
                        :key="variant"
                        class="grid items-center gap-2 sm:grid-cols-[7rem_minmax(0,1fr)]"
                    >
                        <code class="text-muted-foreground text-xs">{{ variant }}</code>
                        <div class="flex flex-wrap items-center gap-2">
                            <Button :variant="variant">Book the bench</Button>
                            <Button :variant="variant">
                                <svg
                                    data-icon="inline-start"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                >
                                    <path v-for="d in SPANNER" :key="d" :d="d" />
                                </svg>
                                With a glyph
                            </Button>
                        </div>
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Sizes"
                note="`xs` through `lg` are the dense-screen sizes; `xl` pairs with the `brand` variant
                      on a full-width entry surface and nowhere else."
            >
                <div class="flex flex-wrap items-end gap-2">
                    <div
                        v-for="size in textSizes"
                        :key="size"
                        class="grid justify-items-center gap-1"
                    >
                        <Button :size="size">Collect</Button>
                        <code class="text-muted-foreground text-[11px]">{{ size }}</code>
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Icon sizes"
                note="A square button with one glyph and no text, so it needs an accessible name of its
                      own. With `tooltip` that name is also shown on hover and on keyboard focus, and
                      the tooltip names the button in place of its `aria-label`."
            >
                <div class="flex flex-wrap items-end gap-2">
                    <div
                        v-for="size in iconSizes"
                        :key="size"
                        class="grid justify-items-center gap-1"
                    >
                        <Button :size="size" variant="outline" aria-label="Add a part">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                aria-hidden="true"
                            >
                                <path v-for="d in PLUS" :key="d" :d="d" />
                            </svg>
                        </Button>
                        <code class="text-muted-foreground text-[11px]">{{ size }}</code>
                    </div>
                    <div class="grid justify-items-center gap-1">
                        <Button size="icon-sm" variant="ghost" aria-label="More actions">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2.5"
                                stroke-linecap="round"
                                aria-hidden="true"
                            >
                                <path v-for="d in KEBAB" :key="d" :d="d" />
                            </svg>
                        </Button>
                        <code class="text-muted-foreground text-[11px]">ghost kebab</code>
                    </div>
                    <div class="grid justify-items-center gap-1">
                        <Button
                            size="icon"
                            variant="outline"
                            aria-label="Add a part to the job"
                            tooltip
                            data-testid="button-tooltip"
                        >
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                aria-hidden="true"
                            >
                                <path v-for="d in PLUS" :key="d" :d="d" />
                            </svg>
                        </Button>
                        <code class="text-muted-foreground text-[11px]">tooltip</code>
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="A destructive confirmation"
                note="`destructive-solid` at rest, with a glyph and at `sm`: `--destructive-foreground`
                      (`--background` where a theme leaves it unbound) on a solid
                      `--destructive`, whose hover mixes 10% of `--foreground` into the fill so the
                      label reads higher under the pointer. On a panel the quiet wash sits beside it
                      for a lesser action; hovered, the wash turns into the solid rest. The confirm
                      dialog with `tone` set to `danger` draws its confirm button with the solid
                      variant."
            >
                <div class="grid gap-3" data-testid="button-solid">
                    <div class="flex flex-wrap items-center gap-2">
                        <Button variant="destructive-solid">
                            <svg
                                data-icon="inline-start"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                aria-hidden="true"
                            >
                                <path v-for="d in TRASH" :key="d" :d="d" />
                            </svg>
                            Delete job
                        </Button>
                        <Button variant="destructive-solid">Delete job</Button>
                        <Button variant="destructive-solid" disabled>Delete job</Button>
                        <Button variant="destructive-solid" size="sm">Delete</Button>
                    </div>
                    <div
                        class="bg-popover text-popover-foreground ring-foreground/10 grid max-w-sm gap-2 rounded-xl p-4 ring-1"
                    >
                        <p class="text-muted-foreground text-sm">Job 1042 has two unpaid parts.</p>
                        <div class="flex flex-wrap items-center gap-2">
                            <Button variant="destructive">Remove parts</Button>
                            <Button variant="destructive-solid">Delete job</Button>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <Button variant="outline" @click="confirming = true">
                            Delete job 1042…
                        </Button>
                        <span class="text-muted-foreground text-sm" aria-live="polite">{{
                            confirmed
                        }}</span>
                    </div>
                    <ConfirmDialog
                        v-model:open="confirming"
                        tone="danger"
                        title="Delete job 1042?"
                        subject="Touring bike · Mara Linden"
                        description="Its parts, notes and time are deleted with it."
                        warning="This cannot be undone."
                        confirm-label="Delete job"
                        cancel-label="Keep the job"
                        @confirm="
                            confirming = false;
                            confirmed = 'Job 1042 was deleted.';
                        "
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="The solid destructive ink"
                note="The ink on a solid `--destructive` has a name of its own,
                      `--destructive-foreground`, an optional role a theme may bind; unbound, it is
                      `--background`, so no shipped theme moves. The solid button and the wash under
                      the pointer draw it, and so does a consumer's own solid choice, beside the
                      sibling fills on their own inks."
            >
                <div class="grid gap-3" data-testid="button-destructive-ink">
                    <div class="flex flex-wrap items-center gap-2">
                        <Button variant="outline">Cancel</Button>
                        <Button variant="destructive-solid">Scrap the frame</Button>
                        <Button variant="destructive">Remove part</Button>
                    </div>
                    <div
                        class="flex flex-wrap items-center gap-1"
                        data-testid="button-solid-choice"
                    >
                        <span
                            class="bg-primary text-primary-foreground rounded-md px-2.5 py-1 text-sm font-medium"
                            >Repair</span
                        >
                        <span
                            class="bg-warning text-warning-foreground rounded-md px-2.5 py-1 text-sm font-medium"
                            >Wait</span
                        >
                        <span
                            class="bg-destructive text-destructive-foreground rounded-md px-2.5 py-1 text-sm font-medium"
                            >Scrap</span
                        >
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Disabled and invalid"
                note="Every variant disabled, and flagged invalid. Hover and focus are yours to try."
            >
                <div class="grid gap-3">
                    <div
                        v-for="variant in variants"
                        :key="variant"
                        class="grid items-center gap-2 sm:grid-cols-[7rem_minmax(0,1fr)]"
                    >
                        <code class="text-muted-foreground text-xs">{{ variant }}</code>
                        <div class="flex flex-wrap items-center gap-2">
                            <Button :variant="variant" disabled>Disabled</Button>
                            <Button :variant="variant" aria-invalid="true">Invalid</Button>
                        </div>
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Busy"
                note="`loading` while a request runs: the spinner takes the leading icon's place (or
                      comes before an unmarked label), on an icon button it replaces the glyph in
                      the same square, presses and keys do nothing, and the button keeps its focus
                      and its full strength. Press one: it is busy for two seconds. The last is
                      disabled and busy, and disabled wins."
            >
                <form class="flex flex-wrap items-center gap-2" @submit.prevent>
                    <Button type="submit" :loading="busy.save" @click="press('save')">
                        Save job
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        :loading="busy.send"
                        @click="press('send')"
                    >
                        <svg
                            data-icon="inline-start"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <path v-for="d in SEND" :key="d" :d="d" />
                        </svg>
                        Send quote
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        :loading="busy.remove"
                        @click="press('remove')"
                    >
                        <svg
                            data-icon="inline-start"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <path v-for="d in TRASH" :key="d" :d="d" />
                        </svg>
                        Delete job
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Refresh the bench"
                        :loading="busy.refresh"
                        @click="press('refresh')"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <path v-for="d in REFRESH" :key="d" :d="d" />
                        </svg>
                    </Button>
                    <Button type="button" loading disabled>Save job</Button>
                </form>
            </DemoBlock>

            <DemoBlock
                title="The entry surface"
                note="`brand` at size `xl`, full width: the one marketing-weight pairing. Its gradient
                      and both of its shadows are mixed from the theme's own primary, so it is a
                      different colour in each theme and keeps its contrast in both modes."
            >
                <div class="grid max-w-sm gap-3">
                    <Button variant="brand" size="xl" class="w-full"
                        >Sign in to the workshop</Button
                    >
                    <Button variant="brand" size="xl" class="w-full" disabled>
                        Waiting for the form
                    </Button>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a field, a checkbox and a pair of buttons"
                note="The button where it really stands: the default action next to its
                      alternative, under the fields it submits."
            >
                <div class="grid max-w-md gap-3">
                    <FormField v-slot="{ id }" label="Bike">
                        <Input :id="id" model-value="Gravel 700c, frame 54" />
                    </FormField>
                    <label class="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked />
                        Tell the customer when it is done
                    </label>
                    <div class="flex items-center gap-2">
                        <Button>Save</Button>
                        <Button variant="outline">Cancel</Button>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock
                title="Rendered as something else"
                note="`as` changes the element without changing the look: a link that reads as a button,
                      and a button that reads as a link."
            >
                <div class="flex flex-wrap items-center gap-2">
                    <Button as="a" href="#/" variant="default">An anchor</Button>
                    <Button as="a" href="#/" variant="outline">An outlined anchor</Button>
                    <Button variant="link">A button that looks like a link</Button>
                </div>
            </DemoBlock>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;Button variant="outline" size="sm"&gt;Cancel&lt;/Button&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
