import { BlockingScreen } from '@noix-dev/brix-react';

export function Example() {
    return (
        <BlockingScreen
            title="Back shortly"
            message="The booking system is being serviced. Bookings made before 09:00 are safe."
        />
    );
}
