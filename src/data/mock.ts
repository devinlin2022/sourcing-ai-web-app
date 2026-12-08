import type {
  Advisory,
  CategoryRow,
  Profile,
  Report,
  RiskBucket,
  RiskOverview,
  Supplier,
  ThoughtItem,
} from './types'
import { RFP_TEMPLATES, GRAINS_CEREALS_RFP } from './rfpTemplate'
import type { RfpSession, RfpScores } from './types'

// Demo 模式用的中性示例身份：不冒充任何真实用户，登录后显示的是用户自己的资料
export const MOCK_PROFILE: Profile = {
  id: 'demo-user',
  email: 'demo@example.com',
  full_name: 'Demo User',
  company: 'Sample Company',
  plan_tier: 'trial',
  plan_expires_at: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
}

const baseCategory = (
  slug: string,
  name: string,
  naics: string,
  unspc: string,
  spend: number,
  report_count: number,
  extra: Partial<CategoryRow> = {},
): CategoryRow => ({
  id: `cat-${slug}`,
  slug,
  name,
  naics,
  unspc,
  spend,
  report_count,
  benchmark_count: null,
  health_score: 60,
  health_label: 'Good',
  health: { availability: 55, price: 60, competition: 65, risk: 62 },
  mom_delta: 2,
  yoy_delta: -1,
  podcast: {
    month: 'October 2026',
    next_release: 'November 2026',
    title: 'Category Podcast',
    subtitle: `${name} podcast`,
    audio_url: null,
  },
  ...extra,
})

export const MOCK_CATEGORIES: CategoryRow[] = [
  baseCategory('cocamidopropyl-betaine-capb', 'Cocamidopropyl Betaine (CAPB)', '325611', '12161909', 1.0, 1, {
    benchmark_count: null,
  }),
  baseCategory('corn', 'Corn', '311221', '10151513', 2.0, 37, {
    benchmark_count: 'Continue Benchmark',
    health_score: 59,
    mom_delta: 9,
    yoy_delta: -3,
    health: { availability: 40, price: 60, competition: 71, risk: 66 },
  }),
  baseCategory('fatty-acids', 'Fatty Acids', '325199', '12161909', 1.0, 1, { benchmark_count: null }),
  baseCategory('fatty-alcohols', 'Fatty Alcohols', '325199', '12161909', 1.0, 1, { benchmark_count: null }),
  baseCategory('glycerin', 'Glycerin', '325999', '12161909', 0, 1, {
    benchmark_count: 'Continue Benchmark',
    health_score: 52,
  }),
  baseCategory('natural-gas', 'Natural Gas', '221210', '10101704', 100.0, 10, {
    benchmark_count: 'Continue Benchmark',
    health_score: 64,
    mom_delta: 3,
    yoy_delta: 4,
  }),
  baseCategory('palm-kernel-oil', 'Palm Kernel Oil', '311222', '10141016', 1.0, 1, {
    benchmark_count: 'Continue Benchmark',
  }),
  baseCategory('polypropylene', 'Polypropylene', '325211', '13160005', 0.1, 11, {
    benchmark_count: 'Continue Benchmark',
    health_score: 61,
  }),
  baseCategory('precipitated-silica', 'Precipitated Silica', '325182', '11191605', 0, 2, { benchmark_count: null }),
  baseCategory('sodium-laureth-sulfate', 'Sodium Laureth Sulfate', '325611', '12161909', 1.0, 1, {
    benchmark_count: null,
  }),
  baseCategory('sodium-tripolyphosphate', 'Sodium Tripolyphosphate', '325131', '12161909', 0.6, 2, {
    benchmark_count: 'Continue Benchmark',
  }),
  baseCategory('sorbitol', 'Sorbitol', '311222', '10141016', 0.5, 1, { benchmark_count: null }),
  baseCategory('specialty-surfactants', 'Specialty Surfactants', '325611', '12161909', 1.0, 4, {
    benchmark_count: 'Continue Benchmark',
  }),
  baseCategory('zeolites', 'Zeolites', '325998', '11191605', 0.5, 3, { benchmark_count: 'Continue Benchmark' }),
]

