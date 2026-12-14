import { groupText } from '@noix-dev/brix-core';
import { Button, CopyField, Dialog, Disclosure } from '@noix-dev/brix-react';
import { QrCode } from '@noix-dev/brix-react/qr-code';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

// A demo key for the workshop's sign-in app, and the link the app reads from the code.
const KEY = 'DEMO2345BIKE7ABC';
const LINK = `otpauth://totp/Workshop:mara?secret=${KEY}&issuer=Workshop`;
const JOB = 'https://workshop.example.test/jobs/1042';
// Drawn at 128 under level M, past the 2px module under level H.
const LONG = `https://workshop.example.test/jobs/1042?note=${'frame-tag-'.repeat(8)}`;
// A value the generator refuses outright (it encodes strings and bytes only): the failed state.
const REFUSED = 1042 as unknown as string;

const SIZES = [128, 160, 200] as const;
const PLACEHOLDERS = ['plate', 'themed'] as const;

const NOTES = {
    plate: 'The default: loading and cannot draw sit on the white plate at its final size, so nothing jumps when the code arrives. An empty value is loading; a value too long for the size, and one the generator refuses, show a sentence in the module ink.',
    themed: 'placeholder="themed": until there is a code the part draws a dashed ground in the theme, and the plate replaces it when the code is drawn.',
} as const;

export function QrCodeView() {
    const [open, setOpen] = useState(false);
    const [themedOpen, setThemedOpen] = useState(false);

    return (
        <FamilyPage
            family="qr-code"
            crumb="Display · QR code"
            title="QR code"
            lead="A QR code on a white plate, near-black modules in every theme and both modes, because
              a scanner reads dark on light. The plate is the quiet zone; the code is named for what
              it is for, and its value is never written into the page."
            variants={
                <DemoBlock
                    title="Sizes"
                    note="128, 160 (the default) and 200 pixels, the plate's outer size with the quiet
                      zone included. Each module is a whole number of pixels, and what is left goes
                      to the zone, so it is at least four modules on every side."
                >
                    <div className="flex flex-wrap items-end gap-7">
                        {SIZES.map((size) => (
                            <figure key={size} className="grid justify-items-start gap-2">
                                <QrCode value={JOB} size={size} label="Code for job 1042" />
                                <figcaption className="text-muted-foreground text-xs">
                                    {size}
                                </figcaption>
                            </figure>
                        ))}
                    </div>
                </DemoBlock>
            }
            states={
                <>
                    {PLACEHOLDERS.map((placeholder) => (
                        <DemoBlock
                            key={placeholder}
                            title={placeholder === 'plate' ? 'On the plate' : 'On a themed ground'}
                            note={NOTES[placeholder]}
                        >
                            <div className="flex flex-wrap items-end gap-7">
                                <figure className="grid justify-items-start gap-2">
                                    <QrCode
                                        value={JOB}
                                        placeholder={placeholder}
                                        label="Code for job 1042"
                                    />
                                    <figcaption className="text-muted-foreground text-xs">
                                        drawn
                                    </figcaption>
                                </figure>
                                <figure className="grid justify-items-start gap-2">
                                    <QrCode
                                        value=""
                                        placeholder={placeholder}
                                        label="Code for job 1042"
                                    />
                                    <figcaption className="text-muted-foreground text-xs">
                                        loading
                                    </figcaption>
                                </figure>
                                <figure className="grid justify-items-start gap-2">
                                    <QrCode
                                        value={LONG}
                                        size={128}
                                        level="H"
                                        placeholder={placeholder}
                                        label="Code for job 1042"
                                    />
                                    <figcaption className="text-muted-foreground text-xs">
                                        too long
                                    </figcaption>
                                </figure>
                                <figure className="grid justify-items-start gap-2">
                                    <QrCode
                                        value={REFUSED}
                                        placeholder={placeholder}
                                        label="Code for job 1042"
                                    />
                                    <figcaption className="text-muted-foreground text-xs">
                                        failed
                                    </figcaption>
                                </figure>
                            </div>
                        </DemoBlock>
                    ))}
                </>
            }
            form={
                <DemoBlock
                    title="In a setup dialog"
                    note="The code, a caption and, under Can't scan?, the key in a copy field drawn in
                      groups of four and copied whole. The second dialog draws the code's loading
                      state on the themed ground over the dialog's panel."
                >
                    <div className="flex flex-wrap gap-3">
                        <Button onClick={() => setOpen(true)}>Set up two-step sign-in</Button>
                        <Button variant="outline" onClick={() => setThemedOpen(true)}>
                            The same, still loading
                        </Button>
                    </div>
                    <Dialog
                        open={open}
                        onOpenChange={setOpen}
                        title="Set up two-step sign-in"
                        description="Step 1 of 2 · Connect a sign-in app"
                        footer={
                            <>
                                <Button variant="outline" onClick={() => setOpen(false)}>
                                    Cancel
                                </Button>
                                <Button onClick={() => setOpen(false)}>Next</Button>
                            </>
                        }
                    >
                        <div className="grid justify-items-start gap-3">
                            <QrCode value={LINK} label="Code for the sign-in app" />
                            <p className="text-muted-foreground text-sm">
                                Scan this code with the sign-in app on your phone.
                            </p>
                            <Disclosure summary="Can't scan?" className="w-full">
                                <div className="grid gap-2">
                                    <p>Enter this key in the app instead. It is a demo value.</p>
                                    <CopyField
                                        value={KEY}
                                        display={groupText(KEY, 4)}
                                        label="Copy the key"
                                    />
                                </div>
                            </Disclosure>
                        </div>
                    </Dialog>
                    <Dialog
                        open={themedOpen}
                        onOpenChange={setThemedOpen}
                        title="Set up two-step sign-in"
                        description="Step 1 of 2 · Connect a sign-in app"
                    >
                        <div className="grid justify-items-start gap-3">
                            <QrCode
                                value=""
                                placeholder="themed"
                                label="Code for the sign-in app"
                            />
                            <QrCode
                                value={REFUSED}
                                placeholder="themed"
                                label="Code for the sign-in app"
                            />
                        </div>
                    </Dialog>
                </DemoBlock>
            }
        />
    );
}
