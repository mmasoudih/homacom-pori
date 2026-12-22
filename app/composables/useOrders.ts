import type {
  Order,
  OrderBankTransfer,
  OrderItem,
  OrderPaymentStatus,
  OrderStatus,
  OrderTransaction,
  ReturnItem,
  ReturnItemStatus,
  ReturnRequest,
  ReturnStatus,
} from '~/data/orders'
import type { ApiList, ApiPagination } from '~/composables/useApi'
import type { CheckoutResponse } from '~/composables/useCart'
import { listPayload } from '~/composables/useApi'
import { toPersianDigits } from '~/utils/format'
import { resolveMediaUrl } from '~/utils/media'
import { detectDevice } from '~/utils/payment'

/** `UserOrderItemResource` — the only shape the order/order-refers rows use. */
interface ApiOrderItem {
  id: number
  product_title?: string | null
  store_title?: string | null
  count?: number | null
  customer_price?: number | string | null
  real_price?: number | string | null
  product_discount_price?: number | string | null
  row_discount_price?: number | string | null
  other_discount_price?: number | string | null
  fee?: number | string | null
  shipping_price?: number | string | null
  payable_price?: number | string | null
  /** Which price slot the line sold at (`normal | floating`). */
  price_type?: string | null
  /** `{ provider_id, title, price }` or `null`. */
  insurance?: { provider_id?: number | null, title?: string | null, price?: number | string | null } | null
  status?: string | null
  stock?: {
    id?: number | null
    hex_code?: string | null
    color?: { title?: string | null, code?: string | null } | null
    warranty?: { title?: string | null } | null
  } | null
  /** `ProductResource` subset echoed on the row. */
  product?: {
    id?: number | null
    title?: string | null
    title_en?: string | null
    product_code?: string | null
    sku?: string | null
    slug?: string | null
    img?: string | null
  } | null
}

/** Locate reference on the flat order header (`state` / `city`). */
interface ApiLocateRef {
  id?: number | null
  name?: string | null
}

interface ApiOrderTransaction {
  id?: number | null
  status?: string | null
  bank?: string | null
  bank_name?: string | null
  gateway?: string | null
  tracking_code?: string | null
  reference_id?: string | null
  transaction_id?: string | null
  amount?: number | string | null
  price?: number | string | null
  method?: string | null
  payment_method?: string | null
  datetime?: string | null
  created_at?: string | null
}

/**
 * Full `UserOrderResponse` — the flat header documented in §2.3 of the
 * 2026-12 migration (address/contact, money, payment, shipping, meta).
 */
interface ApiOrder {
  id: number
  status: string
  type: string
  step?: string | null
  user_type?: string | null
  customer_type?: string | null
  order_for?: string | null
  rows_count?: number | string | null
  quantity?: number | string | null
  created_at?: string | null
  updated_at?: string | null
  order_date?: string | null
  order_date_fa?: string | null
  due_date?: string | null
  description?: string | null
  note?: string | null
  admin_note?: string | null
  cancel_description?: string | null
  /** Address / contact block (flat on the order header). */
  state?: ApiLocateRef | null
  city?: ApiLocateRef | null
  area?: string | null
  address?: string | null
  zip_code?: string | null
  lat?: number | string | null
  lng?: number | string | null
  tel?: string | null
  mobile?: string | null
  nickname?: string | null
  code_melli?: string | null
  receiver_nickname?: string | null
  /** Money block. */
  total_real_price?: number | string | null
  total_customer_price?: number | string | null
  total_tax_price?: number | string | null
  tax_percent?: number | string | null
  product_discount_price?: number | string | null
  total_row_discount_price?: number | string | null
  other_discount_price?: number | string | null
  total_coupon_price?: number | string | null
  coupon_code?: string | null
  total_shipping_price?: number | string | null
  total_carrier_cost?: number | string | null
  max_insurance_amount?: number | string | null
  total_sub_products_price?: number | string | null
  payable_price?: number | string | null
  paid_price?: number | string | null
  payment_due?: number | string | null
  more_misc_cost?: number | string | null
  reject_price?: number | string | null
  deducted?: number | string | null
  /** Payment block. */
  payment_status?: string | null
  /** Always `manual` after a gateway settlement — display `gate` instead. */
  payment_method?: string | null
  payment_date?: string | null
  /** Gateway that actually handled the payment (`mellat`, `saman`, …). */
  gate?: string | null
  /** Shipping block. */
  shipping_title?: string | null
  carrier_title?: string | null
  send_mode?: string | null
  posted_type?: string | null
  order_send_date?: string | null
  posted_send_date?: string | null
  posted_tracking_code?: string | null
  posted_verify_code?: string | null
  post_delivery_date?: string | null
  delivery_date?: string | null
  delivery_time_start?: string | null
  delivery_time_end?: string | null
  items?: ApiOrderItem[]
  transactions?: ApiOrderTransaction[]
  /** Bank-transfer receipt (2026-11-09); only on `bank_transfer` orders. */
  bank_transfer?: ApiBankTransfer | null
  receipt?: string | null
  receipt_url?: string | null
  receipt_submitted_at?: string | null
  tracking_number?: string | null
}

