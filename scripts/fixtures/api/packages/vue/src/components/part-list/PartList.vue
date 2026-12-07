<script setup lang="ts">
/**
 * The parts on the shelf for one repair job, one per line.
 *
 * @slot row:<part> { part: string } - One line of the list, per part.
 * @slot default - - The rows a caller draws itself.
 */
</script>

<template>
    <ul><slot /></ul>
</template>