// Corn $2.0m + CAPB $1.0m + Fatty Acids $1.0m + Palm Kernel Oil $1.0m.
// The repository still calculates this dynamically after local Demo additions.
export const MOCK_TOTAL_SPEND = 5.0

const cornAdvisories: Advisory[] = [
  {
    id: 'adv-1',
    category_id: 'cat-corn',
    kind: 'advisory',
    title: 'Advisory Update_Middle East Conflict Impacts',
    summary: 'Middle East tensions escalated shipping routes and freight costs for grain exports.',
    source: null,
    published_at: '2026-11-23',
  },
  {
    id: 'adv-2',
    category_id: 'cat-corn',
    kind: 'advisory',
    title: 'Advisory Update_Middle East Conflict Impacts',
    summary: 'The latest advisory assesses the exposure of corn supply chains to Red Sea disruptions.',
    source: null,
    published_at: '2026-11-13',
  },
  {
    id: 'adv-3',
    category_id: 'cat-corn',
    kind: 'advisory',
    title: 'New News Letter available for Corn',
    summary: 'The monthly Corn newsletter summarizes price movements, harvest progress and trade policy.',
    source: null,
    published_at: '2026-11-04',
  },
  {
    id: 'news-1',
    category_id: 'cat-corn',
    kind: 'news',
    title: 'Invest $90K in three farm processors for $2.4M',
    summary: 'Pluang is investing $90,000 equally in three African farm processors to secure corn sourcing.',
    source: 'Pluang',
    published_at: '2026-11-30',
  },
  {
    id: 'news-2',
    category_id: 'cat-corn',
    kind: 'news',
    title: 'Climate Milestones',
    summary: 'Puro.earth certified and issued removal credits for regenerative corn farms.',
    source: 'Cleanthesky',
    published_at: '2026-11-29',
  },
  {
    id: 'news-3',
    category_id: 'cat-corn',
    kind: 'news',
    title: 'Puro.earth Issues Record 280,449 Carbon Removal Credits',
    summary: 'Puro.earth has certified and issued a record volume of CORC credits in the latest issuance.',
    source: 'Carbon Herald',
    published_at: '2026-11-26',
  },
]

const capbAdvisories: Advisory[] = [
  {
    id: 'capb-adv-1',
    category_id: 'cat-cocamidopropyl-betaine-capb',
    kind: 'advisory',
    title: 'Advisory Update_Southeast Asia Feedstock Tightness',
    summary: 'Coconut-derived feedstock prices increased on lower oleochemical output.',
    source: null,
    published_at: '2026-11-20',
  },
  {
    id: 'capb-news-1',
    category_id: 'cat-cocamidopropyl-betaine-capb',
    kind: 'news',
    title: 'Oleochemical capacity expansion announced in Indonesia',
    summary: 'Two producers announced new fatty amine capacity coming online in 2027.',
    source: 'ICIS',
    published_at: '2026-11-27',
  },
]

export const MOCK_ADVISORIES: Record<string, Advisory[]> = {
  'cat-corn': cornAdvisories,
  'cat-cocamidopropyl-betaine-capb': capbAdvisories,
}

const cornReports: Report[] = Array.from({ length: 37 }, (_, i) => {
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const kind = i % 3 === 0 ? 'Category Forecast' : i % 3 === 1 ? 'Monthly Market Update' : 'Cost Driver Analysis'
  const scope = i % 4 === 0 ? 'Global' : i % 4 === 1 ? 'North America' : i % 4 === 2 ? 'APAC' : 'Europe'
  return {
    id: `rep-${i + 1}`,
    category_id: 'cat-corn',
    name: `${kind} – ${scope}`,
    type: scope,
    report_date: `${months[11 - (i % 12)]} ${((i * 7) % 27) + 1}, ${2026 - Math.floor(i / 12)}`,
    file_url: null,
  }
})