/** `POST /order/{invoice}/bank-transfer` payload + order-detail echoes. */
export interface ApiBankTransfer {
  invoice_id?: number | string | null
  payment_method?: string | null
  payment_status?: string | null
  receipt?: string | null
  receipt_url?: string | null
  tracking_number?: string | null
  submitted_at?: string | null
  created_at?: string | null
}

/**
 * `ShopReferItemResource` (2026-11-02).
 *
 * The refer row only carries ids and the customer's note; the product title,
 * image and quantity come from the invoice (`sub_invoice_id` = order item id).
 */
interface ApiReferItem {
  id: number
  refer_id?: number | null
  invoice_id?: number | null
  sub_invoice_id?: number | null
  stock_id?: number | null
  product_id?: number | null
  price?: number | string | null
  step?: string | null
  customer_cause_description?: string | null
  /** Not documented, but present on some serializations. */
  count?: number | null
}

/** `ShopReferResource` (2026-11-02). */
interface ApiRefer {
  id: number
  invoice_id?: number | null
  user_id?: number | null
  step?: string | null
  description?: string | null
  items?: ApiReferItem[]
  created_at?: string | null
}

/** One line of the `POST /order/{invoice}/refer` payload. */
export interface ReferPayloadItem {
  /** `shop_invoice_items.id` — the order item's `id`. */
  item_id: number
  count: number
  description?: string
}

const FALLBACK_IMAGE = '/figma/fill-e393cbb3afd42faa.png'

