<script setup lang="ts">
import {
    CommentAttachment,
    CommentAttachments,
    MessageBody,
    MessageHeader,
    type MessageAction,
    type MessageAddress,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { MESSAGES_NOW } from '../fixtures/messages';

/**
 * The approved page of stage 13 (`docs/design/stage-13-message-reader.html`): the header with its
 * folded recipients and actions, the body with blocked remote pictures and the banner, plain text,
 * a mail that sets its own colours, the loading and empty states, and the two in a reading pane
 * with the caller's attachment row. Every date is read against one fixed present.
 */
const now = MESSAGES_NOW;
const log = ref('nothing yet');

const from: MessageAddress = { name: 'Mara Linden', address: 'mara@spokeworks.example' };
const to: MessageAddress[] = [
    { name: 'Bench desk', address: 'bench@spokeworks.example' },
    { name: 'Tomás Oyelaran', address: 'tomas@spokeworks.example' },
    { name: 'Hannah Voss', address: 'hannah@spokeworks.example' },
    { name: 'Lena Hartwig', address: 'lena@spokeworks.example' },
    { address: 'parts@spokeworks.example' },
];
const cc: MessageAddress[] = [{ name: 'Samuel Okonkwo', address: 'sam@spokeworks.example' }];
const actions: MessageAction[] = [
    { key: 'reply', label: 'Reply', middlePress: true },
    { key: 'reply-all', label: 'Reply all', middlePress: true },
    { key: 'forward', label: 'Forward' },
    { key: 'archive', label: 'Archive' },
    { key: 'print', label: 'Print' },
    { key: 'spam', label: 'Mark as spam' },
    { key: 'move', label: 'Move to…', disabledReason: 'No other folder yet' },
];
/** What a mail application would do with a press: a new tab, a new window, or in place. */
function placeOf(event: {
    button?: number;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
}) {
    if (event.button === 1 || event.ctrlKey || event.metaKey) return ', in a new tab';
    return event.shiftKey ? ', in a new window' : '';
}
const expanded = ref(false);

const picture =
    'data:image/svg+xml,' +
    encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="#d7e3e3"/></svg>',
    );
const plainHtml = `<p>Hello bench,</p>
<p>I picked the gravel bike up on Tuesday and on the first climb the chain jumped twice. A photo of
the cassette is below, and the <a href="https://spokeworks.example/booking">booking page</a> says
Thursday is free.</p>
<img src="https://spokeworks.example/cassette.jpg" alt="The cassette, from the drive side" width="320" height="180">
<img src="${picture}" alt="A sketch of the chain line">
<blockquote>On 12 Dec the bench wrote: the new chain is fitted and indexed.</blockquote>
<p>Thanks, Mara</p>`;
const colouredHtml = `<table width="640" style="background:#fff7e6;color:#3b2a10" cellpadding="16">
<tr><td><h2 style="color:#a3470c;margin:0">Spring service week</h2>
<p>Bring your bike in between 3 and 8 March and the brake bleed is on us.</p></td></tr></table>`;
const plainText = `Hello bench,

Thursday after 3 works. I will bring the spare wheel too.

Mara`;
const remote = ref(false);
const blocked = ref(0);
</script>

