import type { StorefrontConfig } from '../src/types/store.ts';

/**
 * Configuração centralizada da loja BRASIL RURAL.
 * Textos, banners, política de frete e descontos podem ser ajustados aqui
 * ou editados em tempo real pelo Painel Administrativo.
 */
export const DEFAULT_STORE_CONFIG: StorefrontConfig = {
  brandName: 'BRASIL RURAL',
  promoBannerText: 'Frete grátis via PAC acima de R$ 499,00 · 5% de desconto no Pix · Parcele em até 6x sem juros',
  promoBannerEnabled: true,
  heroKicker: 'Coleção Cerrado & Campo · Edição 2026',
  heroTitle: 'Vestuário country com corte contemporâneo.',
  heroSubtitle:
    'Botas em couro legítimo, camisaria em sarja pesada e chapéus estruturados feitos para a rotina do agronegócio e a cidade.',
  heroCtaLabel: 'Explorar catálogo',
  heroImage: '/src/assets/images/hero_brasil_rural_1796609886010.jpg',
  editorialTitle: 'Construção para durar além da safra.',
  editorialBody:
    'Cada peça da BRASIL RURAL une matéria-prima nacional certificada — couro bovino de curtimento vegetal, algodão de fibra longa e ferragens em latão — com modelagem precisa e acabamento limpo.',
  freeShippingThresholdCents: 49900,
  pixDiscountPercent: 5,
  maxInstallments: 6,
  supportEmail: 'atendimento@brasilrural.com.br',
  supportWhatsapp: '(16) 99999-0000',
};

export const GATEWAY_CONFIG = {
  stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_SECRET_KEY.trim().length > 0),
  mercadoPagoConfigured: Boolean(
    process.env.MERCADO_PAGO_ACCESS_TOKEN && process.env.MERCADO_PAGO_ACCESS_TOKEN.trim().length > 0
  ),
  smtpConfigured: Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  ),
};
