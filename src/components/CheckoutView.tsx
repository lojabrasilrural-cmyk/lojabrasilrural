import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Lock,
  QrCode,
  Receipt,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  CartItem,
  Order,
  PaymentMethod,
  PaymentProvider,
  ShippingQuote,
  StorefrontConfig,
} from '../types/store';
import {
  formatBRL,
  maskCep,
  maskCpf,
  maskPhone,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../utils/format';
import { ProductVisual } from './ProductVisual';

interface CheckoutViewProps {
  items: CartItem[];
  config: StorefrontConfig;
  gateways: { stripeConfigured: boolean; mercadoPagoConfigured: boolean };
  onBackToStore: () => void;
  onOrderCreatedClearCart: () => void;
}

interface CreatedOrderState {
  order: Order;
  paymentSession: {
    provider: PaymentProvider;
    mode: 'live_api' | 'sandbox_simulator';
    externalId: string;
    checkoutUrl?: string;
    pixCopiaECola?: string;
    sandboxToken?: string;
  };
}

const BRAZILIAN_UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

export function CheckoutView({
  items,
  config,
  gateways,
  onBackToStore,
  onOrderCreatedClearCart,
}: CheckoutViewProps) {
  // Dados do cliente
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [phone, setPhone] = useState('');

  // Endereço
  const [cep, setCep] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [stateUf, setStateUf] = useState('SP');

  // Frete
  const [quotes, setQuotes] = useState<ShippingQuote[]>([]);
  const [selectedShipping, setSelectedShipping] = useState<'pac' | 'sedex' | 'express_agro'>('pac');
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState<string | null>(null);

  // Pagamento
  const [paymentProvider, setPaymentProvider] = useState<PaymentProvider>('mercadopago');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');

  // Submissão e resultado
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdState, setCreatedState] = useState<CreatedOrderState | null>(null);
  const [webhookLoading, setWebhookLoading] = useState(false);
  const [pixCopied, setPixCopied] = useState(false);

  const subtotalCents = items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
  const selectedQuote = quotes.find((q) => q.method === selectedShipping) ?? null;
  const shippingCents = selectedQuote ? selectedQuote.priceCents : 0;
  const discountCents =
    paymentMethod === 'pix' ? Math.round((subtotalCents * config.pixDiscountPercent) / 100) : 0;
  const totalCents = Math.max(0, subtotalCents - discountCents + shippingCents);

  const fetchShippingForCep = async (cepVal: string) => {
    const clean = cepVal.replace(/\D/g, '');
    if (clean.length !== 8 || items.length === 0) return;
    setShippingLoading(true);
    setShippingError(null);
    try {
      const res = await fetch('/api/shipping/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cep: clean,
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'CEP inválido');
      setQuotes(data.quotes);
    } catch (err) {
      setQuotes([]);
      setShippingError(err instanceof Error ? err.message : 'Erro ao calcular frete');
    } finally {
      setShippingLoading(false);
    }
  };

  useEffect(() => {
    if (cep.replace(/\D/g, '').length === 8) {
      fetchShippingForCep(cep);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cep]);

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (quotes.length === 0) {
      setFormError('Informe um CEP válido para calcular as opções de frete antes de concluir.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: { name, email, phone, cpf },
          address: {
            cep,
            street,
            number,
            complement,
            neighborhood,
            city,
            state: stateUf,
          },
          shippingMethod: selectedShipping,
          paymentProvider,
          paymentMethod,
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Não foi possível criar o pedido.');
      }

      setCreatedState(data as CreatedOrderState);
      onOrderCreatedClearCart();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao processar pedido.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTriggerSandboxWebhook = async (status: 'approved' | 'rejected') => {
    if (!createdState?.paymentSession.sandboxToken) return;
    setWebhookLoading(true);
    try {
      const res = await fetch('/api/webhooks/payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: createdState.order.order_number,
          externalId: createdState.paymentSession.externalId,
          status,
          sandboxToken: createdState.paymentSession.sandboxToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha no webhook');
      setCreatedState((prev) => (prev ? { ...prev, order: data.order } : null));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro no webhook');
    } finally {
      setWebhookLoading(false);
    }
  };

  const handleCopyPix = () => {
    if (!createdState?.paymentSession.pixCopiaECola) return;
    navigator.clipboard.writeText(createdState.paymentSession.pixCopiaECola);
    setPixCopied(true);
    setTimeout(() => setPixCopied(false), 2000);
  };

  // Tela Pós-Pedido (Pagamento & Confirmação)
  if (createdState) {
    const { order, paymentSession } = createdState;
    const isApproved = order.payment_status === 'approved';
    const isRejected = order.payment_status === 'rejected';

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-4 pb-6 border-b border-[#E5E7EB]">
            {isApproved ? (
              <CheckCircle2 className="w-8 h-8 text-[#0B4F2C] shrink-0 mt-0.5" />
            ) : isRejected ? (
              <AlertCircle className="w-8 h-8 text-[#B91C1C] shrink-0 mt-0.5" />
            ) : (
              <Receipt className="w-8 h-8 text-[#E5A913] shrink-0 mt-0.5" />
            )}
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-[#6B7280]">
                Pedido {order.order_number}
              </p>
              <h1 className="font-display text-2xl font-bold text-[#111315] mt-1">
                {isApproved
                  ? `Pedido ${order.order_number} confirmado — Preparando envio`
                  : isRejected
                  ? 'Pagamento recusado — Estoque estornado'
                  : 'Pedido registrado — Aguardando confirmação de pagamento'}
              </h1>
              <p className="text-sm text-[#4B5563] mt-1">
                Enviamos os detalhes para <strong>{order.customer_email}</strong>.
              </p>
            </div>
          </div>

          {/* Resumo de status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#F3F4F2] p-4 rounded-md text-sm">
            <div>
              <span className="text-xs text-[#6B7280] block">Status do pedido</span>
              <span className="font-semibold text-[#111315]">
                {ORDER_STATUS_LABELS[order.order_status] || order.order_status}
              </span>
            </div>
            <div>
              <span className="text-xs text-[#6B7280] block">Pagamento</span>
              <span className="font-semibold text-[#111315]">
                {PAYMENT_METHOD_LABELS[order.payment_method]} · {PAYMENT_STATUS_LABELS[order.payment_status]}
              </span>
            </div>
            <div>
              <span className="text-xs text-[#6B7280] block">Total</span>
              <span className="font-bold text-[#0B4F2C] tabular-nums">{formatBRL(order.total_cents)}</span>
            </div>
          </div>

          {/* Gateway Live Redirect ou Simulador Sandbox com Webhook Real */}
          {!isApproved && !isRejected && (
            <div className="border border-[#E5E7EB] rounded-lg p-5 space-y-4">
              {paymentSession.mode === 'live_api' && paymentSession.checkoutUrl ? (
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-[#111315]">
                    Finalize o pagamento no ambiente seguro do gateway ({paymentSession.provider}):
                  </p>
                  <a
                    href={paymentSession.checkoutUrl}
                    target="_top"
                    className="inline-flex items-center gap-2 bg-[#E5A913] hover:bg-[#CC940C] text-[#111315] font-semibold text-sm px-5 py-3 rounded-md"
                  >
                    <span>Pagar agora</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#0B4F2C]">
                      Ambiente Sandbox · Gateway {paymentSession.provider === 'stripe' ? 'Stripe' : 'Mercado Pago'}
                    </p>
                    <p className="text-sm text-[#4B5563] mt-1">
                      Confirme ou recuse o pagamento abaixo para disparar o webhook real em{' '}
                      <code className="font-mono text-xs bg-[#F3F4F2] px-1.5 py-0.5 rounded">
                        /api/webhooks/payment
                      </code>{' '}
                      e atualizar o pedido e o e-mail de confirmação.
                    </p>
                  </div>

                  {paymentSession.pixCopiaECola && (
                    <div className="bg-[#F3F4F2] p-4 rounded-md space-y-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#111315]">
                        <QrCode className="w-4 h-4 text-[#0B4F2C]" />
                        <span>Código Pix Copia e Cola (Sandbox)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={paymentSession.pixCopiaECola}
                          className="flex-1 text-xs font-mono bg-white border border-[#D1D5DB] rounded px-3 py-2 text-[#374151]"
                        />
                        <button
                          type="button"
                          onClick={handleCopyPix}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#111315] text-white rounded hover:bg-[#272A2E]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>{pixCopied ? 'Copiado' : 'Copiar'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={webhookLoading}
                      onClick={() => handleTriggerSandboxWebhook('approved')}
                      className="inline-flex items-center gap-2 bg-[#0B4F2C] hover:bg-[#083D22] text-white font-semibold text-sm px-5 py-2.5 rounded-md transition-colors min-h-[42px]"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{webhookLoading ? 'Processando...' : 'Confirmar pagamento (Webhook)'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={webhookLoading}
                      onClick={() => handleTriggerSandboxWebhook('rejected')}
                      className="inline-flex items-center gap-2 bg-white border border-[#D1D5DB] hover:border-[#B91C1C] text-[#B91C1C] font-semibold text-sm px-4 py-2.5 rounded-md transition-colors min-h-[42px]"
                    >
                      <span>Simular pagamento recusado</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Itens do pedido */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] mb-3">
              Itens do pedido
            </h2>
            <div className="divide-y divide-[#E5E7EB] border-t border-b border-[#E5E7EB]">
              {order.items.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-[#111315]">{item.product_name}</p>
                    <p className="text-xs text-[#6B7280]">
                      {item.variant_label} · SKU {item.sku} · Qtd: {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold text-[#111315] tabular-nums">
                    {formatBRL(item.total_price_cents)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-[#6B7280]">
              Entrega: {order.shipping_street}, {order.shipping_number} — {order.shipping_city}/{order.shipping_state} · CEP {order.shipping_cep}
            </p>
            <button
              type="button"
              onClick={onBackToStore}
              className="px-5 py-2.5 bg-[#E5A913] hover:bg-[#CC940C] text-[#111315] font-semibold text-sm rounded-md transition-colors"
            >
              Voltar à loja
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#111315]">Sua sacola está vazia</h1>
        <p className="text-sm text-[#6B7280] mt-2">
          Adicione produtos ao carrinho antes de seguir para o checkout.
        </p>
        <button
          type="button"
          onClick={onBackToStore}
          className="mt-6 px-6 py-3 bg-[#0B4F2C] text-white text-sm font-semibold rounded-md"
        >
          Explorar catálogo
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <button
        type="button"
        onClick={onBackToStore}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#4B5563] hover:text-[#0B4F2C] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Voltar para a loja</span>
      </button>

      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111315] mb-8">
        Finalizar compra
      </h1>

      <form onSubmit={handleCheckoutSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Coluna Esquerda: Formulários */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Dados do Cliente */}
          <section className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#111315]">
              01. Identificação do cliente
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#374151] mb-1">Nome completo *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: João Pedro Almeida"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#0B4F2C]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">E-mail *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@exemplo.com.br"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#0B4F2C]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">CPF *</label>
                <input
                  type="text"
                  required
                  value={cpf}
                  onChange={(e) => setCpf(maskCpf(e.target.value))}
                  placeholder="000.000.000-00"
                  maxLength={14}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-md font-mono focus:outline-none focus:border-[#0B4F2C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#374151] mb-1">WhatsApp / Telefone *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(maskPhone(e.target.value))}
                  placeholder="(16) 99999-0000"
                  maxLength={15}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-md font-mono focus:outline-none focus:border-[#0B4F2C]"
                />
              </div>
            </div>
          </section>

          {/* 2. Endereço e Frete */}
          <section className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#111315]">
              02. Endereço e entrega
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#374151] mb-1">CEP *</label>
                <input
                  type="text"
                  required
                  value={cep}
                  onChange={(e) => setCep(maskCep(e.target.value))}
                  placeholder="14010-000"
                  maxLength={9}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-md font-mono focus:outline-none focus:border-[#0B4F2C]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-[#374151] mb-1">Rua / Logradouro *</label>
                <input
                  type="text"
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Av. Presidente Vargas"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#0B4F2C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#374151] mb-1">Número *</label>
                <input
                  type="text"
                  required
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  placeholder="1200"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#0B4F2C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#374151] mb-1">Complemento</label>
                <input
                  type="text"
                  value={complement}
                  onChange={(e) => setComplement(e.target.value)}
                  placeholder="Apto / Fazenda"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#0B4F2C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#374151] mb-1">Bairro *</label>
                <input
                  type="text"
                  required
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Centro"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#0B4F2C]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-[#374151] mb-1">Cidade *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ribeirão Preto"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#0B4F2C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#374151] mb-1">Estado (UF) *</label>
                <select
                  value={stateUf}
                  onChange={(e) => setStateUf(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#D1D5DB] rounded-md bg-white focus:outline-none focus:border-[#0B4F2C]"
                >
                  {BRAZILIAN_UFS.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Opções de frete calculadas */}
            <div className="pt-3 border-t border-[#E5E7EB]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#374151] mb-2.5 flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#0B4F2C]" />
                <span>Modalidade de envio</span>
              </p>
              {shippingLoading ? (
                <p className="text-xs text-[#6B7280]">Calculando opções de entrega...</p>
              ) : shippingError ? (
                <p className="text-xs text-[#B91C1C] font-medium">{shippingError}</p>
              ) : quotes.length === 0 ? (
                <p className="text-xs text-[#6B7280]">
                  Preencha os 8 dígitos do CEP acima para exibir prazos e valores de frete.
                </p>
              ) : (
                <div className="space-y-2">
                  {quotes.map((q) => (
                    <label
                      key={q.method}
                      className={`flex items-center justify-between p-3.5 rounded-md border cursor-pointer transition-colors ${
                        selectedShipping === q.method
                          ? 'border-[#0B4F2C] bg-[#E9F3EE]'
                          : 'border-[#E5E7EB] hover:border-[#9CA3AF]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="shippingMethod"
                          value={q.method}
                          checked={selectedShipping === q.method}
                          onChange={() => setSelectedShipping(q.method)}
                          className="accent-[#0B4F2C]"
                        />
                        <div>
                          <p className="text-sm font-semibold text-[#111315]">
                            {q.label} ({q.carrier})
                          </p>
                          <p className="text-xs text-[#6B7280] tabular-nums">
                            {q.estimatedDaysMin} a {q.estimatedDaysMax} dias úteis · {q.regionName}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-[#0B4F2C] tabular-nums">
                        {q.isFree ? 'Grátis' : formatBRL(q.priceCents)}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 3. Pagamento */}
          <section className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#111315]">
              03. Pagamento
            </h2>

            <div>
              <p className="text-xs font-medium text-[#374151] mb-2">Gateway processador</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentProvider('mercadopago')}
                  className={`p-3 text-left rounded-md border transition-colors ${
                    paymentProvider === 'mercadopago'
                      ? 'border-[#0B4F2C] bg-[#E9F3EE]'
                      : 'border-[#D1D5DB] bg-white'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#111315]">Mercado Pago</p>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    {gateways.mercadoPagoConfigured ? 'Produção / API ativa' : 'Modo Sandbox'}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentProvider('stripe')}
                  className={`p-3 text-left rounded-md border transition-colors ${
                    paymentProvider === 'stripe'
                      ? 'border-[#0B4F2C] bg-[#E9F3EE]'
                      : 'border-[#D1D5DB] bg-white'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#111315]">Stripe</p>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    {gateways.stripeConfigured ? 'API Checkout ativa' : 'Modo Sandbox'}
                  </p>
                </button>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#374151] mb-2">Forma de pagamento</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pix')}
                  className={`p-3 text-left rounded-md border transition-colors ${
                    paymentMethod === 'pix' ? 'border-[#0B4F2C] bg-[#E9F3EE]' : 'border-[#D1D5DB]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#111315]">Pix</p>
                  <p className="text-xs text-[#0B4F2C] font-medium">
                    {config.pixDiscountPercent}% de desconto
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('credit_card')}
                  className={`p-3 text-left rounded-md border transition-colors ${
                    paymentMethod === 'credit_card'
                      ? 'border-[#0B4F2C] bg-[#E9F3EE]'
                      : 'border-[#D1D5DB]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#111315]">Cartão</p>
                  <p className="text-xs text-[#6B7280]">Até {config.maxInstallments}x sem juros</p>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('boleto')}
                  className={`p-3 text-left rounded-md border transition-colors ${
                    paymentMethod === 'boleto' ? 'border-[#0B4F2C] bg-[#E9F3EE]' : 'border-[#D1D5DB]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#111315]">Boleto</p>
                  <p className="text-xs text-[#6B7280]">Compensação em 1-2 dias</p>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Coluna Direita: Resumo do Pedido */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#111315]">Resumo do pedido</h2>

          <div className="divide-y divide-[#E5E7EB] max-h-72 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.variantId} className="py-3 flex items-center gap-3">
                <div className="w-14 h-14 rounded bg-[#F3F4F2] border border-[#E5E7EB] overflow-hidden shrink-0">
                  <ProductVisual src={item.image} alt={item.name} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#111315] truncate">{item.name}</p>
                  <p className="text-xs text-[#6B7280]">
                    {item.size} · {item.colorName} · Qtd {item.quantity}
                  </p>
                </div>
                <span className="text-sm font-semibold text-[#111315] tabular-nums">
                  {formatBRL(item.unitPriceCents * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E5E7EB] space-y-2 text-sm">
            <div className="flex justify-between text-[#4B5563]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatBRL(subtotalCents)}</span>
            </div>
            <div className="flex justify-between text-[#4B5563]">
              <span>Frete ({selectedQuote ? selectedQuote.label : 'a calcular'})</span>
              <span className="tabular-nums">
                {!selectedQuote ? '—' : shippingCents === 0 ? 'Grátis' : formatBRL(shippingCents)}
              </span>
            </div>
            {discountCents > 0 && (
              <div className="flex justify-between text-[#0B4F2C] font-medium">
                <span>Desconto Pix ({config.pixDiscountPercent}%)</span>
                <span className="tabular-nums">-{formatBRL(discountCents)}</span>
              </div>
            )}
            <div className="pt-3 border-t border-[#E5E7EB] flex justify-between items-baseline">
              <span className="font-semibold text-[#111315]">Total</span>
              <span className="text-2xl font-bold text-[#111315] tabular-nums">
                {formatBRL(totalCents)}
              </span>
            </div>
          </div>

          {formError && (
            <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#B91C1C] font-medium">
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#E5A913] hover:bg-[#CC940C] disabled:opacity-60 text-[#111315] font-semibold text-sm px-6 py-3.5 rounded-md transition-colors min-h-[46px]"
          >
            <CreditCard className="w-4 h-4" />
            <span>{submitting ? 'Processando pedido...' : 'Confirmar e ir para pagamento'}</span>
          </button>

          <p className="text-xs text-[#6B7280] flex items-center justify-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#0B4F2C]" />
            <span>Reserva automática de estoque e ambiente criptografado</span>
          </p>
        </aside>
      </form>
    </div>
  );
}
