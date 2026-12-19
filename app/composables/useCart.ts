import { computed } from 'vue'
import { toast } from 'vue-sonner'
import type { CartInsurance, CartItem, CartServiceGroup } from '~/data/cart'
import { cartInsuranceOptions, cartServiceGroups } from '~/data/cart'
import type { ProductDetail, Seller } from '~/data/product'
import { apiErrorMessage } from '~/composables/useApi'
import { getDiscountPercent } from '~/utils/product'
import { resolveMediaUrl } from '~/utils/media'
import type { GatewayRedirect } from '~/utils/payment'
import { detectDevice } from '~/utils/payment'
import { toastIcons } from '~/utils/toast'

export interface AddToCartOptions {
  product: ProductDetail
  /** Selected colour value (`ProductDetailColor.value`). */
  color?: string
  /** Selected warranty id (`WarrantyOption.id`). */
  warrantyId?: string
  /** Selected insurance id, or null when none is picked. */
  insuranceId?: string | null
  /** Selected service ids (`ServiceCatalogItem.id`). */
  serviceIds?: string[]
  quantity?: number
  /** Minimum quantity for the selected stock (`stock.min_in_cart`). */
  minQuantity?: number
  /** Explicit backend stock id; resolved from the seller when omitted. */
  stockId?: number
  /** When set, the line carries that seller's offer instead of the product price. */
  seller?: Seller | null
}

/** Stable cart-line id: product + colour + warranty (+ seller offer). */
export function cartLineId(options: {
  product: { id: string }
  color?: string
  warrantyId?: string
  sellerId?: string
}): string {
  return [options.product.id, options.color ?? '', options.warrantyId ?? '', options.sellerId ?? ''].join('__')
}

interface ApiCartService {
  id: number
  title?: string | null
  customer_price?: string | number | null
  real_price?: string | number | null
  line_total?: string | number | null
  service_item?: { id?: number, title?: string | null } | null
}

interface ApiCartItem {
  id: number
  title: string
  image?: string | null
  product_slug?: string | null
  related_cart_item_id?: number | null
  /** Renamed from `customer_price` (2026-12-16 contract). */
  price?: string | number | null
  /** Price before the payment-group surcharge. */
  base_price?: string | number | null
  /** The stock's live discount price, or null. */
  off_price?: string | number | null
  quantity: number
  line_total?: string | number | null
  services_total?: string | number | null
  services?: ApiCartService[]
  /** `null` when no policy is picked (2026-12 contract). */
  insurance?: {
    provider_id?: number | null
    title?: string | null
    price_percentage?: number | string | null
    price?: number | string | null
  } | null
  stock?: {
    id: number
    customer_price?: string | number | null
    off_price?: string | number | null
    off_price_started_at?: string | null
    off_price_finished_at?: string | null
    off_price_active?: boolean | null
    inventory_count?: number | null
    floating_inventory_count?: number | null
    group_prices?: Array<{
      id?: number | null
      title?: string | null
      percentage?: number | string | null
      price?: string | number | null
    }> | null
    max_in_cart?: number | null
    min_in_cart?: number | null
    color?: { title?: string | null, code?: string | null } | null
    warranty?: { title?: string | null } | null
    /** Mirrored manager warehouse (`ShopStoreResource`, 2026-12-16). */
    store?: { name?: string | null, logo?: string | null } | null
  } | null
  color?: { title?: string | null, code?: string | null } | null
  warranty?: { title?: string | null } | null
}

/** `PaymentMethodResource` as embedded in `CartResource.payment_method`. */
export interface ApiCartPaymentMethod {
  id?: number | null
  key?: string | null
  title?: string | null
  image?: string | null
  description?: string | null
  type?: { value?: string | null, label?: string | null } | string | null
  bank_accounts?: Array<{
    id?: number | null
    title?: string | null
    bank_name?: string | null
    account_number?: string | null
    sheba_number?: string | null
    card_number?: string | null
    status?: string | null
    sort?: number | null
  }> | null
}

interface ApiDeliveryPeriod {
  id: number
  day: string
  start_time: string
  end_time: string
}

