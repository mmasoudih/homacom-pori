<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import type { ExpertReview } from '~/data/product'
import { cn } from '~/lib/utils'
import { DESKTOP_MEDIA_QUERY } from '~/utils/breakpoints'
import { sanitizeHtml } from '~/utils/html'

const props = withDefaults(
  defineProps<{
    id?: string
    review: ExpertReview
    showMoreCount?: number
    class?: string
  }>(),
  { id: 'product-review', showMoreCount: 0, class: '' },
)

const emit = defineEmits<{
  'show-more': []
}>()

const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY)
/**
 * Desktop collapses inline (design «Frame 3115» on the Mobile page): the
 * collapsed preview is header + title + body text + «مشاهده بیشتر»; the image
 * and the quick-look list only appear once expanded. Mobile keeps the sheet.
 */
const expanded = ref(false)
const showExtras = computed(() => !isDesktop.value || expanded.value)
const sanitizedHtml = computed(() => sanitizeHtml(props.review.html))
const hasReview = computed(() =>
  !!sanitizedHtml.value
  || props.review.intro.length > 0
  || !!props.review.image,
)

function onShowMore() {
  if (isDesktop.value) expanded.value = !expanded.value
  else emit('show-more')
}
</script>

<template>
  <section :id="props.id" :class="cn('flex w-full scroll-mt-24 flex-col gap-4 lg:scroll-mt-6 lg:gap-5', props.class)">
    <!-- Section header: accent mark + 18/22 title (design «Frame 3175») -->
    <div class="flex items-center gap-2 lg:h-[22px] lg:gap-2">
      <span class="h-[18px] w-1 rounded-full bg-R-300 lg:hidden" />

      <img
        src="/icons/product-detail/spec-accent-20.svg"
        alt=""
        class="hidden h-5 w-[13px] shrink-0 lg:block"
      >

      <h2 class="text-[16px] font-bold text-T-900 lg:text-[18px] lg:leading-[22px]">نقد و بررسی</h2>
    </div>

    <!-- Article (design «Frame 3115») -->
    <article v-if="hasReview" class="flex flex-col gap-4 lg:gap-5">
      <h3
        v-if="review.title"
        class="text-[16px] font-bold leading-[30px] text-T-900 lg:text-[18px] lg:leading-[22px]"
      >
        {{ review.title }}
      </h3>

      <div class="flex flex-col gap-4 lg:gap-0">
        <p
          v-for="(paragraph, i) in review.intro"
          :key="i"
          class="text-[13px] leading-[30px] text-T-800 lg:text-[16px] lg:leading-[38.4px]"
        >
          {{ paragraph }}
        </p>

        <div
          v-if="sanitizedHtml"
          class="review-html text-[13px] leading-[30px] text-T-800 lg:text-[16px] lg:leading-[38.4px]"
          :class="!showExtras && 'line-clamp-[10] overflow-hidden'"
          v-html="sanitizedHtml"
        />

        <template v-if="showExtras">
          <img
            v-if="review.image"
            :src="review.image"
            :alt="review.imageAlt || review.title"
            class="mx-auto h-auto w-full rounded-2xl object-cover lg:my-[30px] lg:h-[342px] lg:w-[608px] lg:max-w-none lg:rounded-[20px] lg:object-contain"
          >

          <template v-if="review.quickLook?.length">
            <p
              v-if="review.quickLookTitle"
              class="text-[14px] font-bold text-T-900 lg:text-[16px] lg:font-semibold lg:leading-[38.4px]"
            >
              {{ review.quickLookTitle }}
            </p>

            <ul class="flex flex-col gap-2 ps-6 lg:gap-0 lg:ps-[30px]">
              <li
                v-for="item in review.quickLook"
                :key="item"
                class="list-disc text-[13px] leading-[28px] marker:text-T-600 lg:text-[16px] lg:leading-[38.4px] lg:text-T-800 lg:marker:text-T-800"
              >
                {{ item }}
              </li>
            </ul>
          </template>
        </template>
      </div>

      <!-- «مشاهده بیشتر»: right aligned, 12.5 bold with the exported chevron on its left -->
      <button
        v-if="showMoreCount || isDesktop"
        type="button"
        class="flex items-center gap-1 self-start text-[13px] font-medium text-R-300 transition-colors hover:text-R-400 lg:text-[12.5px] lg:font-bold"
        @click="onShowMore"
      >
        <span>{{ expanded ? 'مشاهده کمتر' : 'مشاهده بیشتر' }}</span>
        <img
          src="/icons/product-detail/angle-down-14.svg"
          alt=""
          class="size-4 transition-transform lg:size-3.5"
          :class="expanded && 'rotate-180'"
        >
      </button>
    </article>

    <p v-else class="text-[13px] text-T-700">نقد و بررسی برای این کالا ثبت نشده است.</p>
  </section>
</template>

<style scoped>
.review-html :deep(p) {
  margin: 0 0 1rem;
}

.review-html :deep(p:last-child) {
  margin-bottom: 0;
}

.review-html :deep(ul) {
  margin: 0.75rem 0;
  padding-inline-start: 1.5rem;
  list-style: disc;
}

.review-html :deep(ol) {
  margin: 0.75rem 0;
  padding-inline-start: 1.5rem;
  list-style: decimal;
}

.review-html :deep(li) {
  margin-bottom: 0.35rem;
}

.review-html :deep(h1),
.review-html :deep(h2),
.review-html :deep(h3),
.review-html :deep(h4) {
  margin: 1rem 0 0.5rem;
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
  border-radius: 1rem;
  margin: 1rem auto;
  display: block;
}
</style>
