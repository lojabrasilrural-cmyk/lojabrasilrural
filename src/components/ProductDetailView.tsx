import { ArrowLeft, Check, Minus, Plus, ShieldCheck, Truck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Product, ShippingQuote, StorefrontConfig } from '../types/store';
import { formatBRL, maskCep } from '../utils/format';
import { ProductVisual } from './ProductVisual';

interface ProductDetailViewProps {
  product: Product;
  config: StorefrontConfig;
  onBack: () => void;
  onAddToCart: (product: Product, variantId: number, quantity: number) => void;
}

export function ProductDetailView({ product, config, onBack, onAddToCart }: ProductDetailViewProps) {
  const uniqueColors = useMemo(() => {
    const map = new Map<string, string>();
    product.variants.forEach((v) => map.set(v.color_name, v.color_hex));
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [product.variants]);

  const firstInStock = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
  const [selectedColor, setSelectedColor] = useState(firstInStock?.color_name || '');
  const [selectedVariantId, setSelectedVariantId] = useState<number>(firstInStock?.id || 0);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  // Simulador de frete na página do produto
  const [cepInput, setCepInput] = useState('');
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState<string | null>(null);
  const [shippingQuotes, setShippingQuotes] = useState<ShippingQuote[] | null>(null);

  useEffect(() => {
    const first = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
    setSelectedColor(first?.color_name || '');
    setSelectedVariantId(first?.id || 0);
    setQuantity(1);
    setAddedFeedback(false);
  }, [product]);

  const variantsForColor = useMemo(
    () => product.variants.filter((v) => v.color_name === selectedColor),
    [product.variants, selectedColor]
  );

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? variantsForColor[0] ?? product.variants[0];

  const unitPrice = activeVariant?.price_override_cents ?? product.price_cents;
  const pixPrice = Math.round(unitPrice * (1 - config.pixDiscountPercent / 100));
  const maxStock = activeVariant?.stock ?? 0;

  const handleSelectColor = (colorName: string) => {
    setSelectedColor(colorName);
    const matching = product.variants.filter((v) => v.color_name === colorName);
    const inStock = matching.find((v) => v.stock > 0) ?? matching[0];
    if (inStock) {
      setSelectedVariantId(inStock.id);
      setQuantity(1);
    }
  };

  const handleAdd = () => {
    if (!activeVariant || activeVariant.stock <= 0) return;
    onAddToCart(product, activeVariant.id, Math.min(quantity, activeVariant.stock));
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleQuoteShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVariant) return;
    setShippingLoading(true);
    setShippingError(null);
    try {
      const res = await fetch('/api/shipping/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cep: cepInput,
          items: [{ variantId: activeVariant.id, quantity }],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao calcular frete.');
      setShippingQuotes(data.quotes);
    } catch (err) {
      setShippingError(err instanceof Error ? err.message : 'Erro ao calcular frete.');
      setShippingQuotes(null);
    } finally {
      setShippingLoading(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#4B5563] hover:text-[#0B4F2C] transition-colors mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Voltar ao catálogo</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Coluna Esquerda: Galeria e especificações técnicas */}
        <div className="lg:col-span-7 space-y-6">
          <div className="aspect-[4/3] bg-[#F3F4F2] border border-[#E5E7EB] rounded-lg overflow-hidden">
            <ProductVisual
              src={product.images[0] || ''}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Ficha Técnica limpa */}
          <div className="bg-white border border-[#E5E7EB] rounded-lg p-6">
            <h2 className="font-display text-lg font-semibold text-[#111315] mb-3">
              Detalhes e construção
            </h2>
            <p className="text-sm text-[#4B5563] leading-relaxed mb-5">{product.description}</p>
            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E5E7EB] text-sm">
              <div>
                <dt className="text-xs text-[#6B7280] uppercase tracking-wider">Material</dt>
                <dd className="font-medium text-[#111315] mt-1">{product.material}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#6B7280] uppercase tracking-wider">Modelagem</dt>
                <dd className="font-medium text-[#111315] mt-1">{product.fit}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#6B7280] uppercase tracking-wider">Origem</dt>
                <dd className="font-medium text-[#111315] mt-1">{product.origin}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Coluna Direita: Módulo Contíguo de Compra (Sticky) */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E5E7EB] rounded-lg p-6 sm:p-7 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#6B7280] mb-1.5">
              <span className="uppercase tracking-wider font-semibold text-[#0B4F2C]">
                {product.category_name}
              </span>
              {activeVariant && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{activeVariant.sku}</span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111315] leading-tight">
              {product.name}
            </h1>
            <p className="text-sm text-[#6B7280] mt-1">{product.subtitle}</p>
          </div>

          {/* Preço e condições */}
          <div className="pt-4 border-t border-[#E5E7EB]">
            {product.compare_at_price_cents && product.compare_at_price_cents > unitPrice && (
              <p className="text-sm text-[#9CA3AF] line-through tabular-nums">
                De {formatBRL(product.compare_at_price_cents)}
              </p>
            )}
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-bold text-[#111315] tabular-nums">
                {formatBRL(unitPrice)}
              </span>
            </div>
            <p className="text-sm text-[#0B4F2C] font-semibold mt-1 tabular-nums">
              {formatBRL(pixPrice)} à vista no Pix ({config.pixDiscountPercent}% OFF)
            </p>
            <p className="text-xs text-[#6B7280] mt-0.5 tabular-nums">
              ou em até {config.maxInstallments}x de {formatBRL(Math.round(unitPrice / config.maxInstallments))} sem juros
            </p>
          </div>

          {/* Seletor de Cor */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#374151] mb-2.5">
              Cor: <span className="text-[#111315] font-bold">{selectedColor}</span>
            </p>
            <div className="flex flex-wrap gap-2.5">
              {uniqueColors.map((color) => (
                <button
                  key={color.name}
                  type="button"
                  onClick={() => handleSelectColor(color.name)}
                  className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border transition-colors min-h-[40px] ${
                    selectedColor === color.name
                      ? 'border-[#0B4F2C] bg-[#E9F3EE] text-[#0B4F2C]'
                      : 'border-[#D1D5DB] bg-white text-[#374151] hover:border-[#111315]'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: color.hex }}
                  />
                  <span>{color.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Seletor de Tamanho */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#374151]">
                Tamanho
              </p>
              <span className="text-xs text-[#6B7280] tabular-nums">
                {maxStock > 0 ? `${maxStock} unidades disponíveis` : 'Indisponível neste tamanho'}
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {variantsForColor.map((variant) => {
                const isSelected = variant.id === activeVariant?.id;
                const out = variant.stock <= 0;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={out}
                    onClick={() => {
                      setSelectedVariantId(variant.id);
                      setQuantity(1);
                    }}
                    className={`py-2.5 px-3 text-xs font-semibold rounded-md border transition-colors min-h-[42px] ${
                      out
                        ? 'border-[#E5E7EB] bg-[#F3F4F2] text-[#9CA3AF] line-through cursor-not-allowed'
                        : isSelected
                        ? 'border-[#0B4F2C] bg-[#0B4F2C] text-white'
                        : 'border-[#D1D5DB] bg-white text-[#111315] hover:border-[#0B4F2C]'
                    }`}
                  >
                    {variant.size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantidade + Botão Comprar */}
          <div className="flex items-stretch gap-3 pt-2">
            <div className="inline-flex items-center border border-[#D1D5DB] rounded-md bg-white">
              <button
                type="button"
                aria-label="Diminuir quantidade"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3 py-2.5 text-[#111315] disabled:text-[#9CA3AF] hover:bg-[#F3F4F2] min-h-[44px]"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center text-sm font-semibold tabular-nums">{quantity}</span>
              <button
                type="button"
                aria-label="Aumentar quantidade"
                disabled={quantity >= maxStock}
                onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                className="px-3 py-2.5 text-[#111315] disabled:text-[#9CA3AF] hover:bg-[#F3F4F2] min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={maxStock <= 0}
              onClick={handleAdd}
              className={`flex-1 inline-flex items-center justify-center gap-2 font-semibold text-sm px-6 py-3 rounded-md transition-colors min-h-[44px] ${
                maxStock <= 0
                  ? 'bg-[#E5E7EB] text-[#6B7280] cursor-not-allowed'
                  : addedFeedback
                  ? 'bg-[#0B4F2C] text-white'
                  : 'bg-[#E5A913] hover:bg-[#CC940C] text-[#111315]'
              }`}
            >
              {addedFeedback ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Adicionado à sacola</span>
                </>
              ) : maxStock > 0 ? (
                <span>Adicionar à sacola</span>
              ) : (
                <span>Produto esgotado</span>
              )}
            </button>
          </div>

          {/* Calculadora de Frete por CEP */}
          <div className="pt-5 border-t border-[#E5E7EB]">
            <form onSubmit={handleQuoteShipping} className="space-y-2.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#374151]">
                Calcular prazo e frete
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={cepInput}
                  onChange={(e) => setCepInput(maskCep(e.target.value))}
                  placeholder="00000-000"
                  maxLength={9}
                  className="flex-1 px-3.5 py-2 text-sm border border-[#D1D5DB] rounded-md font-mono focus:outline-none focus:border-[#0B4F2C]"
                />
                <button
                  type="submit"
                  disabled={shippingLoading}
                  className="px-4 py-2 text-xs font-semibold bg-[#111315] text-white rounded-md hover:bg-[#272A2E] transition-colors whitespace-nowrap min-h-[40px]"
                >
                  {shippingLoading ? 'Calculando...' : 'Calcular'}
                </button>
              </div>
            </form>

            {shippingError && (
              <p className="mt-2 text-xs text-[#B91C1C] font-medium">{shippingError}</p>
            )}

            {shippingQuotes && (
              <div className="mt-3 space-y-2">
                {shippingQuotes.map((q) => (
                  <div
                    key={q.method}
                    className="flex items-center justify-between text-xs py-2 border-b border-[#F3F4F2] last:border-none"
                  >
                    <div>
                      <p className="font-semibold text-[#111315]">
                        {q.label} · {q.carrier}
                      </p>
                      <p className="text-[#6B7280] tabular-nums">
                        {q.estimatedDaysMin} a {q.estimatedDaysMax} dias úteis ({q.regionName})
                      </p>
                    </div>
                    <span className="font-bold text-[#0B4F2C] tabular-nums">
                      {q.isFree ? 'Grátis' : formatBRL(q.priceCents)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex items-center gap-4 text-xs text-[#6B7280]">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#0B4F2C]" />
                Envio segurado
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0B4F2C]" />
                Troca garantida em 30 dias
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
