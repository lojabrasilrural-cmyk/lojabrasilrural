import crypto from 'crypto';
import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  claimInitialAdmin,
  getAdminAuthStatus,
  requireAdmin,
  verifyAdminLogin,
  verifyAdminToken,
} from './server/auth.ts';
import { GATEWAY_CONFIG } from './server/config.ts';
import {
  db,
  getOrderByNumber,
  getProductBySlug,
  getStoreConfig,
  initDatabase,
  listCategories,
  listEmailLogs,
  listOrders,
  listProducts,
  updateStoreConfig,
} from './server/db.ts';
import { sendOrderEmail } from './server/email.ts';
import { createPaymentSession, getStripeClient, processPaymentWebhookUpdate } from './server/payments.ts';
import { calculateShippingQuotes, normalizeCep } from './server/shipping.ts';
import type { OrderStatus, PaymentMethod, PaymentProvider, PaymentStatus } from './src/types/store.ts';

const PORT = 3000;
const SANDBOX_HMAC_KEY = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function signSandboxAction(orderNumber: string, externalId: string): string {
  return crypto.createHmac('sha256', SANDBOX_HMAC_KEY).update(`${orderNumber}:${externalId}`).digest('hex');
}

function verifySandboxAction(orderNumber: string, externalId: string, signature: string): boolean {
  const expected = signSandboxAction(orderNumber, externalId);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function startServer() {
  initDatabase();

  const app = express();
  app.set('trust proxy', 1);

  // Webhook Stripe precisa do corpo bruto antes de express.json()
  app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
    const stripe = getStripeClient();
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!stripe || !webhookSecret) {
      res.status(400).json({ error: 'Stripe webhook não configurado no servidor.' });
      return;
    }

    const sig = req.headers['stripe-signature'];
    if (!sig || typeof sig !== 'string') {
      res.status(400).json({ error: 'Assinatura Stripe ausente.' });
      return;
    }

    try {
      const event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object as { metadata?: { order_number?: string }; id?: string };
        const orderNumber = session.metadata?.order_number;
        if (orderNumber) {
          await processPaymentWebhookUpdate(orderNumber, 'approved', session.id);
        }
      } else if (event.type === 'checkout.session.expired') {
        const session = event.data.object as { metadata?: { order_number?: string }; id?: string };
        const orderNumber = session.metadata?.order_number;
        if (orderNumber) {
          await processPaymentWebhookUpdate(orderNumber, 'rejected', session.id);
        }
      }
      res.json({ received: true });
    } catch (err) {
      console.error('Erro no webhook Stripe:', err);
      res.status(400).json({ error: 'Falha na validação do webhook Stripe.' });
    }
  });

  app.use(express.json({ limit: '2mb' }));

  // ==========================================
  // ROTAS PÚBLICAS DA LOJA
  // ==========================================

  app.get('/api/store/config', (_req, res) => {
    res.json({
      config: getStoreConfig(),
      gateways: {
        stripeConfigured: GATEWAY_CONFIG.stripeConfigured,
        mercadoPagoConfigured: GATEWAY_CONFIG.mercadoPagoConfigured,
        smtpConfigured: GATEWAY_CONFIG.smtpConfigured,
      },
    });
  });

  app.get('/api/categories', (_req, res) => {
    res.json({ categories: listCategories(false) });
  });

  app.get('/api/products', (req, res) => {
    const categorySlug = typeof req.query.category === 'string' ? req.query.category : undefined;
    const search = typeof req.query.q === 'string' ? req.query.q : undefined;
    const size = typeof req.query.size === 'string' ? req.query.size : undefined;
    const color = typeof req.query.color === 'string' ? req.query.color : undefined;
    const sort = typeof req.query.sort === 'string' ? req.query.sort : undefined;
    const featuredOnly = req.query.featured === '1';
    const inStockOnly = req.query.inStock === '1';

    const products = listProducts({
      categorySlug,
      search,
      size,
      color,
      sort,
      featuredOnly,
      inStockOnly,
    });
    res.json({ products });
  });

  app.get('/api/products/:slug', (req, res) => {
    const product = getProductBySlug(req.params.slug);
    if (!product) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    res.json({ product });
  });

  app.post('/api/shipping/quote', (req, res) => {
    try {
      const { cep, items } = req.body as {
        cep?: string;
        items?: Array<{ variantId: number; quantity: number }>;
      };
      if (!cep || typeof cep !== 'string') {
        res.status(400).json({ error: 'Informe um CEP válido.' });
        return;
      }

      let subtotalCents = 0;
      let totalUnits = 0;

      if (Array.isArray(items) && items.length > 0) {
        for (const item of items) {
          const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
          const row = db
            .prepare(
              `
              SELECT p.price_cents, pv.price_override_cents
              FROM product_variants pv
              JOIN products p ON p.id = pv.product_id
              WHERE pv.id = ? AND pv.is_active = 1 AND p.is_active = 1
            `
            )
            .get(Number(item.variantId)) as { price_cents: number; price_override_cents: number | null } | undefined;
          if (row) {
            subtotalCents += (row.price_override_cents ?? row.price_cents) * qty;
            totalUnits += qty;
          }
        }
      }

      const result = calculateShippingQuotes(cep, subtotalCents, Math.max(1, totalUnits));
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao calcular frete.' });
    }
  });

  app.post('/api/checkout', async (req, res) => {
    try {
      const body = req.body as {
        customer: { name: string; email: string; phone: string; cpf: string };
        address: {
          cep: string;
          street: string;
          number: string;
          complement?: string;
          neighborhood: string;
          city: string;
          state: string;
        };
        shippingMethod: 'pac' | 'sedex' | 'express_agro';
        paymentProvider: PaymentProvider;
        paymentMethod: PaymentMethod;
        items: Array<{ variantId: number; quantity: number }>;
        notes?: string;
      };

      // Validações rigorosas
      if (!body.customer?.name?.trim() || body.customer.name.trim().length < 3) {
        res.status(400).json({ error: 'Informe seu nome completo.' });
        return;
      }
      const email = body.customer.email?.trim().toLowerCase() ?? '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Informe um e-mail válido.' });
        return;
      }
      const cpfDigits = (body.customer.cpf || '').replace(/\D/g, '');
      if (cpfDigits.length !== 11 || /^(\d)\1{10}$/.test(cpfDigits)) {
        res.status(400).json({ error: 'Informe um CPF válido com 11 dígitos.' });
        return;
      }
      const phoneDigits = (body.customer.phone || '').replace(/\D/g, '');
      if (phoneDigits.length < 10) {
        res.status(400).json({ error: 'Informe um telefone/WhatsApp válido com DDD.' });
        return;
      }

      const cepDigits = normalizeCep(body.address?.cep || '');
      if (cepDigits.length !== 8) {
        res.status(400).json({ error: 'CEP de entrega inválido.' });
        return;
      }
      if (
        !body.address?.street?.trim() ||
        !body.address?.number?.trim() ||
        !body.address?.neighborhood?.trim() ||
        !body.address?.city?.trim() ||
        !body.address?.state?.trim()
      ) {
        res.status(400).json({ error: 'Preencha todos os campos obrigatórios do endereço de entrega.' });
        return;
      }

      if (!Array.isArray(body.items) || body.items.length === 0) {
        res.status(400).json({ error: 'Seu carrinho está vazio.' });
        return;
      }

      const validProviders: PaymentProvider[] = ['stripe', 'mercadopago'];
      const validMethods: PaymentMethod[] = ['credit_card', 'pix', 'boleto'];
      if (!validProviders.includes(body.paymentProvider) || !validMethods.includes(body.paymentMethod)) {
        res.status(400).json({ error: 'Forma de pagamento inválida.' });
        return;
      }

      const config = getStoreConfig();
      const orderNumber = `BR-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;

      // Transação atômica no SQLite: valida estoque, reserva/debita e grava pedido + itens
      const createOrderTx = db.transaction(() => {
        const resolvedItems: Array<{
          productId: number;
          variantId: number;
          productName: string;
          variantLabel: string;
          sku: string;
          quantity: number;
          unitPriceCents: number;
          totalPriceCents: number;
        }> = [];

        let subtotalCents = 0;
        let totalUnits = 0;

        for (const reqItem of body.items) {
          const quantity = Math.floor(Number(reqItem.quantity));
          if (!Number.isFinite(quantity) || quantity <= 0) {
            throw new Error('Quantidade inválida no carrinho.');
          }
          const variant = db
            .prepare(
              `
              SELECT pv.id, pv.product_id, pv.sku, pv.size, pv.color_name, pv.stock, pv.price_override_cents,
                     p.name as product_name, p.price_cents, p.is_active as product_active
              FROM product_variants pv
              JOIN products p ON p.id = pv.product_id
              WHERE pv.id = ? AND pv.is_active = 1
            `
            )
            .get(Number(reqItem.variantId)) as
            | {
                id: number;
                product_id: number;
                sku: string;
                size: string;
                color_name: string;
                stock: number;
                price_override_cents: number | null;
                product_name: string;
                price_cents: number;
                product_active: number;
              }
            | undefined;

          if (!variant || variant.product_active !== 1) {
            throw new Error('Um dos itens selecionados não está mais disponível.');
          }
          if (variant.stock < quantity) {
            throw new Error(
              `Estoque insuficiente para ${variant.product_name} (${variant.size} · ${variant.color_name}). Disponível: ${variant.stock}.`
            );
          }

          db.prepare(`UPDATE product_variants SET stock = stock - ? WHERE id = ?`).run(quantity, variant.id);

          const unitPriceCents = variant.price_override_cents ?? variant.price_cents;
          const lineTotal = unitPriceCents * quantity;
          subtotalCents += lineTotal;
          totalUnits += quantity;

          resolvedItems.push({
            productId: variant.product_id,
            variantId: variant.id,
            productName: variant.product_name,
            variantLabel: `${variant.size} · ${variant.color_name}`,
            sku: variant.sku,
            quantity,
            unitPriceCents,
            totalPriceCents: lineTotal,
          });
        }

        const { cepFormatted, quotes } = calculateShippingQuotes(cepDigits, subtotalCents, totalUnits);
        const chosenQuote = quotes.find((q) => q.method === body.shippingMethod) ?? quotes[0];
        const discountCents =
          body.paymentMethod === 'pix' ? Math.round((subtotalCents * config.pixDiscountPercent) / 100) : 0;
        const totalCents = Math.max(0, subtotalCents - discountCents + chosenQuote.priceCents);

        // Upsert cliente
        db.prepare(
          `
          INSERT INTO customers (name, email, cpf, phone)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(email) DO UPDATE SET name = excluded.name, cpf = excluded.cpf, phone = excluded.phone
        `
        ).run(body.customer.name.trim(), email, cpfDigits, body.customer.phone.trim());

        const customerRow = db.prepare(`SELECT id FROM customers WHERE email = ?`).get(email) as { id: number };

        const orderInfo = db
          .prepare(
            `
          INSERT INTO orders (
            order_number, customer_id, customer_name, customer_email, customer_phone, customer_cpf,
            shipping_cep, shipping_street, shipping_number, shipping_complement, shipping_neighborhood,
            shipping_city, shipping_state, shipping_method, shipping_cents,
            subtotal_cents, discount_cents, total_cents,
            payment_provider, payment_method, payment_status, order_status, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'awaiting_payment', ?)
        `
          )
          .run(
            orderNumber,
            customerRow.id,
            body.customer.name.trim(),
            email,
            body.customer.phone.trim(),
            cpfDigits,
            cepFormatted,
            body.address.street.trim(),
            body.address.number.trim(),
            body.address.complement?.trim() || '',
            body.address.neighborhood.trim(),
            body.address.city.trim(),
            body.address.state.trim().toUpperCase().slice(0, 2),
            chosenQuote.method,
            chosenQuote.priceCents,
            subtotalCents,
            discountCents,
            totalCents,
            body.paymentProvider,
            body.paymentMethod,
            body.notes?.trim() || null
          );

        const orderId = Number(orderInfo.lastInsertRowid);
        const insertOrderItem = db.prepare(
          `
          INSERT INTO order_items (
            order_id, product_id, variant_id, product_name, variant_label, sku, quantity, unit_price_cents, total_price_cents
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
        );

        for (const item of resolvedItems) {
          insertOrderItem.run(
            orderId,
            item.productId,
            item.variantId,
            item.productName,
            item.variantLabel,
            item.sku,
            item.quantity,
            item.unitPriceCents,
            item.totalPriceCents
          );
        }

        return orderNumber;
      });

      const createdOrderNumber = createOrderTx();
      const order = getOrderByNumber(createdOrderNumber)!;

      const appUrl =
        process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host') || `localhost:${PORT}`}`;
      const paymentSession = await createPaymentSession(order, body.paymentProvider, body.paymentMethod, appUrl);

      await sendOrderEmail(order, 'order_created');

      const sandboxToken =
        paymentSession.mode === 'sandbox_simulator'
          ? signSandboxAction(order.order_number, paymentSession.externalId)
          : undefined;

      res.status(201).json({
        order,
        paymentSession: {
          ...paymentSession,
          sandboxToken,
        },
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Não foi possível concluir o pedido.' });
    }
  });

  // Webhook de pagamento (Mercado Pago ou Simulador Sandbox assinado)
  app.post('/api/webhooks/payment', async (req, res) => {
    try {
      const { orderNumber, status, externalId, sandboxToken } = req.body as {
        orderNumber?: string;
        status?: PaymentStatus;
        externalId?: string;
        sandboxToken?: string;
      };

      if (!orderNumber || !status) {
        res.status(400).json({ error: 'Payload de webhook inválido.' });
        return;
      }

      const allowedStatuses: PaymentStatus[] = ['pending', 'approved', 'rejected', 'refunded'];
      if (!allowedStatuses.includes(status)) {
        res.status(400).json({ error: 'Status de pagamento inválido.' });
        return;
      }

      const mpWebhookSecret = process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim();
      const headerSecret = req.headers['x-webhook-secret'];

      const isSandboxVerified =
        Boolean(sandboxToken && externalId) && verifySandboxAction(orderNumber, externalId!, sandboxToken!);
      const isSecretVerified = Boolean(mpWebhookSecret && headerSecret === mpWebhookSecret);

      if (!isSandboxVerified && !isSecretVerified) {
        res.status(403).json({ error: 'Assinatura de webhook não autorizada.' });
        return;
      }

      const updatedOrder = await processPaymentWebhookUpdate(orderNumber, status, externalId);
      res.json({ order: updatedOrder });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao processar webhook.' });
    }
  });

  // Consulta de pedido pelo cliente (exige número do pedido + e-mail correspondente para proteger dados pessoais)
  app.get('/api/orders/lookup', (req, res) => {
    const orderNumber = typeof req.query.orderNumber === 'string' ? req.query.orderNumber.trim().toUpperCase() : '';
    const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';

    if (!orderNumber || !email) {
      res.status(400).json({ error: 'Informe o número do pedido e o e-mail utilizado na compra.' });
      return;
    }

    const order = getOrderByNumber(orderNumber);
    if (!order || order.customer_email.toLowerCase() !== email) {
      res.status(404).json({ error: 'Pedido não encontrado para este e-mail.' });
      return;
    }
    res.json({ order });
  });

  // ==========================================
  // AUTENTICAÇÃO E PAINEL ADMINISTRATIVO
  // ==========================================

  app.get('/api/admin/auth/status', (req, res) => {
    const status = getAdminAuthStatus();
    const authHeader = req.headers.authorization;
    let authenticated = false;
    let currentEmail: string | null = status.adminEmail;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const payload = verifyAdminToken(authHeader.slice('Bearer '.length).trim());
      if (payload) {
        authenticated = true;
        currentEmail = payload.email;
      }
    }
    res.json({
      ...status,
      authenticated,
      adminEmail: currentEmail,
    });
  });

  app.post('/api/admin/auth/claim', async (req, res) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      if (!email || !password) {
        res.status(400).json({ error: 'Informe e-mail e senha.' });
        return;
      }
      const result = await claimInitialAdmin(email, password);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao configurar administrador.' });
    }
  });

  app.post('/api/admin/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      if (!email || !password) {
        res.status(400).json({ error: 'Informe e-mail e senha.' });
        return;
      }
      const result = await verifyAdminLogin(email, password);
      res.json(result);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Falha na autenticação.' });
    }
  });

  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const orders = listOrders(150);
    const products = listProducts({ includeInactive: true });
    const categories = listCategories(true);
    const emails = listEmailLogs(50);
    const config = getStoreConfig();

    const paidOrders = orders.filter((o) => o.payment_status === 'approved');
    const revenueCents = paidOrders.reduce((sum, o) => sum + o.total_cents, 0);
    const lowStockVariants = products.flatMap((p) =>
      p.variants.filter((v) => v.stock <= 5).map((v) => ({ ...v, productName: p.name }))
    );

    res.json({
      summary: {
        totalOrders: orders.length,
        paidOrders: paidOrders.length,
        revenueCents,
        totalProducts: products.length,
        lowStockCount: lowStockVariants.length,
      },
      orders,
      products,
      categories,
      emails,
      config,
    });
  });

  app.put('/api/admin/store-config', requireAdmin, (req, res) => {
    const updated = updateStoreConfig(req.body);
    res.json({ config: updated });
  });

  // CRUD de Categorias
  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    try {
      const { name, description, display_order } = req.body as {
        name?: string;
        description?: string;
        display_order?: number;
      };
      if (!name?.trim()) {
        res.status(400).json({ error: 'Nome da categoria é obrigatório.' });
        return;
      }
      const slug = slugify(name);
      db.prepare(
        `INSERT INTO categories (slug, name, description, display_order, is_active) VALUES (?, ?, ?, ?, 1)`
      ).run(slug, name.trim(), description?.trim() || '', Number(display_order) || 10);
      res.status(201).json({ categories: listCategories(true) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao criar categoria.' });
    }
  });

  app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const { name, description, is_active, display_order } = req.body as {
      name?: string;
      description?: string;
      is_active?: number;
      display_order?: number;
    };
    db.prepare(
      `
      UPDATE categories
      SET name = COALESCE(?, name),
          description = COALESCE(?, description),
          is_active = COALESCE(?, is_active),
          display_order = COALESCE(?, display_order)
      WHERE id = ?
    `
    ).run(name?.trim() ?? null, description?.trim() ?? null, is_active ?? null, display_order ?? null, id);
    res.json({ categories: listCategories(true) });
  });

  // CRUD de Produtos e Variações
  app.post('/api/admin/products', requireAdmin, (req, res) => {
    try {
      const body = req.body as {
        name: string;
        subtitle?: string;
        description?: string;
        category_id: number;
        price_cents: number;
        compare_at_price_cents?: number | null;
        material?: string;
        fit?: string;
        origin?: string;
        featured?: boolean;
        badge_text?: string | null;
        images?: string[];
        variants: Array<{ sku: string; size: string; color_name: string; color_hex: string; stock: number }>;
      };

      if (!body.name?.trim() || !body.category_id || !Number.isFinite(body.price_cents)) {
        res.status(400).json({ error: 'Preencha nome, categoria e preço do produto.' });
        return;
      }
      if (!Array.isArray(body.variants) || body.variants.length === 0) {
        res.status(400).json({ error: 'Cadastre pelo menos uma variação (tamanho/cor/estoque).' });
        return;
      }

      const baseSlug = slugify(body.name);
      const uniqueSlug = `${baseSlug}-${crypto.randomInt(100, 999)}`;
      const skuPrefix = `BR-${baseSlug.slice(0, 3).toUpperCase()}-${crypto.randomInt(10, 99)}`;

      const tx = db.transaction(() => {
        const info = db
          .prepare(
            `
          INSERT INTO products (
            slug, sku_prefix, name, subtitle, description, category_id,
            price_cents, compare_at_price_cents, material, fit, origin,
            featured, badge_text, images_json, attributes_json, is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', 1)
        `
          )
          .run(
            uniqueSlug,
            skuPrefix,
            body.name.trim(),
            body.subtitle?.trim() || '',
            body.description?.trim() || '',
            Number(body.category_id),
            Math.round(Number(body.price_cents)),
            body.compare_at_price_cents ? Math.round(Number(body.compare_at_price_cents)) : null,
            body.material?.trim() || 'Couro e algodão selecionados',
            body.fit?.trim() || 'Modelagem regular',
            body.origin?.trim() || 'Brasil',
            body.featured ? 1 : 0,
            body.badge_text?.trim() || null,
            JSON.stringify(body.images && body.images.length > 0 ? body.images : ['svg:selvedge'])
          );

        const productId = Number(info.lastInsertRowid);
        const insVar = db.prepare(
          `INSERT INTO product_variants (product_id, sku, size, color_name, color_hex, stock, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`
        );
        for (const v of body.variants) {
          insVar.run(
            productId,
            v.sku.trim().toUpperCase(),
            v.size.trim(),
            v.color_name.trim(),
            v.color_hex.trim() || '#111315',
            Math.max(0, Math.floor(Number(v.stock) || 0))
          );
        }
      });

      tx();
      res.status(201).json({ products: listProducts({ includeInactive: true }) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao criar produto.' });
    }
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    try {
      const id = Number(req.params.id);
      const { name, subtitle, price_cents, featured, is_active, badge_text } = req.body as {
        name?: string;
        subtitle?: string;
        price_cents?: number;
        featured?: number;
        is_active?: number;
        badge_text?: string | null;
      };
      db.prepare(
        `
        UPDATE products
        SET name = COALESCE(?, name),
            subtitle = COALESCE(?, subtitle),
            price_cents = COALESCE(?, price_cents),
            featured = COALESCE(?, featured),
            is_active = COALESCE(?, is_active),
            badge_text = ?,
            updated_at = datetime('now')
        WHERE id = ?
      `
      ).run(
        name?.trim() ?? null,
        subtitle?.trim() ?? null,
        price_cents != null ? Math.round(Number(price_cents)) : null,
        featured ?? null,
        is_active ?? null,
        badge_text !== undefined ? badge_text : null,
        id
      );
      res.json({ products: listProducts({ includeInactive: true }) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar produto.' });
    }
  });

  app.patch('/api/admin/variants/:id/stock', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const stock = Math.max(0, Math.floor(Number(req.body.stock)));
    if (!Number.isFinite(stock)) {
      res.status(400).json({ error: 'Estoque inválido.' });
      return;
    }
    db.prepare(`UPDATE product_variants SET stock = ? WHERE id = ?`).run(stock, id);
    res.json({ products: listProducts({ includeInactive: true }) });
  });

  // Gestão de Pedidos & Envio
  app.patch('/api/admin/orders/:orderNumber', requireAdmin, async (req, res) => {
    try {
      const { orderStatus, paymentStatus, trackingCode } = req.body as {
        orderStatus?: OrderStatus;
        paymentStatus?: PaymentStatus;
        trackingCode?: string;
      };
      const orderNumber = req.params.orderNumber;
      const existing = getOrderByNumber(orderNumber);
      if (!existing) {
        res.status(404).json({ error: 'Pedido não encontrado.' });
        return;
      }

      if (paymentStatus && paymentStatus !== existing.payment_status) {
        await processPaymentWebhookUpdate(orderNumber, paymentStatus);
      }

      if (orderStatus || trackingCode !== undefined) {
        db.prepare(
          `
          UPDATE orders
          SET order_status = COALESCE(?, order_status),
              tracking_code = COALESCE(?, tracking_code),
              updated_at = datetime('now')
          WHERE order_number = ?
        `
        ).run(orderStatus ?? null, trackingCode !== undefined ? trackingCode.trim() : null, orderNumber);

        const updated = getOrderByNumber(orderNumber)!;
        if (orderStatus === 'shipped' && existing.order_status !== 'shipped') {
          await sendOrderEmail(updated, 'order_shipped');
        }
      }

      res.json({ order: getOrderByNumber(orderNumber), orders: listOrders(150) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar pedido.' });
    }
  });

  // Vite em dev ou arquivos estáticos em produção
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build não encontrado. Execute npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BRASIL RURAL server rodando em http://0.0.0.0:${PORT}`);
  });
}

startServer();
