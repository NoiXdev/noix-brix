<script setup lang="ts">
import { createSessionMonitor, IdleTimer, SessionDialogs } from '@noix-dev/brix-vue';
import { onBeforeUnmount, onMounted } from 'vue';

// The three requests are the application's own; each one here stands in for a call to the server.
const session = createSessionMonitor({
    storageKey: 'workshop.session',
    keepAlive: async () => 30,
    logout: async () => {},
    signInAgain: () => {},
});

onMounted(() => session.start(30));
onBeforeUnmount(session.stop);
</script>

<template>
    <IdleTimer :remaining-ms="session.remainingMs.value" />
    <SessionDialogs
        :phase="session.phase.value"
        :remaining-ms="session.remainingMs.value"
        :reason="session.reason.value"
        @stay="session.stayLoggedIn()"
        @logout="session.logoutNow()"
        @sign-in="session.signInAgain()"
    />
</template>