const capbReports: Report[] = [
  {
    id: 'rep-capb-1',
    category_id: 'cat-cocamidopropyl-betaine-capb',
    name: 'Cocamidopropyl Betaine (CAPB)',
    type: 'Global',
    report_date: 'November 16,2026',
    file_url: null,
  },
]

export const MOCK_REPORTS: Record<string, Report[]> = {
  'cat-corn': cornReports,
  'cat-cocamidopropyl-betaine-capb': capbReports,
}

export function reportsFor(categoryId: string): Report[] {
  const list = MOCK_REPORTS[categoryId]
  if (list) return list
  const cat = MOCK_CATEGORIES.find((c) => c.id === categoryId)
  return Array.from({ length: cat?.report_count ?? 0 }, (_, i) => ({
    id: `${categoryId}-rep-${i}`,
    category_id: categoryId,
    name: `${cat?.name ?? 'Category'} – Monthly Market Update`,
    type: 'Global',
    report_date: `November ${i + 2}, 2026`,
    file_url: null,
  }))
}

export function advisoriesFor(categoryId: string): Advisory[] {
  const list = MOCK_ADVISORIES[categoryId]
  if (list) return list
  const cat = MOCK_CATEGORIES.find((c) => c.id === categoryId)
  return [
    {
      id: `${categoryId}-adv`,
      category_id: categoryId,
      kind: 'advisory',
      title: `New News Letter available for ${cat?.name ?? 'category'}`,
      summary: 'The monthly newsletter summarizes price movements, supply updates and trade policy.',
      source: null,
      published_at: '2026-11-10',
    },
    {
      id: `${categoryId}-news`,
      category_id: categoryId,
      kind: 'news',
      title: `${cat?.name ?? 'Category'} suppliers announce capacity changes`,
      summary: 'Leading producers revised operating rates for the next quarter.',
      source: 'ICIS',
      published_at: '2026-11-18',
    },
  ]
}

type SupplierSeed = Pick<
  Supplier,
  | 'id'
  | 'duns'
  | 'name'
  | 'category'
  | 'location'
  | 'spend'
  | 'srs'
  | 'risk_level'
> &
  Partial<Supplier>

const supplier = (s: SupplierSeed): Supplier => ({
  attributes: s.attributes ?? [],
  updated_at: s.updated_at ?? 'Dec 02, 11:00 am',
  is_sample: s.is_sample ?? true,
  followed: s.followed ?? true,
  description: s.description ?? '',
  website: s.website ?? null,
  phone: s.phone ?? null,
  hq: s.hq ?? null,
  momentum: s.momentum ?? null,
  year_founded: s.year_founded ?? null,
  employees: s.employees ?? null,
  revenue: s.revenue ?? null,
  total_funding: s.total_funding ?? null,
  diversity: s.diversity ?? null,
  locations: s.locations ?? [],
  naics: s.naics ?? [],
  competitors: s.competitors ?? [],
  ...s,
})

const NAICS_FOOD = [
  { code: '311110', name: 'Animal Food Manufacturing', level: 4 },
  { code: '311100', name: 'Animal Food Manufacturing', level: 3 },
  { code: '311000', name: 'Food Manufacturing', level: 2 },
  { code: '310000', name: 'Manufacturing', level: 1 },
  { code: '311119', name: 'Other Animal Food Manufacturing', level: 5 },
  { code: '311211', name: 'Flour Milling', level: 5 },
  { code: '311210', name: 'Flour Milling and Malt Manufacturing', level: 4 },
  { code: '311200', name: 'Grain and Oilseed Milling', level: 3 },
  { code: '311611', name: 'Animal (except Poultry) Slaughtering', level: 5 },
  { code: '311610', name: 'Animal Slaughtering and Processing', level: 4 },
]

const competitor = (
  name: string,
  similarity: number,
  momentum: number,
  employees: string,
  hq: string,
) => ({ name, similarity, momentum, employees, hq })

