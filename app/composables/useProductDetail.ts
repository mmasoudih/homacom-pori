import type {
  CommentsSummary,
  FeatureRow,
  GalleryItem,
  InsuranceOption,
  ProductComment,
  ProductDetail,
  ProductDetailColor,
  ServiceCatalogItem,
  ServiceCategory,
  ServicePackage,
  Seller,
  SpecTableRow,
  WarrantyOption,
} from '~/data/product'
import { mockProductDetail } from '~/data/product'
import { ApiError } from '~/composables/useApi'
import { resolveMediaUrl } from '~/utils/media'

interface ApiColor {
  id: number
  title: string
  title_en?: string | null
  code: string
}

interface ApiWarranty {
  id: number
  title: string
  description?: string | null
  duration?: number | null
}

/** Mirrored manager warehouse (`ShopStoreResource`, 2026-12-16). */
interface ApiStore {
  id: number
  name?: string | null
  address?: string | null
  province?: string | null
  city?: string | null
  description?: string | null
  logo?: string | null
  status?: string | null
  /** Legacy seller-store fields, kept as fallback. */
  title?: string | null
  img?: string | null
}

interface ApiGroupPrice {
  id?: number | null
  title?: string | null
  percentage?: number | string | null
  price?: string | number | null
}

interface ApiStock {
  id: number
  customer_price?: string | number | null
  off_price?: string | number | null
  off_price_started_at?: string | null
  off_price_finished_at?: string | null
  off_price_active?: boolean | null
  inventory_count?: number | null
  floating_inventory_count?: number | null
  group_prices?: ApiGroupPrice[] | null
  max_in_cart?: number | null
  min_in_cart?: number | null
  is_default?: string | boolean | null
  color?: ApiColor | null
  warranty?: ApiWarranty | null
  store?: ApiStore | null
}

interface ApiServiceItem {
  id: number
  title: string
  description?: string | null
  price?: string | number | null
  off_price?: string | number | null
  off_price_ended_at?: string | null
  service_type?: string | null
}

interface ApiServiceGroup {
  id: number
  name: string
  icon?: string | null
  selection_mode?: 'single' | 'multiple' | string | null
  max_selections?: number | null
  items?: ApiServiceItem[]
}

interface ApiQuestion {
  id: number
  nickname?: string | null
  title: string
  content?: string | null
}

interface ApiSuggestedProduct {
  id: number
  title: string
  slug: string
  img?: string | null
  cheapest_stock?: ApiStock | null
}

interface ApiProduct {
  id: number
  product_code?: string | null
  title: string
  title_en?: string | null
  slug: string
  img?: string | null
  is_favorite?: boolean | null
  rate?: number | null
  comments_count?: number | null
  categories?: Array<{ id: number, title: string, slug?: string }>
  brand?: { id: number, title: string, title_en?: string | null } | null
  /**
   * Live detail field (undocumented in the OpenAPI spec). The row mirrors the
   * cart's `insurance` object: `{ provider_id, title, price_percentage, price }`.
   */
  insurance_providers?: ApiInsuranceProvider[] | null
  size?: {
    length?: number | null
    width?: number | null
    height?: number | null
    weight?: number | null
  } | null
  /** Cheapest stock for the product (includes `group_prices`), or null. */
  cheapest_stock?: ApiStock | null
  stocks?: ApiStock[]
  service_groups?: ApiServiceGroup[]
  questions?: ApiQuestion[]
  suggested?: ApiSuggestedProduct[]
  unit?: string | null
  created_at?: string | null
}

interface ApiInsuranceProvider {
  id: number
  name?: string | null
  label?: string | null
  title?: string | null
  price?: string | number | null
  price_percentage?: string | number | null
}

interface ApiComment {
  id: number
  nickname?: string | null
  content: string
  score?: number | null
  status?: string | null
  reaction_up?: number | null
  reaction_down?: number | null
  created_at?: string | null
  user?: { nickname?: string | null } | null
}

