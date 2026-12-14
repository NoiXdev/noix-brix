import { useEffect, useState } from 'react';
import {
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CodeSnippet,
    CopyButton,
    CopyField,
} from '@noix-dev/brix-react';
import { groupText } from '@noix-dev/brix-core';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const LINK = 'https://workshop.example.test/jobs/1042?share=k7f2';
const KEY = 'wk_test_4f9a2c7e81b3d6a05e';
const PAIRING_KEY = '4F7A9C2E81B05D36';
const LABEL_LINES = [
    '# label printer, bench 2',
    'install workshop-labels',
    'workshop-labels pair "bench-2"',
    'workshop-labels print --job 1042',
].join('\n');
const LONG_LINE = `workshop-labels print --job 1042 --template "frame-tag-large" --copies 2 --note "${'frame WKS-54-7781-0429, bench 2, customer waiting; '.repeat(3)}"`;

/**
 * The clipboard stand-in: while it is on, writing to the clipboard is refused, so the fallback
 * (the selection and the hint) can be seen. It returns what puts the clipboard back.
 */
function refuseClipboard(): () => void {
    const reject = (): Promise<void> => Promise.reject(new Error('refused'));
    const real = navigator.clipboard;
    if (real) {
        const own = Object.getOwnPropertyDescriptor(real, 'writeText');
        Object.defineProperty(real, 'writeText', {
            configurable: true,
            writable: true,
            value: reject,
        });
        return () => {
            if (own) Object.defineProperty(real, 'writeText', own);
            else Reflect.deleteProperty(real, 'writeText');
        };
    }
    Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: reject },
    });
    return () => void Reflect.deleteProperty(navigator, 'clipboard');
}

export function CopyView() {
    const [refusing, setRefusing] = useState(false);

    // Put back when the switch goes off and when the page goes away, so no other page inherits it.
    useEffect(() => (refusing ? refuseClipboard() : undefined), [refusing]);

    return (
        <FamilyPage
            family="copy"
            crumb="Display · Copy"
            title="Copy"
            lead="A button that copies a value and says so for two seconds, a read-only field with that
              button attached, and a snippet of code with it in the corner. The button's name never
              changes; the confirmation is a polite announcement, a tick and, on the icon-only
              form, a tooltip."
            variants={
                <>
                    <DemoBlock
                        title="The button"
                        note="Icon-only in three sizes, then labelled. Press one: the glyph becomes a tick in
                      the success ink for two seconds, the tooltip reads Copied, and a polite
                      announcement says so. Its accessible name stays what it was."
                    >
                        <div className="flex flex-wrap items-center gap-6">
                            <CopyButton value={LINK} label="Copy job link" />
                            <CopyButton value={LINK} label="Copy job link" size="sm" />
                            <CopyButton value={LINK} label="Copy job link" size="xs" />
                            <CopyButton value={LINK} label="Copy link" labelled />
                            <CopyButton value={LINK} label="Copy job link" disabled />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Field"
                        note="One line, read-only, in monospace, with an ellipsis where it does not fit; the
                      whole value is what is copied. A masked key shows 24 bullets and is not in
                      the document until it is shown, yet copying works without showing it. A value
                      that is shown once carries its warning joined to the field. A key drawn in groups of
                      four with `display` still copies without the spaces."
                    >
                        <div className="grid max-w-md gap-5">
                            <CopyField value={LINK} label="Copy job link" />
                            <CopyField value={KEY} label="Copy the key" masked />
                            <CopyField value={KEY} label="Copy the key" once />
                            <CopyField
                                value={PAIRING_KEY}
                                display={groupText(PAIRING_KEY, 4)}
                                label="Copy the pairing key"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Snippet"
                        note="Code on the code surface, with the button at the top right outside the
                      scroller. The code is a tab stop, so a long line can be scrolled from the
                      keyboard; its focus ring sits on the page."
                    >
                        <div className="grid max-w-xl gap-5">
                            <CodeSnippet code={LABEL_LINES} label="Copy the commands" />
                            <CodeSnippet code={LONG_LINE} />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="When the clipboard refuses"
                    note="Turn the switch on and press a button: the write is refused, nothing is said to
                      be copied, the text is selected and a hint names the keys to press. A masked
                      field asks to be shown first."
                >
                    <div className="grid max-w-md gap-4">
                        <div>
                            <Button
                                variant="outline"
                                size="sm"
                                aria-pressed={refusing}
                                onClick={() => setRefusing(!refusing)}
                            >
                                Refuse copying: {refusing ? 'on' : 'off'}
                            </Button>
                        </div>
                        <CopyField value={LINK} label="Copy job link" />
                        <CopyField value={KEY} label="Copy the key" masked />
                        <CodeSnippet code="workshop-labels print --job 1042" />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Under a label"
                    note="A value to take elsewhere, named by the field label that sits over it, with the
                      button on a card."
                >
                    <Card className="max-w-md">
                        <CardHeader>
                            <CardTitle>Share this job</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="grid gap-1.5">
                                <p className="text-sm font-medium">Customer link</p>
                                <CopyField value={LINK} label="Copy customer link" />
                                <p className="text-muted-foreground text-xs">
                                    Anyone with the link can see the job.
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </DemoBlock>
            }
        />
    );
}
