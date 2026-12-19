<script setup lang="ts">
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { cn } from '~/lib/utils'
import plusIcon from '../../../public/icons/faq-accordion-plus.svg?raw'
import minusIcon from '../../../public/icons/faq-accordion-minus.svg?raw'

export type FaqType = 'installment' | 'collaboration' | 'other'

export interface FaqItem {
  question: string
  answer: string
  /** Matches a `ChipItem.id` so the FAQ list can be filtered by category. */
  categoryId?: string
  /** `FaqResource.type` (2026-12-16): badge + type filter. */
  type?: FaqType
}

const faqTypeLabels: Record<FaqType, string> = {
  installment: 'اقساطی',
  collaboration: 'همکاری',
  other: 'سایر',
}

const props = withDefaults(defineProps<{
  items: FaqItem[]
  defaultOpen?: number
  /** Remove the built-in horizontal padding (use when the parent already provides a gutter). */
  flush?: boolean
  class?: string
}>(), {
  defaultOpen: -1,
  flush: false,
  class: '',
})

const defaultValue = ref(props.defaultOpen >= 0 ? `item-${props.defaultOpen}` : '')
</script>

<template>
  <Accordion
    v-model="defaultValue"
    type="single"
    collapsible
    :class="cn('w-full', props.class)"
  >
    <AccordionItem
      v-for="(item, i) in items"
      :key="i"
      :value="`item-${i}`"
      class="border-T-400"
    >
      <AccordionTrigger :class="cn('group py-5 hover:no-underline', props.flush ? 'px-4 lg:px-0' : 'px-1')">
        <div class="flex flex-1 items-center justify-between gap-4">
          <UiTypography
            as="span"
            size="xl"
            weight="semibold"
            color="default"
            class="leading-[24px]"
          >
            {{ item.question }}
          </UiTypography>
          <span
            v-if="item.type"
            class="shrink-0 rounded-full bg-T-200 px-2.5 py-1 text-[11.5px] font-medium text-T-800"
          >
            {{ faqTypeLabels[item.type] }}
          </span>
        </div>

        <template #icon>
          <span
            class="flex size-8 shrink-0 items-center justify-center text-T-900"
          >
            <span
              class="[&>svg]:block [&>svg]:size-5 group-data-[state=open]:hidden"
              aria-hidden="true"
              v-html="plusIcon"
            />
            <span
              class="hidden [&>svg]:block [&>svg]:size-5 group-data-[state=open]:block"
              aria-hidden="true"
              v-html="minusIcon"
            />
          </span>
        </template>
      </AccordionTrigger>
      <AccordionContent :class="props.flush ? 'px-4 lg:px-0' : 'px-1'">
        <UiTypography
          as="p"
          size="lg"
          weight="regular"
          color="emphasis"
          class="max-w-[860px] pb-5 leading-[26px]"
        >
          {{ item.answer }}
        </UiTypography>
      </AccordionContent>
    </AccordionItem>
  </Accordion>
</template>
