<script setup lang="ts">
import {
    Button,
    DataTable,
    defaultVisibleKeys,
    DescriptionList,
    FrameInspector,
    FrameSplit,
    Input,
    Label,
    PinField,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { computed, reactive, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import LogoMark from '../components/LogoMark.vue';
import { makeParts, type CataloguePart } from '../fixtures/parts';

/**
 * The five forms below are demonstrations, not published components: five authentication
 * screens are an application's own affordances. What the package ships is the frame that holds
 * any of them. Each demonstration is one record of `docs/design/index.html` under `#split`.
 */
type Form = 'sign-in' | 'forgot' | 'reset' | 'setup' | 'verify';
type Brand = 'brand' | 'image' | 'none';

interface Demo {
    name: string;
    form: Form;
    brand: Brand;
    title: string;
    note: string;
}

const demos: Demo[] = [
    {
        name: 'sign-in',
        form: 'sign-in',
        brand: 'brand',
        title: 'Sign in',
        note: 'Split 55/45, brand panel on the left.',
    },
    {
        name: 'forgot',
        form: 'forgot',
        brand: 'brand',
        title: 'Forgot password',
        note: 'The same split, one field.',
    },
    {
        name: 'reset',
        form: 'reset',
        brand: 'brand',
        title: 'Set a new password',
        note: 'Two fields and a three-segment strength meter.',
    },
    {
        name: 'setup',
        form: 'setup',
        brand: 'brand',
        title: 'Set up two-step sign-in',
        note: 'A code placeholder, the secret, and a confirm field.',
    },
    {
        name: 'verify',
        form: 'verify',
        brand: 'brand',
        title: 'Enter your code',
        note: 'Six single-character boxes and a resend link.',
    },
    {
        name: 'image',
        form: 'sign-in',
        brand: 'image',
        title: 'Sign in, with an image panel',
        note: 'The brand slot replaced by an image panel: the region is the same, the filling differs.',
    },
    {
        name: 'no-brand',
        form: 'sign-in',
        brand: 'none',
        title: 'Sign in, with no brand slot',
        note: 'No brand slot is passed, so no brand element is drawn and the form takes the whole frame. The muted surface is the demonstration’s, not the frame’s; the small logo appears because the brand panel is gone.',
    },
    {
        name: 'stacked',
        form: 'sign-in',
        brand: 'brand',
        title: 'Sign in, stacked',
        note: 'A 390px box. The frame binds its own width, not the window’s, so below 640px the brand slot becomes a band above the form, whatever the window is.',
    },
    {
        name: 'brand-from',
        form: 'sign-in',
        brand: 'brand',
        title: 'Sign in, brand only from a wide frame',
        note: 'A 700px box you can widen from its corner, with brandFrom set to md. Below 768px of the frame’s own width the brand region is not drawn and the form takes the whole frame, centred; widen the box past 768px and the 55/45 split returns. CSS alone decides it, so it holds before script and on a server.',
    },
    {
        name: 'overflow',
        form: 'setup',
        brand: 'brand',
        title: 'A form taller than its frame',
        note: 'A 340px frame holds a form that does not fit. The form region scrolls on its own and its heading stays reachable; the brand region holds still.',
    },
];

const byName = (name: string): Demo => demos.find((demo) => demo.name === name) as Demo;

const secret = 'KQ4F 7TRX 2M9B';
const code = ref('427');

/** What each demonstration's own form last sent, by demo name; absent until it is submitted. */
const submitted = reactive<Record<string, string>>({});
const send = (name: string, label: string): void => {
    submitted[name] = label;
};
const readout = (name: string): string => submitted[name] ?? 'nothing sent yet';

// The inspector: the parts store wide, the chosen part's details in the panel at the end edge.
const parts = makeParts(1, 400);
const partColumns: DataTableColumn[] = [
    { key: 'name', label: 'Part', alwaysVisible: true },
    { key: 'shelf', label: 'Shelf' },
    { key: 'stock', label: 'In stock', align: 'right' },
];
const partKeys = ref(defaultVisibleKeys(partColumns));
const narrowKeys = ref(defaultVisibleKeys(partColumns));
const noSort = ref<TableSort>(null);
const chosenPart = ref<CataloguePart>(parts[2] as CataloguePart);
const inspectorOpen = ref(false);
const inspectorWidth = ref<number | undefined>(undefined);
const narrowOpen = ref(false);
const partFacts = computed(() => [
    { label: 'Number', value: chosenPart.value.id },
    { label: 'Shelf', value: chosenPart.value.shelf },
    { label: 'In stock', value: chosenPart.value.stock },
]);
function choosePart(part: CataloguePart, open: (value: boolean) => void): void {
    chosenPart.value = part;
    open(true);
}
</script>

<template>
    <FamilyPage
        family="frames"
        crumb="Structure & overlays · Frames"
        title="Frames"
        lead="The two-region entry layout: a brand region beside a form region, 55 to 45. The
              regions are slots with replaceable filling, so the frame holds no brand and no form of
              its own. Below 640px of the frame's own width the brand region becomes a band above
              the form; a slot that renders nothing leaves no element behind, and the other region
              takes the whole frame. The frame takes its height from the box it sits in.
              FrameSidebar, FrameListDetail and FrameCentred are built too, but a frame cannot be
              shown inside this page's bordered column: they are drawn full-bleed on their own
              pages, /frame-sidebar, /frame-list-detail and /frame-centred. This page shows
              FrameSplit, and FrameInspector, which reads its own width and so fits a box."
    >
        <template #variants>
            <template
                v-for="demo in [
                    byName('sign-in'),
                    byName('forgot'),
                    byName('reset'),
                    byName('setup'),
                    byName('verify'),
                ]"
                :key="demo.name"
            >
                <DemoBlock :title="demo.title" :note="demo.note">
                    <div
                        :data-demo="demo.name"
                        class="border-border bg-background h-[620px] overflow-hidden rounded-lg border"
                    >
                        <FrameSplit>
                            <template #brand>
                                <div
                                    data-slot="brand-panel"
                                    class="bg-primary text-primary-foreground flex h-full flex-col justify-between p-12 @max-[640px]/frame-split:gap-4 @max-[640px]/frame-split:p-6"
                                >
                                    <div
                                        class="font-heading flex items-center gap-3 text-xl font-bold"
                                    >
                                        <LogoMark class="h-6 w-8" />
                                        brix
                                    </div>
                                    <div>
                                        <div
                                            class="font-heading max-w-[16ch] text-3xl leading-[1.15] font-bold @max-[640px]/frame-split:max-w-none @max-[640px]/frame-split:text-xl"
                                        >
                                            Every repair, in one place.
                                        </div>
                                        <p
                                            class="mt-3 max-w-[38ch] text-primary-foreground/85 text-base @max-[640px]/frame-split:hidden"
                                        >
                                            Track jobs, spare parts and customers for the whole
                                            workshop.
                                        </p>
                                    </div>
                                    <small
                                        class="text-primary-foreground/85 text-xs @max-[640px]/frame-split:hidden"
                                        >&copy; 2026 brix &middot; Privacy &middot; Help</small
                                    >
                                </div>
                            </template>
                            <template #form>
                                <form
                                    class="grid w-full max-w-[360px] gap-6"
                                    @submit.prevent="send(demo.name, demo.title)"
                                >
                                    <template v-if="demo.form === 'sign-in'">
                                        <div>
                                            <h4
                                                class="font-heading text-3xl leading-[1.15] font-bold"
                                            >
                                                Sign in
                                            </h4>
                                            <p class="text-muted-foreground mt-2">
                                                Welcome back. Enter your details to continue.
                                            </p>
                                        </div>
                                        <div class="grid gap-4">
                                            <div class="grid gap-2">
                                                <Label :for="`${demo.name}-email`">Email</Label>
                                                <Input
                                                    :id="`${demo.name}-email`"
                                                    type="email"
                                                    size="lg"
                                                    model-value="mara@spokeandsprocket.test"
                                                />
                                            </div>
                                            <div class="grid gap-2">
                                                <Label :for="`${demo.name}-password`"
                                                    >Password</Label
                                                >
                                                <Input
                                                    :id="`${demo.name}-password`"
                                                    type="password"
                                                    size="lg"
                                                    model-value="crankset-42"
                                                />
                                            </div>
                                        </div>
                                        <Button type="submit" class="w-full">Sign in</Button>
                                        <p
                                            class="text-muted-foreground flex justify-center gap-2 text-sm"
                                        >
                                            Forgot your password?
                                            <button
                                                type="button"
                                                class="text-primary-on-wash font-medium hover:underline"
                                            >
                                                Reset it
                                            </button>
                                        </p>
                                    </template>
                                    <template v-else-if="demo.form === 'forgot'">
                                        <div>
                                            <h4
                                                class="font-heading text-3xl leading-[1.15] font-bold"
                                            >
                                                Forgot password
                                            </h4>
                                            <p class="text-muted-foreground mt-2">
                                                We will email you a link to choose a new one.
                                            </p>
                                        </div>
                                        <div class="grid gap-2">
                                            <Label :for="`${demo.name}-email`">Email</Label>
                                            <Input
                                                :id="`${demo.name}-email`"
                                                type="email"
                                                size="lg"
                                                model-value="mara@spokeandsprocket.test"
                                            />
                                        </div>
                                        <Button type="submit" class="w-full"
                                            >Send reset link</Button
                                        >
                                        <p class="flex justify-center text-sm">
                                            <button
                                                type="button"
                                                class="text-primary-on-wash font-medium hover:underline"
                                            >
                                                &larr; Back to sign in
                                            </button>
                                        </p>
                                    </template>
                                    <template v-else-if="demo.form === 'reset'">
                                        <div>
                                            <h4
                                                class="font-heading text-3xl leading-[1.15] font-bold"
                                            >
                                                Set a new password
                                            </h4>
                                            <p class="text-muted-foreground mt-2">
                                                Use at least 12 characters.
                                            </p>
                                        </div>
                                        <div class="grid gap-4">
                                            <div class="grid gap-2">
                                                <Label :for="`${demo.name}-new`"
                                                    >New password</Label
                                                >
                                                <Input
                                                    :id="`${demo.name}-new`"
                                                    type="password"
                                                    size="lg"
                                                    model-value="tandem-spokes"
                                                />
                                            </div>
                                            <div class="grid gap-2">
                                                <div
                                                    class="grid grid-cols-3 gap-1"
                                                    role="img"
                                                    aria-label="Password strength: medium"
                                                >
                                                    <i class="bg-primary h-1 rounded-sm" />
                                                    <i class="bg-primary h-1 rounded-sm" />
                                                    <i class="bg-muted h-1 rounded-sm" />
                                                </div>
                                                <div
                                                    class="text-muted-foreground flex justify-between text-xs"
                                                >
                                                    <span>Strength: medium</span>
                                                    <span>12+ characters</span>
                                                </div>
                                            </div>
                                            <div class="grid gap-2">
                                                <Label :for="`${demo.name}-repeat`"
                                                    >Repeat password</Label
                                                >
                                                <Input
                                                    :id="`${demo.name}-repeat`"
                                                    type="password"
                                                    size="lg"
                                                    model-value="tandem-spokes"
                                                />
                                            </div>
                                        </div>
                                        <Button type="submit" class="w-full">Save password</Button>
                                    </template>
                                    <template v-else-if="demo.form === 'setup'">
                                        <div>
                                            <h4
                                                class="font-heading text-3xl leading-[1.15] font-bold"
                                            >
                                                Set up two-step sign-in
                                            </h4>
                                            <p class="text-muted-foreground mt-2">
                                                Scan the code with an authenticator app, then enter
                                                the code it shows.
                                            </p>
                                        </div>
                                        <div class="grid grid-cols-[auto_1fr] items-center gap-4">
                                            <div
                                                role="img"
                                                aria-label="Code placeholder"
                                                class="border-border bg-card text-foreground grid size-[148px] place-items-center rounded-md border text-xs"
                                            >
                                                code
                                            </div>
                                            <div>
                                                <div class="text-muted-foreground text-xs">
                                                    Or enter this key
                                                </div>
                                                <div
                                                    class="bg-muted border-border mt-1 inline-block rounded border px-3 py-2 font-mono text-sm tracking-wider"
                                                >
                                                    {{ secret }}
                                                </div>
                                            </div>
                                        </div>
                                        <div class="grid gap-2">
                                            <Label :for="`${demo.name}-code`">6-digit code</Label>
                                            <Input
                                                :id="`${demo.name}-code`"
                                                size="lg"
                                                placeholder="000000"
                                            />
                                        </div>
                                        <Button type="submit" class="w-full"
                                            >Confirm and enable</Button
                                        >
                                    </template>
                                    <template v-else>
                                        <div>
                                            <h4
                                                class="font-heading text-3xl leading-[1.15] font-bold"
                                            >
                                                Enter your code
                                            </h4>
                                            <p class="text-muted-foreground mt-2">
                                                Open your authenticator app and type the 6-digit
                                                code.
                                            </p>
                                        </div>
                                        <PinField
                                            v-model="code"
                                            label="Verification code"
                                            :masked="false"
                                        />
                                        <Button type="submit" class="w-full">Verify</Button>
                                        <p
                                            class="text-muted-foreground flex justify-center gap-2 text-sm"
                                        >
                                            No code yet?
                                            <button
                                                type="button"
                                                class="text-primary-on-wash font-medium hover:underline"
                                            >
                                                Resend
                                            </button>
                                        </p>
                                    </template>
                                </form>
                            </template>
                        </FrameSplit>
                    </div>
                    <p class="text-muted-foreground mt-2 text-xs" :data-readout="demo.name">
                        Last submitted: {{ readout(demo.name) }}
                    </p>
                </DemoBlock>
            </template>

            <DemoBlock
                title="Inspector"
                note="FrameInspector: the parts store wide, a windowed table in a main region that
                      scrolls on its own, and the chosen part's details in a resizable panel at the
                      end edge. Activate a row to show it; the toolbar's Details toggles the panel."
            >
                <div
                    data-demo="inspector"
                    class="border-border bg-background h-[480px] overflow-hidden rounded-lg border"
                >
                    <FrameInspector
                        v-model:open="inspectorOpen"
                        v-model:panel-width="inspectorWidth"
                        :panel-title="chosenPart.name"
                        panel-id="parts-inspector"
                        resizable
                    >
                        <div class="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
                            <span class="text-muted-foreground text-sm">400 parts</span>
                            <Button
                                variant="outline"
                                size="sm"
                                aria-controls="parts-inspector"
                                :aria-expanded="inspectorOpen"
                                @click="inspectorOpen = !inspectorOpen"
                                >Details</Button
                            >
                        </div>
                        <div class="px-4 pb-4">
                            <DataTable
                                v-model:visible-keys="partKeys"
                                aria-label="Parts in the store"
                                sticky-surface="page"
                                :sort="noSort"
                                :columns="partColumns"
                                :rows="parts"
                                :row-key="(part: CataloguePart) => part.id"
                                virtual-height="22rem"
                                virtual
                                row-activatable
                                @row-activate="
                                    (part: CataloguePart) =>
                                        choosePart(part, (value) => (inspectorOpen = value))
                                "
                            >
                                <template #cell:name="{ row }">{{ row.name }}</template>
                                <template #cell:shelf="{ row }">{{ row.shelf }}</template>
                                <template #cell:stock="{ row }">{{ row.stock }}</template>
                            </DataTable>
                        </div>
                        <template #panel>
                            <DescriptionList :items="partFacts" />
                        </template>
                    </FrameInspector>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Inspector, narrow"
                note="A 600px box, under the frame's md breakpoint: Details opens the panel as a
                      sheet from the end edge over the main region, with the focus in it. Escape,
                      the scrim and the close button close it."
            >
                <div
                    data-demo="inspector-narrow"
                    class="border-border bg-background h-[360px] w-[600px] max-w-full overflow-hidden rounded-lg border"
                >
                    <FrameInspector
                        v-model:open="narrowOpen"
                        :panel-title="chosenPart.name"
                        panel-id="bench-inspector"
                    >
                        <div class="flex items-center justify-end px-4 pt-3 pb-2">
                            <Button
                                variant="outline"
                                size="sm"
                                aria-controls="bench-inspector"
                                :aria-expanded="narrowOpen"
                                @click="narrowOpen = !narrowOpen"
                                >Details</Button
                            >
                        </div>
                        <div class="px-4 pb-4">
                            <DataTable
                                v-model:visible-keys="narrowKeys"
                                aria-label="Parts on the bench"
                                :sort="noSort"
                                :columns="partColumns"
                                :rows="parts.slice(0, 6)"
                                :row-key="(part: CataloguePart) => part.id"
                            >
                                <template #cell:name="{ row }">{{ row.name }}</template>
                                <template #cell:shelf="{ row }">{{ row.shelf }}</template>
                                <template #cell:stock="{ row }">{{ row.stock }}</template>
                            </DataTable>
                        </div>
                        <template #panel>
                            <DescriptionList :items="partFacts" />
                        </template>
                    </FrameInspector>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock :title="byName('image').title" :note="byName('image').note">
                <div
                    data-demo="image"
                    class="border-border bg-background h-[620px] overflow-hidden rounded-lg border"
                >
                    <FrameSplit>
                        <template #brand>
                            <div
                                data-slot="image-panel"
                                class="bg-brand-alt relative flex h-full items-end p-8 @max-[640px]/frame-split:hidden"
                            >
                                <span
                                    class="bg-card text-muted-foreground absolute top-4 left-4 rounded px-2 py-0.5 text-xs font-semibold tracking-wider uppercase"
                                    >Image slot</span
                                >
                                <div
                                    class="bg-card text-card-foreground max-w-[30ch] rounded-md px-4 py-3 text-sm"
                                >
                                    <b class="block">Saturday morning at the stand</b>
                                    <span class="text-muted-foreground text-xs"
                                        >Photograph stand-in (flat rectangle)</span
                                    >
                                </div>
                            </div>
                        </template>
                        <template #form>
                            <form
                                class="grid w-full max-w-[360px] gap-6"
                                @submit.prevent="send('image', byName('image').title)"
                            >
                                <div>
                                    <h4 class="font-heading text-3xl leading-[1.15] font-bold">
                                        Sign in
                                    </h4>
                                    <p class="text-muted-foreground mt-2">
                                        Welcome back. Enter your details to continue.
                                    </p>
                                </div>
                                <div class="grid gap-4">
                                    <div class="grid gap-2">
                                        <Label for="image-email">Email</Label>
                                        <Input
                                            id="image-email"
                                            type="email"
                                            size="lg"
                                            model-value="mara@spokeandsprocket.test"
                                        />
                                    </div>
                                    <div class="grid gap-2">
                                        <Label for="image-password">Password</Label>
                                        <Input
                                            id="image-password"
                                            type="password"
                                            size="lg"
                                            model-value="crankset-42"
                                        />
                                    </div>
                                </div>
                                <Button type="submit" class="w-full">Sign in</Button>
                            </form>
                        </template>
                    </FrameSplit>
                </div>
                <p class="text-muted-foreground mt-2 text-xs" data-readout="image">
                    Last submitted: {{ readout('image') }}
                </p>
            </DemoBlock>

            <DemoBlock :title="byName('no-brand').title" :note="byName('no-brand').note">
                <div
                    data-demo="no-brand"
                    class="border-border bg-background h-[620px] overflow-hidden rounded-lg border"
                >
                    <FrameSplit class="bg-muted">
                        <template #form>
                            <form
                                class="grid w-full max-w-[360px] gap-6"
                                @submit.prevent="send('no-brand', byName('no-brand').title)"
                            >
                                <div
                                    data-slot="mini-logo"
                                    class="font-heading text-brand dark:text-brand-light flex items-center gap-2 font-bold"
                                >
                                    <LogoMark class="h-5 w-6" />
                                    brix
                                </div>
                                <div>
                                    <h4 class="font-heading text-3xl leading-[1.15] font-bold">
                                        Sign in
                                    </h4>
                                    <p class="text-muted-foreground mt-2">
                                        Welcome back. Enter your details to continue.
                                    </p>
                                </div>
                                <div class="grid gap-4">
                                    <div class="grid gap-2">
                                        <Label for="single-email">Email</Label>
                                        <Input
                                            id="single-email"
                                            type="email"
                                            size="lg"
                                            model-value="mara@spokeandsprocket.test"
                                        />
                                    </div>
                                    <div class="grid gap-2">
                                        <Label for="single-password">Password</Label>
                                        <Input
                                            id="single-password"
                                            type="password"
                                            size="lg"
                                            model-value="crankset-42"
                                        />
                                    </div>
                                </div>
                                <Button type="submit" class="w-full">Sign in</Button>
                            </form>
                        </template>
                    </FrameSplit>
                </div>
                <p class="text-muted-foreground mt-2 text-xs" data-readout="no-brand">
                    Last submitted: {{ readout('no-brand') }}
                </p>
            </DemoBlock>

            <DemoBlock :title="byName('stacked').title" :note="byName('stacked').note">
                <div
                    data-demo="stacked"
                    style="width: 390px; height: 660px"
                    class="border-border bg-background max-w-full overflow-hidden rounded-lg border"
                >
                    <FrameSplit>
                        <template #brand>
                            <div
                                data-slot="brand-panel"
                                class="bg-primary text-primary-foreground flex h-full flex-col justify-between p-12 @max-[640px]/frame-split:gap-4 @max-[640px]/frame-split:p-6"
                            >
                                <div class="font-heading flex items-center gap-3 text-xl font-bold">
                                    <LogoMark class="h-6 w-8" />
                                    brix
                                </div>
                                <div>
                                    <div
                                        class="font-heading max-w-[16ch] text-3xl leading-[1.15] font-bold @max-[640px]/frame-split:max-w-none @max-[640px]/frame-split:text-xl"
                                    >
                                        Every repair, in one place.
                                    </div>
                                    <p
                                        class="mt-3 max-w-[38ch] text-primary-foreground/85 text-base @max-[640px]/frame-split:hidden"
                                    >
                                        Track jobs, spare parts and customers for the whole
                                        workshop.
                                    </p>
                                </div>
                                <small
                                    class="text-primary-foreground/85 text-xs @max-[640px]/frame-split:hidden"
                                    >&copy; 2026 brix &middot; Privacy &middot; Help</small
                                >
                            </div>
                        </template>
                        <template #form>
                            <form
                                class="grid w-full max-w-[360px] gap-6"
                                @submit.prevent="send('stacked', byName('stacked').title)"
                            >
                                <div>
                                    <h4 class="font-heading text-3xl leading-[1.15] font-bold">
                                        Sign in
                                    </h4>
                                    <p class="text-muted-foreground mt-2">
                                        Welcome back. Enter your details to continue.
                                    </p>
                                </div>
                                <div class="grid gap-4">
                                    <div class="grid gap-2">
                                        <Label for="stacked-email">Email</Label>
                                        <Input
                                            id="stacked-email"
                                            type="email"
                                            size="lg"
                                            model-value="mara@spokeandsprocket.test"
                                        />
                                    </div>
                                    <div class="grid gap-2">
                                        <Label for="stacked-password">Password</Label>
                                        <Input
                                            id="stacked-password"
                                            type="password"
                                            size="lg"
                                            model-value="crankset-42"
                                        />
                                    </div>
                                </div>
                                <Button type="submit" class="w-full">Sign in</Button>
                            </form>
                        </template>
                    </FrameSplit>
                </div>
                <p class="text-muted-foreground mt-2 text-xs" data-readout="stacked">
                    Last submitted: {{ readout('stacked') }}
                </p>
            </DemoBlock>

            <DemoBlock :title="byName('brand-from').title" :note="byName('brand-from').note">
                <div
                    data-demo="brand-from"
                    style="width: 700px; height: 620px"
                    class="border-border bg-background max-w-full resize-x overflow-hidden rounded-lg border"
                >
                    <FrameSplit brand-from="md">
                        <template #brand>
                            <div
                                data-slot="brand-panel"
                                class="bg-primary text-primary-foreground flex h-full flex-col justify-between p-12 @max-[640px]/frame-split:gap-4 @max-[640px]/frame-split:p-6"
                            >
                                <div class="font-heading flex items-center gap-3 text-xl font-bold">
                                    <LogoMark class="h-6 w-8" />
                                    brix
                                </div>
                                <div>
                                    <div
                                        class="font-heading max-w-[16ch] text-3xl leading-[1.15] font-bold @max-[640px]/frame-split:max-w-none @max-[640px]/frame-split:text-xl"
                                    >
                                        Every repair, in one place.
                                    </div>
                                    <p
                                        class="mt-3 max-w-[38ch] text-primary-foreground/85 text-base @max-[640px]/frame-split:hidden"
                                    >
                                        Track jobs, spare parts and customers for the whole
                                        workshop.
                                    </p>
                                </div>
                                <small
                                    class="text-primary-foreground/85 text-xs @max-[640px]/frame-split:hidden"
                                    >&copy; 2026 brix &middot; Privacy &middot; Help</small
                                >
                            </div>
                        </template>
                        <template #form>
                            <form
                                class="grid w-full max-w-[360px] gap-6"
                                @submit.prevent="send('brand-from', byName('brand-from').title)"
                            >
                                <div>
                                    <h4 class="font-heading text-3xl leading-[1.15] font-bold">
                                        Sign in
                                    </h4>
                                    <p class="text-muted-foreground mt-2">
                                        Welcome back. Enter your details to continue.
                                    </p>
                                </div>
                                <div class="grid gap-4">
                                    <div class="grid gap-2">
                                        <Label for="brand-from-email">Email</Label>
                                        <Input
                                            id="brand-from-email"
                                            type="email"
                                            size="lg"
                                            model-value="mara@spokeandsprocket.test"
                                        />
                                    </div>
                                    <div class="grid gap-2">
                                        <Label for="brand-from-password">Password</Label>
                                        <Input
                                            id="brand-from-password"
                                            type="password"
                                            size="lg"
                                            model-value="crankset-42"
                                        />
                                    </div>
                                </div>
                                <Button type="submit" class="w-full">Sign in</Button>
                            </form>
                        </template>
                    </FrameSplit>
                </div>
                <p class="text-muted-foreground mt-2 text-xs" data-readout="brand-from">
                    Last submitted: {{ readout('brand-from') }}
                </p>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock :title="byName('overflow').title" :note="byName('overflow').note">
                <div
                    data-demo="overflow"
                    style="height: 340px"
                    class="border-border bg-background overflow-hidden rounded-lg border"
                >
                    <FrameSplit>
                        <template #brand>
                            <div class="bg-primary text-primary-foreground h-full p-12">
                                <p class="font-heading text-xl font-bold">brix</p>
                            </div>
                        </template>
                        <template #form>
                            <form
                                class="grid w-full max-w-[360px] gap-6"
                                @submit.prevent="send('overflow', byName('overflow').title)"
                            >
                                <div>
                                    <h4 class="font-heading text-3xl leading-[1.15] font-bold">
                                        Set up two-step sign-in
                                    </h4>
                                    <p class="text-muted-foreground mt-2">
                                        Scroll this region: its heading is the first thing in it.
                                    </p>
                                </div>
                                <div class="grid gap-2">
                                    <Label for="overflow-key">Key</Label>
                                    <Input id="overflow-key" size="lg" :model-value="secret" />
                                </div>
                                <div class="grid gap-2">
                                    <Label for="overflow-code">6-digit code</Label>
                                    <Input id="overflow-code" size="lg" placeholder="000000" />
                                </div>
                                <Button type="submit" class="w-full">Confirm and enable</Button>
                            </form>
                        </template>
                    </FrameSplit>
                </div>
                <p class="text-muted-foreground mt-2 text-xs" data-readout="overflow">
                    Last submitted: {{ readout('overflow') }}
                </p>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock
                title="Usage"
                note="A slot with nothing to show leaves no element behind, but the frame can only judge what the slot returns before a component in it has rendered. Put the `v-if` on the template, not inside the component. The form region centres one child; wrap several root nodes in one element."
            >
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;FrameSplit class="bg-muted"&gt;
    &lt;template v-if="hasBrand" #brand&gt;&lt;BrandPanel /&gt;&lt;/template&gt;
    &lt;template #form&gt;&lt;form&gt;…&lt;/form&gt;&lt;/template&gt;
&lt;/FrameSplit&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
