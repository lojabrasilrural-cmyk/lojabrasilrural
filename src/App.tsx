import { useCallback, useEffect, useState } from 'react';
import { CartDrawer } from './components/CartDrawer';
import { CatalogSection } from './components/CatalogSection';
import { CheckoutView } from './components/CheckoutView';
import { EditorialCraftSection } from './components/EditorialCraftSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { OrderLookupModal } from './components/OrderLookupModal';
import { ProductDetailView } from './components/ProductDetailView';
import { AdminPanel } from './components/AdminPanel';
import type { CartItem, Category, Product, StorefrontConfig } from './types/store';
import { updatePageMeta } from './utils/format';

const CART_STORAGE_KEY = 'brasil_rural_cart_v1';

const FALLBACK_CONFIG: StorefrontConfig = {
  brandName: 'BRASIL RURAL',
  promoBannerText: 'Frete grátis via PAC acima de R$ 499,00 · 5% de desconto no Pix · Parcele em até 6x sem juros',
  promoBannerEnabled: true,
  heroKicker: 'Coleção Cerrado & Campo · Edição 2026',
  heroTitle: 'Vestuário country com corte contemporâneo.',
  heroSubtitle:
    'Botas em couro legítimo, camisaria em sarja pesada e chapéus estruturados feitos para a rotina do agronegócio e a cidade.',
  heroCtaLabel: 'Explorar catálogo',
  heroImage: '/src/assets/images/hero_brasil_rural_1796609886010.jpg',
  editorialTitle: 'Construção para durar além da safra.',
  editorialBody:
    'Cada peça da BRASIL RURAL une matéria-prima nacional certificada com modelagem precisa e acabamento limpo.',
  freeShippingThresholdCents: 49900,
  pixDiscountPercent: 5,
  maxInstallments: 6,
  supportEmail: 'atendimento@brasilrural.com.br',
  supportWhatsapp: '(16) 99999-0000',
};

type ViewMode = 'home' | 'pdp' | 'checkout' | 'admin';

