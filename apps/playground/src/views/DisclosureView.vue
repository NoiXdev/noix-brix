<script setup lang="ts">
import { ref } from 'vue';
import { Badge, Button, Card, Disclosure } from '@noix-dev/brix-vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const controlled = ref(false);
</script>

<template>
    <FamilyPage
        family="disclosure"
        crumb="Structure & overlays · Disclosure"
        title="Disclosure"
        lead="A row that opens a panel below it. The caret leads the row, the same chevron the
              navigation group draws, and turns when the panel opens. A count or a badge sits at
              the row's end. The panel is not in the page while it is shut."
    >
        <template #variants>
            <DemoBlock
                title="On the page, alone"
                note="No card and no rule: the row's hover fill and the caret are all it draws."
            >
                <Disclosure class="max-w-xl" summary="Show the full quote" open>
                    Labour 45 min · Chain 11-speed · Brake pads, front. The price holds until 16
                    December.
                </Disclosure>
            </DemoBlock>
            <DemoBlock
                title="As a heading"
                note="`title-as` wraps the button in the heading, so a screen reader lists the
                      disclosure among the page's headings. The look does not change with the
                      level."
            >
                <Disclosure class="max-w-xl" summary="Warranty terms" title-as="h3">
                    Parts carry a twelve month warranty. Labour carries three.
                </Disclosure>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Controlled"
                note="A button outside the disclosure opens and closes it. The button inside the
                      panel closes it too, and the focus returns to the row instead of dropping to
                      the page. A disabled disclosure keeps an open panel open."
            >
                <div class="grid max-w-xl gap-3">
                    <div>
                        <Button size="sm" variant="outline" @click="controlled = !controlled">
                            {{ controlled ? 'Close the notes' : 'Open the notes' }}
                        </Button>
                    </div>
                    <Disclosure v-model:open="controlled" summary="Handover notes">
                        The bike goes back to the customer on Friday.
                        <div class="mt-2">
                            <Button size="sm" @click="controlled = false">Done</Button>
                        </div>
                    </Disclosure>
                    <Disclosure summary="Locked while the job is invoiced" disabled open>
                        The invoice has been sent.
                    </Disclosure>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a card"
                note="The four rows of a job record. The rule between rows is the page's, not the
                      family's. The count and the toned badge sit in the `end` slot."
            >
                <Card class="max-w-xl gap-0 py-1">
                    <Disclosure summary="Delivery notes">
                        Leave with the neighbour at number 14 if nobody is in.
                    </Disclosure>
                    <Disclosure class="border-border border-t" summary="Parts used" open>
                        <template #end><Badge tone="neutral">3</Badge></template>
                        Chain, 11-speed · Brake pads, front · Inner tube 700c
                    </Disclosure>
                    <Disclosure class="border-border border-t" summary="Open questions">
                        <template #end><Badge tone="warning" dot>2 unanswered</Badge></template>
                        Does the customer want the old chain back? Is the mudguard part of the job?
                    </Disclosure>
                    <Disclosure class="border-border border-t" summary="History">
                        Booked in on 2 December, quoted on 3 December.
                    </Disclosure>
                </Card>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { Badge, Disclosure } from '@noix-dev/brix-vue';

&lt;Disclosure v-model:open="open" summary="Parts used"&gt;
  &lt;template #end&gt;&lt;Badge tone="neutral"&gt;3&lt;/Badge&gt;&lt;/template&gt;
  Chain, 11-speed · Brake pads, front
&lt;/Disclosure&gt;

`summary` is a prop or a slot (the slot wins). `end` is a count or a badge at the row's end.
`title-as` wraps the button in a heading. The panel is drawn only while open. When it closes
around the focus, the focus goes to the row. A rule between rows is the page's.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
