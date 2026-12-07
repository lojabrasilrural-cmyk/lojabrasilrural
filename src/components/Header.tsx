import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import type { StorefrontConfig } from '../types/store';

interface HeaderProps {
  config: StorefrontConfig;
  cartCount: number;
  currentView: 'home' | 'pdp' | 'checkout' | 'admin';
  onNavigateHome: (categorySlug?: string) => void;
  onOpenCart: () => void;
  onOpenOrderLookup: () => void;
  onOpenAdmin: () => void;
}

export function Header({
  config,
  cartCount,
  currentView,
  onNavigateHome,
  onOpenCart,
  onOpenOrderLookup,
  onOpenAdmin,
}: HeaderProps) {
  const [promoVisible, setPromoVisible] = useState(config.promoBannerEnabled);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E5E7EB]">
      {promoVisible && config.promoBannerText && (
        <div className="bg-[#0B4F2C] text-white text-xs py-1.5 px-4 flex items-center justify-between gap-4">
          <div className="w-5 shrink-0 hidden sm:block" />
          <p className="text-center font-medium truncate">{config.promoBannerText}</p>
          <button
            type="button"
            onClick={() => setPromoVisible(false)}
            aria-label="Fechar aviso promocional"
            className="p-0.5 text-white/80 hover:text-white transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Bar Contract: 3 zonas exatas separadas por gap-8 */}
      <header className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zona 1: Wordmark único sem subtítulo ou badge */}
        <button
          type="button"
          onClick={() => onNavigateHome('all')}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#111315] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B4F2C]"
        >
          {config.brandName}
        </button>

        {/* Zona 2: 4-5 links de navegação limpos */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4B5563]">
          <button
            type="button"
            onClick={() => onNavigateHome('all')}
            className={`hover:text-[#0B4F2C] transition-colors whitespace-nowrap shrink-0 py-1 ${
              currentView === 'home' ? 'text-[#0B4F2C] font-semibold' : ''
            }`}
          >
            Catálogo
          </button>
          <button
            type="button"
            onClick={() => onNavigateHome('botas-calcados')}
            className="hover:text-[#0B4F2C] transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Botas
          </button>
          <button
            type="button"
            onClick={() => onNavigateHome('chapeus')}
            className="hover:text-[#0B4F2C] transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Chapéus
          </button>
          <button
            type="button"
            onClick={onOpenOrderLookup}
            className="hover:text-[#0B4F2C] transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Meus pedidos
          </button>
          <button
            type="button"
            onClick={onOpenAdmin}
            className={`hover:text-[#0B4F2C] transition-colors whitespace-nowrap shrink-0 py-1 ${
              currentView === 'admin' ? 'text-[#0B4F2C] font-semibold' : ''
            }`}
          >
            Painel Admin
          </button>
        </nav>

        {/* Zona 3: 1 ação primária */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 bg-[#E5A913] hover:bg-[#CC940C] text-[#111315] font-semibold text-sm px-4 py-2.5 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111315]"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">Sacola ({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Abrir menu"
            className="md:hidden p-2.5 text-[#111315] hover:bg-[#F3F4F2] rounded-md min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E5E7EB] bg-white px-4 py-3 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => {
              onNavigateHome('all');
              setMobileMenuOpen(false);
            }}
            className="text-left px-3 py-2.5 text-sm font-medium text-[#111315] hover:bg-[#F3F4F2] rounded-md"
          >
            Catálogo completo
          </button>
          <button
            type="button"
            onClick={() => {
              onNavigateHome('botas-calcados');
              setMobileMenuOpen(false);
            }}
            className="text-left px-3 py-2.5 text-sm font-medium text-[#111315] hover:bg-[#F3F4F2] rounded-md"
          >
            Botas &amp; Calçados
          </button>
          <button
            type="button"
            onClick={() => {
              onNavigateHome('chapeus');
              setMobileMenuOpen(false);
            }}
            className="text-left px-3 py-2.5 text-sm font-medium text-[#111315] hover:bg-[#F3F4F2] rounded-md"
          >
            Chapéus
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenOrderLookup();
              setMobileMenuOpen(false);
            }}
            className="text-left px-3 py-2.5 text-sm font-medium text-[#111315] hover:bg-[#F3F4F2] rounded-md"
          >
            Meus pedidos
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenAdmin();
              setMobileMenuOpen(false);
            }}
            className="text-left px-3 py-2.5 text-sm font-medium text-[#0B4F2C] hover:bg-[#F3F4F2] rounded-md"
          >
            Painel Administrativo
          </button>
        </div>
      )}
    </div>
  );
}
