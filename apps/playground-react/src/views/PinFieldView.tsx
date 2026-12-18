import { useState } from 'react';
import { Button, FormField, PinField } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const readOnly = '482916';
const readOnlyShown = '482916';
const frozen = '37';

export function PinFieldView() {
    const [partial, setPartial] = useState('48');
    const [workshopPin, setWorkshopPin] = useState('');
    const [empty, setEmpty] = useState('');
    const [shown, setShown] = useState('1234');
    const [four, setFour] = useState('');
    const [done, setDone] = useState('none yet');

    const [lock, setLock] = useState('');
    const [lockDone, setLockDone] = useState('none yet');
    const [oneTime, setOneTime] = useState('');
    const [pairing, setPairing] = useState('');
    const [paired, setPaired] = useState('none yet');
    const [lockerPin, setLockerPin] = useState('');
    const [lockerSet, setLockerSet] = useState('not yet');
    const [lockerMismatches, setLockerMismatches] = useState(0);
    const [benchPin, setBenchPin] = useState('');
    const [code, setCode] = useState('');
    const [saved, setSaved] = useState('none yet');

    return (
        <FamilyPage
            family="pin-field"
            crumb="More pickers · PIN field"
            title="PIN field"
            lead="A short code, numeric by default, one box a character. Interactive, it takes typing, a paste across the
              boxes, Backspace to step back and the arrow keys; read-only, it draws the same boxes
              as a readout and says in words how many are filled. Masked by default, because a PIN
              is a secret. The model is the characters as a string."
            variants={
                <>
                    <DemoBlock
                        title="Interactive and read-only, side by side"
                        note="The left column takes input; the right draws the same value as a readout,
                      with the digits hidden behind dots. Unmasked, both show the digits."
                    >
                        <div className="grid max-w-3xl gap-6 sm:grid-cols-2">
                            <div className="grid gap-4">
                                <PinField
                                    value={partial}
                                    onValueChange={setPartial}
                                    label="Door code"
                                    onComplete={setDone}
                                />
                                <PinField
                                    value={empty}
                                    onValueChange={setEmpty}
                                    label="Empty code"
                                />
                                <PinField
                                    value={shown}
                                    onValueChange={setShown}
                                    label="Unmasked"
                                    masked={false}
                                />
                                <PinField
                                    value={four}
                                    onValueChange={setFour}
                                    label="Four digits"
                                    length={4}
                                />
                            </div>
                            <div className="grid gap-4">
                                <PinField value={readOnly} label="Door code" interactive={false} />
                                <PinField value="" label="Empty code" interactive={false} />
                                <PinField
                                    value={readOnlyShown}
                                    label="Unmasked"
                                    masked={false}
                                    interactive={false}
                                />
                            </div>
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">
                            Last completed code: {done}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="A stored PIN, and a one-time code"
                        note="The bench lock's PIN is one input under four drawn boxes, so a password
                      manager sees one field. The one-time code keeps its boxes and lets the
                      platform fill the whole code into the first."
                    >
                        <div className="grid gap-4">
                            <PinField
                                value={lock}
                                onValueChange={setLock}
                                label="Bench lock PIN"
                                length={4}
                                variant="single"
                                autoComplete="current-password"
                                onComplete={(value) => setLockDone(value.replace(/./g, '•'))}
                            />
                            <PinField
                                value={oneTime}
                                onValueChange={setOneTime}
                                label="Pick-up code"
                                masked={false}
                                autoComplete="one-time-code"
                            />
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">
                            Lock PIN entered: {lockDone}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Letters and digits"
                        note="With the alphanumeric `charset` the boxes take letters as well as
                      digits, and `uppercase` capitalises them as they are typed or pasted. Paste
                      `k7rx-2m4q` to see the dash dropped and the letters raised."
                    >
                        <PinField
                            value={pairing}
                            onValueChange={setPairing}
                            label="Bench display pairing code"
                            length={8}
                            charset="alphanumeric"
                            uppercase
                            masked={false}
                            onComplete={setPaired}
                        />
                        <p className="text-muted-foreground mt-2 text-xs">
                            Pairing code entered: {paired}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="A new PIN, asked twice"
                        note="With `confirm` a second row asks for the code again. It waits, faded, until
                      the first row is whole, then takes the focus. Two equal codes complete the
                      field and say so; two different ones clear the second row and say that."
                    >
                        <div className="grid gap-6 sm:grid-cols-2">
                            <PinField
                                value={lockerPin}
                                onValueChange={setLockerPin}
                                label="New bike locker PIN"
                                length={4}
                                confirm
                                autoComplete="new-password"
                                onComplete={() => setLockerSet('set')}
                                onMismatch={() => setLockerMismatches((n) => n + 1)}
                            />
                            <PinField
                                value={benchPin}
                                onValueChange={setBenchPin}
                                label="New bench lock PIN"
                                length={4}
                                variant="single"
                                confirm
                                autoComplete="new-password"
                            />
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">
                            Locker PIN: {lockerSet}. Codes that did not match: {lockerMismatches}.
                        </p>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Disabled"
                    note="A disabled field keeps its digits and takes none. The readout fades to half."
                >
                    <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
                        <PinField value={frozen} label="Locked" disabled />
                        <PinField
                            value={frozen}
                            label="Locked readout"
                            disabled
                            interactive={false}
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <>
                    <DemoBlock title="A PIN in a form" note="The field carries its own label.">
                        <form
                            className="grid max-w-xl gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                setSaved('Saved');
                            }}
                        >
                            <PinField
                                value={code}
                                onValueChange={setCode}
                                label="Confirmation code"
                            />
                            <div className="flex items-center gap-2">
                                <Button type="submit">Save</Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setSaved('Cancelled')}
                                >
                                    Cancel
                                </Button>
                            </div>
                            <p className="text-muted-foreground text-xs">Last action: {saved}</p>
                        </form>
                    </DemoBlock>
                    <DemoBlock
                        title="Inside a form field"
                        note="Inside a `FormField` the field draws the label, the hint, the marker and the
                      error, and the PIN field draws none of its own: the field's label names the
                      boxes and every box draws the error's edge."
                    >
                        <FormField
                            label="Workshop PIN"
                            hint="Four digits, for the door to the back store."
                            required
                            error={workshopPin.length === 4 ? undefined : 'Enter all four digits.'}
                        >
                            {() => (
                                <PinField
                                    value={workshopPin}
                                    onValueChange={setWorkshopPin}
                                    length={4}
                                />
                            )}
                        </FormField>
                    </DemoBlock>
                </>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { PinField } from '@noix-dev/brix-react';

<PinField value={pin} onValueChange={setPin} label="Door code" onComplete={check} />
<PinField value={pin} interactive={false} />

\`onComplete\` fires once the last box is filled. \`length\` defaults to six and \`masked\` to true.
It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