const CARGILL_COMPETITORS = [
  competitor('CJ Selecta', 0.61, 29, '250-1,000', 'Brazil'),
  competitor('Ingredion', 0.57, 48, '10,000+', 'United States'),
  competitor('ADM', 0.57, 55, '10,000+', 'United States'),
  competitor('Bunge', 0.57, 59, '10,000+', 'United States'),
  competitor('Syngenta', 0.54, 37, '1-10', 'Belgium'),
  competitor('Tate & Lyle', 0.54, 71, '1,000-10,000', 'United Kingdom'),
  competitor('Cargill Grain', 0.53, 62, '10,000+', 'United States'),
  competitor('Viterra', 0.52, 44, '10,000+', 'Netherlands'),
  competitor('COFCO', 0.51, 38, '10,000+', 'China'),
  competitor('Louis Dreyfus', 0.5, 46, '10,000+', 'France'),
]

const genericCompetitors = (of: string) =>
  ['Cargill', 'ADM', 'Bunge', 'Ingredion', 'Tate & Lyle', 'Syngenta', 'Viterra', 'COFCO', 'Louis Dreyfus', 'CJ Selecta']
    .filter((n) => n !== of)
    .map((n, i) => competitor(n, Math.round((0.62 - i * 0.03) * 100) / 100, [55, 59, 57, 48, 71, 37, 44, 38, 46, 29][i % 10], '10,000+', ['United States', 'United States', 'Brazil', 'United Kingdom'][i % 4]))