<template>
    <FamilyPage
        family="message-reader"
        crumb="Data · Message reader"
        title="Message reader"
        lead="One received message in two parts: a header with the subject, the sender, the date,
              the recipients and the caller's actions, and a body that draws the mail's HTML or
              plain text in a sandboxed frame. The frame runs nothing, loads no remote picture
              until the reader asks, opens links only through the page, and is as tall as its
              content."
    >
        <template #variants>
            <DemoBlock
                title="The header"
                note="Each list shows three names and one toggle opens every list with the
                      addresses. Five actions are buttons and the rest are in More; a reasoned
                      action stays focusable. Under 480px of its own width the actions fold to the
                      first and More. Reply with Shift, with Ctrl or Cmd, or with the middle
                      button: the line below reads the event the action carries."
            >
                <div class="ring-foreground/10 max-w-3xl rounded-xl ring-1">
                    <MessageHeader
                        v-model:expanded="expanded"
                        subject="Gravel bike: chain still skipping"
                        :from="from"
                        :to="to"
                        :cc="cc"
                        self="bench@spokeworks.example"
                        date="2026-12-18T08:42:00Z"
                        :now="now"
                        :attachments="2"
                        :actions="actions"
                        @action="(key, event) => (log = `action ${key}${placeOf(event)}`)"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-xs" data-testid="reader-log">
                    Last action: {{ log }}
                </p>
            </DemoBlock>

            <DemoBlock
                title="Narrow, with no subject"
                note="The face drops to the small size and the indent goes."
            >
                <div class="ring-foreground/10 max-w-[360px] rounded-xl ring-1">
                    <MessageHeader
                        :from="{ address: 'parts@spokeworks.example' }"
                        :to="to.slice(0, 1)"
                        date="2026-11-30T15:10:00Z"
                        :now="now"
                        :actions="actions.slice(0, 3)"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Remote pictures blocked"
                note="The remote picture is a box with its alt text; the inline one is drawn. Show
                      them sets `remote-content`, focus moves to the body and a status says so."
            >
                <div class="ring-foreground/10 max-w-3xl rounded-xl ring-1">
                    <MessageBody
                        :html="plainHtml"
                        subject="Gravel bike: chain still skipping"
                        :remote-content="remote"
                        allow-always
                        @show-remote="remote = true"
                        @blocked="(count) => (blocked = count)"
                        @link="({ href }) => (log = `link ${href}`)"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-xs" data-testid="reader-blocked">
                    Blocked: {{ blocked }}
                </p>
            </DemoBlock>

            <DemoBlock
                title="A mail with its own colours"
                note="In dark mode a mail that sets its own colours stays on light paper; a mail
                      without them follows the mode. A wide mail scrolls sideways in its frame."
            >
                <div class="ring-foreground/10 max-w-3xl rounded-xl p-3 ring-1">
                    <MessageBody :html="colouredHtml" subject="Spring service week" />
                </div>
            </DemoBlock>

            <DemoBlock title="Plain text" note="Drawn in the body ink, wrapped, links not found.">
                <div class="ring-foreground/10 max-w-3xl rounded-xl ring-1">
                    <MessageBody :text="plainText" subject="Re: Thursday" />
                </div>
            </DemoBlock>

            <DemoBlock title="Loading and empty">
                <div class="ring-foreground/10 grid max-w-3xl gap-3 rounded-xl ring-1">
                    <MessageBody :html="plainHtml" loading />
                    <MessageBody />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a reading pane"
                note="The caller composes the header, its attachment row and the body in an
                      article; the family draws no wrapper."
            >
                <article class="ring-foreground/10 max-w-3xl rounded-xl ring-1">
                    <MessageHeader
                        subject="Quote for the freehub"
                        :from="from"
                        :to="to.slice(0, 2)"
                        date="2026-12-17T16:20:00Z"
                        :now="now"
                        :attachments="2"
                        :actions="actions.slice(0, 3)"
                    />
                    <div class="px-5 pt-3">
                        <CommentAttachments>
                            <CommentAttachment
                                name="quote-freehub.pdf"
                                href="#quote-freehub"
                                :size="84_000"
                                type="application/pdf"
                            />
                            <CommentAttachment
                                name="hub-photo.jpg"
                                href="#hub-photo"
                                :size="1_200_000"
                                type="image/jpeg"
                            />
                        </CommentAttachments>
                    </div>
                    <MessageBody :text="plainText" subject="Quote for the freehub" />
                </article>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;MessageHeader
    :subject="mail.subject"
    :from="mail.from"
    :to="mail.to"
    :date="mail.date"
    :actions="actions"
    @action="run"
/&gt;
&lt;MessageBody
    :html="cleaned(mail.html)"
    :text="mail.text"
    :subject="mail.subject"
    :remote-content="trusted"
    @show-remote="trusted = true"
/&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
