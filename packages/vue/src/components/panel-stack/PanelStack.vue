<script setup lang="ts" generic="T extends PanelStackPanel = PanelStackPanel">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    createPanelStackSession,
    formatLabel,
    holdFocusReturn,
    PANEL_STACK_LABELS,
    panelStackLayout,
    panelStackOrder,
    setFocusSuccessor,
} from '@noix-dev/brix-core';
import {
    computed,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    useAttrs,
    useTemplateRef,
    watch,
} from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import { holdEscape } from '../../lib/escapeHold';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePortalBinding } from '../../lib/portalTarget';
import { Button } from '../button';
import { DialogSurface } from '../dialog';
import { useDialogFullscreen } from '../dialog/dialogPhone';
import { XIcon } from '../icon';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger } from '../menu';
import DialogSlot from './DialogSlot.vue';
import type { PanelStackPanel, PanelStackProps } from './props';
import {
    PANEL_STACK,
    PANEL_STACK_BAR,
    PANEL_STACK_BAR_DRAWN,
    PANEL_STACK_BAR_NAME,
    PANEL_STACK_CONTROL,
    PANEL_STACK_DIALOG,
    PANEL_STACK_MENU,
    PANEL_STACK_MENU_TITLE,
    PANEL_STACK_MORE,
} from './panelStackClasses';
import StackPanel from './StackPanel.vue';

/**
 * Panels side by side at the bottom end of the page, which stays in use beside them: a note to a
 * customer, written while the job list is looked at. Each has a header with its title and buttons
 * to minimise, enlarge and close it.
 *
 * WHO OWNS WHAT. The caller's `panels` say which panels exist; the order, what folds, the bars, the
 * "+N" menu and the focus are the stack's. A panel that arrives stands at the end, and one that is
 * opened again counts as the newest. Keep the stack on the page while it is empty: a panel that is
 * there when the stack first appears takes no focus.
 *
 * WHAT FITS. The stack measures its own box. As many panels stand as fit, 380px each unless the page
 * sets another width; for a further one, the panel open longest folds to a bar and stays one until
 * someone opens it. Bars take what the panels leave, and the oldest go into the "+N" menu. Until the
 * first measurement, and wherever nothing can be measured, the newest panel stands.
 *
 * CLOSING asks nothing. `close` reports the id, and a caller with a draft asks its own question
 * first; the focus goes on to the next panel whichever way the panel leaves.
 *
 * KEYBOARD. Tab goes through the menu, the bars and the panels and on. Escape in a panel minimises
 * it, after anything open inside it; it never closes one. Opening goes to the panel's first
 * field, or to the field that had the focus before; minimising goes to the bar; closing goes to the
 * next panel, then the bars, then the control that opened it. F6 goes from the page to the panel used
 * last and back to the control it came from; while the stack holds something, the page takes that key
 * from the browser.
 *
 * ENLARGED, a panel is drawn in the shipped dialog, modal and with its scrim, while its place in the
 * row stays free. Shrink, Escape and a press on the scrim put it back, and the next Escape folds it.
 *
 * ON A PHONE, below 640px, one panel is open at a time and fills the screen in that same dialog;
 * minimising it or Escape goes back to the page. It neither follows `enlarged` nor sets it to a
 * panel; folding or closing that panel clears it as elsewhere. A panel that is open from the start
 * covers the page, so start it as a bar.
 *
 * WHAT A PANEL KEEPS. Its content is built once and stays on the page: what is typed, a rich editor's
 * undo history and how far a list is scrolled stay in a bar, in the row and in the dialog. Enlarging,
 * shrinking and opening a bar again can move it, which ends the browser's own undo history of
 * plain text fields; in a browser without `Element.moveBefore` an embedded page then loads again too.
 *
 * WHAT THE CONTENT IS. It brings its own padding, and its `<form>`, if it has one, inside it. It is not
 * drawn by the dialog it may be moved into, so the dialog family's title and close parts do not work
 * in it; the header has both.
 *
 * ON THE PAGE. It stands on layer 40, under every dialog and menu. `--brix-panel-stack-start` and
 * `--brix-panel-stack-bottom`, lengths set on the page, keep room at its start and under it for
 * what else is there.
 *
 * ITS SIZE. `--brix-panel-stack-panel-width` and `--brix-panel-stack-panel-height` are a panel's,
 * 380px and 480px where they are not set, and `--brix-panel-stack-enlarged-height` is the enlarged
 * one's, 560px. Each is a length in any unit, not a percentage, and none gets a panel past the
 * window. Set them on the page, or on the portal target: the enlarged panel is drawn beside the
 * stack, so a length set on the stack itself does not reach it. A width changed later counts from the
 * stack's next change or the window's next size.
 *
 * WHAT IT COVERS. `--brix-panel-stack-height` says how much of the page's foot the stack takes, on
 * the document root, or on a portal target that is a frame of its own, such as a transformed box.
 * Use it twice where the page scrolls, as `scroll-padding-block-end` and as room at the end, so that
 * a control reached with Tab is never left behind a panel. `--brix-panel-stack-bars-height` says the
 * same of the bars and the "+N" button alone, and is `0px` while there are none: a page that takes
 * it for the room at the end stops above the bars and runs on under an open panel. One stack to a
 * page: a second one says its height over the first. It is not printed. A server draws it only in
 * place (`:portal-target="null"`); elsewhere it appears once the application has mounted. Declare a
 * dialog of your own that a panel opens, such as a question before closing, after the stack: it lies
 * over an enlarged panel then.
 *
 * @slot panel { panel: T } - A panel's content, below the stack's own header; drawn once per panel.
 * @slot bar { panel: T } - What a bar shows in place of the title, and the panel's row in the "+N"
 * menu: a line and a second one at 11px fit, each with its own `truncate` where it may be long. It is
 * drawn inside a button, which it names, so it holds no control of its own; the close button's name
 * keeps the title. Where it draws nothing the title stands.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<PanelStackProps<T> & /* @vue-ignore */ ElementPassThrough>();
