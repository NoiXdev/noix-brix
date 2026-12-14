<script setup lang="ts">
import { groupText } from '@noix-dev/brix-core';
import { CopyField, Disclosure } from '@noix-dev/brix-vue';
import { QrCode } from '@noix-dev/brix-vue/qr-code';

// A demo key for the workshop's sign-in app, and the link the app reads from the code.
const key = 'DEMO2345BIKE7ABC';
const link = `otpauth://totp/Workshop:mara?secret=${key}&issuer=Workshop`;
</script>

<template>
    <QrCode :value="link" label="Code for the sign-in app" />
    <p>Scan this code with the sign-in app on your phone.</p>
    <Disclosure summary="Can't scan?">
        <p>Enter this key in the app instead.</p>
        <CopyField :value="key" :display="groupText(key, 4)" label="Copy the key" />
    </Disclosure>
</template>
