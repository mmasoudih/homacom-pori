import type { Product } from '~/utils/product'
import { resolveMediaUrl } from '~/utils/media'

/** `CustomerDashboardResource` (2026-11-02). */
export interface DashboardAggregates {
  /** `cancel_customer` + `cancel_store` + `cancel_operator`. */
  cancelledInvoices: number
  /** Everything from `waiting` to `delivery`. */
  inProgressInvoices: number
  /** `returned` + every `refer_*` status. */
  otherInvoices: number
  /** Open tickets whose last message is from support. */
  ticketsAwaitingReply: number
}

/** One row of `data.last_visited_products` (2026-12 contract). */
export interface RecentlyViewedProduct {
  product: Product
  /** Raw `last_visited_at` (`Y-m-d H:i:s`). */
  lastVisitedAt: string
}

interface ApiStockColor {
  id?: number
  title?: string | null
  code?: string | null
}

interface ApiStock {
  id?: number
  customer_price?: string | number | null
  off_price?: string | number | null
  off_price_active?: boolean | null
  inventory_count?: number | null
  group_prices?: Array<{
    id?: number | null
    title?: string | null
    percentage?: number | string | null
    price?: string | number | null
  }> | null
  color?: ApiStockColor | null
}

interface ApiVisitedProduct {
  id: number
  slug?: string | null
  title: string
  title_en?: string | null
  img?: string | null
  cheapest_stock?: ApiStock | null
  stocks?: Array<{ color?: ApiStockColor | null }>
}

interface ApiVisited {
  product?: ApiVisitedProduct | null
  last_visited_at?: string | null
}

interface ApiDashboard {
  cancelled_orders?: number | string | null
  in_progress_orders?: number | string | null
  other_orders?: number | string | null
  tickets_awaiting_reply?: number | string | null
  /** Plural key, array value (≤3, newest first); `null` when empty. */
  last_visited_products?: ApiVisited[] | null
}

interface DashboardData {
  aggregates: DashboardAggregates
  recentlyViewed: RecentlyViewedProduct[]
}

const EMPTY: DashboardAggregates = {
  cancelledInvoices: 0,
  inProgressInvoices: 0,
  otherInvoices: 0,
  ticketsAwaitingReply: 0,
}

const EMPTY_DATA: DashboardData = { aggregates: EMPTY, recentlyViewed: [] }

function num(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * `last_visited_products[]` → the shared product card model.
 *
 * The row carries the full `ProductResource` plus a `cheapest_stock`; the
 * struck-through price is derived from the percentage discount, exactly like
 * the product list does. A product without a slug/stock is dropped rather than
 * rendering a dead card.
 */
function mapRecentlyViewed(row: ApiVisited, apiBase: string): RecentlyViewedProduct | null {
  const product = row.product
  if (!product?.slug) return null

  const customerPrice = num(product.cheapest_stock?.customer_price)
  const offPrice = num(product.cheapest_stock?.off_price)
  const offActive = product.cheapest_stock?.off_price_active === true
    && offPrice > 0 && offPrice < customerPrice
  const price = offActive ? offPrice : customerPrice
  const oldPrice = offActive ? customerPrice : undefined
  const discount = oldPrice && oldPrice > 0
    ? Math.round(((oldPrice - price) / oldPrice) * 100)
    : undefined

  const colors = [...new Set(
    (product.stocks ?? [])
      .map(stock => stock.color?.code)
      .filter((code): code is string => !!code),
  )].slice(0, 3)

  return {
    product: {
      id: product.slug,
      apiId: product.id,
      title: product.title,
      image: resolveMediaUrl(product.img, apiBase),
      price,
      oldPrice,
      discount,
      colors,
    },
    lastVisitedAt: row.last_visited_at ?? '',
  }
}

/**
 * Customer dashboard (`GET /user/dashboard`).
 *
 * One shared, keyed request so the cards and the "recently viewed" row agree.
 * A failed request keeps the zeros/empty row instead of blocking the page.
 */
export function useDashboard() {
  const api = useApi()
  const config = useRuntimeConfig()
  const apiBase = String(config.public.apiBase || '')

  const { data, pending, refresh } = useAsyncData<DashboardData>(
    'user-dashboard',
    async () => {
      try {
        const res = await api.get<ApiDashboard>('/user/dashboard')
        const row = res.data
        if (!row) return EMPTY_DATA

        return {
          aggregates: {
            cancelledInvoices: num(row.cancelled_orders),
            inProgressInvoices: num(row.in_progress_orders),
            otherInvoices: num(row.other_orders),
            ticketsAwaitingReply: num(row.tickets_awaiting_reply),
          },
          recentlyViewed: (row.last_visited_products ?? [])
            .map(item => mapRecentlyViewed(item, apiBase))
            .filter((item): item is RecentlyViewedProduct => !!item)
            .slice(0, 3),
        }
      }
      catch {
        return EMPTY_DATA
      }
    },
    { default: () => EMPTY_DATA },
  )

  const aggregates = computed<DashboardAggregates>(() => data.value?.aggregates ?? EMPTY)
  const recentlyViewed = computed<RecentlyViewedProduct[]>(() => data.value?.recentlyViewed ?? [])
  const loaded = computed(() => !pending.value)

  return { aggregates, recentlyViewed, pending, loaded, refresh }
}
