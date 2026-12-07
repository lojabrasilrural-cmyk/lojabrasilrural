import nodemailer from 'nodemailer';
import type { Order } from '../src/types/store.ts';
import { GATEWAY_CONFIG } from './config.ts';
import { db } from './db.ts';

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendOrderEmail(
  order: Order,
  eventType: 'order_created' | 'payment_approved' | 'order_shipped'
): Promise<void> {
  const subjectMap: Record<typeof eventType, string> = {
    order_created: `BRASIL RURAL · Pedido ${order.order_number} recebido`,
    payment_approved: `BRASIL RURAL · Pagamento aprovado (${order.order_number})`,
    order_shipped: `BRASIL RURAL · Seu pedido ${order.order_number} foi enviado`,
  };

  const headlineMap: Record<typeof eventType, string> = {
    order_created: `Recebemos seu pedido ${order.order_number}`,
    payment_approved: `Pagamento confirmado para o pedido ${order.order_number}`,
    order_shipped: `Seu pedido ${order.order_number} está a caminho`,
  };

  const subject = subjectMap[eventType];
  const itemsText = order.items
    .map((item) => `• ${item.quantity}x ${item.product_name} (${item.variant_label}) — ${formatBRL(item.total_price_cents)}`)
    .join('\n');

  const trackingInfo = order.tracking_code ? `\nCódigo de rastreio: ${order.tracking_code}` : '';

  const textBody = [
    `Olá, ${order.customer_name}.`,
    '',
    headlineMap[eventType],
    '',
    'Resumo dos itens:',
    itemsText,
    '',
    `Subtotal: ${formatBRL(order.subtotal_cents)}`,
    `Frete (${order.shipping_method.toUpperCase()}): ${order.shipping_cents === 0 ? 'Grátis' : formatBRL(order.shipping_cents)}`,
    order.discount_cents > 0 ? `Desconto: -${formatBRL(order.discount_cents)}` : '',
    `Total: ${formatBRL(order.total_cents)}`,
    trackingInfo,
    '',
    `Endereço de entrega: ${order.shipping_street}, ${order.shipping_number} — ${order.shipping_city}/${order.shipping_state} · CEP ${order.shipping_cep}`,
    '',
    'Equipe BRASIL RURAL',
  ]
    .filter(Boolean)
    .join('\n');

  const htmlItems = order.items
    .map(
      (item) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #e5e7eb;">${escapeHtml(item.product_name)} (${escapeHtml(
          item.variant_label
        )}) × ${item.quantity}</td><td style="padding:8px 0;text-align:right;border-bottom:1px solid #e5e7eb;">${escapeHtml(
          formatBRL(item.total_price_cents)
        )}</td></tr>`
    )
    .join('');

  const htmlBody = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#111315;">
      <div style="background:#0B4F2C;color:#ffffff;padding:20px 24px;">
        <h1 style="margin:0;font-size:20px;letter-spacing:0.04em;">BRASIL RURAL</h1>
      </div>
      <div style="padding:24px;border:1px solid #e5e7eb;border-top:none;">
        <h2 style="margin:0 0 12px;font-size:18px;">${escapeHtml(headlineMap[eventType])}</h2>
        <p style="margin:0 0 16px;color:#4b5563;">Olá, ${escapeHtml(order.customer_name)}. Acompanhe os detalhes do seu pedido:</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">${htmlItems}</table>
        <p style="margin:16px 0 4px;font-size:14px;"><strong>Total: ${escapeHtml(formatBRL(order.total_cents))}</strong></p>
        ${
          order.tracking_code
            ? `<p style="margin:8px 0;font-size:14px;"><strong>Código de rastreio:</strong> ${escapeHtml(order.tracking_code)}</p>`
            : ''
        }
        <p style="margin:16px 0 0;font-size:12px;color:#6b7280;">Entrega em: ${escapeHtml(
          `${order.shipping_street}, ${order.shipping_number} — ${order.shipping_city}/${order.shipping_state} · CEP ${order.shipping_cep}`
        )}</p>
      </div>
    </div>
  `;

  let status = 'logged_sandbox';
  let provider = 'sandbox_log';

  if (GATEWAY_CONFIG.smtpConfigured) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'BRASIL RURAL <pedidos@brasilrural.com.br>',
        to: order.customer_email,
        subject,
        text: textBody,
        html: htmlBody,
      });
      status = 'sent_smtp';
      provider = 'nodemailer_smtp';
    } catch (err) {
      console.error('Erro ao enviar e-mail SMTP:', err);
      status = 'smtp_error_logged';
    }
  }

  db.prepare(
    `
    INSERT INTO email_logs (order_id, recipient_email, subject, body_preview, status, provider)
    VALUES (?, ?, ?, ?, ?, ?)
  `
  ).run(order.id, order.customer_email, subject, textBody, status, provider);
}
