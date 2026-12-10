<script setup lang="ts">
import { FormField, TagInput, type SearchSelectOption } from '@noix-dev/brix-vue';
import { nextTick, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { pointerHighlight } from '../lib/pointerHighlight';

/** The workshop's rule for a tag: lowercase letters, digits and dashes. */
function validate(tag: string): string | undefined {
    return /^[a-z0-9-]+$/.test(tag) ? undefined : 'Tags take lowercase letters, digits and dashes.';
}
const booked = (tag: string) => tag === 'booked-online';
const bookedReason = () => 'set by the booking form';

const jobTags = ref<string[]>(['booked-online', 'warranty', 'e-bike']);
const jobRefusal = ref<string | null>(null);

const known: SearchSelectOption[] = [
    { value: 'wheel-true', label: 'wheel-true', hint: 'Wheels' },
    { value: 'wheel-build', label: 'wheel-build', hint: 'Wheels' },
    { value: 'tubeless', label: 'tubeless', hint: 'Tyres' },
    { value: 'brake-bleed', label: 'brake-bleed', hint: 'Brakes' },
    { value: 'rush', label: 'rush' },
];
const suggested = ref<string[]>(['warranty']);
const tabbed = ref<string[]>(['e-bike']);
/** The field whose Tab commits, so the page's test can find it. */
const TAB_FIELD = 'tag-input-tab';

const pasted = ref<string[]>(['warranty']);
const pasteRefusal = ref<string | null>(null);
const full = ref<string[]>(['warranty', 'tubeless', 'rush']);
const shut = ref<string[]>(['warranty', 'e-bike']);
const readOnly = ref<string[]>(['booked-online', 'warranty']);

const formTags = ref<string[]>([]);
const formRefusal = ref<string | null>(null);

/**
 * The page's one open state: the suggestion panel of the second field, opened by typing and
 * with the pointer on its first row, so the resting row, the hint, the highlighted row and the
 * foot line are on the page together. The pointer rather than the keyboard, for the reason
 * `pointerHighlight` gives.
 */
const FIELD = 'tag-input-suggestions';

function input(): HTMLInputElement {
    const el = document.getElementById(FIELD) as HTMLInputElement | null;
    if (!el) throw new Error(`no tag input with id "${FIELD}" on the page`);
    return el;
}

const openStates: OpenState[] = [
    {
        name: 'the suggestions open, a row highlighted',
        open: async () => {
            input().value = 'w';
            input().dispatchEvent(new Event('input', { bubbles: true }));
            await nextTick();
            const row = document.querySelector<HTMLElement>('[data-slot="tag-input-suggestion"]');
            if (!row) throw new Error('the suggestions of the tag field did not open');
            await pointerHighlight(row, 'data-active', 'the first suggestion');
        },
        close: async () => {
            input().dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            input().value = '';
            input().dispatchEvent(new Event('input', { bubbles: true }));
            await nextTick();
            if (document.querySelector('[data-slot="tag-input-panel"]')) {
                throw new Error('the suggestions of the tag field did not close');
            }
        },
    },
];
</script>

<template>
    <FamilyPage
        family="tag-input"
        crumb="Controls · Tag input"
        title="Tag input"
        :open-states="openStates"
        lead="A field whose value is a list of free-text tags. Enter or a comma commits the trimmed
              text, a paste of several values is split on commas and newlines, and Backspace in an
              empty input removes the last tag that is not locked. A refused tag keeps its text and
              the field reports the message; a duplicate is a hint, not an error."
    >
        <template #variants>
            <DemoBlock
                title="Job tags"
                note="The first tag is locked: the chip's lock and no remove button, its reason read
                      after it, and Backspace skips it. Type `Rear Brake!` for the refusal, which the
                      page hands to the field's error line, or `warranty` for the duplicate: the
                      chip is marked for a moment and the line under the box says so."
            >
                <div class="max-w-md">
                    <FormField
                        v-slot="{ attrs }"
                        label="Job tags"
                        hint="Press Enter or a comma to add a tag."
                        :error="jobRefusal ?? undefined"
                    >
                        <TagInput
                            v-bind="attrs"
                            v-model="jobTags"
                            :validate="validate"
                            :is-locked="booked"
                            :locked-reason="bookedReason"
                            @refusal-change="jobRefusal = $event"
                        />
                    </FormField>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Suggestions"
                note="Typing opens the select's panel with nothing highlighted, so Enter adds the text
                      as typed; the down arrow picks a suggestion on purpose. A tag already there is
                      not offered."
            >
                <div class="max-w-md">
                    <FormField :id="FIELD" v-slot="{ attrs }" label="Job tags">
                        <TagInput v-bind="attrs" v-model="suggested" :suggestions="known" />
                    </FormField>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Tab adds a tag"
                note="With `commit-on-tab`, Tab adds the text as typed, or the suggestion the arrows picked, and keeps the caret
                      here for the next tag. A Tab that adds nothing, on empty text, a refusal or a
                      duplicate, moves on as usual, so the keyboard is never held."
            >
                <div class="max-w-md">
                    <FormField :id="TAB_FIELD" v-slot="{ attrs }" label="Parts on the bench">
                        <TagInput
                            v-bind="attrs"
                            v-model="tabbed"
                            :suggestions="known"
                            :validate="validate"
                            commit-on-tab
                        />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Paste and the limit"
                note="Paste `tubeless, wheel-true` and a line `Rush!` into the first: the two valid
                      parts become chips and the refused one stays. At `max` the second is read only
                      and its placeholder counts the tags; the chips stay removable."
            >
                <div class="grid max-w-md gap-4">
                    <FormField
                        v-slot="{ attrs }"
                        label="Job tags"
                        :error="pasteRefusal ?? undefined"
                    >
                        <TagInput
                            v-bind="attrs"
                            v-model="pasted"
                            :validate="validate"
                            @refusal-change="pasteRefusal = $event"
                        />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Job tags, three at most">
                        <TagInput v-bind="attrs" v-model="full" :max="3" />
                    </FormField>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Disabled and read only"
                note="Disabled fades the whole field and no tag can be removed. Read only keeps the
                      chips at full strength without remove buttons on a dashed edge."
            >
                <div class="grid max-w-md gap-4 sm:grid-cols-2">
                    <FormField v-slot="{ attrs }" label="Job tags" disabled>
                        <TagInput v-bind="attrs" v-model="shut" />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Job tags">
                        <TagInput
                            v-bind="attrs"
                            v-model="readOnly"
                            readonly
                            :is-locked="booked"
                            :locked-reason="bookedReason"
                        />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Required, with the refusal as the error"
                note="The field reports a refusal and the page hands it to the form field's error, so
                      the box takes the destructive edge and the input is described by the message.
                      The next keystroke clears it."
            >
                <div class="max-w-md">
                    <FormField
                        v-slot="{ attrs }"
                        label="Tags for the invoice"
                        required
                        :error="formRefusal ?? undefined"
                    >
                        <TagInput
                            v-bind="attrs"
                            v-model="formTags"
                            :validate="validate"
                            @refusal-change="formRefusal = $event"
                        />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;FormField v-slot="{ attrs }" label="Job tags" :error="refusal ?? undefined"&gt;
    &lt;TagInput
        v-bind="attrs"
        v-model="tags"
        :validate="validate"
        @refusal-change="refusal = $event"
    /&gt;
&lt;/FormField&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
