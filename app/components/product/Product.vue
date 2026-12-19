<script setup lang="ts">
import type { ClassValue } from 'clsx'
import { IconArrowsLeftRight, IconHeart, IconHeartFilled } from '@tabler/icons-vue'
import { toast } from 'vue-sonner'
import type { Product, ProductTone, ProductVariant } from '~/utils/product'
import { discountBadgeClass, normalizeColors, resolveDiscount, toNumber } from '~/utils/product'
import { toPersianDigits } from '~/utils/format'
import { cn } from '~/lib/utils'

const props = withDefaults(
  defineProps<{
    product: Product
    variant?: ProductVariant
    tone?: ProductTone
    /** Extra classes on the image container (e.g. `bg-T-50` on colored sections). */
    imageClass?: string
    /** Color `value` that should render as selected (adds a ring). */
    selectedColor?: string
    /** Optional label rendered inside the countdown chip. */
    countdownLabel?: string
    /** Where the discount badge renders: over the image (default) or inline beside the price. */
    discountPlacement?: 'image' | 'inline'
    /** Inline discount chip size. `lg`: 42×25, `sm`: 30×16.5. */
    badgeSize?: 'sm' | 'lg'
    showColors?: boolean
    showTitle?: boolean
    showDiscount?: boolean
    showOriginalPrice?: boolean
    showCountdown?: boolean
    /** Renders a compare toggle in the image corner (vertical variant only). */
    showCompare?: boolean
    /** Renders the favourite heart when the list payload supplied `is_favorite`. */
    showFavorite?: boolean
    /** When set, the card renders as a link pointing to this route. */
    href?: string
    class?: ClassValue
  }>(),
  {
    variant: 'vertical',
    tone: 'default',
    imageClass: '',
    selectedColor: '',
    countdownLabel: '',
    discountPlacement: 'image',
    badgeSize: 'lg',
    showColors: undefined,
    showTitle: undefined,
    showDiscount: undefined,
    showOriginalPrice: undefined,
    showCountdown: undefined,
    showCompare: false,
    showFavorite: false,
    href: '',
    class: '',
  },
)

// Renders as a NuxtLink when `href` is provided, otherwise a plain article.
const cardTag = computed(() => (props.href ? resolveComponent('NuxtLink') : 'article'))
const cardLinkAttrs = computed(() => (props.href ? { to: props.href } : {}))

// --- Variant defaults ------------------------------------------------------

const variantDefaults: Record<
  ProductVariant,
  { colors: boolean, title: boolean, discount: boolean, originalPrice: boolean }
> = {
  vertical: { colors: true, title: true, discount: true, originalPrice: true },
  horizontal: { colors: false, title: true, discount: true, originalPrice: true },
  minimal: { colors: false, title: false, discount: true, originalPrice: true },
}

const showColors = computed(() => props.showColors ?? variantDefaults[props.variant].colors)
const showTitle = computed(() => props.showTitle ?? variantDefaults[props.variant].title)
const showDiscount = computed(() => props.showDiscount ?? variantDefaults[props.variant].discount)
const showOriginalPrice = computed(
  () => props.showOriginalPrice ?? variantDefaults[props.variant].originalPrice,
)
// Vertical shows the countdown automatically when an expiry exists; other
// variants only when explicitly enabled.
const showCountdown = computed(() => {
  if (props.showCountdown != null) return props.showCountdown
  return props.variant === 'vertical' && !!props.product.discountExpiresAt
})

// --- Normalized product data ----------------------------------------------

const unavailable = computed(() => !!props.product.unavailable)
const price = computed(() => toNumber(props.product.price))
const originalPrice = computed(() =>
  props.product.oldPrice != null ? toNumber(props.product.oldPrice) : undefined,
)
const discount = computed(() =>
  resolveDiscount(props.product.discount, price.value, originalPrice.value),
)
const hasDiscount = computed(() => discount.value != null && discount.value > 0)
const colors = computed(() => normalizeColors(props.product.colors))

// --- Tone helpers ----------------------------------------------------------

const toneTitle = computed(() => (props.tone === 'inverted' ? 'text-white' : 'text-T-900'))
const swatchBorder = computed(() =>
  props.tone === 'inverted' ? 'border-white/40' : 'border-T-500',
)
// Card surface: white bg + T-400 border for the default tone; transparent on
// colored (inverted) sections so the section bg shows through.
const cardSurface = computed(() =>
  props.tone === 'inverted' ? '' : 'bg-T-50 border border-T-400',
)
// When true, the discount badge moves out of the image into a row beside the price.
const inlineDiscount = computed(() => props.discountPlacement === 'inline')
// Inline discount chip sizing: 38×21 on mobile, with the reviewed desktop
// dimensions (42×25, and 30×16.5 for the small variant) restored at `lg`.
const inlineBadgeSizeClass = computed(() =>
  props.badgeSize === 'sm'
    ? 'lg:w-[30px] lg:h-[16.5px] lg:rounded-full'
    : 'w-[38px] h-[21px] lg:w-[42px] lg:h-[25px] lg:rounded-[16px]',
)

