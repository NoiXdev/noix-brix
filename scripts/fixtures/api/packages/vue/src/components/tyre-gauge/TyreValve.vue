<script setup lang="ts">
import type { DropdownMenuSubContentProps } from 'reka-ui';
import { DropdownMenuSubContent } from 'reka-ui';

/** The valve beside a tyre's gauge, in a panel of its own. */

defineProps<Pick<DropdownMenuSubContentProps, 'prioritizePosition'>>();
</script>

<template>
    <DropdownMenuSubContent>
        <slot />
    </DropdownMenuSubContent>
</template>