const emit = defineEmits<{
    /**
     * A panel's cross was pressed. The stack does nothing else: take the panel out of `panels`, or
     * ask first and take it out then.
     */
    close: [id: string];
}>();
const slots = defineSlots<{
    panel?(props: { panel: T }): unknown;
    bar?(props: { panel: T }): unknown;
}>();

/** The ids of the panels that are bars, also of one that folded for want of room. */
const minimised = defineModel<string[]>('minimised', { default: () => [] });
/** The id of the panel drawn large over the page, or `null`. A phone does not follow it. */
const largeId = defineModel<string | null>('enlarged', { default: null });

const attrs = useAttrs();
const labels = useFamilyLabels(PANEL_STACK_LABELS);
const portal = usePortalBinding(() => props.portalTarget);
const session = createPanelStackSession();

const phone = useDialogFullscreen({ fullscreenBelow: 'sm' });

const ids = computed(() => props.panels.map((panel) => panel.id));
const byId = computed(() => new Map(props.panels.map((panel) => [panel.id, panel])));
const titleOf = (id: string): string => byId.value.get(id)?.title ?? '';

// The order is the stack's own, kept from the last lists it saw.
const order = ref(ids.value);
const measured = shallowRef<ReturnType<typeof session.measure>>(null);
const wanted = computed(() =>
    panelStackLayout({
        order: order.value,
        minimised: minimised.value,
        enlarged: largeId.value,
        room: measured.value?.room ?? null,
        metrics: measured.value?.metrics,
        phone: phone.value,
    }),
);
const drawn = shallowRef(wanted.value);

// All of it runs before the render, while the page still shows the layout before.
watch([ids, minimised], ([now, asked], [, was]) => {
    order.value = panelStackOrder(order.value, now, was, asked);
});
function redraw(): void {
    const next = session.next(drawn.value, wanted.value, redraw);
    if (next === drawn.value) return;
    session.beforeDraw(drawn.value, next);
    drawn.value = next;
}
watch(wanted, redraw);
watch(
    drawn,
    (layout) => {
        session.afterDraw(layout);
        measure();
    },
    { flush: 'post' },
);

const onPage = ref(false);
const park = useTemplateRef<HTMLElement>('park');
function measure(): void {
    const found = session.measure();
    // A stack that is not laid out now, as on paper, keeps its last answer.
    if (found !== null && JSON.stringify(found) !== JSON.stringify(measured.value)) {
        measured.value = found;
    }
}
let observer: ResizeObserver | undefined;
let stop: (() => void) | undefined;
watch(
    park,
    (element) => {
        observer?.disconnect();
        const root = element?.parentElement ?? null;
        session.attach(root, element);
        if (root === null) return;
        session.afterDraw(drawn.value);
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        observer = new ResizeObserver(measure);
        observer.observe(root);
    },
    { flush: 'post' },
);
onMounted(() => {
    onPage.value = true;
    stop = session.listen();
});
onBeforeUnmount(() => {
    observer?.disconnect();
    session.release();
    stop?.();
});

// Reports what folded for want of room, once each, and forgets the panels that are gone.
const status = ref('');
let known = { ids: ids.value, folded: [] as string[] };
function report(): void {
    const folded = drawn.value.certain ? drawn.value.folded : [];
    const fresh = folded.filter((id) => !known.folded.includes(id));
    const gone = known.ids.filter((id) => !ids.value.includes(id));
    known = { ids: ids.value, folded };
    if (fresh.length > 0) {
        status.value = fresh
            .map((id) => formatLabel(labels.value.panelStackFolded, { title: titleOf(id) }))
            .join(' ');
    }
    const now = minimised.value;
    const next = [
        ...now.filter((id) => !gone.includes(id)),
        ...fresh.filter((id) => !now.includes(id)),
    ];
    if (next.length !== now.length || next.some((id, index) => id !== now[index])) {
        minimised.value = next;
    }
    const large = largeId.value;
    if (large !== null && (gone.includes(large) || now.includes(large))) largeId.value = null;
}
watch([drawn, ids], report, { flush: 'post' });
// A phone needs no measuring, so its first layout is the answer already.
onMounted(report);