export const MOCK_SUPPLIERS: Supplier[] = [
  supplier({
    id: 'sup-contemporary',
    duns: '421303375',
    name: 'Contemporary Amperex',
    category: 'General',
    location: 'Fujian, CHINA',
    spend: 0,
    srs: 57,
    risk_level: 'med_high',
    attributes: ['Categories: Gene…', '+8 More'],
    updated_at: 'Dec 02, 11:39 am',
  }),
  supplier({
    id: 'sup-msc-1',
    duns: '480990902',
    name: 'MSC MEDITERRANEAN SHIPPING',
    category: 'General',
    location: 'GENÈVE, SWITZERLAND',
    spend: 0,
    srs: 23,
    risk_level: 'low',
    updated_at: 'Dec 02, 11:28 am',
  }),
  supplier({
    id: 'sup-msc-2',
    duns: '482729055',
    name: 'MSC Mediterranea Shipping',
    category: 'Ocean Freight',
    location: 'GENÈVE, SWITZERLAND',
    spend: 2.3,
    srs: 18,
    risk_level: 'low',
    updated_at: 'Dec 02, 11:18 am',
  }),
  supplier({
    id: 'sup-expeditors-1',
    duns: '793871831',
    name: 'Expeditors International',
    category: 'Ocean Freight',
    location: 'Washington, USA',
    spend: 0.32,
    srs: 21,
    risk_level: 'low',
    attributes: ['Categories: Indir…', '+7 More'],
    updated_at: 'Dec 02, 10:32 am',
  }),
  supplier({
    id: 'sup-dhl',
    duns: '341020188',
    name: 'DHL AG',
    category: 'Courier, Express',
    location: 'Nordrhein-Westfalen, GERMANY',
    spend: 6.0,
    srs: 16,
    risk_level: 'low',
    attributes: ['Categories: Raw …', '+7 More'],
    updated_at: 'Dec 02, 10:48 am',
  }),
  supplier({
    id: 'sup-expeditors-2',
    duns: '035239425',
    name: 'EXPEDORS INTERNATIONAL',
    category: 'Road Freight',
    location: 'Washington, USA',
    spend: 3.2,
    srs: 24,
    risk_level: 'low',
    attributes: ['Categories: Indir…', '+7 More'],
    updated_at: 'Dec 02, 10:54 am',
  }),
  supplier({
    id: 'sup-gazprom',
    duns: '357489306',
    name: 'GAZPROM MEZHRREGIONGAS',
    category: 'Antibody Vac…',
    location: 'Perm region, RUSSIAN FEDERATION',
    spend: 100.0,
    srs: 100,
    risk_level: 'high',
    attributes: ['Categories: Gene…', '+7 More'],
    updated_at: 'Nov 28, 11:04 am',
  }),
  supplier({
    id: 'sup-halliburton',
    duns: '964409007',
    name: 'HALLIBURTON COMPANY',
    category: 'Industrial Pu…',
    location: 'Texas, USA',
    spend: 100.0,
    srs: 32,
    risk_level: 'med',
    attributes: ['Categories: Gene…', '+7 More'],
    updated_at: 'Dec 02, 11:41 am',
  }),
  supplier({
    id: 'sup-ardagh',
    duns: '896134660',
    name: 'ARDAGH PACKAGING',
    category: 'Glass Bottles',
    location: 'CO DUBLIN, IRELAND',
    spend: 20.0,
    srs: 21,
    risk_level: 'low',
    attributes: ['Categories: Gene…', '+7 More'],
    updated_at: 'Dec 02, 11:24 am',
  }),
  supplier({
    id: 'sup-smurfit',
    duns: '219548716',
    name: 'SMURFIT KAPPA PACKAGING',
    category: 'Carton Boards',
    location: 'IRELAND',
    spend: 10.0,
    srs: 35,
    risk_level: 'med',
    attributes: ['Categories: Gene…', '+7 More'],
    updated_at: 'Nov 28, 11:04 am',
  }),
  // ---- 玉米/谷物供应商（Discovery 结果 + 供应商详情页）----
  supplier({
    id: 'sup-bunge',
    followed: false,
    duns: '001847803',
    name: 'Bunge',
    category: 'Corn',
    location: 'St. Louis, USA',
    spend: 0,
    srs: 59,
    risk_level: 'med',
    updated_at: 'Dec 02, 11:30 am',
    description:
      'Bunge Limited operates as a global agribusiness and food company. It sources, processes and supplies oilseed and grain products and ingredients.',
    website: 'bunge.com',
    phone: '+1 314 292 2000',
    hq: 'United States',
    momentum: 59,
    year_founded: 1818,
    employees: '10,000+',
    revenue: '$10B+',
    total_funding: '-',
    diversity: '-',
    locations: ['Argentina', 'Brazil', 'United States', 'Netherlands', 'Singapore'],
    naics: NAICS_FOOD,
    competitors: genericCompetitors('Bunge'),
  }),
  supplier({
    id: 'sup-cargill',
    followed: false,
    duns: '595129230',
    name: 'Cargill',
    category: 'Corn',
    location: 'Singapore',
    spend: 0,
    srs: 57,
    risk_level: 'med',
    updated_at: 'Dec 02, 11:30 am',
    description:
      'Cargill, Incorporated provides agricultural products. The Company produces grains and oilseeds and provides farmer services and risk management solutions, as well as offers animal nutrition, refined oils and starches.',
    website: 'cargill.com',
    phone: '+1 800-227-4455',
    hq: 'Singapore',
    momentum: 57,
    year_founded: 1865,
    employees: '1-10',
    revenue: '$10B+',
    total_funding: '-',
    diversity: '-',
    locations: ['Argentina', 'Austria', 'Australia', 'Belgium', 'Brazil', 'Canada', 'Chile', 'China', 'Colombia', 'Costa Rica', 'France', 'Germany', 'India', 'Indonesia', 'Ireland', 'Italy', 'Japan', 'Malaysia', 'Mexico', 'Netherlands'],
    naics: NAICS_FOOD,
    competitors: CARGILL_COMPETITORS,
  }),
  supplier({
    id: 'sup-adm',
    followed: false,
    duns: '001572276',
    name: 'ADM',
    category: 'Corn',
    location: 'Chicago, USA',
    spend: 0,
    srs: 55,
    risk_level: 'med',
    description:
      'Archer-Daniels-Midland Company procures, transports, stores, processes, and merchandises agricultural commodities and ingredients.',
    website: 'adm.com',
    hq: 'United States',
    momentum: 55,
    year_founded: 1902,
    employees: '10,000+',
    revenue: '$10B+',
    locations: ['United States', 'Brazil', 'Argentina', 'Netherlands', 'Germany'],
    naics: NAICS_FOOD,
    competitors: genericCompetitors('ADM'),
  }),
  supplier({
    id: 'sup-ingredion',
    followed: false,
    duns: '001447878',
    name: 'Ingredion',
    category: 'Corn',
    location: 'Westchester, USA',
    spend: 0,
    srs: 48,
    risk_level: 'med',
    description:
      'Ingredion Incorporated provides ingredient solutions for the food, beverage, brewing and pharmaceutical industries.',
    website: 'ingredion.com',
    hq: 'United States',
    momentum: 48,
    year_founded: 1906,
    employees: '10,000+',
    revenue: '$10B+',
    locations: ['United States', 'Brazil', 'Canada', 'United Kingdom', 'Germany'],
    naics: NAICS_FOOD,
    competitors: genericCompetitors('Ingredion'),
  }),
  supplier({
    id: 'sup-tate',
    followed: false,
    duns: '001052813',
    name: 'Tate & Lyle',
    category: 'Corn',
    location: 'London, UK',
    spend: 0,
    srs: 71,
    risk_level: 'med_high',
    description:
      'Tate & Lyle PLC provides ingredients and solutions for the food, beverage and industrial markets.',
    website: 'tateandlyle.com',
    hq: 'United Kingdom',
    momentum: 71,
    year_founded: 1921,
    employees: '1,000-10,000',
    revenue: '$10B+',
    locations: ['United Kingdom', 'United States', 'France', 'Singapore'],
    naics: NAICS_FOOD,
    competitors: genericCompetitors('Tate & Lyle'),
  }),
  supplier({
    id: 'sup-syngenta',
    followed: false,
    duns: '115245570',
    name: 'Syngenta',
    category: 'Corn',
    location: 'Basel, Switzerland',
    spend: 0,
    srs: 37,
    risk_level: 'low',
    description:
      'Syngenta Group is an agritech company providing seeds and crop protection products.',
    website: 'syngenta.com',
    hq: 'Switzerland',
    momentum: 37,
    year_founded: 2000,
    employees: '10,000+',
    revenue: '$10B+',
    locations: ['Switzerland', 'United States', 'Brazil', 'China'],
    naics: NAICS_FOOD,
    competitors: genericCompetitors('Syngenta'),
  }),
  supplier({
    id: 'sup-cj',
    followed: false,
    duns: '001833540',
    name: 'CJ Selecta',
    category: 'Corn',
    location: 'São Paulo, Brazil',
    spend: 0,
    srs: 29,
    risk_level: 'low',
    description:
      'CJ Selecta is a Brazilian soybean crusher and one of the largest producers of soybean protein concentrate and oil.',
    website: 'cjselecta.com.br',
    hq: 'Brazil',
    momentum: 29,
    year_founded: 1959,
    employees: '250-1,000',
    revenue: '$100M-$1B',
    locations: ['Brazil'],
    naics: NAICS_FOOD,
    competitors: genericCompetitors('CJ Selecta'),
  }),
]

