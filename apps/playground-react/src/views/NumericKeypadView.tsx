import { useEffect, useRef, useState } from 'react';
import { Button, Card, FormField, Input, NumericKeypad, PinField } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const JOBS_ON_THE_BENCH = ['1042', '1043', '1057'];

export function NumericKeypadView() {
    // K1: the pad alone.
    const [empty, setEmpty] = useState('');
    const [enough, setEnough] = useState('2468');
    const [busy, setBusy] = useState(false);
    const [disabled, setDisabled] = useState(false);
    const [started, setStarted] = useState('none yet');
    const [startValue, setStartValue] = useState('');
    const [wide, setWide] = useState('');
    const [onCard, setOnCard] = useState('');
    const [aloneSubmitted, setAloneSubmitted] = useState('none yet');

    // K2: with a text field.
    const [job, setJob] = useState('');
    const [jobError, setJobError] = useState<string | undefined>(undefined);
    const [opened, setOpened] = useState('none yet');

    function openJob(value: string): void {
        if (JOBS_ON_THE_BENCH.includes(value)) {
            setJobError(undefined);
            setOpened(`job ${value}`);
            setJob('');
            return;
        }
        setJobError(`No job ${value} on the bench.`);
    }

    // K3: with a PIN field that only shows the value. The one pad on the page that takes the keys.
    const [pin, setPin] = useState('');
    const [checking, setChecking] = useState(false);
    const [wrongPin, setWrongPin] = useState(false);
    const [signedIn, setSignedIn] = useState(false);
    const check = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(check.current), []);

    function signIn(value: string): void {
        setChecking(true);
        setWrongPin(false);
        check.current = setTimeout(() => {
            setChecking(false);
            setPin('');
            if (value === '2468') setSignedIn(true);
            else setWrongPin(true);
        }, 800);
    }

    const [bin, setBin] = useState('');
    const [found, setFound] = useState('none yet');

    // K4: choosing a PIN and repeating it.
    const [choice, setChoice] = useState('');
    const [firstPin, setFirstPin] = useState<string | null>(null);
    const [mismatch, setMismatch] = useState(false);
    const [matched, setMatched] = useState(false);
    const stepTitle = useRef<HTMLHeadingElement>(null);
    // The title moves the focus once the first PIN is kept, so a screen reader hears the new step.
    useEffect(() => {
        if (firstPin !== null) stepTitle.current?.focus({ preventScroll: true });
    }, [firstPin]);

    function choose(value: string): void {
        if (firstPin === null) {
            setFirstPin(value);
            setChoice('');
            return;
        }
        if (value === firstPin) {
            setMatched(true);
            setMismatch(false);
            return;
        }
        setMismatch(true);
        setChoice('');
    }

    return (
        <FamilyPage
            family="numeric-keypad"
            crumb="More pickers · Numeric keypad"
            title="Numeric keypad"
            lead="An on-screen number pad for a touch screen with no keyboard: twelve keys, 1 to 9, then
              backspace, 0 and OK, that type a string of digits. It has no display of its own: pair
              it with a field or a read-only PIN field on the same model. One pad on a page takes
              the digits a hardware keyboard types; on this page that is the sign-in pad, and every
              other pad passes `hardwareKeys` false."
            variants={
                <>
                    <DemoBlock
                        title="The pad alone"
                        note="The phone layout: 1 2 3 on top, 0 below 8. OK stays unavailable, still
                      reachable, until the value reaches `minLength`. Press and hold a key to see
                      its pressed look; a quick tap holds it for 120ms."
                    >
                        <div className="flex flex-wrap items-start gap-8">
                            <div className="grid gap-2">
                                <p className="text-muted-foreground text-xs">
                                    Empty · OK unavailable
                                </p>
                                <NumericKeypad
                                    value={empty}
                                    onValueChange={setEmpty}
                                    minLength={4}
                                    maxLength={4}
                                    hardwareKeys={false}
                                    aria-label="Empty pad"
                                    onSubmit={setAloneSubmitted}
                                />
                            </div>
                            <div className="grid gap-2">
                                <p className="text-muted-foreground text-xs">
                                    Enough digits · OK available
                                </p>
                                <NumericKeypad
                                    value={enough}
                                    onValueChange={setEnough}
                                    minLength={4}
                                    busy={busy}
                                    disabled={disabled}
                                    hardwareKeys={false}
                                    aria-label="Pad with enough digits"
                                    onSubmit={setAloneSubmitted}
                                />
                                <label className="flex items-center gap-2 text-sm">
                                    <input
                                        type="checkbox"
                                        checked={busy}
                                        onChange={(event) => setBusy(event.target.checked)}
                                    />{' '}
                                    Busy
                                </label>
                                <label className="flex items-center gap-2 text-sm">
                                    <input
                                        type="checkbox"
                                        checked={disabled}
                                        onChange={(event) => setDisabled(event.target.checked)}
                                    />{' '}
                                    Disabled
                                </label>
                            </div>
                            <div className="grid gap-2">
                                <p className="text-muted-foreground text-xs">
                                    An action in OK&apos;s place
                                </p>
                                <NumericKeypad
                                    value={startValue}
                                    onValueChange={setStartValue}
                                    minLength={4}
                                    hardwareKeys={false}
                                    aria-label="Pad with an action"
                                    action={({ value, ready }) => (
                                        <Button disabled={!ready} onClick={() => setStarted(value)}>
                                            Start
                                        </Button>
                                    )}
                                />
                            </div>
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">
                            Last OK: {aloneSubmitted}. Last start: {started}.
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="A wider pad, and a pad on a card"
                        note="Given a width, the keys share it and keep their height. On a card the focus
                      ring's gap stays the page's colour."
                    >
                        <div className="flex flex-wrap items-start gap-8">
                            <NumericKeypad
                                value={wide}
                                onValueChange={setWide}
                                className="w-80"
                                hardwareKeys={false}
                                aria-label="Wider pad"
                            />
                            <Card className="p-4">
                                <NumericKeypad
                                    value={onCard}
                                    onValueChange={setOnCard}
                                    hardwareKeys={false}
                                    aria-label="Pad on a card"
                                />
                            </Card>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <>
                    <DemoBlock
                        title="With a text field"
                        note="The field and the pad share one model. The field takes `inputMode` none, so a
                      touch screen opens no keyboard of its own over the pad, and a hardware
                      keyboard still types into it. The pad is named after the field. Try 1099."
                    >
                        <div className="grid max-w-xs gap-3">
                            <FormField
                                label="Job number"
                                hint="4 to 6 digits, on the job card."
                                error={jobError}
                            >
                                {(field) => (
                                    <>
                                        <Input
                                            {...field.attrs}
                                            value={job}
                                            onValueChange={(next) => setJob(String(next))}
                                            inputMode="none"
                                        />
                                        <NumericKeypad
                                            value={job}
                                            onValueChange={setJob}
                                            minLength={4}
                                            maxLength={6}
                                            hardwareKeys={false}
                                            labels={{ numericKeypadSubmit: 'Open' }}
                                            aria-labelledby={field.attrs['aria-labelledby']}
                                            onSubmit={openJob}
                                        />
                                    </>
                                )}
                            </FormField>
                            <p className="text-muted-foreground text-xs">Opened: {opened}.</p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="With a PIN field that only shows the value"
                        note="The bench screen's sign-in, at the touch size. This pad takes the digits a
                      hardware keyboard types. OK checks for 800ms; 2468 signs in, any other PIN
                      is refused."
                    >
                        <div data-brix-control-size="touch">
                            <Card className="grid w-fit gap-4 p-6">
                                <div>
                                    <h3 className="text-lg font-semibold">Sign in at the bench</h3>
                                    <p className="text-muted-foreground text-sm">
                                        Enter your four-digit PIN.
                                    </p>
                                </div>
                                <PinField
                                    value={pin}
                                    label="Mechanic PIN"
                                    length={4}
                                    interactive={false}
                                />
                                {wrongPin && (
                                    <p role="alert" className="text-destructive text-sm">
                                        Wrong PIN. Try again.
                                    </p>
                                )}
                                {signedIn && <p className="text-sm">Signed in.</p>}
                                <NumericKeypad
                                    value={pin}
                                    onValueChange={setPin}
                                    maxLength={4}
                                    minLength={4}
                                    busy={checking}
                                    labels={{ numericKeypadSubmit: 'Sign in' }}
                                    aria-label="Mechanic PIN pad"
                                    onSubmit={signIn}
                                />
                            </Card>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Not masked"
                        note="Unmasked, the readout shows the digits, and says them to a screen reader."
                    >
                        <div className="grid w-fit gap-4">
                            <div>
                                <h3 className="font-semibold">Shelf bin</h3>
                                <p className="text-muted-foreground text-sm">
                                    Scan or key the bin number.
                                </p>
                            </div>
                            <PinField
                                value={bin}
                                label="Bin number"
                                length={4}
                                interactive={false}
                                masked={false}
                            />
                            <NumericKeypad
                                value={bin}
                                onValueChange={setBin}
                                maxLength={4}
                                minLength={4}
                                hardwareKeys={false}
                                labels={{ numericKeypadSubmit: 'Find' }}
                                aria-label="Bin number pad"
                                onSubmit={(value) => setFound(`bin ${value}`)}
                            />
                            <p className="text-muted-foreground text-xs">Found: {found}.</p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Choosing a PIN and repeating it"
                        note="One pad and one readout, used twice: the page keeps the first PIN, clears the
                      value, moves the focus to the new title and compares on the second OK."
                    >
                        <div className="grid w-fit gap-4">
                            <div>
                                <h3
                                    ref={stepTitle}
                                    tabIndex={-1}
                                    className="font-semibold outline-none"
                                >
                                    {firstPin === null ? 'Choose your PIN' : 'Repeat the PIN'}
                                </h3>
                                <p className="text-muted-foreground text-sm">
                                    {firstPin === null
                                        ? 'Four digits. You sign in with it at every bench.'
                                        : 'Enter the same four digits again.'}
                                </p>
                            </div>
                            <PinField
                                value={choice}
                                label="New PIN"
                                length={4}
                                interactive={false}
                            />
                            {mismatch && (
                                <p role="alert" className="text-destructive text-sm">
                                    The PINs do not match. Enter the PIN again.
                                </p>
                            )}
                            {matched && (
                                <p className="text-success-on-wash flex items-center gap-1.5 text-sm">
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                        className="size-4 shrink-0"
                                    >
                                        <path d="M20 6 9 17l-5-5" />
                                    </svg>
                                    The PINs match
                                </p>
                            )}
                            <NumericKeypad
                                value={choice}
                                onValueChange={setChoice}
                                maxLength={4}
                                minLength={4}
                                hardwareKeys={false}
                                labels={{
                                    numericKeypadSubmit: firstPin === null ? 'Next' : 'Save',
                                }}
                                aria-label="New PIN pad"
                                onSubmit={choose}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { NumericKeypad, PinField } from '@noix-dev/brix-react';

<PinField value={pin} length={4} interactive={false} />
<NumericKeypad value={pin} onValueChange={setPin} maxLength={4} minLength={4} onSubmit={signIn} />

The pad takes a hardware keyboard's digits while it is mounted; pass \`hardwareKeys={false}\`
to every pad but one. It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
