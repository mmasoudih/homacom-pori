<script setup lang="ts">
import { IconShoppingCart, IconUser } from '@tabler/icons-vue'
import type { Seller } from '~/data/product'
import { formatPriceFa } from '~/utils/format'
import { cn } from '~/lib/utils'

const props = withDefaults(
  defineProps<{
    sellers: Seller[]
    class?: string
  }>(),
  { class: '' },
)

const emit = defineEmits<{
  'add-to-cart': [seller: Seller]
}>()

function paymentLabel(seller: Seller) {
  if (seller.typeLabel) return seller.typeLabel
  if (seller.type === 'credit') return 'اعتباری'
  if (seller.type === 'installment') return 'اقساطی'
  return 'نقدی'
}

function addToCart(seller: Seller) {
  if (seller.inStock === false) return
  emit('add-to-cart', seller)
}
</script>

<template>
  <section v-if="sellers.length" :class="cn('flex w-full flex-col gap-4', props.class)">
    <h2 class="text-[16px] font-bold text-T-900">فروشندگان طرف قرارداد اقساطی و اعتباری:</h2>

    <div class="flex flex-col gap-3 rounded-2xl border border-T-300 bg-T-50 p-4">
      <article
        v-for="seller in sellers"
        :key="seller.id"
        class="flex flex-col gap-3 rounded-xl bg-T-200 px-5 py-3.5"
      >
        <div class="flex items-center gap-6">
          <!-- Identity -->
          <div class="flex shrink-0 items-center gap-2.5">
            <span class="text-[13.5px] font-bold text-T-900">{{ seller.name }}</span>
            <span
              class="flex h-[26px] items-center gap-1 rounded-full bg-[#EAECFF] px-3 text-[11.5px] font-medium text-[#5A6AFF]"
            >
              <IconUser class="size-3.5" />
              {{ paymentLabel(seller) }}
            </span>
            <span
              v-if="seller.inStock === false"
              class="flex h-[26px] items-center rounded-full bg-T-300 px-3 text-[11.5px] font-medium text-T-700"
            >
              ناموجود
            </span>
          </div>

          <!-- Guarantee -->
          <span class="flex-1 text-center text-[12.5px] text-T-700">{{ seller.creditLabel }}</span>

          <!-- Price -->
          <div class="flex shrink-0 flex-col items-start gap-0.5">
            <div v-if="seller.oldPrice" class="flex items-center gap-1.5">
              <span class="text-[12px] text-T-600 line-through">{{ formatPriceFa(seller.oldPrice) }}</span>
              <span
                v-if="seller.discount"
                class="flex h-[20px] items-center rounded-full bg-R-300 px-2 text-[10.5px] font-extrabold text-white"
              >
                ٪{{ seller.discount }}
              </span>
            </div>
            <span class="flex items-baseline gap-1">
              <span class="text-[14px] font-extrabold text-T-900">{{ formatPriceFa(seller.price) }}</span>
              <span class="text-[10.5px] text-T-700">تومان</span>
            </span>
            <span v-if="seller.priceLabel" class="text-[10.5px] text-T-600">{{ seller.priceLabel }}</span>
          </div>

          <!-- CTA -->
          <button
            type="button"
            class="flex h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-R-300 px-6 text-[13px] font-bold text-white transition-colors hover:bg-R-400 disabled:cursor-not-allowed disabled:bg-T-400 disabled:text-T-700"
            :disabled="seller.inStock === false"
            @click="addToCart(seller)"
          >
            <IconShoppingCart class="size-4.5" />
            {{ seller.inStock === false ? 'ناموجود' : 'افزودن به سبد خرید' }}
          </button>
        </div>

        <!-- Payment groups (cash / credit / installment / bank) -->
        <div v-if="seller.paymentGroups?.length" class="flex flex-wrap items-center gap-2">
          <span
            v-for="group in seller.paymentGroups"
            :key="`${group.id ?? group.title}`"
            class="flex h-[28px] items-center gap-1.5 rounded-lg border border-T-300 bg-T-50 px-2.5 text-[11px] text-T-700"
          >
            <span class="font-medium text-T-900">{{ group.title }}</span>
            <span v-if="group.percentage" class="text-T-600">٪{{ group.percentage }}</span>
            <span>{{ formatPriceFa(group.price) }} تومان</span>
          </span>
        </div>

        <!-- Stock details: store / warranty / inventory / max -->
        <div class="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11.5px] text-T-700">
          <span v-for="item in seller.info" :key="item.label">
            {{ item.label }}: <span class="font-medium text-T-900">{{ item.value }}</span>
          </span>
        </div>
      </article>
    </div>
  </section>
</template>