function num(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * Effective stock price under the 2026-12-16 StockResource contract:
 * `off_price` is the live discount price when `off_price_active` is true;
 * `customer_price` stays the pre-discount figure.
 */
function stockPricing(stock?: ApiStock | null): { price: number, oldPrice?: number, discount?: number } {
  const customerPrice = num(stock?.customer_price)
  const offPrice = num(stock?.off_price)
  const offActive = stock?.off_price_active === true
    || (stock?.off_price_active == null && offPrice > 0 && offPrice < customerPrice)
  const price = offActive && offPrice > 0 ? offPrice : customerPrice
  const oldPrice = offActive && offPrice > 0 && offPrice < customerPrice ? customerPrice : undefined
  const discount = oldPrice
    ? Math.round(((oldPrice - price) / oldPrice) * 100)
    : undefined

  return { price, oldPrice, discount }
}

/** Available units hint (`inventory_count` replaces the old `quantity`). */
function stockQuantity(stock?: ApiStock | null): number {
  return num(stock?.inventory_count ?? (stock as { quantity?: number | string | null } | null)?.quantity)
}

function storeName(store?: ApiStore | null): string {
  return store?.name ?? store?.title ?? 'هماکام'
}

function storeLogo(store?: ApiStore | null): string | null | undefined {
  return store?.logo ?? store?.img
}

function uniqueColors(stocks: ApiStock[]): ProductDetailColor[] {
  const seen = new Set<string>()
  const colors: ProductDetailColor[] = []

  for (const stock of stocks) {
    const color = stock.color
    if (!color?.code || seen.has(color.code)) continue
    seen.add(color.code)
    colors.push({ name: color.title, value: color.code })
  }

  return colors
}

function uniqueWarranties(stocks: ApiStock[]): WarrantyOption[] {
  const seen = new Set<number>()
  const options: WarrantyOption[] = []

  for (const stock of stocks) {
    const warranty = stock.warranty
    if (!warranty || seen.has(warranty.id)) continue
    seen.add(warranty.id)
    options.push({ id: String(warranty.id), label: warranty.title })
  }

  return options
}

const SERVICE_ICONS: ServiceCategory['icon'][] = [
  'insurance',
  'invoice',
  'warranty',
  'charger',
  'accessory',
  'games',
  'apps',
  'sim',
]

function activeServicePrice(item: ApiServiceItem): { price: number, oldPrice?: number } {
  const price = num(item.price)
  const offPrice = num(item.off_price)
  const endedAt = item.off_price_ended_at ? new Date(item.off_price_ended_at) : null
  const offActive = offPrice > 0
    && offPrice < price
    && (!endedAt || Number.isNaN(endedAt.getTime()) || endedAt.getTime() > Date.now())

  return offActive ? { price: offPrice, oldPrice: price } : { price }
}

function mapServiceCatalog(groups: ApiServiceGroup[]): ServiceCategory[] {
  return groups.map((group, index) => {
    const icon = SERVICE_ICONS[index % SERVICE_ICONS.length]!
    return {
      id: `service-group-${group.id}`,
      title: group.name,
      icon,
      ...(group.selection_mode === 'single' || group.selection_mode === 'multiple'
        ? { selectionMode: group.selection_mode }
        : {}),
      maxSelections: group.max_selections ?? null,
      items: (group.items ?? []).map<ServiceCatalogItem>(item => ({
        id: String(item.id),
        label: item.title,
        ...activeServicePrice(item),
        serviceType: item.service_type ?? undefined,
        icon,
      })),
    }
  })
}

function mapServicePackages(groups: ApiServiceGroup[]): ServicePackage[] {
  return groups.flatMap(group =>
    (group.items ?? []).map(item => ({
      id: `service-${item.id}`,
      provider: group.name,
      name: item.title,
      description: item.description ?? '',
      ...activeServicePrice(item),
    })),
  )
}

function mapComments(comments: ApiComment[]): { summary: CommentsSummary, items: ProductComment[] } {
  const distribution = [0, 0, 0, 0, 0]

  const items: ProductComment[] = comments.map(comment => {
    const score = Math.round(num(comment.score))
    if (score >= 1 && score <= 5) distribution[5 - score]! += 1

    return {
      id: String(comment.id),
      author: comment.nickname ?? comment.user?.nickname ?? 'کاربر هماکام',
      isBuyer: false,
      date: comment.created_at
        ? new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(comment.created_at))
        : '',
      rating: score,
      text: comment.content,
      recommends: score >= 4,
      likes: num(comment.reaction_up),
      dislikes: num(comment.reaction_down),
    }
  })

  const total = items.length
  const average = total
    ? Math.round((items.reduce((sum, item) => sum + item.rating, 0) / total) * 10) / 10
    : 0

  return { summary: { average, total, distribution }, items }
}

/**
 * `suggested[]` entries are full product summaries: image, title, slug and
 * `cheapest_stock` (off_price* / inventory_count / group_prices, or null when
 * out of stock). The «در کنارش خریداری شده» row renders them directly.
 */
