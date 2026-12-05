<script setup lang="ts">
import { toPersianDigits } from '~/utils/format'
import type { CartInsurance, CartItem } from '~/data/cart'

const route = useRoute()

const {
  items,
  count,
  isEmpty: cartIsEmpty,
  summary,
  payableTotal,
  increment,
  decrement,
  removeItem,
  removeAll,
  setInsurance,
  setServices,
  removeInsurance,
  removeService,
} = useCart()

/** `?empty=1` previews the designed empty state (same affordance as favorites). */
const isEmpty = computed(() => route.query.empty === '1' || cartIsEmpty.value)

useHead({
  title: 'سبد خرید | هماکام',
})

function goCheckout() {
  if (isEmpty.value) return
  navigateTo('/checkout')
}

// --- Insurance selection dialog ----------------------------------------------

const insuranceDialog = reactive<{ open: boolean, itemId: string }>({ open: false, itemId: '' })

const insuranceItem = computed(
  () => items.value.find(item => item.id === insuranceDialog.itemId) ?? null,
)

/** `GET /products/{slug}` → `insurance_providers` (see ProductDetailResource). */
interface ApiInsuranceProvider {
  id: number
  name?: string | null
  label?: string | null
  title?: string | null
  price?: number | string | null
  price_percentage?: number | string | null
}

const api = useApi()
const providerCache = new Map<string, CartInsurance[]>()
const providersPending = ref(false)

function num(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * The cart line only carries the selected policy, so the full provider list is
 * loaded lazily from the product detail and cached per slug for this session.
 */
async function loadInsuranceProviders(item: CartItem) {
  if (item.insuranceOptions?.length) return
  const slug = item.productSlug
  if (!slug) {
    item.insuranceOptions = []
    return
  }

  const cached = providerCache.get(slug)
  if (cached) {
    item.insuranceOptions = cached
    return
  }

  providersPending.value = true
  try {
    const res = await api.get<{ insurance_providers?: ApiInsuranceProvider[] | null }>(
      `/products/${encodeURIComponent(slug)}`,
      { skipAuth: true },
    )

    const options: CartInsurance[] = (res.data?.insurance_providers ?? []).map(provider => {
      const percentage = num(provider.price_percentage)
      return {
        id: String(provider.id),
        name: provider.name ?? provider.title ?? provider.label ?? 'بیمه',
        price: num(provider.price) || Math.round((item.price * percentage) / 100),
        percentage: provider.price_percentage != null ? percentage : undefined,
      }
    })

    providerCache.set(slug, options)
    item.insuranceOptions = options
  }
  catch {
    item.insuranceOptions = []
  }
  finally {
    providersPending.value = false
  }
}

function openInsurance(itemId: string) {
  insuranceDialog.itemId = itemId
  insuranceDialog.open = true
  const item = items.value.find(entry => entry.id === itemId)
  if (item) void loadInsuranceProviders(item)
}

async function confirmInsurance(insuranceId: string | null) {
  if (insuranceDialog.itemId) await setInsurance(insuranceDialog.itemId, insuranceId)
  insuranceDialog.open = false
}

// --- Add-on services dialog --------------------------------------------------

const servicesDialog = reactive<{ open: boolean, itemId: string }>({ open: false, itemId: '' })

const servicesItem = computed(
  () => items.value.find(item => item.id === servicesDialog.itemId) ?? null,
)

function openServices(itemId: string) {
  servicesDialog.itemId = itemId
  servicesDialog.open = true
}

function confirmServices(ids: string[]) {
  if (servicesDialog.itemId) setServices(servicesDialog.itemId, ids)
  servicesDialog.open = false
}
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-T-50">
    <LandingSiteHeader />

    <!-- =============================== Desktop =============================== -->
    <main class="mx-auto hidden w-full max-w-[1440px] flex-1 flex-col px-[45px] pb-16 pt-6 lg:flex">
      <!-- Breadcrumb — all steps muted grey like the design. -->
      <nav aria-label="breadcrumb" class="flex w-full items-center gap-1.5">
        <UiTypography as="span" size="md" color="subtle">هماکام</UiTypography>
        <UiTypography as="span" size="md" color="subtle">&lt;</UiTypography>
        <UiTypography as="span" size="md" color="subtle">سبدخرید</UiTypography>
      </nav>

      <!-- Title row shares the items column width (988 at 1440) like the design. -->
      <div
        v-if="!isEmpty"
        class="mt-5 grid grid-cols-[minmax(0,1fr)_324px] items-center gap-[38px]"
      >
        <div class="flex items-center justify-between gap-4">
          <UiTypography as="h1" size="2xl" weight="bold">سبدخرید</UiTypography>
          <UiTypography as="span" size="md" color="muted">
            <UiTypography as="span" size="md" weight="semibold" color="muted">{{ toPersianDigits(count) }}</UiTypography>
            کالا
          </UiTypography>
        </div>
      </div>

      <CartEmpty v-if="isEmpty" class="mt-5" />

      <template v-else>
        <div class="mt-[30px] grid grid-cols-[minmax(0,1fr)_324px] items-start gap-[38px]">
          <div class="flex min-w-0 flex-col gap-[21px]">
            <CartItem
              v-for="item in items"
              :key="item.id"
              :item="item"
              @increment="increment(item.id)"
              @decrement="decrement(item.id)"
              @remove="removeItem(item.id)"
              @remove-insurance="removeInsurance(item.id)"
              @remove-service="serviceId => removeService(item.id, serviceId)"
              @add-insurance="openInsurance(item.id)"
              @add-service="openServices(item.id)"
            />
          </div>

          <CartSummary :rows="summary" :total="payableTotal" @checkout="goCheckout" />
        </div>

        <CartRecentlyViewed class="mt-12" />
      </template>
    </main>

    <!-- =============================== Mobile ================================ -->
    <main class="flex flex-1 flex-col pb-[160px] lg:hidden" :class="isEmpty && 'pb-0'">
      <CartMobileTopBar :count="isEmpty ? 0 : count" @remove-all="removeAll" />

      <CartMobileEmpty v-if="isEmpty" />

      <template v-else>
        <CartMobileItem
          v-for="item in items"
          :key="item.id"
          :item="item"
          @increment="increment(item.id)"
          @decrement="decrement(item.id)"
          @remove="removeItem(item.id)"
          @remove-insurance="removeInsurance(item.id)"
          @remove-service="serviceId => removeService(item.id, serviceId)"
          @add-insurance="openInsurance(item.id)"
          @add-service="openServices(item.id)"
        />
      </template>
    </main>

    <div class="hidden lg:block">
      <LandingCeoSection />
      <LandingSiteFooter class="mt-5" />
    </div>

    <LandingMobileBottomNav />
    <CartMobileStickyBar v-if="!isEmpty" :total="payableTotal" @checkout="goCheckout" />

    <!-- Insurance selection (modal on desktop, bottom sheet on mobile) -->
    <CartInsuranceDialog
      v-model:open="insuranceDialog.open"
      :item="insuranceItem"
      :pending="providersPending"
      @confirm="confirmInsurance"
    />

    <CartServicesDialog
      v-model:open="servicesDialog.open"
      :item="servicesItem"
      @confirm="confirmServices"
    />
  </div>
</template>
