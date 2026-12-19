import type {
  CommentsSummary,
  ExpertReview,
  FeatureRow,
  GalleryItem,
  InsuranceOption,
  ProductComment,
  ProductDetail,
  ProductDetailColor,
  ProductQuestion,
  ServiceCatalogItem,
  ServiceCategory,
  ServicePackage,
  Seller,
  SellerPaymentGroup,
  SellerType,
  SpecChip,
  SpecTableRow,
  StickyLink,
  WarrantyOption,
} from '~/data/product'
import { ApiError } from '~/composables/useApi'
import { resolveMediaUrl } from '~/utils/media'

interface ApiColor {
  id: number
  title: string
  title_en?: string | null
  code: string
  hex_code?: string | null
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
  sort?: number | null
  color?: ApiColor | null
  warranty?: ApiWarranty | null
  store?: ApiStore | null
  /** Extra stock media exposed by live payloads (documented types omit it). */
  img?: string | null
  gallery?: unknown[] | null
  hex_code?: string | null
  price_label?: string | null
  price_label_checked?: string | null
  /** Legacy inventory key, kept as fallback. */
  quantity?: number | string | null
}

interface ApiServiceItem {
  id: number
  title: string
  description?: string | null
  price?: string | number | null
  off_price?: string | number | null
  off_price_ended_at?: string | null
  service_type?: string | null
  sort_order?: number | null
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
  title?: string | null
  question?: string | null
  content?: string | null
  answer?: string | null
  created_at?: string | null
}

interface ApiFeature {
  feature_id?: number
  title?: string | null
  title_en?: string | null
  unit?: string | null
  value?: string | number | null
}

interface ApiSuggestedProduct {
  id: number
  title: string
  slug: string
  img?: string | null
  cheapest_stock?: ApiStock | null
}

interface ApiInsuranceProvider {
  id: number
  name?: string | null
  label?: string | null
  title?: string | null
  price?: string | number | null
  price_percentage?: string | number | null
  description?: string | null
  old_price?: string | number | null
  off_price?: string | number | null
  discount?: string | number | null
  discount_percent?: string | number | null
  insurance_amount?: string | number | null
  max_product_price?: string | number | null
}