function num(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function titleOf(value: unknown): string {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object')
    return text((value as { title?: string | null }).title)
  return ''
}

function mapStatus(status: string): OrderStatus {
  // `waiting` is the unpaid invoice state before/after a failed gateway start;
  // `payment_status` is `waiting_payment` alongside it.
  if (status === 'waiting' || status === 'waiting_payment' || status === 'pending' || status === 'unpaid')
    return 'awaiting_payment'
  if (status.startsWith('cancel_') || status === 'returned') return 'cancelled'
  if (status === 'delivery' || status === 'delivered') return 'delivered'
  // The fulfilment pipeline: these expose the postal-tracking block, which is
  // gated on the `shipping` UI state. Without this they collapse to
  // `processing` and `posted_verify_code` / tracking never renders.
  if (status === 'ready_for_send' || status === 'send_to_center' || status === 'sending') return 'shipping'
  return 'processing'
}

/** Invoice payment state (`payment_status`); `null` when the API omits it. */
function mapPaymentStatus(value: unknown): OrderPaymentStatus | undefined {
  return value === 'waiting_payment' || value === 'slice_payment' || value === 'done'
    ? value
    : undefined
}

function formatDate(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(date)
}

function mapItem(item: ApiOrderItem, apiBase: string): OrderItem {
  const stock = item.stock
  const product = item.product
  const color = stock?.color

  return {
    id: String(item.id),
    title: item.product_title ?? product?.title ?? '',
    image: resolveMediaUrl(product?.img, apiBase) || '',
    color: titleOf(color),
    colorHex: color?.code ?? stock?.hex_code ?? '#d4d4d8',
    warranty: titleOf(stock?.warranty),
    productCode: product?.product_code ?? product?.sku ?? product?.slug ?? (product?.id != null ? String(product.id) : ''),
    quantity: num(item.count),
    price: num(item.customer_price),
    productId: product?.id != null ? Number(product.id) : undefined,
    priceType: item.price_type === 'floating' ? 'floating' : item.price_type === 'normal' ? 'normal' : undefined,
    insurance: item.insurance
      ? { title: text(item.insurance.title), price: num(item.insurance.price) }
      : undefined,
  }
}

function mapTransactions(transactions: ApiOrderTransaction[] | undefined): OrderTransaction[] {
  return (transactions ?? []).map((transaction, index) => ({
    id: String(transaction.id ?? index + 1),
    status: transaction.status === 'failed' ? 'failed' : 'success',
    bank: text(transaction.bank ?? transaction.bank_name ?? transaction.gateway),
    trackingCode: text(
      transaction.tracking_code ?? transaction.reference_id ?? transaction.transaction_id,
    ),
    amount: num(transaction.amount ?? transaction.price),
    method: text(transaction.method ?? transaction.payment_method) || undefined,
    datetime: transaction.created_at
      ? formatDate(transaction.created_at)
      : text(transaction.datetime) || undefined,
  }))
}

/** Flat address block of the order header → one display line. */
function flatAddress(order: ApiOrder): string {
  const parts = [
    order.state?.name,
    order.city?.name,
    order.area,
    order.address,
    order.zip_code ? `کد پستی ${order.zip_code}` : null,
  ].filter((part): part is string => !!part && part !== '')

  // Some responses repeat the province/city name (تهران، تهران); collapse
  // consecutive duplicates so the address renders once.
  return parts.filter((part, index) => part !== parts[index - 1]).join('، ')
}

/**
 * Bank-transfer receipt of an invoice; `undefined` when nothing was uploaded.
 *
 * Generic invoice fields (`submitted_at`, …) are deliberately not read here —
 * the receipt state must come from the `bank_transfer` block or from an invoice
 * whose `payment_method` is explicitly `bank_transfer`.
 */
function mapBankTransfer(order: ApiOrder, apiBase: string): OrderBankTransfer | undefined {
  const raw = order.bank_transfer ?? null
  const method = text(raw?.payment_method ?? order.payment_method)

  if (!raw && method !== 'bank_transfer') return undefined

  const submittedAt = text(raw?.submitted_at ?? raw?.created_at ?? order.receipt_submitted_at)
  const receipt = resolveMediaUrl(
    raw?.receipt ?? raw?.receipt_url ?? order.receipt ?? order.receipt_url,
    apiBase,
  )
  const trackingNumber = text(raw?.tracking_number ?? order.tracking_number)

  if (!submittedAt && !receipt && !trackingNumber) return undefined

  return {
    submittedAt: formatDate(submittedAt),
    receipt,
    trackingNumber,
  }
}

function mapOrder(order: ApiOrder, apiBase: string): Order {
  const status = mapStatus(order.status)
  // `payable_price` is the final invoice total (products + tax + insurance +
  // shipping - discounts); `total_customer_price` excludes tax/insurance.
  const payablePrice = num(order.payable_price)
  const amount = payablePrice || num(order.total_customer_price) || num(order.total_real_price)
  const paid = num(order.paid_price)
  const discount = num(order.product_discount_price)
    + num(order.total_row_discount_price)
    + num(order.other_discount_price)
    + num(order.total_coupon_price)

  let paymentInfo: Order['payment']
  if (amount > 0 || paid > 0) {
    paymentInfo = {
      total: amount,
      paid,
      percent: amount > 0 ? Math.round((paid / amount) * 100) : 0,
    }
  }

  return {
    id: String(order.id),
    // `hash_id` only exists on the checkout response; the order resource has no
    // separate order number, so the numeric id is the customer-facing code.
    code: String(order.id),
    status,
    rawStatus: order.status,
    rawType: order.type,
    amount,
    date: formatDate(order.order_date ?? order.created_at),
    deliveredAt: formatDate(order.delivery_date ?? order.post_delivery_date),
    paymentStatus: mapPaymentStatus(order.payment_status),
    gate: text(order.gate) || undefined,
    paymentMethod: text(order.payment_method) || undefined,
    payablePrice,
    paidPrice: paid,
    discount,
    tax: num(order.total_tax_price),
    items: (order.items ?? []).map(item => mapItem(item, apiBase)),
    transactions: mapTransactions(order.transactions),
    receiver: {
      name: text(order.receiver_nickname) || text(order.nickname),
      phone: text(order.mobile) || text(order.tel),
      address: flatAddress(order),
    },
    shipping: {
      method: text(order.shipping_title ?? order.carrier_title),
      discount,
      cost: num(order.total_shipping_price),
      deliveryDate: formatDate(order.delivery_date ?? order.post_delivery_date),
    },
    payment: paymentInfo,
    deliveryCode: text(order.posted_verify_code) || undefined,
    postalTracking: text(order.posted_tracking_code) || undefined,
    bankTransfer: mapBankTransfer(order, apiBase),
  }
}

/** Refer step → the return card's coarse status. */
function mapReferStatus(step: string): ReturnStatus {
  if (step === 'refer_reject') return 'rejected'
  if (step === 'refer_accept') return 'approved'
  if (step === 'refer_done') return 'completed'
  return 'review'
}

/** Per-item refer step → the item chip status. */
function mapReferItemStatus(step: string): ReturnItemStatus {
  if (step === 'refer_reject') return 'rejected'
  if (step === 'refer_accept' || step === 'refer_done') return 'approved'
  return 'review'
}

function mapReferItem(item: ApiReferItem, orderItems: ApiOrderItem[], apiBase: string): ReturnItem {
  const match = orderItems.find(row => String(row.id) === String(item.sub_invoice_id))
  const color = match?.stock?.color

  return {
    id: String(item.id),
    title: match?.product_title ?? match?.product?.title ?? '',
    image: resolveMediaUrl(
      match?.product?.img,
      apiBase,
    ) || FALLBACK_IMAGE,
    color: titleOf(color),
    colorHex: color?.code ?? match?.stock?.hex_code ?? '#d4d4d8',
    warranty: titleOf(match?.stock?.warranty),
    quantity: num(item.count ?? match?.count) || 1,
    amount: num(item.price),
    status: mapReferItemStatus(text(item.step)),
    reason: item.customer_cause_description ?? '',
  }
}

/**
 * `ShopReferResource` → the dashboard's `ReturnRequest`.
 *
 * `orderItems` are the invoice's `UserOrderItemResource` rows, passed so the
 * return card can show the product (the refer row only carries `sub_invoice_id`).
 */
function mapRefer(refer: ApiRefer, orderItems: ApiOrderItem[], apiBase: string): ReturnRequest {
  const items = (refer.items ?? []).map(item => mapReferItem(item, orderItems, apiBase))
  const step = text(refer.step)

  return {
    id: String(refer.id),
    orderCode: String(refer.invoice_id ?? ''),
    trackingCode: String(refer.id),
    status: mapReferStatus(step),
    step,
    date: formatDate(refer.created_at),
    amount: items.reduce((sum, item) => sum + item.amount, 0),
    items,
    postalCode: '',
    invoiceId: refer.invoice_id ?? undefined,
    description: refer.description ?? undefined,
  }
}

/** `GET /order` filters (2026-11-02 contract). */
export type OrderType = 'all' | 'sales' | 'refer' | 'purchase'

export interface OrdersQuery {
  /**
   * Order status filter. `all` (or omitting it) disables the filter; the tab
   * aliases `current`, `delivered` and `cancelled` are accepted since
   * 2026-11-02, alongside every concrete status.
   */
  status?: string
  /** Order type filter; `all` (or omitting it) returns every type. */
  type?: OrderType
  /** Invoice payment state — the "paid / unpaid / instalment" axis. */
  paymentStatus?: OrderPaymentStatus | 'all'
  /** 1-based page. */
  page?: number
  /** 1…100 (the backend rejects anything outside that range). */
  perPage?: number
  /**
   * Keep requesting pages until one returns fewer rows than `per_page`
   * (the endpoint has no `meta`/`links`, so this is the only end signal).
   * Defaults to `true` for the dashboard list, which paginates client-side.
   */
  allPages?: boolean
}

/** Hard stop for the page loop (10 × 100 rows). */
const MAX_PAGES = 10

const ORDER_STATUSES = new Set([
  'all',
  // Tab aliases (2026-11-02).
  'current',
  'delivered',
  'cancelled',
  'completing',
  'waiting',
  'waiting_payment',
  'paid',
  'cancel_customer',
  'cancel_store',
  'cancel_operator',
  'processing',
  'preparing',
  'stock',
  'packaging',
  'ready_for_send',
  'send_to_center',
  'sending',
  'delivery',
  'returned',
  'refer_request',
  'refer_accept',
  'refer_reject',
  'refer_done',
])

/**
 * Orders list for the dashboard.
 *
 * Filters follow the 2026-10-29 contract: `status`, `type`, `payment_status`,
 * `per_page` (1…100) and `page`. The endpoint is always newest-first and has no
 * pagination metadata, so the list is assembled by requesting pages until one
 * comes back short. Every value is validated client-side first, because the
 * backend answers a bad filter with a 422 instead of ignoring it.
 */
export function useOrders() {
  const api = useApi()
  const config = useRuntimeConfig()
  const apiBase = String(config.public.apiBase || '')
  const orders = ref<Order[]>([])
  const pending = ref(false)
  const loaded = ref(false)

  async function load(query: OrdersQuery = {}) {
    const perPage = Math.min(100, Math.max(1, Math.trunc(query.perPage ?? 100)))
    const startPage = Math.max(1, Math.trunc(query.page ?? 1))
    const allPages = query.allPages ?? true

    const params: Record<string, string | number> = {
      per_page: perPage,
      page: startPage,
    }
    if (query.status && query.status !== 'all' && ORDER_STATUSES.has(query.status))
      params.status = query.status
    if (query.type && query.type !== 'all') params.type = query.type
    if (query.paymentStatus && query.paymentStatus !== 'all')
      params.payment_status = query.paymentStatus

    pending.value = true
    try {
      const rows: ApiOrder[] = []
      let page = startPage
      let fetched = 0

      while (true) {
        const res = await api.get<ApiOrder[] | ApiList<ApiOrder>>('/order', {
          query: { ...params, page },
        })
        const { items: chunk, pagination } = listPayload<ApiOrder>(res.data)
        rows.push(...chunk)
        fetched += 1

        // `data.pagination` is authoritative when present; otherwise a short
        // page (or an empty array) means this was the last one.
        const hasNext = pagination
          ? pagination.has_more_pages && chunk.length > 0
          : chunk.length >= perPage
        if (!allPages || !hasNext || fetched >= MAX_PAGES) break
        page += 1
      }

      orders.value = rows.map(order => mapOrder(order, apiBase))
      loaded.value = true
    }
    finally {
      pending.value = false
    }
  }

  return { orders, pending, loaded, load }
}

/**
 * Order actions (2026-11-02): cancel, request a return and re-pay.
 *
 * Errors are thrown as {@link ApiError} — callers show `apiErrorMessage(err)`,
 * never a hard-coded Persian sentence (the backend translates the reason).
 */
export function useOrderActions() {
  const api = useApi()

  /** `POST /order/{order}/cancel` — 404 means missing *or* not yours. */
  async function cancel(orderId: string, description?: string) {
    const body = description?.trim() ? { description: description.trim() } : {}
    const res = await api.post<ApiOrder>(
      `/order/${encodeURIComponent(orderId)}/cancel`,
      body,
    )
    return res
  }

  /** `POST /order/{order}/refer` — 201 with the new refer row. */
  async function refer(orderId: string, items: ReferPayloadItem[]) {
    const res = await api.post<ApiRefer>(
      `/order/${encodeURIComponent(orderId)}/refer`,
      { items },
    )
    return res
  }

  /** `POST /order/{order}/repay` — fresh gateway redirect. */
  async function repay(orderId: string, paymentMethodId: string | number, device?: string) {
    const res = await api.post<CheckoutResponse>(
      `/order/${encodeURIComponent(orderId)}/repay`,
      {
        payment_method_id: Number(paymentMethodId),
        device: device ?? detectDevice(),
      },
    )
    if (!res.data) throw new Error(res.message || 'شروع مجدد پرداخت انجام نشد.')
    return res
  }

  /**
   * `POST /order/{order}/bank-transfer` — upload the transfer receipt.
   *
   * Multipart (`tracking_number` + `receipt` image, max 5MB). One submission
   * per order: a second attempt answers 422, so callers disable the form.
   */
  async function submitBankTransferReceipt(
    orderId: string,
    input: { trackingNumber: string, receipt: File },
  ) {
    const form = new FormData()
    form.append('tracking_number', input.trackingNumber.trim())
    form.append('receipt', input.receipt)

    const res = await api.post<ApiBankTransfer>(
      `/order/${encodeURIComponent(orderId)}/bank-transfer`,
      form,
    )
    if (!res.data) throw new Error(res.message || 'ثبت رسید پرداخت انجام نشد.')
    return res
  }

  return { cancel, refer, repay, submitBankTransferReceipt }
}

/** `GET /order/refers` filters. */
export type ReferStep
  = | 'all'
    | 'start_refer'
    | 'refer_operator'
    | 'refer_accept'
    | 'refer_reject'
    | 'refer_done'

export interface RefersQuery {
  /** `all` (or omitting it) disables the step filter. */
  step?: ReferStep
  /** 1-based page. */
  page?: number
  /** 1…100 (defaults to 100 so the dashboard gets the list in one request). */
  perPage?: number
}

const REFER_STEPS = new Set<string>([
  'all',
  'start_refer',
  'refer_operator',
  'refer_accept',
  'refer_reject',
  'refer_done',
])

/**
 * Return requests for the dashboard.
 *
 * `data.items` + `data.pagination` are the documented 2026-11-02 shape, but the
 * OpenAPI spec still says bare array + root `pagination`, so `listPayload()`
 * accepts both. Refer rows only carry `sub_invoice_id`; the referenced invoice
 * is fetched once per `invoice_id` to resolve the product title/image.
 */
export function useRefers() {
  const api = useApi()
  const config = useRuntimeConfig()
  const apiBase = String(config.public.apiBase || '')

  const refers = ref<ReturnRequest[]>([])
  const pagination = ref<ApiPagination | undefined>()
  const pending = ref(false)
  const loaded = ref(false)

  const orderItemsCache = new Map<number, ApiOrderItem[]>()

  async function invoiceItems(invoiceId?: number | null): Promise<ApiOrderItem[]> {
    if (!invoiceId) return []
    const cached = orderItemsCache.get(invoiceId)
    if (cached) return cached

    try {
      const res = await api.get<ApiOrder>(`/order/${invoiceId}`)
      const items = res.data?.items ?? []
      orderItemsCache.set(invoiceId, items)
      return items
    }
    catch {
      return []
    }
  }

  async function enrich(rows: ApiRefer[]): Promise<ReturnRequest[]> {
    const invoiceIds = [...new Set(
      rows
        .map(row => row.invoice_id)
        .filter((id): id is number => typeof id === 'number'),
    )]

    const byInvoice = new Map<number, ApiOrderItem[]>()
    await Promise.all(invoiceIds.map(async (id) => {
      byInvoice.set(id, await invoiceItems(id))
    }))

    return rows.map(row =>
      mapRefer(row, byInvoice.get(row.invoice_id ?? -1) ?? [], apiBase),
    )
  }

  async function load(query: RefersQuery = {}) {
    const perPage = Math.min(100, Math.max(1, Math.trunc(query.perPage ?? 100)))
    const page = Math.max(1, Math.trunc(query.page ?? 1))

    const params: Record<string, string | number> = {
      per_page: perPage,
      page,
    }
    if (query.step && query.step !== 'all' && REFER_STEPS.has(query.step))
      params.step = query.step

    pending.value = true
    try {
      const res = await api.get<ApiRefer[] | ApiList<ApiRefer>>('/order/refers', {
        query: params,
      })
      const payload = listPayload<ApiRefer>(res.data)
      refers.value = await enrich(payload.items)
      pagination.value = payload.pagination
      loaded.value = true
    }
    finally {
      pending.value = false
    }
  }

  return { refers, pagination, pending, loaded, load }
}

/**
 * One return request by its refer id.
 *
 * There is no single-refer endpoint, so the paginated list is scanned (newest
 * first) until the id is found; the detail screen never falls back to mock data.
 */
export function useReferDetail(id: Ref<string>) {
  const { refers, pagination, pending, loaded, load } = useRefers()
  const refer = ref<ReturnRequest | undefined>(undefined)
  const notFound = computed(() => loaded.value && !pending.value && !refer.value)

  async function fetch() {
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      await load({ page, perPage: 100 })
      const found = refers.value.find(row => row.id === id.value)
      if (found) {
        refer.value = found
        return
      }

      const hasNext = pagination.value
        ? pagination.value.has_more_pages && refers.value.length > 0
        : refers.value.length >= 100
      if (!hasNext) break
    }

    refer.value = undefined
  }

  return { refer, pending, loaded, notFound, load: fetch }
}

