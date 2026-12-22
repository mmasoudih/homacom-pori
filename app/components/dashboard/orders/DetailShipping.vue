<script setup lang="ts">
import { IconArrowLeft, IconBox, IconTruckDelivery } from "@tabler/icons-vue";
import type { Order } from "~/data/orders";
import { orderStatusMeta } from "~/data/orders";
import { formatPriceFa, toPersianDigits } from "~/utils/format";

const props = defineProps<{
  order: Order;
  /** Offline bank transfer: the receipt form replaces the gateway CTA. */
  offline?: boolean;
}>();

const emit = defineEmits<{
  cancel: [];
}>();

const meta = computed(() => orderStatusMeta[props.order.status]);
const isShipping = computed(() => props.order.status === "shipping");
const isAwaitingPayment = computed(
  () => props.order.status === "awaiting_payment",
);
/** `POST /order/{invoice}/cancel` accepts completing / waiting / waiting_payment / paid. */
const CANCELLABLE = new Set([
  "completing",
  "waiting",
  "waiting_payment",
  "paid",
]);
const canCancel = computed(
  () =>
    CANCELLABLE.has(props.order.rawStatus ?? "")
    || props.order.status === "awaiting_payment",
);
/** A return needs a paid, delivered invoice (refer guards are server-side too). */
const canReturn = computed(
  () =>
    props.order.status === "delivered"
    && props.order.paymentStatus === "done",
);

const shippingCostLabel = computed(() =>
  props.order.shipping.cost === 0
    ? "رایگان"
    : `${formatPriceFa(props.order.shipping.cost)} تومان`,
);

const items = computed(() => {
  const rows = [
    { label: "مبلغ سفارش", value: `${formatPriceFa(props.order.amount)} تومان` },
    {
      label: "تخفیف",
      value: `${formatPriceFa(props.order.shipping.discount)} تومان`,
    },
  ];

  if (props.order.tax)
    rows.push({ label: "مالیات", value: `${formatPriceFa(props.order.tax)} تومان` });

  rows.push({ label: "نحوه ارسال", value: props.order.shipping.method });

  if (props.order.shipping.deliveryDate)
    rows.push({ label: "تاریخ تحویل", value: props.order.shipping.deliveryDate });

  rows.push({ label: "هزینه ارسال", value: shippingCostLabel.value });

  return rows;
});
</script>

