import type { StorefrontConfig } from '../types/store';

interface EditorialCraftSectionProps {
  config: StorefrontConfig;
  onSelectCategory: (slug: string) => void;
}

export function EditorialCraftSection({ config, onSelectCategory }: EditorialCraftSectionProps) {
  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="bg-[#F3F4F2] border border-[#E5E7EB] rounded-lg p-7 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0B4F2C] mb-2">
            Padrão BRASIL RURAL
          </p>
          <h2
            className="font-display text-2xl sm:text-3xl font-bold text-[#111315] leading-tight mb-4"
            style={{ textWrap: 'balance' }}
          >
            {config.editorialTitle}
          </h2>
          <p className="text-sm sm:text-base text-[#4B5563] leading-relaxed max-w-2xl">
            {config.editorialBody}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onSelectCategory('botas-calcados')}
              className="px-4 py-2.5 text-xs sm:text-sm font-semibold bg-[#0B4F2C] text-white rounded-md hover:bg-[#083D22] transition-colors min-h-[40px]"
            >
              Ver botas texanas
            </button>
            <button
              type="button"
              onClick={() => onSelectCategory('jaquetas-campo')}
              className="px-4 py-2.5 text-xs sm:text-sm font-semibold bg-white border border-[#D1D5DB] text-[#111315] rounded-md hover:border-[#111315] transition-colors min-h-[40px]"
            >
              Ver linha de campo
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-2 gap-4">
          <div className="bg-white border border-[#E5E7EB] rounded-lg p-5">
            <p className="font-display text-2xl font-bold text-[#0B4F2C] tabular-nums">2,2 mm</p>
            <p className="text-xs font-semibold text-[#111315] mt-1">Couro bovino selecionado</p>
            <p className="text-xs text-[#6B7280] mt-1">Curtimento resistente à umidade do campo.</p>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-lg p-5">
            <p className="font-display text-2xl font-bold text-[#0B4F2C] tabular-nums">260 g/m²</p>
            <p className="text-xs font-semibold text-[#111315] mt-1">Sarja pesada brasileira</p>
            <p className="text-xs text-[#6B7280] mt-1">Algodão respirável de alta gramatura.</p>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-lg p-5">
            <p className="font-display text-2xl font-bold text-[#0B4F2C] tabular-nums">100%</p>
            <p className="text-xs font-semibold text-[#111315] mt-1">Ferragens em latão</p>
            <p className="text-xs text-[#6B7280] mt-1">Fivelas e botões anticorrosão.</p>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-lg p-5">
            <p className="font-display text-2xl font-bold text-[#0B4F2C] tabular-nums">30 dias</p>
            <p className="text-xs font-semibold text-[#111315] mt-1">Primeira troca sem custo</p>
            <p className="text-xs text-[#6B7280] mt-1">Ajuste de numeração descomplicado.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