/**
 * `GET /order/{id}` serialises the header but omits the `stock`/`product`
 * relations on its rows, while `GET /order` (the list) embeds them. Merge the
 * list rows into the detail response so the item image, colour and product
 * code still come from the API instead of a static placeholder.
 */
async function withListItemRelations(api: ReturnType<typeof useApi>, order: ApiOrder): Promise<ApiOrder> {
  const items = order.items ?? []
  if (!items.length) return order
  if (items.every(item => item.stock && item.product)) return order

  const perPage = 100
  try {
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const res = await api.get<ApiOrder[] | ApiList<ApiOrder>>('/order', {
        query: { status: 'all', type: 'all', per_page: perPage, page },
      })
      const { items: rows, pagination } = listPayload<ApiOrder>(res.data)
      const listed = rows.find(row => String(row.id) === String(order.id))
      if (listed?.items?.length) {
        const byId = new Map(listed.items.map(item => [String(item.id), item]))
        return {
          ...order,
          items: items.map((item) => {
            const full = byId.get(String(item.id))
            if (!full) return item
            return {
              ...item,
              stock: item.stock ?? full.stock,
              product: item.product ?? full.product,
            }
          }),
        }
      }

      const hasNext = pagination
        ? pagination.has_more_pages && rows.length > 0
        : rows.length >= perPage
      if (!hasNext) break
    }
  }
  catch {
    // A failed enrichment leaves the detail payload untouched; the page still
    // renders the fields the detail endpoint returned.
  }

  return order
}

