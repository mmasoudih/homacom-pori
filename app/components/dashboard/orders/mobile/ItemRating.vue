<script setup lang="ts">
import type { Component } from 'vue'
import {
  IconCheck,
  IconMessagePlus,
  IconMoodAngry,
  IconMoodHappy,
  IconMoodHeart,
  IconMoodNeutral,
  IconMoodSad,
} from '@tabler/icons-vue'
import { toast } from 'vue-sonner'
import type { OrderItem } from '~/data/orders'

const props = defineProps<{
  item: OrderItem
}>()

const moods: { key: NonNullable<OrderItem['rating']>; icon: Component; label: string; score: number }[] = [
  { key: 'angry', icon: IconMoodAngry, label: 'خیلی بد', score: 1 },
  { key: 'sad', icon: IconMoodSad, label: 'بد', score: 2 },
  { key: 'neutral', icon: IconMoodNeutral, label: 'معمولی', score: 3 },
  { key: 'happy', icon: IconMoodHappy, label: 'خوب', score: 4 },
  { key: 'love', icon: IconMoodHeart, label: 'عالی', score: 5 },
]

const rating = ref(props.item.rating ?? null)
const commentOpen = ref(false)

watch(
  () => props.item.rating,
  value => (rating.value = value ?? null),
)

const selectedMood = computed(() => moods.find(mood => mood.key === rating.value))

const commentProduct = computed(() => ({
  title: props.item.title,
  images: [{ src: props.item.image }],
}))

const initialCommentRating = computed(() => selectedMood.value?.score ?? 0)

function comment() {
  if (!props.item.productId) {
    toast.error('ثبت دیدگاه برای این کالا در دسترس نیست.')
    return
  }
  commentOpen.value = true
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <span class="text-[12px] text-T-600">امتیاز دهید:</span>
        <div class="flex items-center gap-1.5">
          <button
            v-for="mood in moods"
            :key="mood.key"
            type="button"
            class="transition-transform hover:scale-110"
            :class="rating === mood.key ? 'text-primary' : rating === null ? 'text-T-500' : 'text-T-300'"
            :aria-label="mood.label"
            @click="rating = mood.key"
          >
            <component :is="mood.icon" class="size-6" />
          </button>
        </div>
      </div>

      <span v-if="selectedMood" class="flex items-center gap-1 text-[12px] font-semibold text-primary">
        {{ selectedMood.label }}
        <IconCheck class="size-4" />
      </span>
    </div>

    <button
      type="button"
      class="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary text-[13px] font-bold text-primary transition-colors hover:bg-R-50"
      @click="comment"
    >
      {{ item.commented ? 'مشاهده دیدگاه' : 'افزودن دیدگاه' }}
      <IconMessagePlus class="size-4" />
    </button>

    <ProductDetailCommentDialog
      v-model:open="commentOpen"
      :product="commentProduct"
      :product-id="item.productId ?? null"
      :initial-rating="initialCommentRating"
    />
  </div>
</template>