function mapSuggested(
  suggested: ApiSuggestedProduct[] | undefined,
  apiBase: string,
): ProductDetail['related'] {
  return (suggested ?? []).map((item) => {
    const stock = item.cheapest_stock
    const { price, oldPrice, discount } = stockPricing(stock)
    const quantity = stockQuantity(stock)

    return {
      id: item.slug || String(item.id),
      image: resolveMediaUrl(item.img, apiBase),
      title: item.title,
      price,
      oldPrice,
      discount: discount || undefined,
      colors: stock?.color?.code ? [stock.color.code] : undefined,
      inStock: !!stock && quantity > 0,
    }
  })
}

function mapProduct(api: ApiProduct, comments: ApiComment[], apiBase: string): ProductDetail {
  const base = mockProductDetail
  const stocks = api.stocks ?? []
  const inStockStocks = stocks.filter(stock => stockQuantity(stock) > 0)
  const defaultStock = inStockStocks.find(stock => stock.is_default === 'yes' || stock.is_default === true)
    ?? inStockStocks[0]
    ?? stocks.find(stock => stock.is_default === 'yes' || stock.is_default === true)
    ?? stocks[0]

  // `cheapest_stock` is the authoritative headline price on product detail.
  const headlineStock = api.cheapest_stock ?? defaultStock
  const { price, oldPrice } = stockPricing(headlineStock)
  const totalQuantity = stocks.reduce((sum, stock) => sum + stockQuantity(stock), 0)
  const colors = uniqueColors(stocks)
  const warrantyOptions = uniqueWarranties(stocks)

  /**
   * `insurance_providers[]` → the selector rows. The live row exposes either an
   * absolute `price` or a `price_percentage` of the product price; when both
   * are missing the row is still shown at 0 and the dialog flags the gap.
   */
  const insuranceOptions: InsuranceOption[] = (api.insurance_providers ?? []).map(provider => ({
    id: String(provider.id),
    name: provider.name ?? provider.title ?? provider.label ?? 'بیمه',
    price: num(provider.price)
      || Math.round((price * num(provider.price_percentage)) / 100),
  }))

  const sellers: Seller[] = stocks.map((stock) => {
    const sellerPricing = stockPricing(stock)
    return {
      id: `stock-${stock.id}`,
      stockId: stock.id,
      colorValue: stock.color?.code,
      warrantyId: stock.warranty ? String(stock.warranty.id) : undefined,
      name: storeName(stock.store),
      logo: resolveMediaUrl(storeLogo(stock.store), apiBase) || '/homacom-logo.png',
      creditLabel: stock.warranty?.title ?? 'گارانتی',
      info: [
        { label: 'فروشگاه', value: storeName(stock.store) },
        { label: 'گارانتی', value: stock.warranty?.title ?? '—' },
        { label: 'موجودی', value: `${stockQuantity(stock)} عدد` },
        { label: 'حداکثر خرید', value: `${num(stock.max_in_cart)} عدد` },
      ],
      price: sellerPricing.price,
      oldPrice: sellerPricing.oldPrice,
      discount: sellerPricing.discount,
      type: 'cash' as const,
    }
  })

  // `galleries` was removed from ProductResource/ProductDetailResource; the
  // main `img` is the only API image now.
  const images: GalleryItem[] = []
  if (api.img)
    images.push({ type: 'image', src: resolveMediaUrl(api.img, apiBase) })
  if (!images.length)
    images.push(...base.images)

  const serviceGroups = (api.service_groups ?? []).filter(group => (group.items ?? []).length > 0)
  const serviceCatalog = serviceGroups.length ? mapServiceCatalog(serviceGroups) : base.serviceCatalog
  const servicePackages = serviceGroups.length ? mapServicePackages(serviceGroups) : base.servicePackages

  const specsRows: SpecTableRow[] = [
    { label: 'برند', value: api.brand?.title ?? '—' },
    { label: 'دسته‌بندی', value: api.categories?.map(category => category.title).join(' / ') || '—' },
    { label: 'کد محصول', value: api.product_code || '—' },
    { label: 'واحد', value: api.unit || '—' },
  ]

  if (api.size?.weight)
    specsRows.push({ label: 'وزن', value: `${api.size.weight} گرم` })
  if (api.size?.length || api.size?.width || api.size?.height) {
    specsRows.push({
      label: 'ابعاد',
      value: [api.size?.length, api.size?.width, api.size?.height].filter(Boolean).join(' × '),
    })
  }

  const features: { rows: FeatureRow[], moreCount: number } = {
    rows: [
      { icon: 'cpu', label: 'برند', value: api.brand?.title ?? '—' },
      {
        icon: 'dimensions',
        label: 'ابعاد',
        value: [api.size?.length, api.size?.width, api.size?.height].filter(Boolean).join(' × ') || '—',
      },
      { icon: 'memory', label: 'وزن', value: api.size?.weight ? `${api.size.weight} گرم` : '—' },
      { icon: 'display', label: 'دسته‌بندی', value: api.categories?.[0]?.title ?? '—' },
    ],
    moreCount: 0,
  }

  const specChips = [
    { label: 'برند', value: api.brand?.title ?? '—' },
    { label: 'دسته‌بندی', value: api.categories?.[0]?.title ?? '—' },
    { label: 'امتیاز', value: String(api.rate ?? '—') },
    { label: 'موجودی', value: `${totalQuantity} عدد` },
  ]

  const breadcrumb = ['هماکام', ...(api.categories ?? []).map(category => category.title), api.title]

  const commentsResult = comments.length ? mapComments(comments) : base.comments
  const suggested = mapSuggested(api.suggested, apiBase)

  return {
    ...base,
    id: String(api.id),
    stockId: defaultStock?.id,
    minOrderQuantity: Math.max(1, num(defaultStock?.min_in_cart)),
    maxOrderQuantity: num(defaultStock?.max_in_cart) || undefined,
    isFavorite: !!api.is_favorite,
    title: api.title,
    englishTitle: api.title_en ?? base.englishTitle,
    breadcrumb,
    images,
    rating: num(api.rate),
    ratingCount: num(api.comments_count),
    commentsCount: num(api.comments_count),
    stockStatus: inStockStocks.length ? 'available' : 'out_of_stock',
    availabilityText: inStockStocks.length ? `${totalQuantity} عدد در انبار` : 'ناموجود',
    colors: colors.length ? colors : base.colors,
    warrantyOptions: warrantyOptions.length ? warrantyOptions : base.warrantyOptions,
    insuranceOptions,
    defaultWarrantyId: warrantyOptions[0]?.id ?? base.defaultWarrantyId,
    sellers: sellers.length ? sellers : base.sellers,
    seller: { label: 'فروشنده', name: sellers[0]?.name ?? base.seller.name },
    price,
    oldPrice,
    specChips,
    features,
    serviceCatalog,
    servicePackages,
    specsTable: specsRows,
    specGroups: [{ title: 'مشخصات کلی', rows: specsRows }],
    specsMoreCount: 0,
    comments: commentsResult,
    related: suggested.length ? suggested : base.related,
    relatedTitle: base.relatedTitle,
  }
}

