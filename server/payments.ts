import crypto from 'crypto';
import Stripe from 'stripe';
import type { Order, PaymentMethod, PaymentProvider, PaymentStatus } from '../src/types/store.ts';
import { GATEWAY_CONFIG } from './config.ts';
import { db, getOrderByNumber } from './db.ts';
import { sendOrderEmail } from './email.ts';

let stripeClient: Stripe | null = null;

export function getStripeClient(): Stripe | null {
  if (!GATEWAY_CONFIG.stripeConfigured) return null;
  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!.trim());
  }
  return stripeClient;
}

export interface PaymentSessionResult {
  provider: PaymentProvider;
  mode: 'live_api' | 'sandbox_simulator';
  externalId: string;
  checkoutUrl?: string;
  pixCopiaECola?: string;
  webhookSecretHint?: string;
}

export async function createPaymentSession(
  order: Order,
  provider: PaymentProvider,
  method: PaymentMethod,
  appUrl: string
): Promise<PaymentSessionResult> {
  if (provider === 'stripe' && GATEWAY_CONFIG.stripeConfigured) {
    const stripe = getStripeClient()!;
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: order.customer_email,
      metadata: {
        order_number: order.order_number,
      },
      line_items: [
        ...order.items.map((item) => ({
          quantity: item.quantity,
          price_data: {
            currency: 'brl',
            unit_amount: item.unit_price_cents,
            product_data: {
              name: `${item.product_name} (${item.variant_label})`,
            },
          },
        })),
        ...(order.shipping_cents > 0
          ? [
              {
                quantity: 1,
                price_data: {
                  currency: 'brl',
                  unit_amount: order.shipping_cents,
                  product_data: { name: `Frete (${order.shipping_method.toUpperCase()})` },
                },
              },
            ]
          : []),
      ],
      success_url: `${appUrl}/?pedido=${order.order_number}&pagamento=aprovado`,
      cancel_url: `${appUrl}/?pedido=${order.order_number}&pagamento=cancelado`,
    });

    db.prepare(`UPDATE orders SET payment_external_id = ? WHERE id = ?`).run(session.id, order.id);
    return {
      provider: 'stripe',
      mode: 'live_api',
      externalId: session.id,
      checkoutUrl: session.url ?? undefined,
    };
  }

  if (provider === 'mercadopago' && GATEWAY_CONFIG.mercadoPagoConfigured) {
    const mpToken = process.env.MERCADO_PAGO_ACCESS_TOKEN!.trim();
    try {
      const response = await fetch('https://api.mercadopago.com/checkout/preferences', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${mpToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          external_reference: order.order_number,
          payer: { email: order.customer_email, name: order.customer_name },
          items: order.items.map((item) => ({
            title: `${item.product_name} - ${item.variant_label}`,
            quantity: item.quantity,
            unit_price: Number((item.unit_price_cents / 100).toFixed(2)),
            currency_id: 'BRL',
          })),
          back_urls: {
            success: `${appUrl}/?pedido=${order.order_number}&pagamento=aprovado`,
            pending: `${appUrl}/?pedido=${order.order_number}&pagamento=pendente`,
            failure: `${appUrl}/?pedido=${order.order_number}&pagamento=recusado`,
          },
          notification_url: `${appUrl}/api/webhooks/payment`,
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as { id: string; init_point?: string; sandbox_init_point?: string };
        db.prepare(`UPDATE orders SET payment_external_id = ? WHERE id = ?`).run(data.id, order.id);
        return {
          provider: 'mercadopago',
          mode: 'live_api',
          externalId: data.id,
          checkoutUrl: data.sandbox_init_point || data.init_point,
        };
      }
    } catch (err) {
      console.error('Mercado Pago sandbox fallback ativado:', err);
    }
  }

  // Modo Sandbox local integrado ao webhook real
  const externalId = `sbx_${provider}_${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(`UPDATE orders SET payment_external_id = ? WHERE id = ?`).run(externalId, order.id);

  const pixCode =
    method === 'pix'
      ? `00020126580014BR.GOV.BCB.PIX0136brasilrural-${order.order_number}5204000053039865406${(
          order.total_cents / 100
        ).toFixed(2)}5802BR5912BRASIL RURAL6009SAO PAULO62070503***6304`
      : undefined;

  return {
    provider,
    mode: 'sandbox_simulator',
    externalId,
    pixCopiaECola: pixCode,
  };
}

export async function processPaymentWebhookUpdate(
  orderNumber: string,
  newPaymentStatus: PaymentStatus,
  externalId?: string
): Promise<Order> {
  const existing = getOrderByNumber(orderNumber);
  if (!existing) {
    throw new Error(`Pedido ${orderNumber} não encontrado.`);
  }

  if (existing.payment_status === newPaymentStatus) {
    return existing;
  }

  const updateTx = db.transaction(() => {
    let nextOrderStatus = existing.order_status;

    if (newPaymentStatus === 'approved') {
      if (existing.order_status === 'awaiting_payment') {
        nextOrderStatus = 'confirmed';
      }
      // Se o pedido havia sido rejeitado/cancelado antes e foi re-aprovado, tenta reservar novamente
      if (existing.payment_status === 'rejected') {
        for (const item of existing.items) {
          const variant = db.prepare(`SELECT stock FROM product_variants WHERE id = ?`).get(item.variant_id) as
            | { stock: number }
            | undefined;
          if (!variant || variant.stock < item.quantity) {
            throw new Error(`Estoque insuficiente para reaprovar o item ${item.product_name}.`);
          }
          db.prepare(`UPDATE product_variants SET stock = stock - ? WHERE id = ?`).run(
            item.quantity,
            item.variant_id
          );
        }
      }
    } else if (newPaymentStatus === 'rejected' || newPaymentStatus === 'refunded') {
      if (existing.payment_status !== 'rejected' && existing.payment_status !== 'refunded') {
        // Estorna o estoque reservado de forma atômica
        for (const item of existing.items) {
          db.prepare(`UPDATE product_variants SET stock = stock + ? WHERE id = ?`).run(
            item.quantity,
            item.variant_id
          );
        }
      }
      nextOrderStatus = 'cancelled';
    }

    db.prepare(
      `
      UPDATE orders
      SET payment_status = ?,
          order_status = ?,
          payment_external_id = COALESCE(?, payment_external_id),
          updated_at = datetime('now')
      WHERE id = ?
    `
    ).run(newPaymentStatus, nextOrderStatus, externalId ?? null, existing.id);
  });

  updateTx();
  const updated = getOrderByNumber(orderNumber)!;

  if (newPaymentStatus === 'approved') {
    await sendOrderEmail(updated, 'payment_approved');
  }

  return updated;
}
