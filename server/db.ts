import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import type {
  Category,
  EmailLog,
  Order,
  OrderItem,
  Product,
  ProductVariant,
  StorefrontConfig,
} from '../src/types/store.ts';
import { DEFAULT_STORE_CONFIG } from './config.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'brasil-rural.db');

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      sku_prefix TEXT NOT NULL,
      name TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      price_cents INTEGER NOT NULL,
      compare_at_price_cents INTEGER,
      material TEXT NOT NULL DEFAULT '',
      fit TEXT NOT NULL DEFAULT '',
      origin TEXT NOT NULL DEFAULT 'Brasil',
      featured INTEGER NOT NULL DEFAULT 0,
      badge_text TEXT,
      images_json TEXT NOT NULL DEFAULT '[]',
      attributes_json TEXT NOT NULL DEFAULT '{}',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      sku TEXT NOT NULL UNIQUE,
      size TEXT NOT NULL,
      color_name TEXT NOT NULL,
      color_hex TEXT NOT NULL DEFAULT '#111315',
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      price_override_cents INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      cpf TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_cpf TEXT NOT NULL,
      shipping_cep TEXT NOT NULL,
      shipping_street TEXT NOT NULL,
      shipping_number TEXT NOT NULL,
      shipping_complement TEXT NOT NULL DEFAULT '',
      shipping_neighborhood TEXT NOT NULL,
      shipping_city TEXT NOT NULL,
      shipping_state TEXT NOT NULL,
      shipping_method TEXT NOT NULL,
      shipping_cents INTEGER NOT NULL,
      subtotal_cents INTEGER NOT NULL,
      discount_cents INTEGER NOT NULL DEFAULT 0,
      total_cents INTEGER NOT NULL,
      payment_provider TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'pending',
      payment_external_id TEXT,
      order_status TEXT NOT NULL DEFAULT 'awaiting_payment',
      tracking_code TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL,
      variant_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      variant_label TEXT NOT NULL,
      sku TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price_cents INTEGER NOT NULL,
      total_price_cents INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      recipient_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      body_preview TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'sent',
      provider TEXT NOT NULL DEFAULT 'sandbox_log',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_credentials (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);
    CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number);
    CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email);
  `);

  seedIfEmpty();
}

function seedIfEmpty(): void {
  const existingConfig = db.prepare(`SELECT key FROM store_settings WHERE key = 'storefront'`).get();
  if (!existingConfig) {
    db.prepare(`INSERT INTO store_settings (key, value_json) VALUES ('storefront', ?)`).run(
      JSON.stringify(DEFAULT_STORE_CONFIG)
    );
  }

  const catCount = db.prepare(`SELECT COUNT(*) as count FROM categories`).get() as { count: number };
  if (catCount.count > 0) return;

  const insertCategory = db.prepare(`
    INSERT INTO categories (slug, name, description, display_order, is_active)
    VALUES (?, ?, ?, ?, 1)
  `);

  const categoriesSeed = [
    ['botas-calcados', 'Botas & Calçados', 'Botas texanas, botinas de campo e solados Goodyear Welt.', 1],
    ['chapeus', 'Chapéus', 'Chapéus estruturados em feltro australiano e palha premium.', 2],
    ['camisaria-western', 'Camisaria Western', 'Camisas em sarja pesada, tricoline e botões de pressão.', 3],
    ['jaquetas-campo', 'Jaquetas & Campo', 'Jaquetas em lona encerada e peças resistentes ao clima.', 4],
    ['cintos-acessorios', 'Cintos & Acessórios', 'Cintos em couro sola, fivelas em latão e utilitários agro.', 5],
  ];

  const catIdBySlug: Record<string, number> = {};
  for (const [slug, name, desc, order] of categoriesSeed) {
    const info = insertCategory.run(slug, name, desc, order);
    catIdBySlug[slug as string] = Number(info.lastInsertRowid);
  }

  const insertProduct = db.prepare(`
    INSERT INTO products (
      slug, sku_prefix, name, subtitle, description, category_id,
      price_cents, compare_at_price_cents, material, fit, origin,
      featured, badge_text, images_json, attributes_json, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const insertVariant = db.prepare(`
    INSERT INTO product_variants (product_id, sku, size, color_name, color_hex, stock, price_override_cents, is_active)
    VALUES (?, ?, ?, ?, ?, ?, NULL, 1)
  `);

  // Produtos de exemplo claramente estruturados para fácil substituição via Painel Admin ou edição direta.
  const productsSeed: Array<{
    slug: string;
    skuPrefix: string;
    name: string;
    subtitle: string;
    description: string;
    categorySlug: string;
    priceCents: number;
    compareAtPriceCents: number | null;
    material: string;
    fit: string;
    origin: string;
    featured: number;
    badgeText: string | null;
    images: string[];
    attributes: Record<string, string | boolean>;
    variants: Array<{ sku: string; size: string; colorName: string; colorHex: string; stock: number }>;
  }> = [
    {
      slug: 'bota-texana-cerrado-ouro',
      skuPrefix: 'BR-BOT-01',
      name: 'Bota Texana Cerrado Ouro',
      subtitle: 'Couro bovino legítimo · Costura verde-bandeira',
      description:
        'Produzida em Franca (SP) com couro bovino selecionado de 2,2mm, forração interna em couro macio, palmilha anatômica e construção Goodyear Welt com solado de alta durabilidade para uso intenso no campo ou na cidade.',
      categorySlug: 'botas-calcados',
      priceCents: 78900,
      compareAtPriceCents: 89900,
      material: 'Couro bovino legítimo',
      fit: 'Forma texana bico quadrado largo',
      origin: 'Franca, SP',
      featured: 1,
      badgeText: 'Mais vendido',
      images: ['/src/assets/images/product_bota_texana_1796609886546.jpg'],
      attributes: { gender: 'Unissex', line: 'Série Ouro', waterproof: true, craft: 'Goodyear Welt' },
      variants: [
        { sku: 'BR-BOT-01-39-CNQ', size: '39', colorName: 'Conhaque', colorHex: '#8B4513', stock: 8 },
        { sku: 'BR-BOT-01-40-CNQ', size: '40', colorName: 'Conhaque', colorHex: '#8B4513', stock: 12 },
        { sku: 'BR-BOT-01-41-CNQ', size: '41', colorName: 'Conhaque', colorHex: '#8B4513', stock: 10 },
        { sku: 'BR-BOT-01-42-CNQ', size: '42', colorName: 'Conhaque', colorHex: '#8B4513', stock: 6 },
        { sku: 'BR-BOT-01-40-CAF', size: '40', colorName: 'Café Escuro', colorHex: '#3B2314', stock: 5 },
        { sku: 'BR-BOT-01-42-CAF', size: '42', colorName: 'Café Escuro', colorHex: '#3B2314', stock: 4 },
      ],
    },
    {
      slug: 'chapeu-feltro-pantanal-20x',
      skuPrefix: 'BR-CHP-02',
      name: 'Chapéu Feltro Pantanal 20X',
      subtitle: 'Lã australiana estruturada · Bandinha trançada',
      description:
        'Modelagem clássica de copa média com aba de 10cm que mantém a memória estrutural mesmo sob chuva leve. Acompanha bandinha em couro trançado à mão e pin em latão escovado.',
      categorySlug: 'chapeus',
      priceCents: 54900,
      compareAtPriceCents: null,
      material: 'Feltro 100% lã australiana',
      fit: 'Copa 11,5cm · Aba 10cm',
      origin: 'Interior de SP',
      featured: 1,
      badgeText: 'Série 20X',
      images: ['/src/assets/images/product_chapeu_campo_1796609887658.jpg'],
      attributes: { gender: 'Unissex', line: 'Pantanal', waterproof: true, craft: 'Modelagem térmica' },
      variants: [
        { sku: 'BR-CHP-02-P-PRT', size: 'P (55-56)', colorName: 'Preto', colorHex: '#111315', stock: 7 },
        { sku: 'BR-CHP-02-M-PRT', size: 'M (57-58)', colorName: 'Preto', colorHex: '#111315', stock: 14 },
        { sku: 'BR-CHP-02-G-PRT', size: 'G (59-60)', colorName: 'Preto', colorHex: '#111315', stock: 9 },
        { sku: 'BR-CHP-02-M-VRD', size: 'M (57-58)', colorName: 'Verde Mata', colorHex: '#0B4F2C', stock: 5 },
      ],
    },
    {
      slug: 'camisa-western-snap-bandeira',
      skuPrefix: 'BR-CAM-03',
      name: 'Camisa Western Snap Bandeira',
      subtitle: 'Sarja pesada 260g · Botões de pressão madrepérola',
      description:
        'Corte western contemporâneo com pala dianteira e traseira reforçada, dois bolsos utilitários com aba e fechamento por botões de pressão em madrepérola fosca. Tecido respirável de algodão brasileiro pré-encolhido.',
      categorySlug: 'camisaria-western',
      priceCents: 31900,
      compareAtPriceCents: 36900,
      material: '100% Algodão Sarja 260g/m²',
      fit: 'Regular estruturado',
      origin: 'Blumenau, SC',
      featured: 1,
      badgeText: 'Lançamento',
      images: ['/src/assets/images/product_camisa_western_1796609889142.jpg'],
      attributes: { gender: 'Masculino', line: 'Campo Urbano', waterproof: false, craft: 'Costura dupla' },
      variants: [
        { sku: 'BR-CAM-03-P-OLV', size: 'P', colorName: 'Verde Oliva', colorHex: '#4B5836', stock: 11 },
        { sku: 'BR-CAM-03-M-OLV', size: 'M', colorName: 'Verde Oliva', colorHex: '#4B5836', stock: 18 },
        { sku: 'BR-CAM-03-G-OLV', size: 'G', colorName: 'Verde Oliva', colorHex: '#4B5836', stock: 15 },
        { sku: 'BR-CAM-03-GG-OLV', size: 'GG', colorName: 'Verde Oliva', colorHex: '#4B5836', stock: 7 },
        { sku: 'BR-CAM-03-M-PRT', size: 'M', colorName: 'Preto Carvão', colorHex: '#1E2022', stock: 9 },
      ],
    },
    {
      slug: 'jaqueta-lona-encerada-sertao',
      skuPrefix: 'BR-JAQ-04',
      name: 'Jaqueta Lona Encerada Sertão',
      subtitle: 'Lona 12oz hidro-repelente · Gola em veludo cotelê',
      description:
        'Desenvolvida para madrugadas no campo e viagens de estrada. Construída em lona encerada resistente à garoa e ao vento, com forro xadrez em flanela escovada e ferragens em latão envelhecido.',
      categorySlug: 'jaquetas-campo',
      priceCents: 68900,
      compare_at_price_cents: 79900,
      material: 'Lona de algodão encerada 12oz',
      fit: 'Boxy funcional (permite sobreposição)',
      origin: 'Brasil',
      featured: 1,
      badgeText: 'Edição limitada',
      images: ['/src/assets/images/product_jaqueta_lona_1796609888873.jpg'],
      attributes: { gender: 'Unissex', line: 'Expedição Agro', waterproof: true, craft: 'Acabamento encerado' },
      variants: [
        { sku: 'BR-JAQ-04-P-VRD', size: 'P', colorName: 'Verde Brasil', colorHex: '#0B4F2C', stock: 5 },
        { sku: 'BR-JAQ-04-M-VRD', size: 'M', colorName: 'Verde Brasil', colorHex: '#0B4F2C', stock: 10 },
        { sku: 'BR-JAQ-04-G-VRD', size: 'G', colorName: 'Verde Brasil', colorHex: '#0B4F2C', stock: 8 },
        { sku: 'BR-JAQ-04-GG-VRD', size: 'GG', colorName: 'Verde Brasil', colorHex: '#0B4F2C', stock: 4 },
      ],
    } as unknown as {
      slug: string;
      skuPrefix: string;
      name: string;
      subtitle: string;
      description: string;
      categorySlug: string;
      priceCents: number;
      compareAtPriceCents: number | null;
      material: string;
      fit: string;
      origin: string;
      featured: number;
      badgeText: string | null;
      images: string[];
      attributes: Record<string, string | boolean>;
      variants: Array<{ sku: string; size: string; colorName: string; colorHex: string; stock: number }>;
    },
    {
      slug: 'cinto-couro-lavrado-latao',
      skuPrefix: 'BR-CIN-05',
      name: 'Cinto Couro Lavrado Latão',
      subtitle: 'Sola integral 40mm · Fivela mostarda escovada',
      description:
        'Cinto artesanal em couro sola de espessura integral com pesponto contrastante e gravação geométrica. Fivela removível em latão maciço com acabamento escovado fosco.',
      categorySlug: 'cintos-acessorios',
      priceCents: 22900,
      compareAtPriceCents: null,
      material: 'Couro sola integral + Latão maciço',
      fit: 'Largura 40mm padrão passador jeans',
      origin: 'Goiânia, GO',
      featured: 1,
      badgeText: 'Artesanal',
      images: ['/src/assets/images/product_cinto_fivela_1796609887224.jpg'],
      attributes: { gender: 'Unissex', line: 'Selaria Fina', waterproof: false, craft: 'Gravação manual' },
      variants: [
        { sku: 'BR-CIN-05-95-BIC', size: '95cm (38-40)', colorName: 'Preto & Tan', colorHex: '#7A4924', stock: 12 },
        { sku: 'BR-CIN-05-105-BIC', size: '105cm (42-44)', colorName: 'Preto & Tan', colorHex: '#7A4924', stock: 16 },
        { sku: 'BR-CIN-05-115-BIC', size: '115cm (46-48)', colorName: 'Preto & Tan', colorHex: '#7A4924', stock: 9 },
      ],
    },
    {
      slug: 'calca-jeans-selvedge-rodeio',
      skuPrefix: 'BR-CAL-06',
      name: 'Calça Jeans Selvedge Rodeio',
      subtitle: 'Denim índigo 14oz · Corte reto para bota',
      description:
        'Jeans western de alta gramatura com abertura de barra calibrada para vestir sobre o cano da bota texana sem excesso de volume. Costura tripla reforçada e rebites em latão.',
      categorySlug: 'camisaria-western',
      priceCents: 36900,
      compareAtPriceCents: 41900,
      material: 'Denim Selvedge 99% Algodão 1% Elastano',
      fit: 'Bootcut contemporâneo',
      origin: 'Brasil',
      featured: 1,
      badgeText: 'Denim 14oz',
      images: ['svg:selvedge'],
      attributes: { gender: 'Masculino', line: 'Rodeio Pro', waterproof: false, craft: 'Costura tripla' },
      variants: [
        { sku: 'BR-CAL-06-40-IND', size: '40', colorName: 'Índigo Bruto', colorHex: '#1D293D', stock: 14 },
        { sku: 'BR-CAL-06-42-IND', size: '42', colorName: 'Índigo Bruto', colorHex: '#1D293D', stock: 16 },
        { sku: 'BR-CAL-06-44-IND', size: '44', colorName: 'Índigo Bruto', colorHex: '#1D293D', stock: 10 },
        { sku: 'BR-CAL-06-46-IND', size: '46', colorName: 'Índigo Bruto', colorHex: '#1D293D', stock: 6 },
      ],
    },
    {
      slug: 'botina-agro-trabalho-nobuck',
      skuPrefix: 'BR-BOT-07',
      name: 'Botina Agro Nobuck Campo',
      subtitle: 'Elástico lateral · Solado tratorado antiderrapante',
      description:
        'Botina leve e resistente para o dia a dia na fazenda, vistorias técnicas e deslocamentos urbanos. Biqueira reforçada e solado em poliuretano bidensidade resistente a óleos e umidade.',
      categorySlug: 'botas-calcados',
      priceCents: 42900,
      compareAtPriceCents: null,
      material: 'Couro Nobuck Hidro-repelente',
      fit: 'Calce fácil com elástico lateral',
      origin: 'Franca, SP',
      featured: 0,
      badgeText: 'Uso diário',
      images: ['svg:botina'],
      attributes: { gender: 'Unissex', line: 'Agro Técnico', waterproof: true, craft: 'Solado injetado' },
      variants: [
        { sku: 'BR-BOT-07-39-CAF', size: '39', colorName: 'Marrom Terra', colorHex: '#5C3A21', stock: 9 },
        { sku: 'BR-BOT-07-41-CAF', size: '41', colorName: 'Marrom Terra', colorHex: '#5C3A21', stock: 15 },
        { sku: 'BR-BOT-07-43-CAF', size: '43', colorName: 'Marrom Terra', colorHex: '#5C3A21', stock: 11 },
      ],
    },
    {
      slug: 'bone-trucker-brasil-rural',
      skuPrefix: 'BR-BON-08',
      name: 'Boné Trucker Bandeira & Campo',
      subtitle: 'Copa estruturada · Bordado alto relevo',
      description:
        'Boné trucker com frente em sarja verde-bandeira, tela traseira respirável preta e bordado frontal em amarelo mostarda. Regulador traseiro snapback de alta resistência.',
      categorySlug: 'cintos-acessorios',
      priceCents: 13900,
      compareAtPriceCents: null,
      material: 'Sarja 100% Algodão + Tela Poliéster',
      fit: 'Tamanho único ajustável',
      origin: 'Brasil',
      featured: 0,
      badgeText: null,
      images: ['svg:bone'],
      attributes: { gender: 'Unissex', line: 'Essenciais', waterproof: false, craft: 'Bordado 3D' },
      variants: [
        { sku: 'BR-BON-08-U-VRD', size: 'Único', colorName: 'Verde & Preto', colorHex: '#0B4F2C', stock: 25 },
        { sku: 'BR-BON-08-U-PRT', size: 'Único', colorName: 'Preto & Mostarda', colorHex: '#111315', stock: 19 },
      ],
    },
  ];

  for (const p of productsSeed) {
    // Fix field name safety for compareAtPriceCents
    const compareCents =
      (p as unknown as { compare_at_price_cents?: number | null }).compare_at_price_cents ??
      p.compareAtPriceCents ??
      null;
    const info = insertProduct.run(
      p.slug,
      p.skuPrefix,
      p.name,
      p.subtitle,
      p.description,
      catIdBySlug[p.categorySlug],
      p.priceCents,
      compareCents,
      p.material,
      p.fit,
      p.origin,
      p.featured,
      p.badgeText,
      JSON.stringify(p.images),
      JSON.stringify(p.attributes)
    );
    const productId = Number(info.lastInsertRowid);
    for (const v of p.variants) {
      insertVariant.run(productId, v.sku, v.size, v.colorName, v.colorHex, v.stock);
    }
  }
}

