import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, StorefrontConfig } from '../types/store';
import { formatBRL } from '../utils/format';
import { ProductVisual } from './ProductVisual';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  config: StorefrontConfig;
  onClose: () => void;
  onUpdateQty: (variantId: number, delta: number) => void;
  onRemoveItem: (variantId: number) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  config,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotalCents = items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
  const remainingForFreeShipping = Math.max(0, config.freeShippingThresholdCents - subtotalCents);
  const freeShippingProgress = Math.min(
    100,
    Math.round((subtotalCents / config.freeShippingThresholdCents) * 100)
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Sacola de compras">
      <div className="fixed inset-0 bg-black/45" onClick={onClose} />

      <aside className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col z-10">
        {/* Cabeçalho */}
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#0B4F2C]" />
            <h2 className="font-display text-lg font-bold text-[#111315]">Sua sacola</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar sacola"
            className="p-2 text-[#6B7280] hover:text-[#111315] rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progresso de Frete Grátis */}
        {items.length > 0 && (
          <div className="px-6 py-3 bg-[#F3F4F2] border-b border-[#E5E7EB]">
            <p className="text-xs font-medium text-[#111315] tabular-nums">
              {remainingForFreeShipping === 0
                ? 'Você ganhou frete grátis via PAC para este pedido.'
                : `Faltam ${formatBRL(remainingForFreeShipping)} para frete grátis via PAC.`}
            </p>
            <div className="mt-2 h-1.5 w-full bg-[#D1D5DB] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0B4F2C] transition-all duration-300"
                style={{ width: `${freeShippingProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Itens */}
        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-[#E5E7EB]">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag className="w-10 h-10 text-[#9CA3AF] mb-3" strokeWidth={1.5} />
              <p className="font-display text-base font-semibold text-[#111315]">
                Sua sacola está vazia
              </p>
              <p className="text-sm text-[#6B7280] mt-1 max-w-xs">
                Escolha botas, chapéus ou camisas no catálogo para iniciar seu pedido.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.variantId} className="py-4 flex gap-4">
                <div className="w-20 h-20 rounded-md bg-[#F3F4F2] border border-[#E5E7EB] overflow-hidden shrink-0">
                  <ProductVisual src={item.image} alt={item.name} className="w-full h-full object-cover" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[#111315] leading-snug">{item.name}</p>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.variantId)}
                      aria-label={`Remover ${item.name}`}
                      className="text-[#9CA3AF] hover:text-[#B91C1C] p-1 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-[#6B7280] mt-0.5">
                    {item.size} · {item.colorName}
                  </p>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#D1D5DB] rounded-md">
                      <button
                        type="button"
                        aria-label="Reduzir quantidade"
                        onClick={() => onUpdateQty(item.variantId, -1)}
                        className="px-2.5 py-1 text-[#111315] hover:bg-[#F3F4F2]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Aumentar quantidade"
                        disabled={item.quantity >= item.maxStock}
                        onClick={() => onUpdateQty(item.variantId, 1)}
                        className="px-2.5 py-1 text-[#111315] disabled:text-[#9CA3AF] hover:bg-[#F3F4F2]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className="text-sm font-bold text-[#111315] tabular-nums">
                      {formatBRL(item.unitPriceCents * item.quantity)}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Rodapé do Carrinho */}
        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E5E7EB] bg-[#FAFAFA] space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#4B5563]">Subtotal</span>
              <span className="text-lg font-bold text-[#111315] tabular-nums">
                {formatBRL(subtotalCents)}
              </span>
            </div>
            <p className="text-xs text-[#6B7280] tabular-nums">
              Frete e desconto de {config.pixDiscountPercent}% no Pix calculados no checkout.
            </p>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#E5A913] hover:bg-[#CC940C] text-[#111315] font-semibold text-sm px-6 py-3.5 rounded-md transition-colors min-h-[44px]"
            >
              <span>Finalizar compra</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