interface ApiCartShipping {
  id: number
  title?: string | null
  img?: string | null
  cost_price?: string | number | null
  tax_percent?: number | string | null
  up_to_free?: string | number | null
  type?: 'postal' | 'present' | 'delivery' | 'in-person' | null
  /** Older payloads nested the period here instead of beside `shipping`. */
  delivery_period?: ApiDeliveryPeriod | null
}

interface ApiCartAddress {
  id: number
  title?: string | null
  address?: string | null
  zip_code?: string | null
  nickname?: string | null
  mobile?: string | null
}

/** Totals block of `CartResource` (authoritative for the cart/checkout rows). */
export interface CartTotals {
  productsTotal: number
  servicesTotal: number
  insuranceTotal: number
  subTotal: number
  discountPrice: number
  payablePrice: number
  rowsCount: number
  quantity: number
}

interface ApiCartTotals {
  products_total?: string | number | null
  services_total?: string | number | null
  insurance_total?: string | number | null
  sub_total?: string | number | null
  discount_price?: string | number | null
  payable_price?: string | number | null
  rows_count?: string | number | null
  quantity?: string | number | null
}

/** The shipping/address/payment selection currently stored on the cart. */
export interface CartSelection {
  shippingId: number | null
  shippingTitle: string
  receiveDate: string | null
  deliveryPeriodId: number | null
  deliveryPeriodLabel: string
  addressId: number | null
  /** `CartResource.payment_method` is a `PaymentMethodResource` object or null. */
  paymentMethod: ApiCartPaymentMethod | null
}

interface ApiCart {
  id: number
  cart_token?: string | null
  status?: string | null
  items?: ApiCartItem[]
  address?: ApiCartAddress | null
  payment_method?: ApiCartPaymentMethod | string | null
  shipping?: ApiCartShipping | null
  delivery_period?: ApiDeliveryPeriod | null
  receive_date?: string | null
  coupon?: { id?: number | null, code?: string | null, discount_price?: number | null } | null
  totals?: ApiCartTotals | null
}

/** `POST /cart/checkout` — the created order plus the gateway hand-off. */
export interface CheckoutOrder {
  id: number
  hash_id?: string | null
  payment_method?: string | null
  total_customer_price?: number | null
  total_tax_price?: number | null
  total_coupon_price?: number | null
  total_shipping_price?: number | null
  payable_price?: number | null
  rows_count?: number | null
  quantity?: number | null
}

export interface CheckoutPayment extends GatewayRedirect {
  /** `false` means the gateway refused the request (`message` explains why). */
  success?: boolean
}

export interface CheckoutResponse {
  /** `data.order` — renamed from `data.invoice` (2026-12 contract). */
  order: CheckoutOrder
  /**
   * Gateway hand-off. `null` for the offline `bank_transfer` method, which has
   * no redirect at all — branch on `order.payment_method` before reading it.
   */
  payment: CheckoutPayment | null
}

const CART_STORAGE_KEY = 'homacom:cart:v1'