export function getStoreConfig(): StorefrontConfig {
  const row = db.prepare(`SELECT value_json FROM store_settings WHERE key = 'storefront'`).get() as
    | { value_json: string }
    | undefined;
  if (!row) return DEFAULT_STORE_CONFIG;
  try {
    return { ...DEFAULT_STORE_CONFIG, ...JSON.parse(row.value_json) };
  } catch {
    return DEFAULT_STORE_CONFIG;
  }
}

export function updateStoreConfig(partial: Partial<StorefrontConfig>): StorefrontConfig {
  const merged = { ...getStoreConfig(), ...partial };
  db.prepare(`
    INSERT INTO store_settings (key, value_json, updated_at)
    VALUES ('storefront', ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
  `).run(JSON.stringify(merged));
  return merged;
}

export function listCategories(includeInactive = false): Category[] {
  const where = includeInactive ? '' : 'WHERE c.is_active = 1';
  return db
    .prepare(
      `
      SELECT c.*, COUNT(p.id) as product_count
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
      ${where}
      GROUP BY c.id
      ORDER BY c.display_order ASC, c.name ASC
    `
    )
    .all() as Category[];
}

function hydrateProductRows(rows: Array<Record<string, unknown>>, includeInactiveVariants = false): Product[] {
  if (rows.length === 0) return [];
  const productIds = rows.map((r) => Number(r.id));
  const placeholders = productIds.map(() => '?').join(',');
  const variantFilter = includeInactiveVariants ? '' : 'AND is_active = 1';
  const variants = db
    .prepare(`SELECT * FROM product_variants WHERE product_id IN (${placeholders}) ${variantFilter} ORDER BY id ASC`)
    .all(...productIds) as ProductVariant[];

  const variantsByProduct = new Map<number, ProductVariant[]>();
  for (const v of variants) {
    const arr = variantsByProduct.get(v.product_id) ?? [];
    arr.push(v);
    variantsByProduct.set(v.product_id, arr);
  }

  return rows.map((row) => {
    const pVariants = variantsByProduct.get(Number(row.id)) ?? [];
    const totalStock = pVariants.reduce((sum, v) => sum + v.stock, 0);
    return {
      id: Number(row.id),
      slug: String(row.slug),
      sku_prefix: String(row.sku_prefix),
      name: String(row.name),
      subtitle: String(row.subtitle ?? ''),
      description: String(row.description ?? ''),
      category_id: Number(row.category_id),
      category_name: row.category_name ? String(row.category_name) : undefined,
      category_slug: row.category_slug ? String(row.category_slug) : undefined,
      price_cents: Number(row.price_cents),
      compare_at_price_cents: row.compare_at_price_cents != null ? Number(row.compare_at_price_cents) : null,
      material: String(row.material ?? ''),
      fit: String(row.fit ?? ''),
      origin: String(row.origin ?? ''),
      featured: Number(row.featured ?? 0),
      badge_text: row.badge_text != null ? String(row.badge_text) : null,
      images: JSON.parse(String(row.images_json || '[]')),
      attributes: JSON.parse(String(row.attributes_json || '{}')),
      is_active: Number(row.is_active ?? 1),
      variants: pVariants,
      total_stock: totalStock,
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
    };
  });
}

