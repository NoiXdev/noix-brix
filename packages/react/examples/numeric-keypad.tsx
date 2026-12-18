import { NumericKeypad, PinField } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [pin, setPin] = useState('');
    const [wrong, setWrong] = useState(false);

    function signIn(value: string) {
        setWrong(value !== '2468');
        setPin('');
    }

    return (
        <>
            <PinField value={pin} label="Mechanic PIN" length={4} interactive={false} />
            {wrong && <p role="alert">Wrong PIN. Try again.</p>}
            <NumericKeypad
                value={pin}
                onValueChange={setPin}
                maxLength={4}
                minLength={4}
                onSubmit={signIn}
            />
        </>
    );
}
