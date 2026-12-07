import { PackageCheck, Search, X } from 'lucide-react';
import { useState } from 'react';
import type { Order } from '../types/store';
import {
  formatBRL,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../utils/format';

interface OrderLookupModalProps {
  open: boolean;
  initialOrderNumber?: string;
  onClose: () => void;
}

export function OrderLookupModal({ open, initialOrderNumber = '', onClose }: OrderLookupModalProps) {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);

  if (!open) return null;

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const params = new URLSearchParams({
        orderNumber: orderNumber.trim(),
        email: email.trim(),
      });
      const res = await fetch(`/api/orders/lookup?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Pedido não encontrado.');
      setOrder(data.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao consultar pedido.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-lg border border-[#E5E7EB] w-full max-w-lg p-6 z-10 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-[#0B4F2C]" />
            <h2 className="font-display text-lg font-bold text-[#111315]">Acompanhar pedido</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-[#6B7280] hover:text-[#111315]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleLookup} className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">Número do pedido</label>
            <input
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="Ex.: BR-2026-12345"
              className="w-full px-3.5 py-2 text-sm font-mono border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#0B4F2C]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">E-mail da compra</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@exemplo.com.br"
              className="w-full px-3.5 py-2 text-sm border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#0B4F2C]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#0B4F2C] hover:bg-[#083D22] text-white font-semibold text-sm py-2.5 rounded-md transition-colors"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'Consultando...' : 'Consultar pedido'}</span>
          </button>
        </form>

        {error && (
          <p className="mt-4 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] p-3 rounded-md font-medium">
            {error}
          </p>
        )}

        {order && (
          <div className="mt-5 pt-5 border-t border-[#E5E7EB] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-mono text-[#6B7280]">{order.order_number}</p>
                <p className="text-base font-bold text-[#111315]">
                  {ORDER_STATUS_LABELS[order.order_status] || order.order_status}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#6B7280]">
                  {PAYMENT_METHOD_LABELS[order.payment_method]} · {PAYMENT_STATUS_LABELS[order.payment_status]}
                </p>
                <p className="text-sm font-bold text-[#0B4F2C] tabular-nums">
                  {formatBRL(order.total_cents)}
                </p>
              </div>
            </div>

            {order.tracking_code && (
              <div className="bg-[#E9F3EE] text-[#0B4F2C] p-3 rounded-md text-xs font-medium">
                Código de rastreio: <strong className="font-mono">{order.tracking_code}</strong>
              </div>
            )}

            <div className="space-y-2 text-xs border-t border-[#E5E7EB] pt-3">
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span className="text-[#374151]">
                    {item.quantity}x {item.product_name} ({item.variant_label})
                  </span>
                  <span className="font-semibold tabular-nums">{formatBRL(item.total_price_cents)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
