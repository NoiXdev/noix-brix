import { AppearancePicker } from '@noix-dev/brix-react';

export function Example() {
    return <AppearancePicker themes={['kingfisher', 'graphite']} storagePrefix="workshop" />;
}
