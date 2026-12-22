<script setup lang="ts">
import { toast } from 'vue-sonner'
import type { CheckoutAddress } from '~/data/checkout'
import { creditProviders, discountCodePlaceholder } from '~/data/checkout'
import { formatPriceFa } from '~/utils/format'
import { ApiError, apiErrorMessage } from '~/composables/useApi'
import { normalizeSearchText } from '~/utils/search'
import { sanitizeMobileInput } from '~/utils/auth'
import { redirectToGateway } from '~/utils/payment'

const {
  isEmpty,
  forget: forgetCart,
  setAddress: persistAddress,
  setPaymentMethod: persistPaymentMethod,
  checkout,
} = useCart()

const { setResult } = useCheckoutResult()

const {
  step,
  addresses,
  addressId,
  address,
  addAddress,
  legalEntity,
  shippingMethods,
  shippingMethodId,
  shipping,
  requiresPeriod,
  deliveryDays,
  deliveryDay,
  selectedDay,
  deliveryPeriodId,
  timeSlots,
  timeSlot,
  gateways,
  installments,
  bankAccounts,
  paymentMethod,
  paymentMethodId,
  gatewayId,
  installmentId,
  creditProviderId,
  discountCode,
  discountOpen,
  submitting,
  promoCode,
  promoDiscount,
  applyPromoCode,
  clearPromoCode,
  rows,
  payable,
  shippingReady,
  walletInsufficient,
  walletBalance,
  limitExceeded,
  selectShippingMethod,
  selectDeliveryDay,
  selectDeliveryPeriod,
  toggleCreditProvider,
  goToPayment,
  backToShipping,
  reset,
  loadCheckoutAddresses,
} = useCheckout()

const discountTotal = computed(() => rows.value.find(row => row.key === 'discount')?.value ?? 0)

const shippingSummary = computed(() => {
  if (!shipping.value || !selectedDay.value) return ''
  const slot = requiresPeriod.value && timeSlot.value ? ` · ساعت ${timeSlot.value}` : ''
  return `${shipping.value.name} · ${selectedDay.value.weekday} ${selectedDay.value.day} ${selectedDay.value.month}${slot}`
})

const isShippingStep = computed(() => step.value === 'shipping')

const stepTitle = computed(() => (isShippingStep.value ? 'اطلاعات آدرس' : 'اطلاعات پرداخت'))
const backLabel = computed(() =>
  isShippingStep.value ? 'بازگشت به سبد خرید' : 'بازگشت به اطلاعات ارسال',
)

const blockedLabel = computed(() => {
  if (!isShippingStep.value) return ''
  if (!address.value) return 'آدرس تحویل را انتخاب کنید'
  if (!shippingReady.value) return 'روش ارسال و زمان ارسال را انتخاب کنید'
  return ''
})

const ctaLabel = computed(() => {
  if (!isShippingStep.value) {
    if (submitting.value) return 'در حال ثبت سفارش…'
    // No gateway to hand off to: the order is created and the customer pays
    // offline, then uploads the receipt from the order page.
    return paymentMethod.value === 'bank_transfer' ? 'ثبت سفارش' : 'پرداخت'
  }
  return 'ثبت سفارش'
})

const addressOpen = ref(false)
const addAddressOpen = ref(false)
const shippingOpen = ref(false)
const creditOpen = ref(false)

const route = useRoute()
const api = useApi()
const { states, refresh: refreshStates } = useStates()
const { create: createAddress } = useUserAddresses()
const { profile } = useUserProfile()

await loadCheckoutAddresses()

// Keep the server cart in sync with the current checkout selection. The final
// order is created by `settlePayment()` below.
//
// `immediate` matters: the page auto-selects the default address *before* this
// watcher is registered, and `POST /cart/checkout` rejects a cart whose
// address was never pushed through `set-user-address` («آدرس انتخاب شده یافت
// نشد»). Client-only so server rendering never performs a write.
watch(addressId, (id) => {
  if (!import.meta.client) return
  if (!id || !/^\d+$/.test(id)) return
  persistAddress(id).catch(() => {})
}, { immediate: true })

