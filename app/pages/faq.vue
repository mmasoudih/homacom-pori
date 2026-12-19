<script setup lang="ts">
import { IconSearch } from '@tabler/icons-vue'
import { faqPage } from '~/data/pages/faq'

useHead({
  title: 'سوالات متداول | هماکام',
})

const { faqContent } = useFaqs()

// Route-driven trail (`~/utils/breadcrumbs`), not mock page copy.
const breadcrumb = useBreadcrumb()

const activeCategory = ref(-1)
const activeType = ref('')
const searchQuery = ref('')

const categories = computed(() => faqContent.value.categories)
const items = computed(() => faqContent.value.items)

const typeLabels: Record<string, string> = {
  installment: 'اقساطی',
  collaboration: 'همکاری',
  other: 'سایر',
}

/** `FaqResource.type` values present in the response (installment / collaboration / other). */
const typeFilters = computed(() => {
  const present = [...new Set(items.value.map(item => item.type).filter((v): v is NonNullable<typeof v> => !!v))]
  if (!present.length) return []
  return [
    { id: '', label: 'همه', icon: 'tag' },
    ...present.map(type => ({ id: type, label: typeLabels[type] ?? type, icon: 'tag' })),
  ]
})

const filteredItems = computed(() => {
  const q = searchQuery.value.trim()
  const categoryId = categories.value[activeCategory.value]?.id

  return items.value.filter((item) => {
    const matchesCategory = !categoryId || item.categoryId === categoryId
    const matchesType = !activeType.value || item.type === activeType.value
    const matchesQuery = !q || item.question.includes(q) || item.answer.includes(q)
    return matchesCategory && matchesType && matchesQuery
  })
})
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-background">
    <LandingSiteHeader />

    <main class="flex flex-col items-center pb-16">
      <!--
        DEBUG: `.not-from-api` paints red everything that does NOT come from
        `GET /faqs` (page copy from `~/data/pages/faq`, hardcoded labels,
        local SVG assets). The breadcrumb is route-driven
        (`~/utils/breadcrumbs`), so it is not marked. Remove the class from
        these nodes to restore the design.
      -->

      <!-- Desktop-only breadcrumb (no breadcrumb on mobile) — route-driven -->
      <UiBreadcrumb
        :trail="breadcrumb"
        class="mx-auto hidden w-full max-w-[1440px] px-4 pt-10 lg:flex lg:px-6 lg:pt-4 lg:pb-8"
      />

      <!-- Title, subtitle and the FAQ icon are all hardcoded (no page-copy endpoint) -->
      <PagesPageHeader
        class="not-from-api pt-10 lg:pt-0"
        :title="faqPage.title"
        :subtitle="faqPage.subtitle"
      >
        <template #icon>
          <svg width="60" height="60" viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M58.125 19.6875H39.375C39.1264 19.6875 38.8879 19.7863 38.7121 19.9621C38.5363 20.1379 38.4375 20.3764 38.4375 20.625V36.5625H24.375C24.1264 36.5625 23.8879 36.6613 23.7121 36.8371C23.5363 37.0129 23.4375 37.2514 23.4375 37.5V47.8125C23.4375 48.8466 24.2784 49.6875 25.3125 49.6875H47.8125L50.3438 53.0625C50.4311 53.1789 50.5443 53.2734 50.6745 53.3385C50.8047 53.4036 50.9482 53.4375 51.0938 53.4375C51.2393 53.4375 51.3828 53.4036 51.513 53.3385C51.6432 53.2734 51.7564 53.1789 51.8438 53.0625L54.375 49.6875H58.125C59.1581 49.6875 60 48.8466 60 47.8125V21.5625C60 20.5284 59.1581 19.6875 58.125 19.6875Z" fill="#F1E9DF" />
            <path d="M38.4375 6.5625H1.875C0.840937 6.5625 0 7.40344 0 8.4375V36.5625C0 37.5966 0.840937 38.4375 1.875 38.4375H5.625L8.15625 41.8125C8.24358 41.9289 8.35681 42.0234 8.48699 42.0885C8.61716 42.1536 8.76071 42.1875 8.90625 42.1875C9.05179 42.1875 9.19534 42.1536 9.32551 42.0885C9.45569 42.0234 9.56892 41.9289 9.65625 41.8125L12.1875 38.4375H38.4375C39.4706 38.4375 40.3125 37.5966 40.3125 36.5625V8.4375C40.3125 7.40344 39.4706 6.5625 38.4375 6.5625Z" fill="#F2485D" />
            <path d="M13.125 21.5625H9.375V18.75H13.125C13.3736 18.75 13.6121 18.6512 13.7879 18.4754C13.9637 18.2996 14.0625 18.0611 14.0625 17.8125C14.0625 17.5639 13.9637 17.3254 13.7879 17.1496C13.6121 16.9738 13.3736 16.875 13.125 16.875H8.4375C8.18886 16.875 7.9504 16.9738 7.77459 17.1496C7.59877 17.3254 7.5 17.5639 7.5 17.8125V27.1875C7.5 27.4361 7.59877 27.6746 7.77459 27.8504C7.9504 28.0262 8.18886 28.125 8.4375 28.125C8.68614 28.125 8.9246 28.0262 9.10041 27.8504C9.27623 27.6746 9.375 27.4361 9.375 27.1875V23.4375H13.125C13.3736 23.4375 13.6121 23.3387 13.7879 23.1629C13.9637 22.9871 14.0625 22.7486 14.0625 22.5C14.0625 22.2514 13.9637 22.0129 13.7879 21.8371C13.6121 21.6613 13.3736 21.5625 13.125 21.5625ZM22.4334 26.8387L18.6834 17.4638C18.6133 17.2902 18.4929 17.1416 18.3378 17.0369C18.1826 16.9323 17.9997 16.8764 17.8125 16.8764C17.6253 16.8764 17.4424 16.9323 17.2872 17.0369C17.1321 17.1416 17.0117 17.2902 16.9416 17.4638L13.1916 26.8387C13.1458 26.9531 13.1231 27.0754 13.1246 27.1986C13.1261 27.3217 13.1518 27.4434 13.2004 27.5566C13.2489 27.6698 13.3193 27.7724 13.4074 27.8584C13.4956 27.9444 13.5998 28.0122 13.7142 28.058C13.8286 28.1037 13.9509 28.1265 14.074 28.125C14.1972 28.1234 14.3189 28.0977 14.4321 28.0491C14.5453 28.0006 14.6478 27.9303 14.7339 27.8421C14.8199 27.7539 14.8877 27.6497 14.9334 27.5353L16.1972 24.375H19.4278L20.6925 27.5363C20.785 27.7667 20.9653 27.9511 21.1936 28.0488C21.4219 28.1465 21.6797 28.1496 21.9103 28.0575C22.0247 28.0119 22.129 27.9441 22.2172 27.8582C22.3054 27.7722 22.3758 27.6697 22.4244 27.5565C22.473 27.4433 22.4988 27.3217 22.5003 27.1985C22.5019 27.0754 22.4792 26.9531 22.4334 26.8387ZM16.9472 22.5L17.8125 20.3362L18.6778 22.5H16.9472ZM32.7047 25.7541C33.3845 24.8052 33.75 23.6672 33.75 22.5C33.75 19.3978 31.2272 16.875 28.125 16.875C25.0228 16.875 22.5 19.3978 22.5 22.5C22.5 25.6022 25.0228 28.125 28.125 28.125C29.3381 28.125 30.4594 27.735 31.3791 27.0797L32.1497 27.8503C32.2365 27.9377 32.3398 28.007 32.4536 28.0543C32.5673 28.1016 32.6893 28.126 32.8125 28.126C32.9357 28.126 33.0577 28.1016 33.1714 28.0543C33.2852 28.007 33.3885 27.9377 33.4753 27.8503C33.6511 27.6745 33.7498 27.4361 33.7498 27.1875C33.7498 26.9389 33.6511 26.7005 33.4753 26.5247L32.7047 25.7541ZM28.125 26.25C26.0569 26.25 24.375 24.5681 24.375 22.5C24.375 20.4319 26.0569 18.75 28.125 18.75C30.1931 18.75 31.875 20.4319 31.875 22.5C31.875 23.1937 31.6725 23.835 31.3434 24.3928L29.7253 22.7747C29.5495 22.5989 29.3111 22.5001 29.0625 22.5001C28.8139 22.5001 28.5755 22.5989 28.3997 22.7747C28.2239 22.9505 28.1251 23.1889 28.1251 23.4375C28.1251 23.6861 28.2239 23.9245 28.3997 24.1003L30.0178 25.7184C29.4463 26.0629 28.7923 26.2466 28.125 26.25Z" fill="white" />
            <path d="M54.375 25.3125H47.8125C47.5639 25.3125 47.3254 25.2137 47.1496 25.0379C46.9738 24.8621 46.875 24.6236 46.875 24.375C46.875 24.1264 46.9738 23.8879 47.1496 23.7121C47.3254 23.5363 47.5639 23.4375 47.8125 23.4375H54.375C54.6236 23.4375 54.8621 23.5363 55.0379 23.7121C55.2137 23.8879 55.3125 24.1264 55.3125 24.375C55.3125 24.6236 55.2137 24.8621 55.0379 25.0379C54.8621 25.2137 54.6236 25.3125 54.375 25.3125ZM54.375 29.0625H44.0625C43.8139 29.0625 43.5754 28.9637 43.3996 28.7879C43.2238 28.6121 43.125 28.3736 43.125 28.125C43.125 27.8764 43.2238 27.6379 43.3996 27.4621C43.5754 27.2863 43.8139 27.1875 44.0625 27.1875H54.375C54.6236 27.1875 54.8621 27.2863 55.0379 27.4621C55.2137 27.6379 55.3125 27.8764 55.3125 28.125C55.3125 28.3736 55.2137 28.6121 55.0379 28.7879C54.8621 28.9637 54.6236 29.0625 54.375 29.0625ZM54.375 32.8125H44.0625C43.8139 32.8125 43.5754 32.7137 43.3996 32.5379C43.2238 32.3621 43.125 32.1236 43.125 31.875C43.125 31.6264 43.2238 31.3879 43.3996 31.2121C43.5754 31.0363 43.8139 30.9375 44.0625 30.9375H54.375C54.6236 30.9375 54.8621 31.0363 55.0379 31.2121C55.2137 31.3879 55.3125 31.6264 55.3125 31.875C55.3125 32.1236 55.2137 32.3621 55.0379 32.5379C54.8621 32.7137 54.6236 32.8125 54.375 32.8125ZM54.375 36.5625H44.0625C43.8139 36.5625 43.5754 36.4637 43.3996 36.2879C43.2238 36.1121 43.125 35.8736 43.125 35.625C43.125 35.3764 43.2238 35.1379 43.3996 34.9621C43.5754 34.7863 43.8139 34.6875 44.0625 34.6875H54.375C54.6236 34.6875 54.8621 34.7863 55.0379 34.9621C55.2137 35.1379 55.3125 35.3764 55.3125 35.625C55.3125 35.8736 55.2137 36.1121 55.0379 36.2879C54.8621 36.4637 54.6236 36.5625 54.375 36.5625ZM54.375 42.1875H29.0625C28.8139 42.1875 28.5754 42.0887 28.3996 41.9129C28.2238 41.7371 28.125 41.4986 28.125 41.25C28.125 41.0014 28.2238 40.7629 28.3996 40.5871C28.5754 40.4113 28.8139 40.3125 29.0625 40.3125H54.375C54.6236 40.3125 54.8621 40.4113 55.0379 40.5871C55.2137 40.7629 55.3125 41.0014 55.3125 41.25C55.3125 41.4986 55.2137 41.7371 55.0379 41.9129C54.8621 42.0887 54.6236 42.1875 54.375 42.1875ZM46.875 45.9375H29.0625C28.8139 45.9375 28.5754 45.8387 28.3996 45.6629C28.2238 45.4871 28.125 45.2486 28.125 45C28.125 44.7514 28.2238 44.5129 28.3996 44.3371C28.5754 44.1613 28.8139 44.0625 29.0625 44.0625H46.875C47.1236 44.0625 47.3621 44.1613 47.5379 44.3371C47.7137 44.5129 47.8125 44.7514 47.8125 45C47.8125 45.2486 47.7137 45.4871 47.5379 45.6629C47.3621 45.8387 47.1236 45.9375 46.875 45.9375Z" fill="#F67F8E" />
          </svg>
        </template>
      </PagesPageHeader>

      <!-- Search -->
      <div class="mt-8 mx-4 flex h-12 w-[calc(100%-2rem)] max-w-[560px] items-center gap-3 rounded-[50px] border border-T-500 bg-T-50 px-5 focus-within:ring-2 focus-within:ring-primary/30 lg:mx-0 lg:mt-10 lg:w-full">
        <input
          v-model="searchQuery"
          type="text"
          :placeholder="faqPage.searchPlaceholder"
          class="not-from-api w-full bg-transparent text-[14px] font-normal text-foreground placeholder:text-T-600 focus:outline-none"
        >
        <IconSearch class="size-5 shrink-0 text-T-600" />
      </div>

      <!-- Category chips: labels are API, the icons are assigned by position -->
      <PagesChipRow
        :active="activeCategory"
        :items="categories"
        class="faq-chips mt-8 w-full max-w-[1440px] px-4 lg:mt-10 lg:px-6"
        content-color="default"
        @select="(i: number) => (activeCategory = activeCategory === i ? -1 : i)"
      />

      <!-- FAQ type filter (API `type`: installment / collaboration / other) -->
      <PagesChipRow
        v-if="typeFilters.length > 1"
        :active="typeFilters.findIndex(item => item.id === activeType)"
        :items="typeFilters"
        class="faq-chips mt-4 w-full max-w-[1440px] px-4 lg:mt-5 lg:px-6"
        content-color="default"
        @select="(i: number) => (activeType = typeFilters[i]?.id === activeType ? '' : (typeFilters[i]?.id ?? ''))"
      />

      <!-- FAQ accordion -->
      <div class="mt-10 w-full max-w-[1440px] lg:mt-14 lg:max-w-[1020px]">
        <PagesFaqAccordion
          v-if="filteredItems.length"
          :key="activeCategory"
          :items="filteredItems"
          :default-open="2"
          flush
        />
        <UiTypography
          v-else
          as="p"
          size="lg"
          weight="regular"
          color="muted"
          class="not-from-api py-10 text-center"
        >
          سوالی با این عنوان یافت نشد.
        </UiTypography>
      </div>
    </main>

    <!-- CEO block: copy comes from `~/data/landing`, not from this endpoint -->
    <LandingCeoSection class="not-from-api" />

    <!-- Mobile about band: mock copy -->
    <PagesAboutBand class="not-from-api mt-auto lg:hidden" />

    <LandingSiteFooter class="mt-auto" />
    <LandingMobileBottomNav />
  </div>
</template>

<style scoped>
/**
 * DEBUG marker: red = this piece does NOT come from `GET /faqs`
 * (mock copy, a hardcoded label or a locally drawn asset).
 * `grep -n "not-from-api\|faq-chips"` lists every marked node; delete the rules
 * and the class usages to restore the normal design.
 */
.not-from-api {
  background-color: rgb(239 68 68 / 0.35);
  outline: 1px solid #ef4444;
  outline-offset: 1px;
}

/**
 * `PagesChipButton` owns its icon markup, so the chip icons are marked through
 * the row instead of a class per icon: `useShopContent.ts` assigns them by
 * position (`faqIcons[index % 7]`), so they do not come from the API either.
 */
.faq-chips :deep(button > span:first-child),
.faq-chips :deep(button > svg:first-child) {
  background-color: rgb(239 68 68 / 0.35);
  outline: 1px solid #ef4444;
  outline-offset: 1px;
}
</style>
