<script setup lang="ts">
import { Button, FormField, Input, Rating } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const none = ref<number | null>(null);
const some = ref<number | null>(7);
const five = ref<number | null>(3);
const focus = ref<number | null>(4);
const custom = ref<number | null>(2);

const service = ref<number | null>(null);
const wait = ref<number | null>(8);
const comment = ref('');
</script>

<template>
    <FamilyPage
        family="rating"
        crumb="Controls · Rating"
        title="Rating"
        lead="A score from one star to the last, given with the pointer or the keyboard. It is a
              single tab stop; the stars inside it are for the pointer. Read-only it is a picture of
              the score, not a control."
    >
        <template #variants>
            <DemoBlock
                title="Ten stars, five, and none given yet"
                note="A given star is `--brand-alt` and a star not yet given is `--muted-foreground`.
                      They also differ in shape, filled against outline, so the score survives
                      without colour. The accent is orange in Kingfisher and violet in Noix; switch
                      themes to see both."
            >
                <div class="grid gap-3">
                    <div class="flex items-center gap-4">
                        <Rating v-model="some" label="Bench rating, ten stars" />
                        <span class="text-muted-foreground text-xs">{{ some }} of 10</span>
                    </div>
                    <div class="flex items-center gap-4">
                        <Rating v-model="five" :stars="5" label="Bench rating, five stars" />
                        <span class="text-muted-foreground text-xs">{{ five }} of 5</span>
                    </div>
                    <div class="flex items-center gap-4">
                        <Rating v-model="none" :stars="5" label="Bench rating, not yet given" />
                        <span class="text-muted-foreground text-xs">
                            {{ none ?? 'not given' }}
                        </span>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Focus, read-only, and a glyph of your own"
                note="Tab to the first rating: the whole row takes a `--ring` outline, 2px off the
                      stars on a gap of `--background`. Left and Down take a star away, Right and Up
                      add one, End goes to the last, and Left at one star, Home, Backspace and Delete
                      take it back to none, which the slider reports as `Not rated`. With the
                      pointer, clicking the chosen star again does the same. The read-only rows have no tab stop. The last row passes its own glyph
                      through the `icon` slot, which is told which star it is drawing and whether it is
                      given."
            >
                <div class="grid gap-3">
                    <div class="flex items-center gap-4">
                        <Rating v-model="focus" :stars="5" label="Focus me with the Tab key" />
                        <span class="text-muted-foreground text-xs">Focus me with the Tab key</span>
                    </div>
                    <div class="flex items-center gap-4">
                        <Rating :model-value="8" readonly label="Read-only, eight of ten" />
                        <span class="text-muted-foreground text-xs">read-only, 8 of 10</span>
                    </div>
                    <div class="flex items-center gap-4">
                        <Rating :model-value="null" :stars="5" readonly label="Read-only, none" />
                        <span class="text-muted-foreground text-xs">read-only, not given</span>
                    </div>
                    <div class="flex items-center gap-4">
                        <Rating v-model="custom" :stars="5" label="Custom glyph">
                            <template #icon="{ filled }">
                                <span class="size-4 text-center text-sm leading-4">
                                    {{ filled ? '●' : '○' }}
                                </span>
                            </template>
                        </Rating>
                        <span class="text-muted-foreground text-xs">own glyph through `icon`</span>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Ratings among fields"
                note="A rating is a slider, not an input, so a `<label for>` cannot name it and a form
                      field is the wrong wrapper. The visible label is a text element and the rating
                      points at it with `aria-labelledby`, so the name a screen reader reads is the
                      one on the screen. Try clearing them."
            >
                <div class="grid max-w-xl gap-3">
                    <div class="grid gap-1.5">
                        <span id="rating-service" class="text-sm leading-none font-medium">
                            Service quality
                        </span>
                        <Rating v-model="service" :stars="5" aria-labelledby="rating-service" />
                    </div>
                    <div class="grid gap-1.5">
                        <span id="rating-wait" class="text-sm leading-none font-medium">
                            Waiting time
                        </span>
                        <Rating v-model="wait" aria-labelledby="rating-wait" />
                    </div>
                    <FormField v-slot="{ id }" label="Comment on the repair">
                        <Input :id="id" v-model="comment" placeholder="Brakes feel great" />
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Button>Save</Button>
                        <Button variant="outline">Cancel</Button>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;Rating v-model="service" :stars="5" label="Service quality" /&gt;
&lt;Rating :model-value="8" readonly label="Waiting time" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
