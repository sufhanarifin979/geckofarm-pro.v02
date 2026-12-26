import { FarmUpgradeDefinition, ShopItemDefinition } from '../types';

/**
 * Incubation time reductions (ms) for each booster item ID.
 * Legacy 'incubator_boost' is kept as Booster S (1 hour) so existing saved inventories remain intact.
 */
export const BOOSTER_REDUCTION_MS_MAP: Record<string, number> = {
  incubator_boost: 1 * 60 * 60 * 1000, // Booster S: 1 jam
  booster_m: 3 * 60 * 60 * 1000,       // Booster M: 3 jam
  booster_l: 8 * 60 * 60 * 1000,       // Booster L: 8 jam
  booster_super: 12 * 60 * 60 * 1000   // Booster Super: 12 jam
};

export const BOOSTER_ITEM_IDS = [
  'incubator_boost',
  'booster_m',
  'booster_l',
  'booster_super'
] as const;

export type BoosterItemId = (typeof BOOSTER_ITEM_IDS)[number];

export const SHOP_ITEMS: ShopItemDefinition[] = [
  // 1. Feeder
  {
    id: 'crickets_pack',
    name: 'Jangkrik',
    category: 'food',
    description: 'Pakan harian seimbang (1× beli langsung masuk 5 stok ke inventori).',
    price: 20,
    packSize: 5,
    effectNote: '1 beli = 5 stok · +35 Hunger · +8 Happiness · +5 Health'
  },
  {
    id: 'dubia_pack',
    name: 'Dubia Roach',
    category: 'food',
    description: 'Pakan bernutrisi tinggi (1× beli langsung masuk 5 stok ke inventori).',
    price: 38,
    packSize: 5,
    effectNote: '1 beli = 5 stok · +55 Hunger · +14 Happiness · +12 Health'
  },

  // 2. Supplement
  {
    id: 'calcium_d3',
    name: 'Kalsium + D3',
    category: 'supplement',
    description: 'Suplemen pemeliharaan tulang dan kondisi breeding.',
    price: 55,
    effectNote: '+20 Health · Status Suplemen Aktif selama 15 menit'
  },

  // 3. Incubation Booster (4 Tiers)
  {
    id: 'incubator_boost',
    name: 'Booster S',
    category: 'booster',
    description: 'Mempercepat sisa waktu inkubasi kedua telur pada satu clutch di Inkubator Virtual.',
    price: 75,
    effectNote: 'Kurangi sisa waktu inkubasi 1 jam'
  },
  {
    id: 'booster_m',
    name: 'Booster M',
    category: 'booster',
    description: 'Booster pemanas menengah untuk memangkas durasi inkubasi dua telur dalam satu clutch.',
    price: 120,
    effectNote: 'Kurangi sisa waktu inkubasi 3 jam'
  },
  {
    id: 'booster_l',
    name: 'Booster L',
    category: 'booster',
    description: 'Booster kapasitas besar untuk mempercepat inkubasi telur langka dalam satu clutch.',
    price: 150,
    effectNote: 'Kurangi sisa waktu inkubasi 8 jam'
  },
  {
    id: 'booster_super',
    name: 'Booster Super',
    category: 'booster',
    description: 'Booster inkubasi tertinggi untuk memangkas waktu tunggu kedua telur secara drastis.',
    price: 200,
    effectNote: 'Kurangi sisa waktu inkubasi 12 jam'
  },

  // 4. Genetic Test Kit
  {
    id: 'genetic_test_kit',
    name: 'Genetic Test Kit',
    category: 'genetics',
    description: 'Mengungkap status carrier sebenarnya dari seluruh lokus Possible Het pada satu gecko.',
    price: 120,
    effectNote: 'Hasil: Confirmed Het atau Normal Non-Carrier (permanen)'
  },

  // 5. Energy
  {
    id: 'electrolyte_drink',
    name: 'Energy Refill Pack',
    category: 'energy',
    description: 'Memulihkan Energy untuk aktivitas pairing, kuis, atau refresh market.',
    price: 50,
    effectNote: '+3 Energy (tidak melebihi kapasitas maksimal)'
  },

  // 6. Decoration (Permanent Themes)
  {
    id: 'decor_desert',
    name: 'Tema Arid Sandstone',
    category: 'decor',
    description: 'Latar terrarium bernuansa batu gurun hangat untuk tampilan koleksi farm.',
    price: 160,
    effectNote: 'Tema permanen (pembelian satu kali, bebas diganti)'
  },
  {
    id: 'decor_bioactive',
    name: 'Tema Bioactive Moss',
    category: 'decor',
    description: 'Latar terrarium lumut hijau lembap dengan sentuhan kayu alami.',
    price: 240,
    effectNote: 'Tema permanen (pembelian satu kali, bebas diganti)'
  }
];

export const FARM_UPGRADES: FarmUpgradeDefinition[] = [
  {
    id: 'rack_slot',
    name: 'Rack Collection',
    description: 'Menambah +2 kapasitas slot gecko virtual aktif di koleksi farm.',
    baseCost: 140,
    costIncrement: 0,
    step: 2,
    maxLevel: 26 // 8 -> 60 slots
  },
  {
    id: 'incubator_slot',
    name: 'Incubator Upgrade',
    description: 'Menambah +2 kapasitas slot telur (1 pairing selalu menghasilkan 2 telur).',
    baseCost: 200,
    costIncrement: 0,
    step: 2,
    maxLevel: 5 // 2 -> 12 egg slots
  },
  {
    id: 'max_energy',
    name: 'Energy Capacity Upgrade',
    description: 'Meningkatkan kapasitas maksimal Energy sebesar +1 (tidak otomatis mengisi Energy).',
    baseCost: 260,
    costIncrement: 0,
    step: 1,
    maxLevel: 10 // 10 -> 20 Energy
  }
];

export const SHOP_ITEM_MAP: Record<string, ShopItemDefinition> = Object.fromEntries(
  SHOP_ITEMS.map(item => [item.id, item])
);