interface ApiProduct {
  id: number
  product_code?: string | null
  sku?: string | null
  title: string
  title_en?: string | null
  slug: string
  seo?: {
    title?: string | null
    description?: string | null
    img_alt?: string | null
    img?: string | null
  } | null
  vip?: boolean | number | string | null
  off?: {
    homa_off?: boolean | number | string | null
    homa_off_datetime?: string | null
  } | null
  pinned?: boolean | number | string | null
  suggest?: boolean | number | string | null
  img?: string | null
  is_favorite?: boolean | null
  rate?: number | null
  score?: number | null
  comments_count?: number | null
  categories?: Array<{ id: number, title: string, slug?: string }>
  brand?: { id: number, title: string, title_en?: string | null } | null
  colors?: ApiColor[] | null
  /** Product detail copy + rich review body. */
  excerpt?: string | null
  description?: string | null
  content?: string | null
  features?: ApiFeature[] | null
  tags?: string | string[] | null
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

interface ApiComment {
  id: number
  nickname?: string | null
  content: string
  title?: string | null
  comment_title?: string | null
  score?: number | null
  status?: string | null
  reaction_up?: number | null
  reaction_down?: number | null
  created_at?: string | null
  user?: { nickname?: string | null } | null
}

const STICKY_LINKS: StickyLink[] = [
  { icon: 'delivery', title: 'نحوه ارسال کالا', subtitle: 'تحویل فوری بدون هزینه' },
  { icon: 'return', title: 'شرایط مرجوعی', subtitle: 'تحویل فوری بدون هزینه' },
  { icon: 'inPerson', title: 'تحویل حضوری', subtitle: 'تحویل فوری بدون هزینه' },
]

const IN_PERSON_BENEFITS = {
  title: 'مزایای خرید حضوری',
  text: 'می‌توانید کالای خود را به صورت حضوری از فروشگاه هماکام واقع در تهران، خیابان ولیعصر دریافت و از نزدیک بررسی کنید. مزیت خرید حضوری از فروشگاه هماکام این است که می‌توانید محصول را قبل از خرید به صورت کامل و با خیال راحت بررسی کرده و از اصالت کالا مطمئن شوید؛ همچنین بدون هزینه ارسال، کالای خود را همان لحظه تحویل بگیرید.',
}

function num(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/** API booleans drift between `true`/`false` and `"yes"`/`"no"`/`0`/`1`. */
function flag(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  if (typeof value === 'string')
    return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase())
  return false
}

function text(value: unknown): string {
  if (value == null) return ''
  return String(value).trim()
}

function isPriceLabelActive(stock?: ApiStock | null): boolean {
  return flag(stock?.price_label_checked) && !!text(stock?.price_label)
}

/**
 * Effective stock price under the 2026-12-16 StockResource contract:
 * `off_price` is the live discount price when `off_price_active` is true;
 * `customer_price` stays the pre-discount figure.
 */
function stockPricing(stock?: ApiStock | null): { price: number, oldPrice?: number, discount?: number } {
  const groupPrices = (stock?.group_prices ?? [])
    .map(group => num(group.price))
    .filter(price => price > 0)
  const rawCustomerPrice = num(stock?.customer_price)
  const customerPrice = rawCustomerPrice > 0
    ? rawCustomerPrice
    : (groupPrices.length ? Math.min(...groupPrices) : rawCustomerPrice)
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
  return num(stock?.inventory_count ?? stock?.quantity)
}

function storeName(store?: ApiStore | null): string {
  return store?.name ?? store?.title ?? 'هماکام'
}

function storeLogo(store?: ApiStore | null): string | null | undefined {
  return store?.logo ?? store?.img
}

function uniqueColors(stocks: ApiStock[]): ProductDetailColor[] {
  const byCode = new Map<string, ProductDetailColor>()
  const colors: ProductDetailColor[] = []

  for (const stock of stocks) {
    const color = stock.color
    if (!color?.code) continue
    const inStock = stockQuantity(stock) > 0
    const existing = byCode.get(color.code)
    if (existing) {
      if (inStock) existing.inStock = true
      continue
    }
    const swatch = text(stock.hex_code) || text((color as ApiColor).hex_code)
    const option: ProductDetailColor = {
      name: color.title,
      value: color.code,
      inStock,
      ...(swatch ? { shades: [swatch] } : {}),
    }
    byCode.set(color.code, option)
    colors.push(option)
  }

  return colors
}

function uniqueWarranties(stocks: ApiStock[]): WarrantyOption[] {
  const seen = new Set<number>()
  const options: WarrantyOption[] = []

  for (const stock of stocks) {
    const warranty = stock.warranty
    if (!warranty) continue
    const inStock = stockQuantity(stock) > 0
    if (seen.has(warranty.id)) {
      const existing = options.find(option => option.id === String(warranty.id))
      if (existing && inStock) existing.inStock = true
      continue
    }
    seen.add(warranty.id)
    options.push({ id: String(warranty.id), label: warranty.title, inStock })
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

function serviceIconFor(group: ApiServiceGroup, index: number): ServiceCategory['icon'] {
  const raw = text(group.icon).toLowerCase()
  if (raw && (SERVICE_ICONS as string[]).includes(raw))
    return raw as ServiceCategory['icon']

  const title = group.name
  if (/بیمه/.test(title)) return 'insurance'
  if (/فاکتور/.test(title)) return 'invoice'
  if (/گارانتی|ضمانت/.test(title)) return 'warranty'
  if (/شارژ|کابل/.test(title)) return 'charger'
  if (/بازی/.test(title)) return 'games'
  if (/نرم|اپلیکیشن|برنامه/.test(title)) return 'apps'
  if (/سیم/.test(title)) return 'sim'
  if (/لوازم|قاب|گلس|جانبی/.test(title)) return 'accessory'
  return SERVICE_ICONS[index % SERVICE_ICONS.length]!
}

function activeServicePrice(item: ApiServiceItem): { price: number, oldPrice?: number } {
  const price = num(item.price)
  const offPrice = num(item.off_price)
  const endedAt = item.off_price_ended_at ? new Date(item.off_price_ended_at) : null
  const offActive = offPrice > 0
    && offPrice < price
    && (!endedAt || Number.isNaN(endedAt.getTime()) || endedAt.getTime() > Date.now())

  return offActive ? { price: offPrice, oldPrice: price } : { price }
}

function mapServiceCatalog(groups: ApiServiceGroup[], apiBase: string): ServiceCategory[] {
  return groups.map((group, index) => {
    const icon = serviceIconFor(group, index)
    const iconUrl = resolveMediaUrl(group.icon, apiBase) || undefined
    const items = [...(group.items ?? [])]
      .sort((a, b) => (a.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.sort_order ?? Number.MAX_SAFE_INTEGER) || a.id - b.id)

    return {
      id: `service-group-${group.id}`,
      title: group.name,
      icon,
      ...(iconUrl ? { iconUrl } : {}),
      ...(group.selection_mode === 'single' || group.selection_mode === 'multiple'
        ? { selectionMode: group.selection_mode }
        : {}),
      maxSelections: group.max_selections ?? null,
      items: items.map<ServiceCatalogItem>(item => ({
        id: String(item.id),
        label: item.title,
        ...activeServicePrice(item),
        serviceType: item.service_type ?? undefined,
        description: item.description ?? undefined,
        icon,
        ...(iconUrl ? { iconUrl } : {}),
      })),
    }
  })
}

function mapServicePackages(groups: ApiServiceGroup[]): ServicePackage[] {
  return groups.flatMap(group =>
    [...(group.items ?? [])]
      .sort((a, b) => (a.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.sort_order ?? Number.MAX_SAFE_INTEGER) || a.id - b.id)
      .map(item => ({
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
      text: comment.content || comment.title || comment.comment_title || '',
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

function mapQuestions(questions: ApiQuestion[] | undefined): ProductQuestion[] {
  return (questions ?? [])
    .map((question) => {
      const prompt = text(question.title) || text(question.question)
      if (!prompt) return null
      return {
        id: String(question.id),
        question: prompt,
        answer: text(question.answer) || text(question.content),
      }
    })
    .filter((question): question is ProductQuestion => !!question)
}

function mapTags(tags: ApiProduct['tags']): string[] {
  if (Array.isArray(tags))
    return tags.map(tag => text(tag)).filter(Boolean)
  return text(tags)
    .split(/[,،]/)
    .map(tag => tag.trim())
    .filter(Boolean)
}

function featureIcon(label: string): FeatureRow['icon'] {
  if (/دوربین/.test(label)) return 'camera'
  if (/باتری/.test(label)) return 'battery'
  if (/نمایشگر|صفحه/.test(label)) return 'display'
  if (/حافظه|رم|ظرفیت/.test(label)) return 'memory'
  if (/ابعاد|وزن|سایز/.test(label)) return 'dimensions'
  if (/سیم/.test(label)) return 'sim'
  if (/سیستم‌عامل|اندروید|ios/i.test(label)) return 'os'
  return 'cpu'
}

function mapFeatureRows(features: ApiFeature[] | null | undefined): FeatureRow[] {
  return (features ?? [])
    .map((feature) => {
      const label = text(feature.title) || text(feature.title_en)
      const rawValue = text(feature.value)
      if (!label || !rawValue) return null
      const unit = text(feature.unit)
      return {
        icon: featureIcon(label),
        label,
        value: unit ? `${rawValue} ${unit}` : rawValue,
      }
    })
    .filter((row): row is FeatureRow => !!row)
}

function mapPaymentGroups(raw: ApiGroupPrice[] | null | undefined): SellerPaymentGroup[] {
  return (raw ?? [])
    .map<SellerPaymentGroup | null>((group) => {
      const title = text(group.title)
      if (!title) return null
      return {
        id: group.id ?? null,
        title,
        percentage: num(group.percentage),
        price: num(group.price),
      }
    })
    .filter((group): group is SellerPaymentGroup => !!group)
}

function paymentType(groups: SellerPaymentGroup[]): SellerType {
  const titles = groups.map(group => group.title).join(' ')
  if (/قسط/.test(titles)) return 'installment'
  if (/اعتبار/.test(titles)) return 'credit'
  return 'cash'
}

function paymentTypeLabel(type: SellerType, groups: SellerPaymentGroup[]): string {
  const titles = [...new Set(groups.map(group => group.title).filter(Boolean))]
  if (titles.length) return titles.join('، ')
  if (type === 'installment') return 'اقساطی'
  if (type === 'credit') return 'اعتباری'
  return 'نقدی'
}

function mapReview(api: ApiProduct, apiBase: string): ExpertReview {
  const intro = [text(api.excerpt), text(api.description)]
    .filter((value, index, list) => !!value && list.indexOf(value) === index)
  const html = text(api.content)
  const image = resolveMediaUrl(api.img, apiBase) || undefined

  return {
    title: `نقد و بررسی ${api.title}`,
    intro,
    ...(html ? { html } : {}),
    ...(image
      ? { image, imageAlt: text(api.seo?.img_alt) || api.title }
      : {}),
  }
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

function collectImages(api: ApiProduct, stocks: ApiStock[], apiBase: string): GalleryItem[] {
  const images: GalleryItem[] = []
  const seen = new Set<string>()

  function push(raw: unknown) {
    let source = ''
    if (typeof raw === 'string')
      source = raw
    else if (raw && typeof raw === 'object') {
      const record = raw as Record<string, unknown>
      source = text(record.url) || text(record.src) || text(record.img) || text(record.path)
    }
    const src = resolveMediaUrl(source, apiBase)
    if (!src || seen.has(src)) return
    seen.add(src)
    images.push({ type: 'image', src })
  }

  push(api.img)
  for (const stock of stocks) {
    push(stock.img)
    for (const item of stock.gallery ?? []) push(item)
  }

  return images
}

function mapProduct(api: ApiProduct, comments: ApiComment[], apiBase: string): ProductDetail {
  const sortOf = (stock: ApiStock) =>
    stock.sort == null ? Number.MAX_SAFE_INTEGER : num(stock.sort)
  const stocks = [...(api.stocks ?? [])]
    .sort((a, b) => sortOf(a) - sortOf(b) || a.id - b.id)
  const isDefault = (stock: ApiStock) => flag(stock.is_default)
  const inStockStocks = stocks.filter(stock => stockQuantity(stock) > 0)
  const defaultStock = inStockStocks.find(isDefault)
    ?? inStockStocks[0]
    ?? stocks.find(isDefault)
    ?? stocks[0]

  // `cheapest_stock` is the authoritative headline price on product detail.
  const headlineStock = api.cheapest_stock ?? defaultStock
  const { price, oldPrice } = stockPricing(headlineStock)
  const totalQuantity = stocks.reduce((sum, stock) => sum + stockQuantity(stock), 0)
  const colors = uniqueColors(stocks)
  const warrantyOptions = uniqueWarranties(stocks)

  /**
   * `insurance_providers[]` → the selector rows. The live row exposes either an
   * absolute `price` or a `price_percentage` of the product price.
   */
  const insuranceBasePrice = stockPricing(defaultStock ?? headlineStock).price
  const insuranceOptions: InsuranceOption[] = (api.insurance_providers ?? []).map((provider) => {
    const percentage = provider.price_percentage != null
      ? num(provider.price_percentage)
      : undefined
    const rawPrice = num(provider.price ?? provider.off_price)
    const optionPrice = rawPrice > 0
      ? rawPrice
      : Math.round((insuranceBasePrice * (percentage ?? 0)) / 100)
    const rawOldPrice = num(provider.old_price)
    const optionOldPrice = rawOldPrice > optionPrice ? rawOldPrice : undefined
    const explicitDiscount = num(provider.discount ?? provider.discount_percent)
    const discount = explicitDiscount > 0
      ? explicitDiscount
      : optionOldPrice
        ? Math.round(((optionOldPrice - optionPrice) / optionOldPrice) * 100)
        : undefined

    return {
      id: String(provider.id),
      name: text(provider.name) || text(provider.title) || text(provider.label) || 'بیمه',
      price: optionPrice,
      ...(percentage != null ? { percentage } : {}),
      ...(optionOldPrice ? { oldPrice: optionOldPrice } : {}),
      ...(discount ? { discount } : {}),
      ...(text(provider.description) ? { description: text(provider.description) } : {}),
      ...(provider.insurance_amount != null ? { insuranceAmount: num(provider.insurance_amount) } : {}),
      ...(provider.max_product_price != null ? { maxProductPrice: num(provider.max_product_price) } : {}),
      hasApi: true,
    }
  })

  const sellers: Seller[] = stocks.map((stock) => {
    const sellerPricing = stockPricing(stock)
    const quantity = stockQuantity(stock)
    const paymentGroups = mapPaymentGroups(stock.group_prices)
    const type = paymentType(paymentGroups)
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
        { label: 'موجودی', value: `${quantity} عدد` },
        { label: 'حداکثر خرید', value: num(stock.max_in_cart) ? `${num(stock.max_in_cart)} عدد` : '—' },
      ],
      price: sellerPricing.price,
      oldPrice: sellerPricing.oldPrice,
      discount: sellerPricing.discount,
      type,
      typeLabel: paymentTypeLabel(type, paymentGroups),
      inStock: quantity > 0,
      inventoryCount: quantity,
      minOrderQuantity: Math.max(1, num(stock.min_in_cart) || 1),
      maxOrderQuantity: num(stock.max_in_cart) || undefined,
      priceLabel: isPriceLabelActive(stock) ? text(stock.price_label) : null,
      paymentGroups,
    }
  })

  const images = collectImages(api, stocks, apiBase)

  const serviceGroups = (api.service_groups ?? []).filter(group => (group.items ?? []).length > 0)
  const serviceCatalog = mapServiceCatalog(serviceGroups, apiBase)
  const servicePackages = mapServicePackages(serviceGroups)

  const featureRows = mapFeatureRows(api.features)
  const specsRows: SpecTableRow[] = []
  const pushSpec = (label: string, value: string) => {
    const trimmed = text(value)
    if (trimmed && trimmed !== '—') specsRows.push({ label, value: trimmed })
  }

  pushSpec('برند', api.brand?.title ?? '')
  pushSpec('دسته‌بندی', api.categories?.map(category => category.title).join(' / ') ?? '')
  pushSpec('کد محصول', text(api.product_code) || text(api.sku))
  pushSpec('واحد', text(api.unit))
  if (api.size?.weight)
    pushSpec('وزن', `${api.size.weight} گرم`)
  if (api.size?.length || api.size?.width || api.size?.height) {
    pushSpec(
      'ابعاد',
      [api.size?.length, api.size?.width, api.size?.height].filter(Boolean).join(' × '),
    )
  }
  const existingSpecLabels = new Set(specsRows.map(row => row.label))
  for (const row of featureRows) {
    if (existingSpecLabels.has(row.label)) continue
    existingSpecLabels.add(row.label)
    specsRows.push({ label: row.label, value: row.value })
  }
  const specChips: SpecChip[] = []
  if (featureRows.length) {
    for (const row of featureRows.slice(0, 4))
      specChips.push({ label: row.label, value: row.value })
  }
  else {
    if (api.brand?.title)
      specChips.push({ label: 'برند', value: api.brand.title })
    if (api.categories?.[0]?.title)
      specChips.push({ label: 'دسته‌بندی', value: api.categories[0].title })
    if (api.size?.weight)
      specChips.push({ label: 'وزن', value: `${api.size.weight} گرم` })
    if (text(api.unit))
      specChips.push({ label: 'واحد', value: text(api.unit) })
    if (!specChips.length)
      specChips.push({ label: 'موجودی', value: `${totalQuantity} عدد` })
  }

  const features: { rows: FeatureRow[], moreCount: number } = {
    rows: featureRows.slice(0, 4),
    moreCount: featureRows.length > 4 ? featureRows.length - 4 : 0,
  }

  const breadcrumb = ['هماکام', ...(api.categories ?? []).map(category => category.title), api.title]

  const commentsResult = mapComments(comments)
  const suggested = mapSuggested(api.suggested, apiBase)
  const questions = mapQuestions(api.questions)
  const review = mapReview(api, apiBase)
  const rating = api.rate != null ? num(api.rate) : num(api.score)
  const stockStatus = inStockStocks.length ? 'available' : 'out_of_stock'
  const defaultStockPriceLabel = isPriceLabelActive(defaultStock) ? text(defaultStock?.price_label) : null
  const firstInsurance = insuranceOptions[0]
  const insuranceParagraphs = [...new Set(
    insuranceOptions.flatMap(option =>
      option.description
        ? option.description.split(/\r?\n+/).map(line => line.trim()).filter(Boolean)
        : [],
    ),
  )]

  return {
    id: String(api.id),
    stockId: defaultStock?.id,
    minOrderQuantity: Math.max(1, num(defaultStock?.min_in_cart) || 1),
    maxOrderQuantity: num(defaultStock?.max_in_cart) || undefined,
    isFavorite: flag(api.is_favorite),
    productCode: text(api.product_code) || text(api.sku) || null,
    sku: text(api.sku) || null,
    seo: api.seo
      ? {
          title: text(api.seo.title) || null,
          description: text(api.seo.description) || null,
          image: resolveMediaUrl(api.seo.img, apiBase) || null,
          imageAlt: text(api.seo.img_alt) || null,
        }
      : undefined,
    tags: mapTags(api.tags),
    vip: flag(api.vip),
    homaOff: flag(api.off?.homa_off),
    homaOffDatetime: api.off?.homa_off_datetime ?? null,
    defaultColor: defaultStock?.color?.code ?? colors[0]?.value,
    priceLabel: defaultStockPriceLabel,
    title: api.title,
    englishTitle: api.title_en ?? '',
    breadcrumb,
    images,
    rating,
    ratingCount: num(api.comments_count),
    commentsCount: num(api.comments_count),
    stockStatus,
    availabilityText: inStockStocks.length ? `${totalQuantity} عدد در انبار` : 'ناموجود',
    colors,
    warrantyOptions,
    defaultWarrantyId: defaultStock?.warranty
      ? String(defaultStock.warranty.id)
      : warrantyOptions[0]?.id ?? '',
    storageOptions: [],
    insuranceOptions,
    sellers,
    seller: { label: 'فروشنده', name: storeName(defaultStock?.store) },
    price,
    oldPrice,
    specChips,
    features,
    questions,
    servicePackages,
    serviceCatalog,
    review,
    specsTable: specsRows,
    // Every API feature row is merged into the single specs table above, so
    // there is no hidden remainder to reveal in the specs sheet.
    specsMoreCount: 0,
    specGroups: [{ title: 'مشخصات کلی', rows: specsRows }],
    inPersonBenefits: IN_PERSON_BENEFITS,
    comments: commentsResult,
    stickyLinks: STICKY_LINKS,
    insurance: {
      title: firstInsurance?.name ?? 'بیمه',
      paragraphs: insuranceParagraphs,
    },
    relatedTitle: stockStatus === 'available' ? 'در کنارش خریداری شده' : 'محصولات مشابه',
    related: suggested,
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