function minimise(id: string): void {
    if (largeId.value === id) largeId.value = null;
    if (!minimised.value.includes(id)) minimised.value = [...minimised.value, id];
}
function reopen(id: string): void {
    // Also for one that only folded, which no list calls minimised.
    order.value = [...order.value.filter((other) => other !== id), id];
    if (minimised.value.includes(id)) {
        minimised.value = minimised.value.filter((other) => other !== id);
    }
}
function close(id: string, button: HTMLElement): void {
    // A question the caller asks first returns the focus to the cross, or on from it.
    setFocusSuccessor(button, () => session.successor(id));
    holdFocusReturn(button);
    emit('close', id);
}
function onKeydown(event: Event): void {
    const id = session.escape(event as KeyboardEvent);
    if (id === null) return;
    holdEscape();
    minimise(id);
}

function onDialog(open: boolean): void {
    const large = drawn.value.dialog;
    if (open || large === null) return;
    if (phone.value) minimise(large);
    else largeId.value = null;
}

let chosen = false;
function choose(id: string): void {
    chosen = true;
    reopen(id);
}
function onMenuClosed(event: Event): void {
    if (chosen) session.settle(event);
    chosen = false;
}
</script>

<template>
    <!-- Before the stack: what a panel holds may be portalled too, and lies over the dialog so. -->
    <DialogSurface
        :open="drawn.dialog !== null"
        :label="titleOf(drawn.dialog ?? '')"
        :described="false"
        fullscreen-below="sm"
        :portal-target="props.portalTarget"
        :class="PANEL_STACK_DIALOG"
        @update:open="onDialog"
        @open-auto-focus="session.settle"
        @close-auto-focus="session.settle"
    >
        <DialogSlot
            v-if="drawn.dialog !== null"
            :id="drawn.dialog"
            :key="drawn.dialog"
            :session="session"
        />
    </DialogSurface>
    <Teleport
        v-if="onPage || portal.disabled"
        :to="portal.to ?? 'body'"
        :disabled="portal.disabled"
        :defer="portal.defer"
    >
        <div
            :role="panels.length > 0 ? 'region' : undefined"
            :aria-label="panels.length > 0 ? labels.panelStackLabel : undefined"
            v-bind="consumerFirst({ ...attrs, class: undefined }, { onKeydown })"
            data-slot="panel-stack"
            :class="cn(PANEL_STACK, props.class)"
        >
            <div ref="park" hidden />
            <span role="status" class="sr-only">{{ status }}</span>
            <MenuRoot v-if="drawn.more.length > 0">
                <MenuTrigger as-child>
                    <button
                        type="button"
                        data-slot="panel-stack-more"
                        :aria-label="
                            formatLabel(labels.panelStackMore, { count: drawn.more.length })
                        "
                        :class="PANEL_STACK_MORE"
                    >
                        +{{ drawn.more.length }}
                    </button>
                </MenuTrigger>
                <MenuContent
                    side="top"
                    align="start"
                    :class="PANEL_STACK_MENU"
                    @close-auto-focus="onMenuClosed"
                >
                    <MenuItem v-for="id in drawn.more" :key="id" @select="choose(id)">
                        <span :class="PANEL_STACK_MENU_TITLE">
                            <slot
                                v-if="slots.bar && byId.has(id)"
                                name="bar"
                                :panel="byId.get(id)!"
                            >
                                {{ titleOf(id) }}
                            </slot>
                            <template v-else>{{ titleOf(id) }}</template>
                        </span>
                    </MenuItem>
                </MenuContent>
            </MenuRoot>
            <div
                v-for="id in drawn.bars"
                :key="id"
                data-slot="panel-stack-bar"
                :data-panel="id"
                :class="PANEL_STACK_BAR"
            >
                <button
                    type="button"
                    data-slot="panel-stack-bar-name"
                    aria-expanded="false"
                    :class="cn(PANEL_STACK_BAR_NAME, slots.bar && PANEL_STACK_BAR_DRAWN)"
                    @click="reopen(id)"
                >
                    <slot v-if="slots.bar && byId.has(id)" name="bar" :panel="byId.get(id)!">
                        {{ titleOf(id) }}
                    </slot>
                    <template v-else>{{ titleOf(id) }}</template>
                </button>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    tooltip
                    :aria-label="formatLabel(labels.panelStackClose, { title: titleOf(id) })"
                    data-testid="panel-stack-close"
                    :class="PANEL_STACK_CONTROL"
                    @click="(event: MouseEvent) => close(id, event.currentTarget as HTMLElement)"
                >
                    <XIcon />
                </Button>
            </div>
            <template v-for="id in drawn.order" :key="id">
                <StackPanel
                    v-if="byId.has(id)"
                    :id="id"
                    :title="titleOf(id)"
                    :open="drawn.open.includes(id)"
                    :enlarged="drawn.dialog === id"
                    :phone="phone"
                    :session="session"
                    :labels="labels"
                    @minimise="minimise(id)"
                    @enlarge="(on: boolean) => (largeId = on ? id : null)"
                    @close="(button: HTMLElement) => close(id, button)"
                >
                    <slot name="panel" :panel="byId.get(id)!" />
                </StackPanel>
            </template>
        </div>
    </Teleport>
</template>