// Discovery 结果的排序
export const DISCOVERY_ORDER = [
  'sup-bunge',
  'sup-cargill',
  'sup-adm',
  'sup-cj',
  'sup-ingredion',
  'sup-tate',
  'sup-syngenta',
]

const factorNames = [
  'Events', 'Financial', 'Sanctions', 'AMES', 'Geopolitical', 'ESG', 'Cyber', 'Labor', 'Litigation', 'Regulatory', 'Ownership', 'Operational',
]

const FOLLOWED = MOCK_SUPPLIERS.filter((s) => s.followed)
const byLevel: RiskBucket = { high: 0, med_high: 0, med: 0, low: 0, unrated: 0 }
for (const s of FOLLOWED) byLevel[s.risk_level] += 1

export const MOCK_RISK_OVERVIEW: RiskOverview = {
  supplier_count: FOLLOWED.length,
  by_level: byLevel,
  factors: factorNames.map((name, i) => ({
    id: `f-${i}`,
    name,
    bucket:
      i === 0
        ? { high: 0, med_high: 0, med: 0, low: 0, unrated: FOLLOWED.length }
        : i === 1
          ? { high: 1, med_high: 2, med: 4, low: 5, unrated: 2 }
          : i === 2
            ? { high: 2, med_high: 1, med: 5, low: 4, unrated: 2 }
            : { high: 0, med_high: 1, med: 3, low: 8, unrated: 2 },
  })),
  last_updated: 'Nov 28, 2026',
}

