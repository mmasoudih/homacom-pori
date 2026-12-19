<script setup lang="ts">
import type { InsuranceOption, ProductDetail } from '~/data/product'
import { formatPriceFa } from '~/utils/format'

const props = withDefaults(
  defineProps<{
    open: boolean
    insurance: ProductDetail['insurance']
    options?: InsuranceOption[]
  }>(),
  { options: () => [] },
)

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const dialogShell
  = 'max-lg:top-auto! max-lg:bottom-0! max-lg:start-0! max-lg:translate-x-0! max-lg:translate-y-0! max-lg:w-full! max-lg:max-w-full! max-lg:rounded-b-none! max-lg:rounded-t-2xl! max-lg:pb-[env(safe-area-inset-bottom)] max-lg:data-[state=open]:slide-in-from-bottom-full! max-lg:data-[state=closed]:slide-out-to-bottom-full! max-lg:data-[state=open]:zoom-in-100! max-lg:data-[state=closed]:zoom-out-100! max-lg:data-[state=open]:fade-in-100! max-lg:data-[state=closed]:fade-out-100! max-lg:duration-300!'
</script>

<template>
  <UiDialog :open="open" @update:open="emit('update:open', $event)">
    <UiDialogContent
      :class="dialogShell"
      overlay-class="bg-[#1D1D1F]/45"
      :show-close-button="false"
      class="flex max-w-[543px] flex-col gap-0 rounded-3xl border-0 bg-white p-0 shadow-none lg:h-[592px] lg:max-h-[92vh] lg:max-w-[543px]"
    >
      <!-- Header -->
      <div class="flex h-[71px] shrink-0 items-center gap-3 px-6">
        <div class="flex min-w-0 flex-1 flex-col gap-[5px]">
          <UiDialogTitle as-child>
            <UiTypography as="h2" size="xl" weight="bold">
              {{ props.insurance.title || 'بیمه' }}
            </UiTypography>
          </UiDialogTitle>
        </div>

        <UiDialogClose
          class="flex size-5 shrink-0 items-center justify-center transition-opacity hover:opacity-70"
          aria-label="بستن"
        >
          <img src="/icons/product-detail/xmark-20.svg" alt="" class="size-5">
        </UiDialogClose>
      </div>

      <div class="mx-6 h-px shrink-0 bg-T-400" />

      <!-- Body -->
      <div class="flex min-h-0 flex-1 flex-col gap-[14px] overflow-y-auto px-6 pt-[31px] pb-6 max-lg:max-h-[58vh] max-lg:px-4 max-lg:pt-5">
        <template v-if="props.options.length">
          <UiTypography as="h3" size="xl" weight="medium" class="shrink-0 pl-8">
            جزئیات بیمه‌های این کالا
          </UiTypography>

          <div class="flex flex-col gap-3">
            <article
              v-for="option in props.options"
              :key="option.id"
              class="flex flex-col gap-2 rounded-2xl border border-T-300 p-4"
            >
              <h4 class="text-[13.5px] font-bold text-T-900">{{ option.name }}</h4>
              <p v-if="option.description" class="text-[12.5px] leading-[24px] text-T-800">
                {{ option.description }}
              </p>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-T-700">
                <span v-if="option.price > 0">
                  حق بیمه: <span class="font-bold text-T-900">{{ formatPriceFa(option.price) }} تومان</span>
                </span>
                <span v-if="option.percentage">درصد از قیمت کالا: <span class="font-medium text-T-900">٪{{ option.percentage }}</span></span>
                <span v-if="option.insuranceAmount">سقف پوشش: <span class="font-medium text-T-900">{{ formatPriceFa(option.insuranceAmount) }} تومان</span></span>
                <span v-if="option.maxProductPrice">حداکثر قیمت کالا: <span class="font-medium text-T-900">{{ formatPriceFa(option.maxProductPrice) }} تومان</span></span>
              </div>
            </article>
          </div>
        </template>

        <template v-else-if="props.insurance.paragraphs.length">
          <UiTypography as="h3" size="xl" weight="medium" class="shrink-0 pl-8">
            جزئیات {{ props.insurance.title }}
          </UiTypography>

          <div class="flex flex-col">
            <UiTypography
              v-for="(paragraph, i) in props.insurance.paragraphs"
              :key="i"
              as="p"
              size="lg"
              color="emphasis"
              class="leading-[33.6px]"
            >
              {{ paragraph }}
            </UiTypography>
          </div>
        </template>

        <p v-else class="text-[12.5px] leading-[24px] text-T-700">
          برای این کالا بیمه‌ای تعریف نشده است.
        </p>
      </div>
    </UiDialogContent>
  </UiDialog>
</template>
