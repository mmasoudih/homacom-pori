<script setup lang="ts">
import { computed } from 'vue'
import { IconX, IconPlus, IconMinus, IconChevronDown } from '@tabler/icons-vue'
import type { ProductDetail } from '~/data/product'
import { sanitizeHtml } from '~/utils/html'

const props = withDefaults(
  defineProps<{
    open: boolean
    product: ProductDetail
    mode: 'review' | 'specs'
  }>(),
  {},
)

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const review = computed(() => props.product.review)
const reviewHtml = computed(() => sanitizeHtml(props.product.review.html))
const hasReview = computed(() =>
  !!reviewHtml.value
  || review.value.intro.length > 0
  || !!review.value.image
  || (review.value.quickLook?.length ?? 0) > 0
  || (review.value.strengths?.length ?? 0) > 0
  || (review.value.weaknesses?.length ?? 0) > 0,
)
const specs = computed(() => props.product.specGroups)

const dialogShell
  = 'top-0! start-0! translate-x-0! translate-y-0! w-full! max-w-full! h-[100dvh]! max-h-[100dvh]! rounded-none! flex! flex-col!'
</script>

<template>
  <UiDialog :open="open" @update:open="emit('update:open', $event)">
    <UiDialogContent
      :class="dialogShell"
      :show-close-button="false"
      class="max-w-[402px] gap-0 rounded-2xl p-0 lg:max-w-[402px]"
    >
      <!-- Header -->
      <div class="flex items-center justify-between border-b border-T-300 px-4 py-3.5">
        <UiDialogTitle class="text-[15px] font-bold text-T-900">
          {{ mode === 'review' ? 'نقد و بررسی' : 'مشخصات فنی' }}
        </UiDialogTitle>
        <UiDialogClose
          class="flex size-9 items-center justify-center text-T-600 transition-colors hover:text-T-900"
          aria-label="بستن"
        >
          <IconX class="size-5" />
        </UiDialogClose>
      </div>

      <!-- ============================ Review ============================ -->
      <div v-if="mode === 'review'" class="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-5">
        <template v-if="hasReview">
          <h2 v-if="review.title" class="text-[14px] font-bold text-T-900">{{ review.title }}</h2>

          <p
            v-for="(paragraph, i) in review.intro"
            :key="i"
            class="text-[13px] leading-[28px] text-T-800"
          >
            {{ paragraph }}
          </p>

          <div
            v-if="reviewHtml"
            class="review-html text-[13px] leading-[28px] text-T-800"
            v-html="reviewHtml"
          />

          <img
            v-if="review.image"
            :src="review.image"
            :alt="review.imageAlt || review.title"
            class="h-auto w-full rounded-2xl object-cover"
          >

          <template v-if="review.quickLook?.length">
            <p class="text-[13px] font-bold text-T-900">ویژگی‌های کلیدی این کالا:</p>
            <p v-if="review.quickLookTitle" class="text-[12.5px] text-T-800">{{ review.quickLookTitle }}</p>

            <ul class="flex flex-col gap-2 ps-5">
              <li
                v-for="item in review.quickLook"
                :key="item"
                class="list-disc text-[12.5px] leading-[24px] marker:text-T-600"
              >
                {{ item }}
              </li>
            </ul>
          </template>

          <div v-if="review.strengths?.length || review.weaknesses?.length" class="flex flex-col gap-3">
            <div v-if="review.strengths?.length" class="flex flex-col gap-2">
              <h3 v-if="review.strengthsTitle" class="text-[13px] font-bold text-[#3BB77E]">{{ review.strengthsTitle }}</h3>
              <ul class="flex flex-col gap-1.5">
                <li
                  v-for="item in review.strengths"
                  :key="item"
                  class="flex items-start gap-2 text-[12px] leading-[20px] text-T-700"
                >
                  <IconPlus class="mt-0.5 size-3.5 shrink-0 text-[#3BB77E]" />
                  {{ item }}
                </li>
              </ul>
            </div>
            <div v-if="review.weaknesses?.length" class="flex flex-col gap-2">
              <h3 v-if="review.weaknessesTitle" class="text-[13px] font-bold text-R-300">{{ review.weaknessesTitle }}</h3>
              <ul class="flex flex-col gap-1.5">
                <li
                  v-for="item in review.weaknesses"
                  :key="item"
                  class="flex items-start gap-2 text-[12px] leading-[20px] text-T-700"
                >
                  <IconMinus class="mt-0.5 size-3.5 shrink-0 text-R-300" />
                  {{ item }}
                </li>
              </ul>
            </div>
          </div>
        </template>

        <p v-else class="text-[12.5px] text-T-700">نقد و بررسی برای این کالا ثبت نشده است.</p>
      </div>

      <!-- ============================ Specs ============================= -->
      <div v-else class="flex flex-1 flex-col gap-6 overflow-y-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-5">
        <section
          v-for="group in specs"
          :key="group.title"
          class="flex flex-col gap-2"
        >
          <h2 class="text-[13.5px] font-bold text-T-900">{{ group.title }}</h2>
          <div class="overflow-hidden rounded-xl">
            <div
              v-for="(row, i) in group.rows"
              :key="row.label"
              class="flex flex-col gap-1 px-4 py-3"
              :class="[i % 2 === 0 ? 'bg-R-10/60' : 'bg-T-50', i > 0 && 'mt-px']"
            >
              <span class="text-[11.5px] text-T-700">{{ row.label }}</span>
              <span class="text-[13px] font-medium text-T-900">{{ row.value }}</span>
            </div>
          </div>
        </section>

        <button
          v-if="product.specsMoreCount"
          type="button"
          class="flex items-center gap-1 self-start text-[12px] font-medium text-R-300"
        >
          <IconChevronDown class="size-4" />
          {{ product.specsMoreCount }} مشخصات بیشتر
        </button>
      </div>
    </UiDialogContent>
  </UiDialog>
</template>

<style scoped>
.review-html :deep(p) {
  margin: 0 0 0.75rem;
}

.review-html :deep(p:last-child) {
  margin-bottom: 0;
}

.review-html :deep(ul) {
  margin: 0.5rem 0;
  padding-inline-start: 1.25rem;
  list-style: disc;
}

.review-html :deep(ol) {
  margin: 0.5rem 0;
  padding-inline-start: 1.25rem;
  list-style: decimal;
}

.review-html :deep(li) {
  margin-bottom: 0.25rem;
}

.review-html :deep(h1),
.review-html :deep(h2),
.review-html :deep(h3),
.review-html :deep(h4) {
  margin: 0.75rem 0 0.4rem;
  font-weight: 700;
  color: #1d1d1f;
}

.review-html :deep(strong),
.review-html :deep(b) {
  font-weight: 700;
  color: #1d1d1f;
}

.review-html :deep(a) {
  color: #ef233c;
  text-decoration: underline;
}

.review-html :deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: 0.75rem;
  margin: 0.75rem auto;
  display: block;
}
</style>
