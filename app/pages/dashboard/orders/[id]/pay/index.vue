<script setup lang="ts">
import { toast } from 'vue-sonner'
import type { PaymentMethod } from '~/composables/useCheckout'
import { creditProviders } from '~/data/checkout'
import { apiErrorMessage } from '~/composables/useApi'
import { formatPriceFa } from '~/utils/format'
import { redirectToGateway } from '~/utils/payment'

const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id))
const { order } = useOrderDetail(id)
const {
  gateways,
  installments,
  walletOption,
  bankTransferOption,
  bankAccounts,
} = useShopOptions()
const { profile, load: loadProfile } = useUserProfile()
const { repay } = useOrderActions()

await loadProfile()

const paymentMethod = ref<PaymentMethod>('online')
const gatewayId = ref('')
const installmentId = ref('')
const creditProviderId = ref('')
const paying = ref(false)

function toggleCreditProvider(id: string) {
  creditProviderId.value = creditProviderId.value === id ? '' : id
}

// Keep the active gateway / installment provider valid once the public list
// arrives, exactly like the cart checkout payment step.
watch(gateways, (rows) => {
  if (!rows.some(gateway => gateway.id === gatewayId.value))
    gatewayId.value = rows[0]?.id ?? ''
}, { immediate: true })

watch(installments, (rows) => {
  if (!rows.some(provider => provider.id === installmentId.value))
    installmentId.value = rows[0]?.id ?? ''
}, { immediate: true })

// Fall back to another available method when the default online group is
// empty, so the CTA never points at a missing `payment_method_id`.
watch([gateways, installments, walletOption, bankTransferOption], () => {
  if (paymentMethod.value === 'online' && gateways.value.length) return
  if (paymentMethod.value === 'installment' && installments.value.length) return
  if (paymentMethod.value === 'wallet' && walletOption.value) return
  if (
    paymentMethod.value === 'bank_transfer'
    && bankTransferOption.value
    && bankAccounts.value.length
  ) return

  if (gateways.value.length) paymentMethod.value = 'online'
  else if (installments.value.length) paymentMethod.value = 'installment'
  else if (walletOption.value) paymentMethod.value = 'wallet'
  else if (bankTransferOption.value && bankAccounts.value.length)
    paymentMethod.value = 'bank_transfer'
}, { immediate: true })

/** The `payment_method_id` passed to `POST /order/{order}/repay`. */
const selectedMethodId = computed(() => {
  if (paymentMethod.value === 'wallet') return walletOption.value?.id ?? ''
  if (paymentMethod.value === 'installment') return installmentId.value
  if (paymentMethod.value === 'bank_transfer') return bankTransferOption.value?.id ?? ''
  return gatewayId.value
})

const totals = computed(() => {
  const total = order.value?.payablePrice ?? order.value?.amount ?? 0
  const paid = order.value?.paidPrice ?? order.value?.payment?.paid ?? 0
  return { total, paid, remaining: Math.max(0, total - paid) }
})

const discountTotal = computed(() =>
  order.value?.discount ?? order.value?.shipping.discount ?? 0,
)

const walletBalance = computed(() => profile.value.credit ?? 0)
const walletInsufficient = computed(() => walletBalance.value < totals.value.remaining)

const summaryRows = computed(() => [
  { key: 'items', label: 'مبلغ سفارش', value: totals.value.total },
  { key: 'paid', label: 'پرداخت‌شده', value: totals.value.paid, icon: '' },
])

/** Bank transfer has no gateway: the CTA only switches the invoice to it. */
const payLabel = computed(() =>
  paymentMethod.value === 'bank_transfer' ? 'ادامه' : 'پرداخت',
)

const ctaLabel = computed(() => (paying.value ? 'در حال انتقال…' : payLabel.value))
const payBusy = computed(() => paying.value || !selectedMethodId.value)