watch([paymentMethodId, paymentMethod], ([id, method]) => {
  if (!import.meta.client || !/^\d+$/.test(id)) return
  // The route now needs a bearer token and `payment_method_id`; the returned
  // CartResource re-prices every line with the method group's surcharge.
  const legacyMethod = method === 'online' || method === 'wallet' ? 'online' : 'mixed'
  persistPaymentMethod({ paymentMethodId: id, paymentMethod: legacyMethod }).catch(() => {})
}, { immediate: true })

onMounted(() => {
  if (isEmpty.value) navigateTo('/cart')
  // `?empty-address=1` previews the «no saved address» state.
  if (route.query['empty-address'] === '1') {
    addresses.value = []
    addressId.value = ''
  }
})

useHead({ title: 'تکمیل خرید | هماکام' })

async function next() {
  if (isShippingStep.value) {
    if (!address.value) {
      if (addresses.value.length) addressOpen.value = true
      else addAddressOpen.value = true
      return
    }
    if (!shippingReady.value) {
      // Desktop also opens the picker as a sheet so the CTA is never a dead end.
      shippingOpen.value = true
      return
    }
    // The cart is the source of truth for checkout, so make sure the visible
    // selection actually reached it before moving on.
    if (!(await syncAddressOnCart())) return
    goToPayment()
    return
  }

  if (paymentMethod.value === 'wallet' && walletInsufficient.value) {
    toast.error('موجودی کیف‌پول برای این سفارش کافی نیست.')
    return
  }

  if (paymentMethod.value === 'installment' && !installmentId.value) {
    creditOpen.value = true
    return
  }

  settlePayment()
}

/**
 * Push the selected address onto the cart (`set-user-address`).
 *
 * Returns `false` (after a toast) when the selection is not a real backend id
 * or the request fails, so callers can stop before creating an order the
 * backend will reject. Non-numeric ids are local placeholders: persisting them
 * is meaningless, but checkout must still fail loudly instead of silently.
 */
async function syncAddressOnCart(options: { silent?: boolean } = {}) {
  const id = addressId.value
  if (!id) return true
  if (!/^\d+$/.test(id)) {
    if (!options.silent) toast.error('آدرس انتخاب‌شده معتبر نیست؛ لطفاً آدرس را دوباره ثبت کنید.')
    return false
  }
  try {
    await persistAddress(id)
    return true
  }
  catch (err) {
    if (options.silent) return false
    toast.error(apiErrorMessage(err, 'ثبت آدرس انتخاب‌شده انجام نشد.'))
    return false
  }
}

/**
 * Turn the cart into an order and hand the browser to the gateway.
 *
 * `payment_method_id` is the id from `GET /public/payment-methods`; the gateway
 * response carries either a redirect `url` (with optional POST fields) or, for
 * wallet/credit methods, no redirect at all.
 */