export const MOCK_THOUGHT: ThoughtItem[] = [
  { id: 't1', title: 'The Procurement Beige Book', summary: 'Beroe is glad to introduce The Procurement Beige Book, which provides a snapshot of current conditions prevailing in each of your categories. The summary will tell you whether the current conditions are favorable, unfavorable or neutral.', type: 'Special Report', source: 'Beroe', published_at: '18 Nov, 2026', category: 'Reports', thumb: 'beige' },
  { id: 't2', title: 'Category Forecast 2026', summary: 'The report discusses the category forecasts for 2026', type: 'Report', source: 'Beroe', published_at: '18 Mar, 2026', category: 'Reports', thumb: 'bowling' },
  { id: 't3', title: 'Category Forecast 2025', summary: 'The report discusses the category forecasts for 2025', type: 'Report', source: 'Beroe', published_at: '05 Feb, 2025', category: 'Reports', thumb: 'bowling' },
  { id: 't4', title: 'Category Forecast 2024', summary: 'The report discusses the category forecasts for 2024', type: 'Report', source: 'Beroe', published_at: '19 Jan, 2024', category: 'Reports', thumb: 'bowling' },
  { id: 't5', title: 'Category Forecast 2023', summary: 'Beroe is releasing the Category Forecast for the year 2023. The analysis show what Procurement teams can expect in the next 12 months or so.', type: 'Report', source: 'Beroe', published_at: '12 Jan, 2023', category: 'Reports', thumb: 'bowling' },
  { id: 't6', title: 'Procurement Awards 2025', summary: 'Celebrating the teams raising the bar for sourcing excellence this year.', type: 'Espresso Live Event', source: 'Beroe', published_at: '30 Oct, 2025', category: 'Espresso Live Events', thumb: 'award' },
]

const NOT_BUILT_B = { built: false, score: null, rank: null, peers: null }

export const MOCK_BENCHMARKS = {
  corn: {
    price_per_unit_competitiveness: { built: true, score: 6.4, rank: 23, peers: 118 },
    specification_leanness: { built: true, score: 5.8, rank: 41, peers: 118 },
    minimum_order_quantity: NOT_BUILT_B,
    payment_terms: { built: true, score: 7.1, rank: 15, peers: 118 },
    inventory_control: NOT_BUILT_B,
  },
}

const DEFAULT_SCORES: RfpScores = {
  price_per_unit_competitiveness: 0,
  specification_leanness: 0,
  minimum_order_quantity: 0,
  payment_terms: 0,
  inventory_control: 0,
}

export const MOCK_RFP_SESSIONS: RfpSession[] = [
  {
    id: 'rfp-1',
    category_id: 'cat-corn',
    supplier_name: 'Cargill',
    template_id: GRAINS_CEREALS_RFP.id,
    status: 'received',
    answers: {
      g1: 'Cargill, Incorporated',
      g4: 'cargill.com',
      g5: '1865',
      c1: 'Corn #2 yellow: $4.85/bu FOB US Gulf; corn flour: $0.52/kg',
      c4: '3% above 50k MT/year, 5% above 100k MT/year',
      d1: 'Asia 28-35 days, North America 10-14 days, Europe 21-28 days',
      d10: '5,000 MT per shipment',
      d16: 'Net 30 days, LC at sight for first three shipments',
    },
    scores: { ...DEFAULT_SCORES },
    created_at: '2026-11-20',
    updated_at: '2026-12-01',
  },
]

export { RFP_TEMPLATES, GRAINS_CEREALS_RFP, DEFAULT_SCORES }
