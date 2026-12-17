import { Avatar, AvatarGroup, PresenceChip } from '@noix-dev/brix-react';

const bench = [
    { name: 'Nadia Kraus' },
    { name: 'Finn Weber' },
    { name: 'Lea Brandt' },
    { name: 'Ole Jansen' },
    { name: 'Mira Holm' },
];

export function Example() {
    return (
        <>
            <Avatar name="Nadia Kraus" presence="available" />
            <PresenceChip presence="busy" />
            <AvatarGroup people={bench} />
        </>
    );
}