async function settlePayment() {
  const methodId = paymentMethodId.value
  if (!/^\d+$/.test(methodId)) {
    toast.error('روش پرداخت انتخاب‌شده در دسترس نیست؛ لطفاً صفحه را دوباره بارگذاری کنید.')
    return
  }
  if (submitting.value) return

  submitting.value = true

  try {
    // The order reads the address from the cart, not from this form. Sync the
    // current selection first so a stale/never-persisted address cannot turn
    // the final step into a 422 («آدرس انتخاب شده یافت نشد»).
    if (!(await syncAddressOnCart())) return
    const result = await checkout({ paymentMethodId: methodId })
    const payment = result.payment
    const isBankTransfer = result.order?.payment_method === 'bank_transfer'

    if (payment && payment.success === false) {
      // The order *was* created — only the gateway hand-off failed. The cart
      // is consumed, so the retry happens from the order itself.
      forgetCart()
      reset()
      toast.error(payment.message || 'اتصال به درگاه پرداخت انجام نشد.', {
        description: 'فاکتور شما ثبت شد؛ پرداخت را می‌توانید از جزئیات سفارش پیگیری کنید.',
      })
      const orderId = result.order?.id
      if (orderId)
        await navigateTo(`/dashboard/orders/${orderId}`, { replace: true })
      return
    }

    setResult(createCheckoutResult(result.order?.payable_price ?? payable.value))
    forgetCart()
    reset()

    // Bank transfer: `data.payment` is `null` — there is no gateway to follow.
    // Send the customer to the order, where the receipt is uploaded.
    if (isBankTransfer || !payment) {
      toast.success('فاکتور شما ثبت شد.', {
        description: 'مبلغ را به یکی از حساب‌های فروشگاه واریز و رسید را از صفحه سفارش بارگذاری کنید.',
      })
      const orderId = result.order?.id
      if (orderId) {
        await navigateTo(`/dashboard/orders/${orderId}`, { replace: true })
        return
      }
      await navigateTo('/dashboard/orders', { replace: true })
      return
    }

    if (payment.url) {
      redirectToGateway(payment)
      return
    }

    // Wallet / credit: the order is already settled server-side.
    await navigateTo('/checkout/success', { replace: true })
  }
  catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      await navigateTo({ path: '/auth/login', query: { redirect: '/checkout' } })
      return
    }
    toast.error(apiErrorMessage(err, 'ثبت سفارش انجام نشد.'))
  }
  finally {
    submitting.value = false
  }
}

async function onAddressCreated(values: Omit<CheckoutAddress, 'id'>) {
  const province = values.province?.trim() ?? ''
  const cityName = values.cityName?.trim() ?? ''

  if (!states.value.length) {
    try {
      await refreshStates()
    }
    catch {
      // Fall through to the "state not found" error below.
    }
  }

  const state = states.value.find(item =>
    normalizeSearchText(item.name) === normalizeSearchText(province),
  )
  if (!state) {
    toast.error('استان انتخاب‌شده در سامانه یافت نشد.')
    return
  }

  try {
    const cities = await api.get<Array<{ id: number, name: string }>>('/address/cities', {
      query: { 'filters[state_id]': state.id },
    })
    const city = (cities.data ?? []).find(item =>
      normalizeSearchText(item.name) === normalizeSearchText(cityName),
    )
    if (!city) {
      toast.error('شهر انتخاب‌شده در سامانه یافت نشد.')
      return
    }

    if (!profile.value.nationalId) {
      toast.error('برای ثبت آدرس، ابتدا کد ملی را در اطلاعات حساب کاربری ثبت کنید.')
      return
    }

    const mobile = sanitizeMobileInput(values.phone)
    if (mobile.length !== 11) {
      toast.error('شماره موبایل تحویل‌گیرنده معتبر نیست.')
      return
    }

    const result = await createAddress({
      title: values.city || 'آدرس جدید',
      state: state.id,
      city: city.id,
      address: values.street || values.address,
      lat: values.lat ?? 35.6892,
      lng: values.lng ?? 51.389,
      mobile,
      nickname: values.recipient || '',
      code_melli: profile.value.nationalId,
      zip_code: values.postalCode || null,
      plaque: values.plaque ?? null,
      unit: values.unit ?? null,
    })

    // The backend assigns the real address id; keep it on the checkout entry so
    // selecting the new address can be persisted with `set-user-address`.
    const createdId = result?.data?.id
    if (!createdId) {
      toast.error('ثبت آدرس انجام نشد؛ لطفاً دوباره تلاش کنید.')
      return
    }

    addAddress(values, String(createdId))
    await syncAddressOnCart({ silent: true })
    toast.success('آدرس جدید ثبت شد.')
  }
  catch (err) {
    toast.error(apiErrorMessage(err, 'ثبت آدرس انجام نشد.'))
  }
}