// --- Compare toggle (vertical variant) ------------------------------------
const { has: inCompare, toggle: toggleCompare } = useCompare()
const compareId = computed(() => (props.product.id != null ? String(props.product.id) : ''))
const compareActive = computed(() => !!compareId.value && inCompare(compareId.value))

// --- Favourite heart (list cards, authenticated only) ----------------------
const favoritesApi = useFavorites()
const favoriteActive = ref(props.product.isFavorite ?? false)
watch(() => props.product.isFavorite, value => { favoriteActive.value = value ?? false })

const canFavorite = computed(() =>
  props.showFavorite
  && props.product.isFavorite !== undefined
  && !!props.product.apiId,
)

function toggleFavorite() {
  const id = props.product.apiId
  if (!id) return

  favoritesApi.toggle(id)
    .then((added) => {
      favoriteActive.value = added
      if (added) toast.success('به علاقه‌مندی‌ها اضافه شد.')
    })
    .catch(() => toast.error('تغییر علاقه‌مندی انجام نشد.'))
}
</script>

<template>
  <!-- ============================== Vertical ============================= -->
  <component
    :is="cardTag"
    v-if="variant === 'vertical'"
    v-bind="cardLinkAttrs"
    :class="cn('group relative flex w-full flex-col rounded-2xl p-3', toneTitle, cardSurface, props.class)"
  >
    <div class="relative">
      <ProductImage
        :src="product.image"
        :alt="product.title"
        :container-class="cn('rounded-[20px] mx-auto w-[140px] h-[140px] lg:w-full lg:h-auto lg:aspect-square', imageClass)"
      />

      <!-- Compare toggle: top-inline-start corner -->
      <button
        v-if="showCompare && compareId"
        type="button"
        class="absolute top-2 start-2 z-10 flex size-8 items-center justify-center rounded-full border bg-T-50/90 transition-colors"
        :class="compareActive
          ? 'border-primary text-primary'
          : 'border-T-400 text-T-600 hover:border-primary hover:text-primary'"
        :aria-pressed="compareActive"
        aria-label="افزودن به مقایسه"
        @click.stop.prevent="toggleCompare(compareId)"
      >
        <IconArrowsLeftRight class="size-4" />
      </button>

      <!-- Colors: top-inline-end corner, stacked vertically -->
      <div
        v-if="showColors && colors.length"
        class="absolute top-2 end-2 flex flex-col gap-[4px]"
      >
        <span
          v-for="(color, ci) in colors"
          :key="`${color.value}-${ci}`"
          class="size-[10px] rounded-[3px] border lg:size-3"
          :class="cn(swatchBorder, selectedColor === color.value && 'ring-1 ring-primary ring-offset-1')"
          :style="{ backgroundColor: color.value }"
          role="img"
          :aria-label="color.name ?? 'رنگ محصول'"
        />
      </div>

      <!-- Discount: bottom-inline-start corner (hidden when inline beside the price) -->
      <span
        v-if="showDiscount && hasDiscount && !inlineDiscount"
        class="absolute bottom-2 start-2 flex items-center justify-center rounded-lg px-1.5 py-0.5 text-[12.5px] font-extrabold"
        :class="discountBadgeClass(tone)"
      >{{ toPersianDigits(discount!) }}٪</span>

      <!-- Favourite: bottom-inline-end corner -->
      <button
        v-if="canFavorite"
        type="button"
        class="absolute bottom-2 end-2 z-10 flex size-8 items-center justify-center rounded-full border border-T-400 bg-T-50/90 transition-colors"
        :class="favoriteActive ? 'text-primary' : 'text-T-600 hover:border-primary hover:text-primary'"
        :aria-pressed="favoriteActive"
        aria-label="افزودن به علاقه‌مندی‌ها"
        @click.stop.prevent="toggleFavorite"
      >
        <IconHeartFilled v-if="favoriteActive" class="size-4" />
        <IconHeart v-else class="size-4" />
      </button>
    </div>

    <UiTypography
      v-if="showTitle"
      as="h3"
      size="lg"
      weight="regular"
      class="line-clamp-2 mt-3 h-14 leading-[26px]"
    >
      {{ product.title }}
    </UiTypography>

    <!-- Inline: discount badge on the right, price on the left -->
    <div
      v-if="inlineDiscount && unavailable"
      class="mt-auto flex flex-wrap items-start gap-2 pt-2"
    >
      <UiTypography
        as="span"
        size="md"
        weight="bold"
        class="flex shrink-0 items-center justify-center rounded-full py-0.5 px-2.5 leading-none text-T-600"
      >ناموجود</UiTypography>
    </div>
    <div
      v-else-if="inlineDiscount"
      class="mt-auto flex flex-wrap items-start gap-2 pt-2"
    >
      <UiTypography
        v-if="showDiscount && hasDiscount"
        as="span"
        size="md"
        weight="bold"
        class="flex shrink-0 items-center justify-center rounded-full py-0.5 px-2.5 leading-none lg:px-0"
        :class="[inlineBadgeSizeClass, discountBadgeClass(tone)]"
      >{{ toPersianDigits(discount!) }}٪</UiTypography>
      <ProductPrice
        class="ms-auto items-end"
        price-class="text-T-900"
        :price="price"
        :original-price="originalPrice"
        :discount="discount"
        :show-original-price="showOriginalPrice"
        :show-discount="false"
        :tone="tone"
      />
    </div>

    <UiTypography
      v-else-if="unavailable"
      as="span"
      size="md"
      weight="bold"
      class="mt-auto pt-2 text-T-600"
    >ناموجود</UiTypography>

    <ProductPrice
      v-else
      class="mt-auto pt-2"
      :price="price"
      :original-price="originalPrice"
      :discount="discount"
      :show-original-price="showOriginalPrice"
      :show-discount="false"
      :tone="tone"
    />

    <ProductCountdown
      v-if="showCountdown && product.discountExpiresAt"
      :expires-at="product.discountExpiresAt"
      :label="countdownLabel"
      class="mt-3"
    />
  </component>

  <!-- ============================= Horizontal ============================ -->
  <component
    :is="cardTag"
    v-else-if="variant === 'horizontal'"
    v-bind="cardLinkAttrs"
    :class="cn('group relative flex w-full items-center gap-3 rounded-xl p-2', toneTitle, cardSurface, props.class)"
  >
    <ProductImage
      :src="product.image"
      :alt="product.title"
      :container-class="cn('w-[84px] rounded-xl', imageClass)"
    />

    <div class="flex min-w-0 flex-1 flex-col gap-1.5">
      <UiTypography
        v-if="showTitle"
        as="h4"
        size="lg"
        weight="regular"
        class="line-clamp-2 leading-[26px] text-T-900 lg:text-T-800"
      >
        {{ product.title }}
      </UiTypography>

      <UiTypography
        v-if="unavailable"
        as="span"
        size="md"
        weight="bold"
        class="text-T-600 lg:mt-4"
      >ناموجود</UiTypography>

      <ProductPrice
        v-else
        :layout="inlineDiscount ? 'inline' : 'stacked'"
        price-class="text-T-900"
        :badge-size="badgeSize"
        class="lg:mt-4"
        :price="price"
        :original-price="originalPrice"
        :discount="discount"
        :show-original-price="showOriginalPrice"
        :show-discount="showDiscount"
        :tone="tone"
      />

      <div v-if="showColors && colors.length" class="flex flex-wrap items-center gap-1.5">
        <span
          v-for="(color, ci) in colors"
          :key="`${color.value}-${ci}`"
          class="size-3 rounded-[3px] border"
          :class="cn(swatchBorder, selectedColor === color.value && 'ring-1 ring-primary ring-offset-1')"
          :style="{ backgroundColor: color.value }"
          role="img"
          :aria-label="color.name ?? 'رنگ محصول'"
        />
      </div>

      <ProductCountdown
        v-if="showCountdown && product.discountExpiresAt"
        :expires-at="product.discountExpiresAt"
        :label="countdownLabel"
        class="mt-1"
      />
    </div>
  </component>

  <!-- =============================== Minimal ============================= -->
  <component
    :is="cardTag"
    v-else
    v-bind="cardLinkAttrs"
    :class="cn('group relative flex w-full flex-col gap-2 rounded-2xl p-2.5', toneTitle, cardSurface, props.class)"
  >
    <ProductImage
      :src="product.image"
      :alt="product.title"
      :container-class="cn('rounded-[20px]', imageClass)"
    />

    <UiTypography
      v-if="unavailable"
      as="span"
      size="md"
      weight="bold"
      class="text-T-600"
    >ناموجود</UiTypography>

    <ProductPrice
      v-else
      :price="price"
      :original-price="originalPrice"
      :discount="discount"
      :show-original-price="showOriginalPrice"
      :show-discount="showDiscount"
      :tone="tone"
    />

    <ProductCountdown
      v-if="showCountdown && product.discountExpiresAt"
      :expires-at="product.discountExpiresAt"
      :label="countdownLabel"
    />
  </component>
</template>
