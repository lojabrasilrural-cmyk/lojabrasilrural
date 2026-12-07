import type { StorefrontConfig } from '../types/store';

interface FooterProps {
  config: StorefrontConfig;
  onNavigateHome: (categorySlug?: string) => void;
  onOpenOrderLookup: () => void;
  onOpenAdmin: () => void;
}

export function Footer({ config, onNavigateHome, onOpenOrderLookup, onOpenAdmin }: FooterProps) {
  return (
    <footer className="bg-[#111315] text-white border-t border-[#1F2428] mt-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-white/10">
          <div className="md:col-span-2">
            <p className="font-display text-lg font-bold tracking-tight text-white">{config.brandName}</p>
            <p className="text-sm text-white/70 mt-3 max-w-md leading-relaxed">
              Vestuário country contemporâneo, calçados em couro legítimo e equipamentos para quem vive o campo e a cidade com autenticidade.
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E5A913] mb-3">Departamentos</p>
            <ul className="space-y-2 text-sm text-white/75">
              <li>
                <button type="button" onClick={() => onNavigateHome('botas-calcados')} className="hover:text-white transition-colors">
                  Botas &amp; Calçados
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigateHome('chapeus')} className="hover:text-white transition-colors">
                  Chapéus
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigateHome('camisaria-western')} className="hover:text-white transition-colors">
                  Camisaria Western
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigateHome('jaquetas-campo')} className="hover:text-white transition-colors">
                  Jaquetas &amp; Campo
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigateHome('cintos-acessorios')} className="hover:text-white transition-colors">
                  Cintos &amp; Acessórios
                </button>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E5A913] mb-3">Atendimento</p>
            <ul className="space-y-2 text-sm text-white/75">
              <li>
                <button type="button" onClick={onOpenOrderLookup} className="hover:text-white transition-colors">
                  Rastrear pedido
                </button>
              </li>
              <li>
                <button type="button" onClick={onOpenAdmin} className="hover:text-white transition-colors">
                  Painel Administrativo
                </button>
              </li>
              <li className="pt-1 text-white/60">{config.supportEmail}</li>
              <li className="text-white/60">WhatsApp: {config.supportWhatsapp}</li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/55">
          <p>© {new Date().getFullYear()} {config.brandName}. Todos os direitos reservados.</p>
          <p>Pagamentos protegidos · Envio nacional via Correios &amp; Transportadora</p>
        </div>
      </div>
    </footer>
  );
}
