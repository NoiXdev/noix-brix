<script setup lang="ts">
import {
    Badge,
    Button,
    Dropdown,
    EmptyState,
    Input,
    SettingsBlock,
    SettingsCard,
    SettingsFigure,
    SettingsList,
    SettingsListItem,
    SettingsRow,
    Switch,
    type DropdownItem,
} from '@noix-dev/brix-vue';
import { h, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const name = ref('Spoke & Chain');
const saturdays = ref(true);
const closing = ref('25:30');
const twoStep = ref(true);
const reminders = ref(true);
const staffTwoStep = ref(true);
const pickupText = ref(false);
const withoutPasskey = ref(true);

// Line glyphs drawn inline, as the other pages draw theirs: a key, a plus and an ellipsis.
const glyph = (...children: ReturnType<typeof h>[]) =>
    h(
        'svg',
        {
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: 'currentColor',
            'stroke-width': 2,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            'aria-hidden': 'true',
        },
        children,
    );
const KeyGlyph = () =>
    glyph(
        h('circle', { cx: 7.5, cy: 15.5, r: 5.5 }),
        h('path', { d: 'm21 2-9.6 9.6' }),
        h('path', { d: 'm15.5 7.5 3 3L22 7l-3-3' }),
    );
const PlusGlyph = () => glyph(h('path', { d: 'M5 12h14' }), h('path', { d: 'M12 5v14' }));
const MoreGlyph = () =>
    glyph(
        h('circle', { cx: 12, cy: 12, r: 1 }),
        h('circle', { cx: 19, cy: 12, r: 1 }),
        h('circle', { cx: 5, cy: 12, r: 1 }),
    );

const passkeys = [
    { id: 'laptop', name: 'Workshop laptop', meta: 'Added 12 March · last used today' },
    { id: 'phone', name: "Hannah Voss's phone", meta: 'Added 2 April · last used yesterday' },
    {
        id: 'key',
        name: 'Security key kept in the drawer under the second repair stand, next to the spoke tension gauge',
        meta: 'Added 20 May · never used',
    },
];
const tabletActions: DropdownItem[] = [
    { kind: 'action', label: 'Rename', handler: () => {} },
    { kind: 'action', label: 'Remove', handler: () => {} },
];
</script>

<template>
    <FamilyPage
        family="settings"
        crumb="Controls · Settings"
        title="Settings"
        lead="A settings row puts a setting's label and a hint beside its control, with an
              error under the control; a settings card holds the rows under a heading. Below `sm`
              each row stacks, the label first."
    >
        <template #variants>
            <DemoBlock
                title="Workshop settings"
                note="An input that fills its column, a switch at the row's end, and a closing time
                      with an error. The hint and the error both describe the control."
            >
                <SettingsCard
                    title="Opening hours"
                    description="Shown on receipts and in the booking confirmation."
                    class="max-w-3xl"
                >
                    <SettingsRow
                        v-slot="{ attrs }"
                        label="Workshop name"
                        hint="Printed at the top of every receipt."
                    >
                        <Input v-bind="attrs" v-model="name" />
                    </SettingsRow>
                    <SettingsRow
                        v-slot="{ id, labelId, describedBy }"
                        label="Open on Saturdays"
                        hint="Bookings can be made for Saturday mornings."
                        align="end"
                    >
                        <Switch
                            :id="id"
                            v-model="saturdays"
                            :aria-labelledby="labelId"
                            :aria-describedby="describedBy"
                        />
                    </SettingsRow>
                    <SettingsRow
                        v-slot="{ attrs }"
                        label="Closing time"
                        hint="The last booking slot ends here."
                        error="Enter a time between 00:00 and 23:59."
                    >
                        <Input v-bind="attrs" v-model="closing" />
                    </SettingsRow>
                </SettingsCard>
            </DemoBlock>
            <DemoBlock
                title="A badge beside the title"
                note="A short status after the heading, outside its name. Beside (the default) keeps
                      it on the title's line and drops it under a title that wraps; inline lets it
                      follow the title's last word."
            >
                <div class="grid max-w-3xl gap-4">
                    <SettingsCard title="Two-step sign-in">
                        <template #badge><Badge tone="success">On</Badge></template>
                        <SettingsRow
                            v-slot="{ attrs }"
                            label="Ask for a second step"
                            hint="Every staff account signs in with a code."
                            align="end"
                        >
                            <Switch v-bind="attrs" v-model="twoStep" />
                        </SettingsRow>
                    </SettingsCard>
                    <div class="grid gap-4 sm:grid-cols-2">
                        <SettingsCard
                            title="Reminders for repair jobs that are waiting on parts"
                            class="max-w-[320px]"
                        >
                            <template #badge><Badge tone="warning">2 paused</Badge></template>
                            <SettingsRow v-slot="{ attrs }" label="Send reminders" align="end">
                                <Switch v-bind="attrs" v-model="reminders" />
                            </SettingsRow>
                        </SettingsCard>
                        <SettingsCard
                            title="Reminders for repair jobs that are waiting on parts"
                            badge-layout="inline"
                            class="max-w-[320px]"
                        >
                            <template #badge><Badge tone="warning">2 paused</Badge></template>
                            <SettingsRow v-slot="{ attrs }" label="Send reminders" align="end">
                                <Switch v-bind="attrs" v-model="reminders" />
                            </SettingsRow>
                        </SettingsCard>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock
                title="An aside and a figure"
                note="A badge after a row's label, outside it, so the control's name stays the label
                      alone. A hint that carries a figure draws it in tabular numerals, in the
                      stronger ink."
            >
                <SettingsCard
                    title="Staff sign-in"
                    description="Applies to every account at the workshop."
                    class="max-w-3xl"
                >
                    <SettingsRow
                        label="Two-step sign-in"
                        hint="Every staff account signs in with a second step."
                        align="end"
                    >
                        <template #default="{ attrs }">
                            <Switch v-bind="attrs" v-model="staffTwoStep" />
                        </template>
                        <template #label-aside><Badge tone="neutral">Required</Badge></template>
                    </SettingsRow>
                    <SettingsRow label="Recovery codes" align="end" names-itself>
                        <template #default="{ describedBy }">
                            <Button variant="outline" :aria-describedby="describedBy"
                                >Make new codes</Button
                            >
                        </template>
                        <template #hint>
                            <SettingsFigure>3</SettingsFigure> of
                            <SettingsFigure>10</SettingsFigure> left. Each code works once.
                        </template>
                    </SettingsRow>
                    <SettingsRow
                        label="Send a text message to the customer when the bike is ready for pickup at the front desk"
                        hint="Uses the number on the repair job."
                        align="end"
                    >
                        <template #default="{ attrs }">
                            <Switch v-bind="attrs" v-model="pickupText" />
                        </template>
                        <template #label-aside><Badge tone="info">New</Badge></template>
                    </SettingsRow>
                </SettingsCard>
            </DemoBlock>
            <DemoBlock
                title="A list under a row"
                note="Items a setting holds, under the row they belong to. Rows (the default) draws
                      each item as a row of the card under a rule, its glyph in a tile; tray draws
                      them on a lighter tray inside the card's padding. Below `sm` the buttons go
                      under the text; a lone menu stays at the end. A long title wraps."
            >
                <div class="grid max-w-3xl gap-4">
                    <SettingsCard
                        v-for="variant in ['rows', 'tray'] as const"
                        :key="variant"
                        title="Passkeys"
                        description="Sign in to the workshop with a fingerprint, a face or a device PIN."
                    >
                        <SettingsRow
                            :id="`passkeys-${variant}`"
                            label="Your passkeys"
                            align="end"
                            names-itself
                        >
                            <template #default="{ describedBy }">
                                <Button variant="outline" :aria-describedby="describedBy"
                                    ><PlusGlyph />Add passkey</Button
                                >
                            </template>
                            <template #hint
                                ><SettingsFigure>4</SettingsFigure> saved for this
                                account.</template
                            >
                        </SettingsRow>
                        <SettingsList
                            :variant="variant"
                            :aria-labelledby="`passkeys-${variant}-label`"
                        >
                            <SettingsListItem
                                v-for="key in passkeys"
                                :key="key.id"
                                :title="key.name"
                                :meta="key.meta"
                            >
                                <template #icon><KeyGlyph /></template>
                                <template #actions>
                                    <Button
                                        v-if="key.id === 'phone'"
                                        variant="outline"
                                        size="sm"
                                        :aria-label="`Rename ${key.name}`"
                                        >Rename</Button
                                    >
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        :aria-label="`Remove ${key.name}`"
                                        >Remove</Button
                                    >
                                </template>
                            </SettingsListItem>
                            <SettingsListItem title="Front desk tablet">
                                <template #icon><KeyGlyph /></template>
                                <template #menu>
                                    <Dropdown
                                        label="More for Front desk tablet"
                                        :items="tabletActions"
                                        class="size-7 px-0"
                                    >
                                        <template #trigger><MoreGlyph /></template>
                                    </Dropdown>
                                </template>
                            </SettingsListItem>
                        </SettingsList>
                        <SettingsRow label="Allow sign-in without a passkey" align="end">
                            <template #default="{ attrs }">
                                <Switch v-bind="attrs" v-model="withoutPasskey" />
                            </template>
                            <template #hint>A password and a code still work.</template>
                        </SettingsRow>
                    </SettingsCard>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A block of free content"
                note="A note or an empty state under a rule, with a row's padding. The block sets no
                      type; the note here is the caller's, at the description's size."
            >
                <div class="grid max-w-3xl gap-4">
                    <SettingsCard title="Recovery codes">
                        <SettingsRow label="Codes" align="end" names-itself>
                            <template #default="{ describedBy }">
                                <Button variant="outline" :aria-describedby="describedBy"
                                    >Make new codes</Button
                                >
                            </template>
                            <template #hint
                                ><SettingsFigure>3</SettingsFigure> of
                                <SettingsFigure>10</SettingsFigure> left.</template
                            >
                        </SettingsRow>
                        <SettingsBlock>
                            <p class="text-muted-foreground max-w-[72ch] text-[12.5px]">
                                Making new codes ends the old ones. Keep the new ones somewhere
                                other than the phone that holds your sign-in app, so a lost phone
                                does not take both.
                            </p>
                        </SettingsBlock>
                    </SettingsCard>
                    <SettingsCard title="Passkeys on the front desk">
                        <SettingsRow label="Front desk passkeys" align="end" names-itself>
                            <Button variant="outline"><PlusGlyph />Add passkey</Button>
                        </SettingsRow>
                        <SettingsBlock>
                            <EmptyState
                                hide-title
                                description="No passkeys yet. Add one to sign in without a password."
                            >
                                <template #icon><KeyGlyph /></template>
                            </EmptyState>
                        </SettingsBlock>
                    </SettingsCard>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Narrow"
                note="At 375px each row stacks: the label and its hint above the control."
            >
                <SettingsCard title="Receipts" class="max-w-[375px]">
                    <SettingsRow v-slot="{ attrs }" label="Footer line" hint="Under the total.">
                        <Input v-bind="attrs" model-value="Thank you for riding with us" />
                    </SettingsRow>
                </SettingsCard>
            </DemoBlock>
        </template>

        <template #form>
            <SettingsCard title="Contact" title-as="h3">
                <SettingsRow v-slot="{ attrs }" label="Phone">
                    <Input v-bind="attrs" model-value="+44 20 7946 0181" />
                </SettingsRow>
            </SettingsCard>
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;SettingsCard title="Opening hours"&gt;
    &lt;SettingsRow v-slot="{ attrs }" label="Workshop name"&gt;
        &lt;Input v-bind="attrs" /&gt;
    &lt;/SettingsRow&gt;
&lt;/SettingsCard&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