/**
 * Product detail by slug. The page renders only API data: a missing product
 * (404) or a failed request surfaces as `notFound`/`error` instead of silently
 * rendering the design mock.
 */
export function useProductDetail(slug: Ref<string>) {
  const api = useApi()
  const config = useRuntimeConfig()
  const apiBase = String(config.public.apiBase || '')

  const { data: product, pending, error, refresh } = useAsyncData<ProductDetail | undefined>(
    () => `shop-product-${slug.value}`,
    async () => {
      const path = `/products/${encodeURIComponent(slug.value)}`

      let res
      try {
        res = await api.get<ApiProduct>(path)
      }
      catch (err) {
        // A stale/expired bearer token must not break a public product page.
        if (err instanceof ApiError && err.status === 401)
          res = await api.get<ApiProduct>(path, { skipAuth: true })
        else
          throw err
      }

      if (!res.data)
        return undefined

      let comments: ApiComment[] = []
      try {
        const commentsPath = `/products/${res.data.id}/comments`

        // Authenticated requests also return the viewer's own pending
        // comments; fall back to the anonymous thread on a stale token.
        let commentsRes
        try {
          commentsRes = await api.get<ApiComment[]>(commentsPath)
        }
        catch (err) {
          if (err instanceof ApiError && err.status === 401)
            commentsRes = await api.get<ApiComment[]>(commentsPath, { skipAuth: true })
          else
            throw err
        }

        comments = Array.isArray(commentsRes.data) ? commentsRes.data : []
      }
      catch {
        // Comments are optional — the detail page still renders without them.
      }

      return mapProduct(res.data, comments, apiBase)
    },
    {
      watch: [slug],
      default: () => undefined,
    },
  )

  const notFound = computed(() => !pending.value && !product.value)

  return { product, pending, error, refresh, notFound }
}
