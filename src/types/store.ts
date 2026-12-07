export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string;
  display_order: number;
  is_active: number;
  product_count?: number;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  sku: string;
  size: string;
  color_name: string;
  color_hex: string;
  stock: number;
  price_override_cents: number | null;
  is_active: number;
}

export interface ProductAttributes {
  gender?: string;
  line?: string;
  waterproof?: boolean;
  craft?: string;
}

export interface Product {
  id: number;
  slug: string;
  sku_prefix: string;
  name: string;
  subtitle: string;
  description: string;
  category_id: number;
  category_name?: string;
  category_slug?: string;
  price_cents: number;
  compare_at_price_cents: number | null;
  material: string;
  fit: string;
  origin: string;
  featured: number;
  badge_text: string | null;
  images: string[];
  attributes: ProductAttributes;
  is_active: number;
  variants: ProductVariant[];
  total_stock?: number;
  created_at: string;
  updated_at: string;
}

export interface StorefrontConfig {
  brandName: string;
  promoBannerText: string;
  promoBannerEnabled: boolean;
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  heroImage: string;
  editorialTitle: string;
  editorialBody: string;
  freeShippingThresholdCents: number;
  pixDiscountPercent: number;
  maxInstallments: number;
  supportEmail: string;
  supportWhatsapp: string;
}

export interface CartItem {
  productId: number;
  variantId: number;
  slug: string;
  name: string;
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  unitPriceCents: number;
  quantity: number;
  maxStock: number;
  image: string;
}

export interface ShippingQuote {
  method: 'pac' | 'sedex' | 'express_agro';
  label: string;
  carrier: string;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  priceCents: number;
  isFree: boolean;
  regionName: string;
}

export type PaymentProvider = 'stripe' | 'mercadopago';
export type PaymentMethod = 'credit_card' | 'pix' | 'boleto';
export type PaymentStatus = 'pending' | 'approved' | 'rejected' | 'refunded';
export type OrderStatus = 'awaiting_payment' | 'confirmed' | 'packing' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  variant_id: number;
  product_name: string;
  variant_label: string;
  sku: string;
  quantity: number;
  unit_price_cents: number;
  total_price_cents: number;
}

export interface Order {
  id: number;
  order_number: string;
  customer_id: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_cpf: string;
  shipping_cep: string;
  shipping_street: string;
  shipping_number: string;
  shipping_complement: string;
  shipping_neighborhood: string;
  shipping_city: string;
  shipping_state: string;
  shipping_method: string;
  shipping_cents: number;
  subtotal_cents: number;
  discount_cents: number;
  total_cents: number;
  payment_provider: PaymentProvider;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_external_id: string | null;
  order_status: OrderStatus;
  tracking_code: string | null;
  notes: string | null;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
}

export interface EmailLog {
  id: number;
  order_id: number | null;
  recipient_email: string;
  subject: string;
  body_preview: string;
  status: string;
  provider: string;
  created_at: string;
}

export interface AdminAuthStatus {
  claimed: boolean;
  envConfigured: boolean;
  authenticated: boolean;
  adminEmail: string | null;
}