<template>
  <section class="rounded-[20px] border border-T-400 bg-T-50 p-4 lg:p-6">
    <UiTypography as="h2" size="xl" weight="semibold" class="text-right"
      >اطلاعات ارسال و پرداخت</UiTypography
    >

    <div class="mt-6">
      <DashboardOrdersInfoGrid :items="items">
        <div class="flex flex-col items-start gap-2 text-right lg:col-span-4">
          <DashboardOrdersStatusChip
            :label="meta.label"
            :tone="meta.tone"
            :icon="meta.icon"
            class="w-full justify-between"
          />
          <DashboardOrdersProgressBar
            class="w-full"
            :tone="meta.tone"
            :percent="meta.progress"
            :show-dot="false"
          />
          <!-- Actions -->
          <div
            v-if="canCancel || canReturn"
            class="mt-6 flex justify-end w-full"
          >
            <button
              v-if="canCancel"
              type="button"
              class="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-primary bg-T-50 px-5 transition-colors hover:bg-R-50"
              @click="emit('cancel')"
            >
              <UiTypography
                as="span"
                size="lg"
                weight="medium"
                color="primary"
                >لغو سفارش</UiTypography
              >
            </button>

            <NuxtLink
              v-else
              :to="`/dashboard/orders/${order.id}/return`"
              class="inline-flex h-10 items-center gap-2 rounded-lg border border-primary bg-T-50 px-5 text-[12.5px] font-bold text-primary transition-colors hover:bg-R-50"
            >
              <IconTruckDelivery class="size-4" />
              درخواست مرجوعی کالا
            </NuxtLink>
          </div>
        </div>
      </DashboardOrdersInfoGrid>
    </div>

    <!-- Shipping tracking -->
    <div v-if="isShipping" class="mt-6 flex flex-col gap-3">
      <div class="rounded-xl bg-indigo-50/70 p-4">
        <div class="flex items-center justify-between gap-3">
          <span class="text-[12px] text-T-600">کد تحویل سفارش</span>
          <span
            class="flex items-center gap-2 text-[13px] font-bold text-T-900"
          >
            {{ toPersianDigits(order.deliveryCode ?? "") }}
            <IconBox class="size-4 text-T-500" />
          </span>
        </div>
        <p class="mt-1.5 text-[11.5px] leading-[20px] text-T-600">
          کد تحویل سفارش را همراه داشته باشید و هنگام تحویل به مامور ارسال تحویل
          دهید.
        </p>
      </div>

      <div class="rounded-xl bg-indigo-50/70 p-4">
        <div class="flex items-center justify-between gap-3">
          <span class="text-[12px] text-T-600">کد پیگیری مرسوله</span>
          <DashboardOrdersCopyValue
            :value="toPersianDigits(order.postalTracking ?? '')"
            :copy-value="order.postalTracking"
          />
        </div>
        <div class="mt-1.5 flex flex-wrap items-center justify-between gap-2">
          <p class="text-[11.5px] leading-[20px] text-T-600">
            با کد پیگیری زیر می‌توانید از طریق سامانه رهگیری پست، وضعیت ارسال
            مرسوله خود را پیگیری کنید.
          </p>
          <a
            href="https://tracking.post.ir"
            target="_blank"
            rel="noopener"
            class="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-primary transition-colors hover:text-R-400"
          >
            سامانه رهگیری پست
            <IconArrowLeft class="size-3.5" />
          </a>
        </div>
      </div>
    </div>

    <!-- Awaiting payment -->
    <div
      v-if="isAwaitingPayment && order.payment"
      class="mt-6 flex flex-col gap-5"
    >
      <DashboardOrdersAlertNote>
        پرداخت شما کامل نشده و تا
        <span class="underline">۲۴ ساعت</span> دیگر رزرو می‌ماند. برای ثبت
        نهایی، پرداخت خود را کامل کنید.
      </DashboardOrdersAlertNote>

      <div
        class="flex flex-col gap-6 rounded-[12px] border border-T-300 bg-T-100 p-4 lg:p-6"
      >
        <div
          class="flex flex-col items-center gap-6 lg:flex-row lg:justify-center"
        >
          <div
            class="flex w-full flex-1 flex-col gap-3 text-[12.5px] text-T-600"
          >
            <div class="flex w-full items-center justify-between gap-3">
              <span>مبلغ سفارش:</span>
              <span>
                <b class="font-bold text-T-900">{{
                  formatPriceFa(order.payment.total)
                }}</b>
                تومان
              </span>
            </div>
            <div class="flex w-full items-center justify-between gap-3">
              <span>مبلغ پرداخت‌شده:</span>
              <span>
                <b class="font-bold text-T-900">{{
                  formatPriceFa(order.payment.paid)
                }}</b>
                تومان
              </span>
            </div>
          </div>

          <DashboardOrdersProgressRing
            :percent="order.payment.percent"
            label="پرداخت شده"
          />
        </div>

        <NuxtLink
          v-if="!offline"
          :to="`/dashboard/orders/${order.id}/pay`"
          class="inline-flex h-10 w-fit items-center gap-2 rounded-lg border border-primary bg-T-50 px-5 text-[12.5px] font-bold text-primary transition-colors hover:bg-R-50"
        >
          ادامه پرداخت
          <IconArrowLeft class="size-4" />
        </NuxtLink>
      </div>
    </div>

    <slot />
  </section>
</template>