function num(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function cloneGroups(groups: CartServiceGroup[]): CartServiceGroup[] {
  return groups.map(group => ({ ...group, items: group.items.map(item => ({ ...item })) }))
}

function mapInsurance(value: ApiCartItem['insurance']): CartInsurance | null {
  if (!value || value.provider_id == null) return null
  return {
    id: String(value.provider_id),
    name: value.title ?? '',
    price: num(value.price),
    percentage: value.price_percentage != null ? num(value.price_percentage) : undefined,
  }
}

function mapCartItem(item: ApiCartItem, apiBase: string): CartItem {
  const stock = item.stock
  const color = item.color ?? stock?.color
  const warranty = item.warranty ?? stock?.warranty
  const price = num(item.price ?? item.base_price ?? stock?.customer_price)
  const offPrice = num(item.off_price ?? stock?.off_price)
  // `off_price` is the stock's live discount price; show it as the struck
  // price only when it actually exceeds the charged line price.
  const oldPrice = offPrice > price ? offPrice : undefined

  return {
    id: String(item.id),
    apiId: item.id,
    stockId: stock?.id,
    productSlug: item.product_slug ?? undefined,
    title: item.title,
    href: item.product_slug ? `/product/${item.product_slug}` : '#',
    image: resolveMediaUrl(item.image, apiBase),
    color: { name: color?.title ?? '', value: color?.code ?? '' },
    warranty: warranty?.title ?? '',
    price,
    oldPrice,
    discount: oldPrice ? getDiscountPercent(price, oldPrice) ?? undefined : undefined,
    quantity: num(item.quantity),
    minQuantity: num(stock?.min_in_cart) || undefined,
    maxQuantity: stock?.max_in_cart ?? undefined,
    sellerName: stock?.store?.name ?? undefined,
    insurance: mapInsurance(item.insurance),
    // Providers are not part of the cart line; the dialog fills them from the
    // product detail (`insurance_providers`) on demand.
    insuranceOptions: [],
    serviceGroups: cloneGroups(cartServiceGroups),
    services: (item.services ?? []).map(service => ({
      id: String(service.id),
      label: service.title ?? service.service_item?.title ?? 'خدمت',
      price: num(service.customer_price ?? service.real_price),
    })),
  }
}

export function useCart() {
  const api = useApi()
  const config = useRuntimeConfig()
  const apiBase = String(config.public.apiBase || '')
  const cartToken = useCookie<string | null>('cart_token')

  const items = useState<CartItem[]>('cart-items', () => [])
  const couponCode = useState<string>('cart-coupon-code', () => '')
  const couponDiscount = useState<number>('cart-coupon-discount', () => 0)
  const loading = useState<boolean>('cart-loading', () => false)
  /** API totals block — authoritative once the backend answers. */
  const totals = useState<CartTotals | null>('cart-totals', () => null)
  /** Shipping/address/payment selection stored on the cart. */
  const selection = useState<CartSelection>('cart-selection', () => ({
    shippingId: null,
    shippingTitle: '',
    receiveDate: null,
    deliveryPeriodId: null,
    deliveryPeriodLabel: '',
    addressId: null,
    paymentMethod: null,
  }))

  function ensureCartToken(): string {
    if (!cartToken.value) {
      const generated = globalThis.crypto?.randomUUID?.()
        ?? `cart-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
      cartToken.value = generated
      api.setCartToken(generated)
    }
    return cartToken.value
  }

  function mapTotals(value: ApiCartTotals | null | undefined): CartTotals | null {
    if (!value) return null

    const productsTotal = num(value.products_total)
    const servicesTotal = num(value.services_total)
    const insuranceTotal = num(value.insurance_total)
    const subTotal = num(value.sub_total) || productsTotal + servicesTotal
    const discountPrice = num(value.discount_price)

    return {
      productsTotal,
      servicesTotal,
      insuranceTotal,
      subTotal,
      discountPrice,
      payablePrice: value.payable_price == null
        ? Math.max(0, subTotal + insuranceTotal - discountPrice)
        : num(value.payable_price),
      rowsCount: num(value.rows_count),
      quantity: num(value.quantity),
    }
  }

  /** `10:00:00` → `10:00`. */
  function clock(value: string | null | undefined): string {
    return (value ?? '').slice(0, 5)
  }

  /** Cart responses expose `shipping` + `delivery_period` beside each other. */
  function applySelection(cart: ApiCart) {
    const shipping = cart.shipping ?? null
    const period = cart.delivery_period ?? shipping?.delivery_period ?? null
    const rawPayment = cart.payment_method ?? null
    const paymentMethod: ApiCartPaymentMethod | null = rawPayment && typeof rawPayment === 'object'
      ? rawPayment
      : rawPayment
        ? { title: rawPayment }
        : null

    selection.value = {
      shippingId: shipping?.id ?? null,
      shippingTitle: shipping?.title ?? '',
      receiveDate: cart.receive_date ?? null,
      deliveryPeriodId: period?.id ?? null,
      deliveryPeriodLabel: period ? `${clock(period.start_time)} الی ${clock(period.end_time)}` : '',
      addressId: cart.address?.id ?? null,
      paymentMethod,
    }
  }

  function applyCart(cart: ApiCart | undefined | null) {
    if (!cart) return
    items.value = (cart.items ?? []).map(item => mapCartItem(item, apiBase))
    couponCode.value = cart.coupon?.code ?? ''
    couponDiscount.value = num(cart.coupon?.discount_price)
    totals.value = mapTotals(cart.totals)
    applySelection(cart)
    if (cart.cart_token) cartToken.value = cart.cart_token
  }

  async function reload() {
    ensureCartToken()
    loading.value = true
    try {
      const res = await api.get<ApiCart>('/cart')
      applyCart(res.data)
    }
    finally {
      loading.value = false
    }
  }

  const authToken = useCookie<string | null>('auth_token')

  // SSR + client hydration share one keyed fetch. Guests without a cart token
  // (and anonymous visitors) skip the request entirely.
  const { data: initialCart } = useAsyncData<ApiCart | null>(
    'shop-cart',
    async () => {
      if (!cartToken.value && !authToken.value) return null
      try {
        const res = await api.get<ApiCart>('/cart')
        return res.data ?? null
      }
      catch {
        return null
      }
    },
    { default: () => null },
  )

  /**
   * The `shop-cart` payload is a snapshot of the page load that produced it.
   * Nuxt reuses that key on client-side navigation (no refetch), so applying it
   * again at every `useCart()` would replace a cart mutated since — added lines,
   * quantities, coupons — with stale data, making `/cart` look empty until a
   * full reload. Apply the snapshot once per app instance and let the mutation
   * endpoints (`applyCart` on every response) keep the state current.
   */
  const snapshotApplied = useState<boolean>('cart-snapshot-applied', () => false)

  watch(initialCart, (cart) => {
    if (!cart || snapshotApplied.value) return
    applyCart(cart)
    snapshotApplied.value = true
  }, { immediate: true })

  function persist() {
    if (!import.meta.client) return
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items.value))
    }
    catch {
      // Storage full/blocked — the in-memory cart still works.
    }
  }

  const count = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0))
  const isEmpty = computed(() => items.value.length === 0)

  const itemsTotal = computed(() => totals.value?.productsTotal
    ?? items.value.reduce((sum, item) => sum + item.price * item.quantity, 0))

  const discountTotal = computed(() =>
    items.value.reduce((sum, item) => {
      const original = item.oldPrice ?? 0
      if (original <= item.price) return sum
      return sum + (original - item.price) * item.quantity
    }, 0),
  )

  const insuranceTotal = computed(() =>
    totals.value?.insuranceTotal
    ?? items.value.reduce(
      (sum, item) => sum + (item.insurance?.price ?? 0) * item.quantity,
      0,
    ),
  )

  const servicesTotal = computed(() => totals.value?.servicesTotal
    ?? items.value.reduce(
      (sum, item) =>
        sum + item.services.reduce((line, service) => line + service.price, 0) * item.quantity,
      0,
    ))

  /**
   * Items + insurance + services, minus the applied coupon.
   *
   * The API `totals.payable_price` wins when present (it also covers taxes the
   * client cannot compute); local math is the fallback for mock lines.
   */
  const payableTotal = computed(() => totals.value?.payablePrice
    ?? Math.max(0, itemsTotal.value + insuranceTotal.value + servicesTotal.value - couponDiscount.value))

  const summary = computed(() => [
    { key: 'items', label: 'مجموع قیمت کالاها', value: itemsTotal.value },
    { key: 'discount', label: 'تخفیف', value: discountTotal.value + couponDiscount.value },
    { key: 'insurance', label: 'مبلغ بیمه‌ها', value: insuranceTotal.value },
    { key: 'services', label: 'خدمات', value: servicesTotal.value },
  ])

  function find(id: string) {
    return items.value.find(item => item.id === id)
  }

  /** Quantity of the line for a given product/colour/warranty/seller selection. */
  function quantityFor(options: Omit<AddToCartOptions, 'insuranceId' | 'serviceIds' | 'quantity'>) {
    return find(
      cartLineId({
        product: options.product,
        color: options.color,
        warrantyId: options.warrantyId,
        sellerId: options.seller?.id,
      }),
    )?.quantity ?? 0
  }

  function addLocal(options: AddToCartOptions, quantity: number): string {
    const { product, seller = null } = options

    const color = product.colors.find(c => c.value === options.color) ?? product.colors[0]
    const warranty
      = product.warrantyOptions.find(w => w.id === options.warrantyId) ?? product.warrantyOptions[0]
    const insuranceOptions = product.insuranceOptions.map(policy => ({
      id: policy.id,
      name: policy.name,
      price: policy.price,
      oldPrice: policy.oldPrice,
      discount: policy.discount,
    }))
    const insurance = insuranceOptions.find(i => i.id === options.insuranceId) ?? null

    const selectedIds = options.serviceIds ?? []
    const serviceGroups = product.serviceCatalog.map(category => ({
      id: category.id,
      title: category.title,
      icon: category.icon,
      items: category.items.map(service => ({ ...service })),
    }))
    const services = serviceGroups
      .flatMap(category => category.items)
      .filter(service => selectedIds.includes(service.id))

    const price = seller?.price ?? product.price
    const oldPrice = seller?.oldPrice ?? product.oldPrice
    const discount = seller?.discount ?? getDiscountPercent(price, oldPrice ?? 0) ?? undefined

    const id = cartLineId({
      product,
      color: color?.value,
      warrantyId: warranty?.id,
      sellerId: seller?.id,
    })

    const existing = find(id)
    if (existing) {
      existing.quantity += quantity
      existing.price = price
      existing.oldPrice = oldPrice
      existing.discount = discount
      existing.sellerName = seller?.name
      existing.insuranceOptions = insuranceOptions
      existing.insurance = insurance ? { ...insurance } : null
      existing.serviceGroups = serviceGroups
      existing.services = services.map(service => ({ ...service }))
    }
    else {
      items.value = [
        {
          id,
          title: product.title,
          href: `/product/${product.id}`,
          image: product.images.find(image => image.src)?.src ?? '',
          color: { name: color?.name ?? '', value: color?.value ?? '' },
          warranty: warranty?.label ?? '',
          price,
          oldPrice,
          discount,
          quantity,
          sellerName: seller?.name,
          insurance: insurance ? { ...insurance } : null,
          insuranceOptions,
          serviceGroups,
          services: services.map(service => ({ ...service })),
        },
        ...items.value,
      ]
    }

    persist()
    return id
  }

  /**
   * Adds a product-detail selection to the server cart (or the local demo cart
   * for mock products that have no backend stock id).
   */
  async function addProduct(options: AddToCartOptions): Promise<string> {
    const minimum = Math.max(
      1,
      options.minQuantity ?? options.product.minOrderQuantity ?? 1,
    )
    const quantity = Math.max(minimum, options.quantity ?? minimum)
    const stockId = options.stockId ?? options.seller?.stockId ?? options.product.stockId

    if (!stockId) {
      const id = addLocal(options, quantity)
      toast.success('این کالا به سبد خرید شما اضافه شد.', { icon: toastIcons.bag })
      return id
    }

    const services = (options.serviceIds ?? [])
      .map((id) => {
        const serviceId = Number(id)
        return Number.isFinite(serviceId) ? { service_item_id: serviceId, quantity: 1 } : null
      })
      .filter((service): service is { service_item_id: number, quantity: number } => !!service)

    try {
      const res = await api.post<ApiCart>('/cart/add-to-cart', {
        stock_id: stockId,
        quantity,
        services,
        cart_token: ensureCartToken(),
      })
      applyCart(res.data)

      // Keep the product-detail selection key so its quantity stepper can find
      // the line without a page reload.
      const color = options.product.colors.find(c => c.value === options.color) ?? options.product.colors[0]
      const warranty = options.product.warrantyOptions.find(w => w.id === options.warrantyId)
        ?? options.product.warrantyOptions[0]
      const localId = cartLineId({
        product: options.product,
        color: color?.value,
        warrantyId: warranty?.id,
        sellerId: options.seller?.id,
      })
      const added = items.value.filter(item => item.stockId === stockId).at(-1)
      if (added) added.id = localId

      toast.success('این کالا به سبد خرید شما اضافه شد.', { icon: toastIcons.bag })
      return localId
    }
    catch (err) {
      toast.error(apiErrorMessage(err, 'افزودن کالا به سبد خرید انجام نشد.'))
      return ''
    }
  }

  async function increment(id: string) {
    const item = find(id)
    if (!item) return

    const max = item.maxQuantity
    if (max != null && item.quantity >= max) {
      toast.error(`حداکثر ${max} عدد از این کالا قابل سفارش است.`)
      return
    }

    if (item.apiId) {
      try {
        // Delta contract: one unit per call, no `stock_id`/`quantity`.
        const res = await api.post<ApiCart>('/cart/add-qty', {
          cart_item_id: item.apiId,
          cart_token: ensureCartToken(),
        })
        applyCart(res.data)
      }
      catch (err) {
        toast.error(apiErrorMessage(err, 'افزایش تعداد انجام نشد.'))
      }
      return
    }

    item.quantity += 1
    persist()
  }

  async function decrement(id: string) {
    const item = find(id)
    const min = item?.minQuantity ?? 1
    if (!item || item.quantity <= min) return

    if (item.apiId) {
      try {
        // Delta contract: −1 per call; the server drops the line at zero.
        const res = await api.post<ApiCart>('/cart/sub-qty', {
          cart_item_id: item.apiId,
          cart_token: ensureCartToken(),
        })
        applyCart(res.data)
      }
      catch (err) {
        toast.error(apiErrorMessage(err, 'کاهش تعداد انجام نشد.'))
      }
      return
    }

    item.quantity -= 1
    persist()
  }

  async function removeItem(id: string) {
    const item = find(id)
    if (!item) return

    if (item.apiId) {
      try {
        const res = await api.request<ApiCart>('/cart/item', {
          method: 'DELETE',
          body: { cart_item_id: item.apiId, cart_token: ensureCartToken() },
        })
        applyCart(res.data)
        toast.success('کالا از سبد خرید حذف شد.')
      }
      catch (err) {
        toast.error(apiErrorMessage(err, 'حذف کالا از سبد خرید انجام نشد.'))
      }
      return
    }

    items.value = items.value.filter(item => item.id !== id)
    persist()
    toast.success('کالا از سبد خرید حذف شد.')
  }

  /** Empty the cart on the server and locally. */
  async function clear() {
    if (items.value.length) {
      try {
        const res = await api.request<ApiCart>('/cart/item', {
          method: 'DELETE',
          body: { cart_token: ensureCartToken() },
        })
        applyCart(res.data)
      }
      catch {
        // Local clear below still empties the visible cart.
      }
    }

    forget()
  }

  /**
   * Drop the local cart without calling the API.
   *
   * Used after `checkout()` — the backend already closed (and emptied) the
   * cart, so a delete request would only return an error.
   */
  function forget() {
    items.value = []
    couponCode.value = ''
    couponDiscount.value = 0
    totals.value = null
    selection.value = {
      shippingId: null,
      shippingTitle: '',
      receiveDate: null,
      deliveryPeriodId: null,
      deliveryPeriodLabel: '',
      addressId: null,
      paymentMethod: null,
    }
    persist()
  }

  async function removeAll() {
    if (isEmpty.value) return
    await clear()
    toast.success('همه کالاها از سبد خرید حذف شدند.')
  }

  /** Apply or clear a coupon on the cart. */
  async function applyCoupon(code: string) {
    const res = await api.post<ApiCart>('/cart/set-discount', {
      coupon_code: code.trim() || null,
      cart_token: ensureCartToken(),
    })
    applyCart(res.data)
  }

  async function clearCoupon() {
    await applyCoupon('')
  }

  /** Choose the delivery address for the cart. */
  async function setAddress(addressId: string) {
    const res = await api.post<ApiCart>('/cart/set-user-address', {
      user_address_id: Number(addressId),
      cart_token: ensureCartToken(),
    })
    applyCart(res.data)
  }

  /**
   * Choose the payment method for the cart.
   *
   * Since 2026-12-16 the route requires a Sanctum token and takes
   * `payment_method_id` (the id from the grouped `/public/payment-methods`
   * payload) so the cart can apply that group's surcharge to every line.
   */
  async function setPaymentMethod(input: {
    paymentMethodId: number | string | null | undefined
    paymentMethod?: string
  }) {
    const id = Number(input.paymentMethodId)
    if (!Number.isFinite(id) || id <= 0) return
    const res = await api.post<ApiCart>('/cart/set-payment-method', {
      payment_method: input.paymentMethod ?? 'online',
      payment_method_id: id,
      cart_token: ensureCartToken(),
    })
    applyCart(res.data)
  }

  /**
   * Choose the shipping method and receive date.
   *
   * `delivery_period_id` is required only when the method's type is `delivery`;
   * the backend ignores it for postal/in-person methods. Auth only — guests
   * have no cart row to store the selection on.
   */
  async function setShipping(input: {
    shippingId: number | string
    receiveDate: string
    deliveryPeriodId?: number | string | null
  }) {
    const res = await api.post<ApiCart>('/cart/set-shipping', {
      shipping_id: Number(input.shippingId),
      receive_date: input.receiveDate,
      ...(input.deliveryPeriodId ? { delivery_period_id: Number(input.deliveryPeriodId) } : {}),
      cart_token: ensureCartToken(),
    })
    applyCart(res.data)
  }

  /**
   * Turn the cart into an order and open the gateway.
   *
   * Everything else (address, shipping, coupon) must already be on the cart;
   * `paymentMethodId` is the `PaymentMethodResource.id` picked in the payment
   * step. The response carries the gateway hand-off (`payment.url`/`token`).
   */
  async function checkout(input: { paymentMethodId: number | string, device?: 'web' | 'mobile' | 'desktop' | 'tablet' | 'pwa' }) {
    const res = await api.post<CheckoutResponse>('/cart/checkout', {
      payment_method_id: Number(input.paymentMethodId),
      device: input.device ?? detectDevice(),
      cart_token: ensureCartToken(),
    })

    if (!res.data) throw new Error(res.message || 'ثبت سفارش انجام نشد.')
    return res.data
  }

  /**
   * `POST /cart/set-insurance` — attach or clear a policy on one line.
   *
   * `insurance_provider_id: null` removes the policy. Demo lines without a
   * backend id only update the local snapshot.
   */
  async function setInsurance(itemId: string, insuranceId: string | null) {
    const item = find(itemId)
    if (!item) return

    if (!item.apiId) {
      const option
        = item.insuranceOptions?.find(policy => policy.id === insuranceId)
          ?? cartInsuranceOptions.find(policy => policy.id === insuranceId)
          ?? null
      item.insurance = option ? { ...option } : null
      persist()
      return
    }

    try {
      const providerId = insuranceId == null ? null : Number(insuranceId)
      if (insuranceId != null && !Number.isFinite(providerId))
        throw new Error('شناسه بیمه نامعتبر است.')

      const res = await api.post<ApiCart>('/cart/set-insurance', {
        cart_item_id: item.apiId,
        insurance_provider_id: providerId,
        cart_token: ensureCartToken(),
      })
      applyCart(res.data)
    }
    catch (err) {
      toast.error(apiErrorMessage(err, 'ثبت بیمه انجام نشد.'))
    }
  }

  function setServices(itemId: string, serviceIds: string[]) {
    const item = find(itemId)
    if (!item) return
    const catalog = item.serviceGroups ?? cartServiceGroups
    item.services = catalog
      .flatMap(group => group.items)
      .filter(service => serviceIds.includes(service.id))
      .map(service => ({ ...service }))
    persist()
  }

  function removeInsurance(id: string) {
    return setInsurance(id, null)
  }

  function removeService(itemId: string, serviceId: string) {
    const item = find(itemId)
    if (!item) return
    item.services = item.services.filter(service => service.id !== serviceId)
    persist()
  }

  return {
    items,
    count,
    isEmpty,
    loading,
    itemsTotal,
    discountTotal,
    insuranceTotal,
    servicesTotal,
    payableTotal,
    summary,
    totals,
    selection,
    couponCode,
    couponDiscount,
    find,
    quantityFor,
    reload,
    addProduct,
    increment,
    decrement,
    removeItem,
    removeAll,
    clear,
    forget,
    applyCoupon,
    clearCoupon,
    setAddress,
    setPaymentMethod,
    setShipping,
    checkout,
    setInsurance,
    setServices,
    removeInsurance,
    removeService,
  }
}