async function pay() {
  if (!order.value) return
  if (!selectedMethodId.value) {
    toast.error('روش پرداخت انتخاب‌شده در دسترس نیست؛ لطفاً صفحه را دوباره بارگذاری کنید.')
    return
  }
  if (paying.value) return

  paying.value = true
  try {
    // `POST /order/{order}/repay` returns the gateway hand-off in
    // `data.payment`; the offline bank-transfer method answers `payment: null`.
    const res = await repay(order.value.id, selectedMethodId.value)
    const payment = res.data?.payment ?? null

    if (payment && payment.success === false) {
      toast.error(payment.message || 'اتصال به درگاه پرداخت انجام نشد.')
      return
    }

    if (payment && redirectToGateway(payment)) return

    // The repay response only documents `data.payment`; the bank-transfer
    // branch is decided from the method the customer picked (it has no gateway).
    if (paymentMethod.value === 'bank_transfer') {
      toast.success(res.message || 'فاکتور برای واریز بانکی ثبت شد.', {
        description: 'رسید واریز را از صفحه سفارش بارگذاری کنید تا کارشناسان بررسی کنند.',
      })
      router.push(`/dashboard/orders/${order.value.id}`)
      return
    }

    // Wallet/credit methods settle server-side and return no redirect.
    toast.success(res.message || 'پرداخت شما ثبت شد.')
    router.push(`/dashboard/orders/${order.value.id}`)
  }
  catch (err) {
    // 422: already paid, no longer payable or an invalid payment method.
    toast.error(apiErrorMessage(err, 'شروع مجدد پرداخت انجام نشد.'))
  }
  finally {
    paying.value = false
  }
}

useHead({
  title: 'اطلاعات پرداخت | هماکام',
})
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-T-50">
    <CheckoutHeader
      back-label="بازگشت به جزئیات سفارش"
      title="اطلاعات پرداخت"
      :back-to="`/dashboard/orders/${id}`"
    />

    <main
      class="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-[200px] pt-4 lg:px-[45px] lg:pb-16 lg:pt-6"
    >
      <template v-if="order">
        <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_324px] lg:gap-[38px]">
          <!-- ============================ Content ============================ -->
          <div class="flex min-w-0 flex-col gap-4 lg:gap-6">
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
              />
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
          </div>

          <!-- ========================= Desktop summary ======================== -->
          <CheckoutSummary
            :rows="summaryRows"
            :total="totals.remaining"
            total-label="باقی‌مانده"
            :cta-label="ctaLabel"
            :busy="payBusy"
            class="sticky top-6 hidden lg:flex"
            @submit="pay"
          />
        </div>

        <!-- ========================= Mobile order ========================= -->
        <div class="mt-6 lg:hidden">
          <CheckoutSummary
            :payment="true"
            title="صورت‌حساب:"
            :rows="summaryRows"
            :total="totals.remaining"
            cta-label=""
          />
        </div>
      </template>

      <div v-else class="rounded-[12px] border border-T-400 bg-T-50 p-10 text-center">
        <p class="text-[14px] font-bold text-T-900">سفارش مورد نظر یافت نشد.</p>
        <NuxtLink to="/dashboard/orders" class="mt-3 inline-block text-[13px] font-semibold text-primary">
          بازگشت به سفارش‌های من
        </NuxtLink>
      </div>
    </main>

    <!-- ========================= Mobile sticky CTA ======================== -->
    <div
      v-if="order"
      class="fixed inset-x-0 bottom-0 z-40 border-t border-T-400 bg-T-50/95 px-[18px] pb-[calc(19px+env(safe-area-inset-bottom))] pt-[10px] backdrop-blur lg:hidden"
    >
      <div class="flex flex-col gap-3">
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
                {{ formatPriceFa(totals.remaining) }}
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
          :disabled="payBusy"
          @click="pay"
        >
          <UiTypography as="span" size="lg" weight="bold" color="white">{{ ctaLabel }}</UiTypography>
        </button>
      </div>
    </div>
  </div>
</template>