/**
 * One order by its numeric id — the full `UserOrderResponse`, no mock fallback.
 *
 * Used by the order detail page and by `/payment-result`, where the gateway
 * redirects with a plain `pid=<order_id>` (2026-11-03).
 */
export async function fetchOrderById(orderId: string): Promise<Order | undefined> {
  const id = orderId.trim()
  if (!id) return undefined

  const api = useApi()
  const config = useRuntimeConfig()
  const apiBase = String(config.public.apiBase || '')

  const res = await api.get<ApiOrder>(`/order/${encodeURIComponent(id)}`)
  if (!res.data) return undefined
  const full = await withListItemRelations(api, res.data)
  return mapOrder(full, apiBase)
}

/** Reactive wrapper over {@link fetchOrderById}. */
export function useOrderDetail(orderId: Ref<string>) {
  const { data, pending, error, refresh } = useAsyncData<Order | undefined>(
    () => `shop-order-${orderId.value}`,
    async () => {
      try {
        return await fetchOrderById(orderId.value)
      }
      catch {
        return undefined
      }
    },
    {
      watch: [orderId],
      default: () => undefined,
    },
  )

  const notFound = computed(() => !pending.value && !data.value)
  return { order: data, pending, error, refresh, notFound }
}

/** `send_to_center`-style API labels → Persian, for debug/detail badges. */
export function orderStatusLabel(status: string): string {
  return toPersianDigits(status)
}
