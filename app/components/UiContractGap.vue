<script setup lang="ts">
/**
 * Marks a spot where the UI is missing data the 2026-12 backend contract
 * does not (yet) expose. Deliberately loud and greppable: the backend dev can
 * search either `contract-gap` or the `field` name to find every affected spot.
 */
withDefaults(
  defineProps<{
    /** Backend field/resource the UI is waiting for. */
    field: string
    /** Optional short explanation shown in the tooltip. */
    note?: string
  }>(),
  { note: '' },
)
</script>

<template>
  <span
    class="contract-gap inline-flex items-center gap-1.5 rounded-md border border-dashed border-red-500 bg-red-500/10 px-2 py-0.5 text-[11px] font-semibold text-red-700"
    :title="`Backend contract gap: ${field}${note ? ` — ${note}` : ''}`"
    :data-contract-gap="field"
  >
    <span aria-hidden="true" class="grid size-3.5 place-items-center rounded-full bg-red-500 text-[9px] text-white">!</span>
    <slot>{{ field }}</slot>
  </span>
</template>
