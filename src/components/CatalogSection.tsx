import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useMemo } from 'react';
import type { Category, Product, StorefrontConfig } from '../types/store';
import { formatBRL } from '../utils/format';
import { ProductVisual } from './ProductVisual';

interface CatalogSectionProps {
  categories: Category[];
  products: Product[];
  config: StorefrontConfig;
  selectedCategory: string;
  searchQuery: string;
  selectedSize: string;
  selectedColor: string;
  inStockOnly: boolean;
  sortBy: string;
  loading: boolean;
  onCategoryChange: (slug: string) => void;
  onSearchChange: (q: string) => void;
  onSizeChange: (size: string) => void;
  onColorChange: (color: string) => void;
  onInStockChange: (val: boolean) => void;
  onSortChange: (sort: string) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onResetFilters: () => void;
}

export function CatalogSection({
  categories,
  products,
  config,
  selectedCategory,
  searchQuery,
  selectedSize,
  selectedColor,
  inStockOnly,
  sortBy,
  loading,
  onCategoryChange,
  onSearchChange,
  onSizeChange,
  onColorChange,
  onInStockChange,
  onSortChange,
  onOpenProduct,
  onQuickAdd,
  onResetFilters,
}: CatalogSectionProps) {
  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.variants.forEach((v) => set.add(v.size)));
    return Array.from(set);
  }, [products]);

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.variants.forEach((v) => set.add(v.color_name)));
    return Array.from(set);
  }, [products]);

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    searchQuery.trim().length > 0 ||
    selectedSize !== 'all' ||
    selectedColor !== 'all' ||
    inStockOnly;

  return (
    <section id="catalogo" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Cabeçalho da vitrine */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E5E7EB]">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#0B4F2C] mb-1">
            Vitrine Oficial
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111315]">
            Catálogo BRASIL RURAL
          </h2>
        </div>

        {/* Busca em tempo real */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar bota, chapéu, camisa..."
            aria-label="Buscar produtos no catálogo"
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-md text-[#111315] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#0B4F2C] focus:ring-1 focus:ring-[#0B4F2C]"
          />
        </div>
      </div>

      {/* Abas de Categorias (controles interativos) */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onCategoryChange('all')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
            selectedCategory === 'all'
              ? 'bg-[#0B4F2C] text-white'
              : 'bg-[#F3F4F2] text-[#374151] hover:bg-[#E5E7EB]'
          }`}
        >
          Todos os itens
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onCategoryChange(cat.slug)}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
              selectedCategory === cat.slug
                ? 'bg-[#0B4F2C] text-white'
                : 'bg-[#F3F4F2] text-[#374151] hover:bg-[#E5E7EB]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Barra secundária de atributos e ordenação */}
      <div className="mt-4 py-3 px-4 bg-[#F3F4F2] rounded-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filtros:
          </span>

          <select
            value={selectedSize}
            onChange={(e) => onSizeChange(e.target.value)}
            aria-label="Filtrar por tamanho"
            className="text-xs sm:text-sm bg-white border border-[#D1D5DB] rounded-md px-3 py-1.5 text-[#111315] focus:outline-none focus:border-[#0B4F2C]"
          >
            <option value="all">Tamanho: Todos</option>
            {availableSizes.map((s) => (
              <option key={s} value={s}>
                Tamanho {s}
              </option>
            ))}
          </select>

          <select
            value={selectedColor}
            onChange={(e) => onColorChange(e.target.value)}
            aria-label="Filtrar por cor"
            className="text-xs sm:text-sm bg-white border border-[#D1D5DB] rounded-md px-3 py-1.5 text-[#111315] focus:outline-none focus:border-[#0B4F2C]"
          >
            <option value="all">Cor: Todas</option>
            {availableColors.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-[#111315] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => onInStockChange(e.target.checked)}
              className="accent-[#0B4F2C] w-4 h-4 rounded"
            />
            <span>Pronta entrega</span>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0B4F2C] hover:underline whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              Limpar filtros
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 ml-auto">
          <span className="text-xs text-[#6B7280] tabular-nums">
            {products.length} {products.length === 1 ? 'produto' : 'produtos'}
          </span>
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            aria-label="Ordenar catálogo"
            className="text-xs sm:text-sm bg-white border border-[#D1D5DB] rounded-md px-3 py-1.5 text-[#111315] focus:outline-none focus:border-[#0B4F2C]"
          >
            <option value="featured">Destaques</option>
            <option value="price_asc">Menor preço</option>
            <option value="price_desc">Maior preço</option>
            <option value="newest">Mais recentes</option>
          </select>
        </div>
      </div>

      {/* Grid de produtos (3 colunas desktop, 2 tablet, 1 mobile) */}
      {loading ? (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-[#ECECE9]" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-24 bg-[#E5E7EB] rounded" />
                <div className="h-5 w-3/4 bg-[#E5E7EB] rounded" />
                <div className="h-4 w-1/2 bg-[#E5E7EB] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="mt-10 py-16 px-6 text-center bg-white border border-[#E5E7EB] rounded-lg">
          <p className="font-display text-lg font-semibold text-[#111315]">
            Nenhum produto encontrado para essa combinação de filtros.
          </p>
          <p className="text-sm text-[#6B7280] mt-2">
            Tente limpar a busca ou selecionar outra categoria.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 inline-flex items-center px-5 py-2.5 bg-[#0B4F2C] text-white text-sm font-medium rounded-md hover:bg-[#083D22] transition-colors"
          >
            Ver todo o catálogo
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => {
            const totalStock = product.total_stock ?? 0;
            const pixPrice = Math.round(product.price_cents * (1 - config.pixDiscountPercent / 100));
            const installmentPrice = Math.round(product.price_cents / config.maxInstallments);
            const firstAvailableVariant = product.variants.find((v) => v.stock > 0);

            return (
              <article
                key={product.id}
                className="group bg-white border border-[#E5E7EB] rounded-lg overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product)}
                    className="block w-full text-left focus-visible:outline-2 focus-visible:outline-[#0B4F2C]"
                  >
                    <div className="aspect-[4/3] bg-[#F3F4F2] overflow-hidden relative">
                      <ProductVisual
                        src={product.images[0] || ''}
                        alt={product.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                  </button>

                  <div className="p-5 pb-3">
                    {/* Metadados sem pílulas */}
                    <div className="flex items-center gap-2 text-xs text-[#6B7280] mb-1.5">
                      <span className="uppercase tracking-wider font-medium text-[#0B4F2C]">
                        {product.category_name}
                      </span>
                      {product.badge_text && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#111315] font-medium">{product.badge_text}</span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      className="text-left block w-full"
                    >
                      <h3 className="font-display text-lg font-semibold text-[#111315] group-hover:text-[#0B4F2C] transition-colors leading-snug">
                        {product.name}
                      </h3>
                    </button>
                    <p className="text-xs text-[#6B7280] mt-1 line-clamp-1">{product.subtitle}</p>

                    {/* Swatches limpos das cores disponíveis */}
                    <div className="mt-3 flex items-center gap-2 text-xs text-[#6B7280]">
                      <div className="flex items-center gap-1.5">
                        {Array.from(new Map(product.variants.map((v) => [v.color_name, v.color_hex])).entries()).map(
                          ([colorName, hex]) => (
                            <span
                              key={colorName}
                              title={colorName}
                              className="w-3.5 h-3.5 rounded-full border border-black/15 inline-block"
                              style={{ backgroundColor: hex }}
                            />
                          )
                        )}
                      </div>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {totalStock > 0 ? `${totalStock} em estoque` : 'Esgotado'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Rodapé alinhado do card */}
                <div className="px-5 pb-5 pt-3 border-t border-[#F3F4F2] flex items-end justify-between gap-3">
                  <div>
                    {product.compare_at_price_cents && product.compare_at_price_cents > product.price_cents && (
                      <p className="text-xs text-[#9CA3AF] line-through tabular-nums">
                        {formatBRL(product.compare_at_price_cents)}
                      </p>
                    )}
                    <p className="text-base font-bold text-[#111315] tabular-nums">
                      {formatBRL(product.price_cents)}
                    </p>
                    <p className="text-xs text-[#0B4F2C] font-medium tabular-nums">
                      {formatBRL(pixPrice)} no Pix · {config.maxInstallments}x de {formatBRL(installmentPrice)}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!firstAvailableVariant}
                    onClick={() => (firstAvailableVariant ? onQuickAdd(product) : onOpenProduct(product))}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                      firstAvailableVariant
                        ? 'bg-[#E5A913] hover:bg-[#CC940C] text-[#111315]'
                        : 'bg-[#E5E7EB] text-[#6B7280] cursor-not-allowed'
                    }`}
                  >
                    {firstAvailableVariant ? 'Comprar' : 'Esgotado'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