async function applyDiscount() {
  if (!discountCode.value.trim()) {
    toast.error('کد تخفیف را وارد کنید.')
    return
  }

  try {
    await applyPromoCode(discountCode.value)
    toast.success('کد تخفیف اعمال شد.')
  }
  catch (err) {
    toast.error(apiErrorMessage(err, 'کد تخفیف اعمال نشد.'))
  }
}
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-T-50">
    <CheckoutHeader
      :back-label="backLabel"
      :title="stepTitle"
      :back-to="isShippingStep ? '/cart' : undefined"
      @back="backToShipping"
    />

    <main
      class="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-4 lg:px-[45px] lg:pb-16 lg:pt-6"
      :class="isShippingStep ? 'pb-[132px]' : 'pb-[200px]'"
    >
      <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_324px] lg:gap-[38px]">
        <!-- ============================ Content ============================ -->
        <div class="flex min-w-0 flex-col gap-4 lg:gap-6">
          <!-- ====================== Step 1 — shipping ====================== -->
          <template v-if="isShippingStep">
            <!-- Address (mobile: address-checkout-box-mobile, no outer card) -->
            <section class="flex flex-col gap-[17px] lg:gap-6 lg:rounded-[12px] lg:border lg:border-T-400 lg:p-5">
              <UiTypography as="h2" size="lg" weight="bold" class="lg:text-[18px]">
                انتخاب آدرس
              </UiTypography>

              <div
                v-if="address"
                class="flex flex-col gap-[14px] rounded-[12px] border border-T-400 p-[15px] lg:flex-row lg:items-start lg:gap-4 lg:p-4"
              >
                <div class="flex min-w-0 flex-1 flex-col gap-2 lg:gap-1.5 lg:min-h-0 max-lg:min-h-[72px]">
                  <UiTypography as="span" size="lg" weight="medium" class="leading-[17px]">{{ address.city }}</UiTypography>

                  <div class="flex items-center gap-2.5">
                    <img src="/icons/cart/addr-map.svg" alt="" class="size-[18px] shrink-0">
                    <UiTypography as="span" size="md" color="muted" class="min-w-0 flex-1 leading-[18px]">
                      آدرس: {{ address.address }}
                    </UiTypography>
                  </div>

                  <div class="flex items-center gap-2.5">
                    <img src="/icons/cart/addr-post.svg" alt="" class="size-[18px] shrink-0">
                    <UiTypography as="span" size="md" color="muted" class="min-w-0 flex-1 leading-[18px]">
                      کد پستی: {{ address.postalCode }}
                    </UiTypography>
                  </div>

                  <UiTypography as="span" size="md" color="muted" class="hidden lg:block">
                    {{ [address.recipient, address.phone].filter(Boolean).join(' — ') }}
                  </UiTypography>
                </div>

                <button
                  type="button"
                  class="flex shrink-0 items-center gap-1 self-start text-R-300 max-lg:h-[25px] lg:self-auto"
                  @click="addressOpen = true"
                >
                  <UiTypography as="span" size="md" weight="medium" color="primary">تغییر آدرس</UiTypography>
                  <img src="/icons/cart/angle-left.svg" alt="" class="size-[13px]">
                </button>
              </div>

              <!-- Empty state -->
              <div
                v-else
                class="flex flex-col items-center gap-3 rounded-[12px] border border-dashed border-T-400 p-6 text-center"
              >
                <img src="/icons/cart/map-pin.svg" alt="" class="size-[46px]">
                <UiTypography as="p" size="lg" weight="medium">هنوز آدرسی ثبت نکرده‌اید</UiTypography>
                <UiTypography as="p" size="md" color="muted" class="max-w-[360px] leading-[18px]">
                  برای ادامه، نشانی تحویل سفارش را اضافه کنید.
                </UiTypography>
                <button
                  type="button"
                  class="mt-1 flex h-[42px] items-center justify-center gap-2 rounded-[12px] bg-R-300 px-6"
                  @click="addAddressOpen = true"
                >
                  <img src="/icons/cart/plus-white.svg" alt="" class="size-[18px]">
                  <UiTypography as="span" size="lg" weight="bold" color="white">افزودن آدرس</UiTypography>
                </button>
              </div>
            </section>

            <!-- Shipping method + date/time -->
            <section class="flex flex-col gap-4 rounded-[12px] border border-T-400 p-4 lg:gap-6 lg:p-5">
              <UiTypography as="h2" size="lg" weight="bold" class="lg:text-[18px]">
                روش و زمان ارسال
              </UiTypography>

              <!-- Desktop: inline options (Figma 25074) -->
              <div class="hidden lg:block">
                <CheckoutShippingOptions
                  :methods="shippingMethods"
                  :method-id="shippingMethodId"
                  :days="deliveryDays"
                  :day-id="deliveryDay"
                  :time-slots="timeSlots"
                  :time-id="deliveryPeriodId"
                  :requires-period="requiresPeriod"
                  @select="selectShippingMethod"
                  @select-day="selectDeliveryDay"
                  @select-time="selectDeliveryPeriod"
                />
              </div>

              <!-- Mobile: trigger → bottom sheet -->
              <button
                type="button"
                class="flex min-h-[52px] items-center justify-between gap-3 rounded-[12px] border border-T-400 p-4 text-start lg:hidden"
                @click="shippingOpen = true"
              >
                <UiTypography as="span" size="md" :color="shippingSummary ? 'default' : 'muted'">
                  {{ shippingSummary || 'روش ارسال و زمان ارسال را انتخاب کنید' }}
                </UiTypography>
                <img src="/icons/cart/angle-down.svg" alt="" class="size-4 shrink-0">
              </button>
            </section>

            <CheckoutLegalEntity
              v-model="legalEntity"
              notice="اطلاعات حقوقی شما تکمیل نشده"
              description="با فعال‌سازی، فاکتور رسمی به نام شرکت صادر و سفارش با مشخصات حقوقی شما به‌جای مشخصات فردی ثبت می‌شود."
            />
          </template>

          <!-- ======================= Step 2 — payment ====================== -->
          <template v-else>
            <section class="flex flex-col gap-[17px] lg:gap-6 lg:rounded-[12px] lg:border lg:border-T-400 lg:p-5">
              <UiTypography as="h2" size="lg" weight="bold" class="lg:text-[18px]">
                روش پرداخت
              </UiTypography>

              <CheckoutPaymentMethods
                v-model:method="paymentMethod"
                v-model:gateway-id="gatewayId"
                v-model:installment-id="installmentId"
                :gateways="gateways"
                :installments="installments"
                :bank-accounts="bankAccounts"
                :wallet-balance="walletBalance"
                :wallet-insufficient="walletInsufficient"
                :limit-exceeded="paymentMethod === 'online' && limitExceeded"
              />

              <div
                v-if="paymentMethod === 'online' && limitExceeded"
                class="hidden rounded-[8px] border border-dashed border-[#F2DDB4] bg-[#FFFCF7] p-3 lg:block"
              >
                <UiTypography as="span" size="md" color="muted" class="leading-[18px]">
                  به‌دلیل سقف ۳۹۵ میلیون تومانی هر تراکنش اینترنتی، مابقی مبلغ سفارش را می‌توانید از «جزئیات سفارش» در داشبورد پرداخت کنید؛ سفارش با تکمیل پرداخت نهایی می‌شود.
                </UiTypography>
              </div>
            </section>

            <!-- Credit wallets -->
            <section class="flex flex-col gap-[17px] lg:gap-6 lg:rounded-[12px] lg:border lg:border-T-400 lg:p-5">
              <UiTypography as="h2" size="lg" weight="bold" class="lg:text-[18px]">
                استفاده از اعتبار
              </UiTypography>

              <CheckoutCreditWallets
                :providers="creditProviders"
                :selected-id="creditProviderId"
                @toggle="toggleCreditProvider"
              />
            </section>

            <!-- Discount code: the whole card toggles, the field itself doesn't -->
            <section
              class="flex cursor-pointer flex-col gap-[14px] rounded-[12px] border border-T-400 p-[11px] lg:gap-4 lg:p-5"
              @click="discountOpen = !discountOpen"
            >
              <div class="flex items-center gap-[14px] max-lg:h-[30px] lg:justify-between lg:gap-3">
                <UiTypography as="span" size="lg" weight="medium" class="min-w-0 flex-1 text-start lg:flex-none">
                  کد تخفیف دارید؟
                </UiTypography>

                <button
                  type="button"
                  role="switch"
                  :aria-checked="discountOpen"
                  class="relative h-[17px] w-[30px] shrink-0 rounded-full transition-colors max-lg:order-first"
                  :class="discountOpen ? 'bg-R-300' : 'bg-T-500'"
                  aria-label="کد تخفیف"
                >
                  <span
                    class="absolute top-[2px] size-[13px] rounded-full bg-white transition-all"
                    :class="discountOpen ? 'start-[15px]' : 'start-[2px]'"
                  />
                </button>

                <!-- Mobile: disclosure chevron at the end (left) -->
                <img
                  src="/icons/cart/angle-down.svg"
                  alt=""
                  class="size-[18px] shrink-0 transition-transform lg:hidden"
                  :class="discountOpen ? '-rotate-90' : 'rotate-90'"
                >
              </div>

              <!-- Applied code (Figma 3528 / discount-box) -->
              <div
                v-if="promoDiscount > 0"
                class="flex h-[53px] w-full items-center gap-3 rounded-[12px] border border-[#5A6AFF] bg-[#EAECFF] px-3 py-1 lg:w-[314px] lg:self-start"
                @click.stop
              >
                <img src="/icons/cart/discount-check.svg" alt="" class="size-[27px] shrink-0">
                <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                  <UiTypography as="span" size="md" weight="bold" class="leading-[15px] text-[#5A6AFF]">
                    {{ promoCode }}
                  </UiTypography>
                  <UiTypography as="span" size="md" weight="medium" class="leading-[15px] text-[#5A6AFF]">
                    {{ formatPriceFa(promoDiscount / 1000) }} هزار تومان تخفیف
                  </UiTypography>
                </span>
                <button type="button" aria-label="حذف کد تخفیف" @click="clearPromoCode">
                  <img src="/icons/cart/discount-x.svg" alt="" class="size-4">
                </button>
              </div>

              <div
                v-if="discountOpen && !promoDiscount"
                class="flex h-[42px] w-full items-center gap-1.5 rounded-[12px] border border-T-500 py-1 pe-1 ps-3 lg:w-[314px] lg:self-start"
                @click.stop
              >
                <input
                  v-model="discountCode"
                  type="text"
                  :placeholder="discountCodePlaceholder"
                  class="min-w-0 flex-1 bg-transparent text-[12.5px] text-T-900 outline-none placeholder:text-T-600"
                >
                <button
                  type="button"
                  class="flex h-[34px] w-[56px] shrink-0 items-center justify-center rounded-[12px] bg-R-300"
                  @click="applyDiscount"
                >
                  <UiTypography as="span" size="md" weight="semibold" color="white">اعمال</UiTypography>
                </button>
              </div>
            </section>
          </template>
        </div>

        <!-- ========================= Desktop summary ======================== -->
        <CheckoutSummary
          :rows="rows"
          :total="payable"
          :cta-label="ctaLabel"
          :blocked-label="blockedLabel"
          :busy="submitting"
          class="sticky top-6 hidden lg:flex"
          @submit="next"
        />
      </div>

      <!-- ========================= Mobile order ========================= -->
      <div class="mt-6 lg:hidden">
        <CheckoutSummary
          :payment="!isShippingStep"
          :title="isShippingStep ? '' : 'صورت‌حساب:'"
          :rows="rows"
          :total="payable"
          cta-label=""
        />
      </div>
    </main>

    <!-- ========================= Mobile sticky CTA ======================== -->
    <div
      class="fixed inset-x-0 bottom-0 z-40 border-t border-T-400 bg-T-50/95 backdrop-blur lg:hidden"
      :class="isShippingStep
        ? 'px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3'
        : 'px-[18px] pb-[calc(19px+env(safe-area-inset-bottom))] pt-[10px]'"
    >
      <!-- Step 2 — Figma Frame 3587: discount + payable rows over the pay CTA -->
      <div v-if="!isShippingStep" class="flex flex-col gap-3">
        <div class="flex flex-col">
          <div class="flex h-[45px] items-center gap-1.5 border-b border-T-300 px-3">
            <img src="/icons/cart/row-discount.svg" alt="" class="size-5 shrink-0">
            <UiTypography as="span" size="md" color="muted">تخفیف:</UiTypography>
            <span class="ms-auto flex items-baseline gap-1.5">
              <UiTypography as="span" size="lg" weight="medium" leading="none">
                {{ formatPriceFa(discountTotal) }}
              </UiTypography>
              <UiTypography as="span" size="sm" weight="semibold" leading="none" color="subtle">
                تومان
              </UiTypography>
            </span>
          </div>

          <div class="flex h-[46px] items-center gap-1.5 px-3">
            <img src="/icons/cart/row-items.svg" alt="" class="size-5 shrink-0">
            <UiTypography as="span" size="md" color="muted">مبلغ قابل پرداخت</UiTypography>
            <span class="ms-auto flex items-baseline gap-1.5">
              <UiTypography as="span" size="2xl" weight="semibold" class="leading-[22px]">
                {{ formatPriceFa(payable) }}
              </UiTypography>
              <UiTypography as="span" size="sm" weight="semibold" leading="none" color="subtle">
                تومان
              </UiTypography>
            </span>
          </div>
        </div>

        <button
          type="button"
          class="flex h-[42px] w-full items-center justify-center rounded-[12px] bg-R-300 disabled:opacity-60"
          :disabled="submitting"
          @click="next"
        >
          <UiTypography as="span" size="lg" weight="bold" color="white">{{ ctaLabel }}</UiTypography>
        </button>
      </div>

      <!-- Step 1 — CTA at the start (right), sum at the end (left), Figma Frame 3642 -->
      <div v-else class="flex items-center justify-between gap-3">
        <button
          v-if="!blockedLabel"
          type="button"
          class="flex h-[42px] min-w-0 max-w-[217px] flex-1 items-center justify-center rounded-[12px] bg-R-300"
          @click="next"
        >
          <UiTypography as="span" size="lg" weight="bold" color="white">{{ ctaLabel }}</UiTypography>
        </button>
        <button
          v-else
          type="button"
          class="flex h-[42px] min-w-0 max-w-[217px] flex-1 items-center justify-center rounded-[12px] border border-[#F2DDB4] px-2 text-center"
          @click="next"
        >
          <UiTypography as="span" size="md" weight="medium" class="min-w-0 text-center leading-[17px] text-[#CF982C]">
            {{ blockedLabel }}
          </UiTypography>
        </button>

        <div class="flex flex-col gap-0.5">
          <UiTypography as="span" size="sm" weight="semibold" color="subtle" class="leading-[14px]">جمع کل:</UiTypography>
          <div class="flex items-baseline gap-1.5">
            <UiTypography as="span" size="2xl" weight="semibold" class="leading-[22px]">
              {{ formatPriceFa(payable) }}
            </UiTypography>
            <UiTypography as="span" size="sm" weight="semibold" color="subtle" class="leading-[14px]">
              تومان
            </UiTypography>
          </div>
        </div>
      </div>
    </div>

    <!-- ============================== Dialogs ============================= -->
    <CheckoutAddressDialog
      v-model:open="addressOpen"
      v-model:selected-id="addressId"
      :addresses="addresses"
      @add="addressOpen = false; addAddressOpen = true"
    />

    <CheckoutAddAddressDialog
      v-model:open="addAddressOpen"
      @created="onAddressCreated"
    />

    <CheckoutShippingSheet
      v-model:open="shippingOpen"
      :methods="shippingMethods"
      :method-id="shippingMethodId"
      :days="deliveryDays"
      :day-id="deliveryDay"
      :time-slots="timeSlots"
      :time-id="deliveryPeriodId"
      :requires-period="requiresPeriod"
      @select="selectShippingMethod"
      @select-day="selectDeliveryDay"
      @select-time="selectDeliveryPeriod"
    />

    <CheckoutNoCreditDialog v-model:open="creditOpen" />
  </div>
</template>
