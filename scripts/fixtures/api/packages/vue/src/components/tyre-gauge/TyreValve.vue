<script setup lang="ts">
import type { DropdownMenuSubContentEmits, DropdownMenuSubContentProps } from 'reka-ui';
import { DropdownMenuSubContent } from 'reka-ui';

/** The valve beside a tyre's gauge, in a panel of its own. */

defineProps<Pick<DropdownMenuSubContentProps, 'prioritizePosition'>>();
defineEmits<DropdownMenuSubContentEmits>();
</script>

<template>
    <DropdownMenuSubContent>
        <slot />
    </DropdownMenuSubContent>
</template>
