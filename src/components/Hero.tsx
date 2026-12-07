import { ArrowRight, ShieldCheck, Truck, CreditCard, Award } from 'lucide-react';
import type { StorefrontConfig } from '../types/store';
import { formatBRL } from '../utils/format';

interface HeroProps {
  config: StorefrontConfig;
  onExploreCatalog: () => void;
}

export function Hero({ config, onExploreCatalog }: HeroProps) {
  return (
    <section className="bg-white border-b border-[#E5E7EB]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Coluna editorial esquerda */}
          <div className="lg:col-span-5 bg-[#0B4F2C] text-white rounded-lg p-7 sm:p-10 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium tracking-wider uppercase text-[#E5A913] mb-4">
                {config.heroKicker}
              </p>
              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.08] mb-5"
                style={{ fontSize: 'clamp(2rem, 3.4vw, 3rem)', textWrap: 'balance' }}
              >
                {config.heroTitle}
              </h1>
              <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-md mb-8">
                {config.heroSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onExploreCatalog}
                className="inline-flex items-center gap-2.5 bg-[#E5A913] hover:bg-[#CC940C] text-[#111315] font-semibold text-sm px-6 py-3.5 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <span>{config.heroCtaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-white/80">
                Envio imediato · Garantia nacional
              </span>
            </div>
          </div>

          {/* Coluna visual direita (16:9 / full height) */}
          <div className="lg:col-span-7 relative rounded-lg overflow-hidden bg-[#ECECE9] min-h-[300px] sm:min-h-[380px] lg:min-h-[440px]">
            <img
              src={config.heroImage}
              alt="Campanha BRASIL RURAL moda country contemporânea"
              referrerPolicy="no-referrer"
              className="w-full h-full lg:h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-white">
              <div>
                <p className="text-xs text-white/80">Seleção em destaque</p>
                <p className="font-display text-base sm:text-lg font-semibold">
                  Couro legítimo, sarja 260g e feltro 20X
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Faixa de garantias em largura total abaixo do split hero */}
        <div className="mt-8 pt-6 border-t border-[#E5E7EB] grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-[#0B4F2C] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#111315]">Frete grátis nacional</p>
              <p className="text-xs text-[#6B7280] mt-0.5 tabular-nums">
                Via PAC acima de {formatBRL(config.freeShippingThresholdCents)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <CreditCard className="w-5 h-5 text-[#0B4F2C] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#111315]">
                {config.pixDiscountPercent}% OFF no Pix
              </p>
              <p className="text-xs text-[#6B7280] mt-0.5 tabular-nums">
                Ou em até {config.maxInstallments}x sem juros no cartão
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Award className="w-5 h-5 text-[#0B4F2C] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#111315]">Matéria-prima certificada</p>
              <p className="text-xs text-[#6B7280] mt-0.5">Couro legítimo e algodão nacional</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#0B4F2C] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#111315]">Primeira troca fácil</p>
              <p className="text-xs text-[#6B7280] mt-0.5">Até 30 dias após o recebimento</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