export function listProducts(filters?: {
  categorySlug?: string;
  search?: string;
  featuredOnly?: boolean;
  inStockOnly?: boolean;
  size?: string;
  color?: string;
  sort?: string;
  includeInactive?: boolean;
}): Product[] {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (!filters?.includeInactive) {
    conditions.push('p.is_active = 1');
  }
  if (filters?.categorySlug && filters.categorySlug !== 'all') {
    conditions.push('c.slug = ?');
    params.push(filters.categorySlug);
  }
  if (filters?.featuredOnly) {
    conditions.push('p.featured = 1');
  }
  if (filters?.search && filters.search.trim().length > 0) {
    const q = `%${filters.search.trim().toLowerCase()}%`;
    conditions.push('(LOWER(p.name) LIKE ? OR LOWER(p.subtitle) LIKE ? OR LOWER(p.material) LIKE ? OR LOWER(c.name) LIKE ?)');
    params.push(q, q, q, q);
  }
  if (filters?.size && filters.size !== 'all') {
    conditions.push('EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.is_active = 1 AND pv.size = ?)');
    params.push(filters.size);
  }
  if (filters?.color && filters.color !== 'all') {
    conditions.push('EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.is_active = 1 AND pv.color_name = ?)');
    params.push(filters.color);
  }
  if (filters?.inStockOnly) {
    conditions.push('EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.is_active = 1 AND pv.stock > 0)');
  }

  let orderBy = 'p.featured DESC, p.id ASC';
  if (filters?.sort === 'price_asc') orderBy = 'p.price_cents ASC';
  else if (filters?.sort === 'price_desc') orderBy = 'p.price_cents DESC';
  else if (filters?.sort === 'newest') orderBy = 'p.created_at DESC, p.id DESC';

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = db
    .prepare(
      `
      SELECT p.*, c.name as category_name, c.slug as category_slug
      FROM products p
      JOIN categories c ON c.id = p.category_id
      ${whereClause}
      ORDER BY ${orderBy}
    `
    )
    .all(...params) as Array<Record<string, unknown>>;

  return hydrateProductRows(rows, Boolean(filters?.includeInactive));
}