export default function App() {
  const [view, setView] = useState<ViewMode>('home');
  const [config, setConfig] = useState<StorefrontConfig>(FALLBACK_CONFIG);
  const [gateways, setGateways] = useState({ stripeConfigured: false, mercadoPagoConfigured: false });
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // Filtros do catálogo
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSize, setSelectedSize] = useState('all');
  const [selectedColor, setSelectedColor] = useState('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState('featured');

  // Carrinho persistente
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);

  // Consulta de pedido
  const [orderLookupOpen, setOrderLookupOpen] = useState(false);
  const [lookupOrderInitial, setLookupOrderInitial] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignora erro de quota do navegador
    }
  }, [cart]);

  const loadStoreBootstrap = useCallback(async () => {
    const [cfgRes, catRes] = await Promise.all([fetch('/api/store/config'), fetch('/api/categories')]);
    if (cfgRes.ok) {
      const cfgData = await cfgRes.json();
      setConfig(cfgData.config);
      setGateways(cfgData.gateways);
    }
    if (catRes.ok) {
      const catData = await catRes.json();
      setCategories(catData.categories);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const params = new URLSearchParams();
      if (selectedCategory !== 'all') params.set('category', selectedCategory);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (selectedSize !== 'all') params.set('size', selectedSize);
      if (selectedColor !== 'all') params.set('color', selectedColor);
      if (inStockOnly) params.set('inStock', '1');
      if (sortBy) params.set('sort', sortBy);

      const res = await fetch(`/api/products?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products);
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, [selectedCategory, searchQuery, selectedSize, selectedColor, inStockOnly, sortBy]);

  useEffect(() => {
    loadStoreBootstrap();
  }, [loadStoreBootstrap]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Sincronização inicial de rota legível e retorno de pagamento (?pedido=...)
  useEffect(() => {
    const syncFromUrl = async () => {
      const path = window.location.pathname;
      const params = new URLSearchParams(window.location.search);
      const pedidoParam = params.get('pedido');
      if (pedidoParam) {
        setLookupOrderInitial(pedidoParam);
        setOrderLookupOpen(true);
      }

      if (path === '/admin') {
        setView('admin');
      } else if (path === '/checkout') {
        setView('checkout');
      } else if (path.startsWith('/produto/')) {
        const slug = path.replace('/produto/', '');
        const res = await fetch(`/api/products/${encodeURIComponent(slug)}`);
        if (res.ok) {
          const data = await res.json();
          setActiveProduct(data.product);
          setView('pdp');
        }
      } else {
        setView('home');
      }
    };

    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  // SEO dinâmico por página
  useEffect(() => {
    if (view === 'pdp' && activeProduct) {
      updatePageMeta(
        `${activeProduct.name} | ${config.brandName}`,
        `${activeProduct.subtitle}. ${activeProduct.description.slice(0, 130)}`
      );
    } else if (view === 'checkout') {
      updatePageMeta(`Finalizar compra | ${config.brandName}`, 'Checkout seguro com frete calculado e pagamento via Pix ou cartão.');
    } else if (view === 'admin') {
      updatePageMeta(`Painel Administrativo | ${config.brandName}`, 'Gestão de produtos, estoque, pedidos e envios.');
    } else {
      updatePageMeta(
        `${config.brandName} — Moda Country, Western Wear & Agro`,
        'Botas texanas em couro legítimo, chapéus estruturados, camisaria western, jaquetas de campo e acessórios.'
      );
    }
  }, [view, activeProduct, config.brandName]);

  const navigateTo = (nextView: ViewMode, url: string) => {
    window.history.pushState({}, '', url);
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateHome = (categorySlug?: string) => {
    if (categorySlug) {
      setSelectedCategory(categorySlug);
    }
    navigateTo('home', '/');
    if (categorySlug && categorySlug !== 'all') {
      setTimeout(() => {
        document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    }
  };

  const handleOpenProduct = (product: Product) => {
    setActiveProduct(product);
    navigateTo('pdp', `/produto/${product.slug}`);
  };

  const handleAddToCart = (product: Product, variantId: number, quantity: number) => {
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant || variant.stock <= 0) return;

    const unitPriceCents = variant.price_override_cents ?? product.price_cents;

    setCart((prev) => {
      const existing = prev.find((item) => item.variantId === variantId);
      if (existing) {
        const nextQty = Math.min(variant.stock, existing.quantity + quantity);
        return prev.map((item) =>
          item.variantId === variantId ? { ...item, quantity: nextQty, maxStock: variant.stock } : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId: variant.id,
          slug: product.slug,
          name: product.name,
          sku: variant.sku,
          size: variant.size,
          colorName: variant.color_name,
          colorHex: variant.color_hex,
          unitPriceCents,
          quantity: Math.min(quantity, variant.stock),
          maxStock: variant.stock,
          image: product.images[0] || '',
        },
      ];
    });
    setCartOpen(true);
  };

  const handleQuickAdd = (product: Product) => {
    const firstAvailable = product.variants.find((v) => v.stock > 0);
    if (firstAvailable) {
      handleAddToCart(product, firstAvailable.id, 1);
    }
  };

  const handleUpdateCartQty = (variantId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.variantId !== variantId) return item;
          const nextQty = Math.min(item.maxStock, item.quantity + delta);
          return nextQty <= 0 ? null : { ...item, quantity: nextQty };
        })
        .filter((item): item is CartItem => item !== null)
    );
  };

  const handleRemoveCartItem = (variantId: number) => {
    setCart((prev) => prev.filter((item) => item.variantId !== variantId));
  };

  const handleClearCart = () => {
    setCart([]);
    loadProducts();
  };

  const cartTotalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111315]">
      <Header
        config={config}
        cartCount={cartTotalItems}
        currentView={view}
        onNavigateHome={handleNavigateHome}
        onOpenCart={() => setCartOpen(true)}
        onOpenOrderLookup={() => setOrderLookupOpen(true)}
        onOpenAdmin={() => navigateTo('admin', '/admin')}
      />

      <main className="flex-1">
        {view === 'home' && (
          <>
            <Hero
              config={config}
              onExploreCatalog={() =>
                document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' })
              }
            />
            <CatalogSection
              categories={categories}
              products={products}
              config={config}
              selectedCategory={selectedCategory}
              searchQuery={searchQuery}
              selectedSize={selectedSize}
              selectedColor={selectedColor}
              inStockOnly={inStockOnly}
              sortBy={sortBy}
              loading={loadingCatalog}
              onCategoryChange={setSelectedCategory}
              onSearchChange={setSearchQuery}
              onSizeChange={setSelectedSize}
              onColorChange={setSelectedColor}
              onInStockChange={setInStockOnly}
              onSortChange={setSortBy}
              onOpenProduct={handleOpenProduct}
              onQuickAdd={handleQuickAdd}
              onResetFilters={() => {
                setSelectedCategory('all');
                setSearchQuery('');
                setSelectedSize('all');
                setSelectedColor('all');
                setInStockOnly(false);
                setSortBy('featured');
              }}
            />
            <EditorialCraftSection
              config={config}
              onSelectCategory={(slug) => handleNavigateHome(slug)}
            />
          </>
        )}

        {view === 'pdp' && activeProduct && (
          <ProductDetailView
            product={activeProduct}
            config={config}
            onBack={() => navigateTo('home', '/')}
            onAddToCart={handleAddToCart}
          />
        )}

        {view === 'checkout' && (
          <CheckoutView
            items={cart}
            config={config}
            gateways={gateways}
            onBackToStore={() => navigateTo('home', '/')}
            onOrderCreatedClearCart={handleClearCart}
          />
        )}

        {view === 'admin' && (
          <AdminPanel
            onBackToStore={() => navigateTo('home', '/')}
            onStoreDataChanged={() => {
              loadStoreBootstrap();
              loadProducts();
            }}
          />
        )}
      </main>

      <Footer
        config={config}
        onNavigateHome={handleNavigateHome}
        onOpenOrderLookup={() => setOrderLookupOpen(true)}
        onOpenAdmin={() => navigateTo('admin', '/admin')}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        config={config}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onProceedToCheckout={() => {
          setCartOpen(false);
          navigateTo('checkout', '/checkout');
        }}
      />

      <OrderLookupModal
        open={orderLookupOpen}
        initialOrderNumber={lookupOrderInitial}
        onClose={() => setOrderLookupOpen(false)}
      />
    </div>
  );
}