export function getProductBySlug(slug: string): Product | null {
  const row = db
    .prepare(
      `
      SELECT p.*, c.name as category_name, c.slug as category_slug
      FROM products p
      JOIN categories c ON c.id = p.category_id
      WHERE p.slug = ? AND p.is_active = 1
    `
    )
    .get(slug) as Record<string, unknown> | undefined;

  if (!row) return null;
  return hydrateProductRows([row])[0] ?? null;
}

export function getOrderByNumber(orderNumber: string): Order | null {
  const row = db.prepare(`SELECT * FROM orders WHERE order_number = ?`).get(orderNumber) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(Number(row.id)) as OrderItem[];
  return { ...(row as unknown as Order), items };
}

export function listOrders(limit = 100): Order[] {
  const rows = db.prepare(`SELECT * FROM orders ORDER BY id DESC LIMIT ?`).all(limit) as Array<
    Record<string, unknown>
  >;
  if (rows.length === 0) return [];
  const ids = rows.map((r) => Number(r.id));
  const placeholders = ids.map(() => '?').join(',');
  const allItems = db
    .prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`)
    .all(...ids) as OrderItem[];
  const byOrder = new Map<number, OrderItem[]>();
  for (const item of allItems) {
    const arr = byOrder.get(item.order_id) ?? [];
    arr.push(item);
    byOrder.set(item.order_id, arr);
  }
  return rows.map((r) => ({
    ...(r as unknown as Order),
    items: byOrder.get(Number(r.id)) ?? [],
  }));
}

export function listEmailLogs(limit = 50): EmailLog[] {
  return db.prepare(`SELECT * FROM email_logs ORDER BY id DESC LIMIT ?`).all(limit) as EmailLog[];
}
