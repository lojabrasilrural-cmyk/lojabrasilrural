import {
  ArrowLeft,
  Check,
  Lock,
  LogOut,
  Mail,
  Package,
  Plus,
  Settings,
  ShoppingCart,
  Tag,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type {
  AdminAuthStatus,
  Category,
  EmailLog,
  Order,
  OrderStatus,
  Product,
  StorefrontConfig,
} from '../types/store';
import {
  formatBRL,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../utils/format';

interface AdminPanelProps {
  onBackToStore: () => void;
  onStoreDataChanged: () => void;
}

interface DashboardData {
  summary: {
    totalOrders: number;
    paidOrders: number;
    revenueCents: number;
    totalProducts: number;
    lowStockCount: number;
  };
  orders: Order[];
  products: Product[];
  categories: Category[];
  emails: EmailLog[];
  config: StorefrontConfig;
}

export function AdminPanel({ onBackToStore, onStoreDataChanged }: AdminPanelProps) {
  // Token mantido exclusivamente em memória React (nunca em localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<'orders' | 'products' | 'categories' | 'emails' | 'settings'>('orders');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Novo produto
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdSubtitle, setNewProdSubtitle] = useState('');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdCategory, setNewProdCategory] = useState<number>(1);
  const [newProdPriceBRL, setNewProdPriceBRL] = useState('299.00');
  const [newProdMaterial, setNewProdMaterial] = useState('Couro legítimo');
  const [newProdSize, setNewProdSize] = useState('M');
  const [newProdColor, setNewProdColor] = useState('Verde Brasil');
  const [newProdSku, setNewProdSku] = useState('BR-NOVO-01');
  const [newProdStock, setNewProdStock] = useState('10');

  // Nova categoria
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Rastreio por pedido
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});

  // Configurações editáveis
  const [configDraft, setConfigDraft] = useState<StorefrontConfig | null>(null);

  const fetchAuthStatus = useCallback(async () => {
    const res = await fetch('/api/admin/auth/status');
    const data = (await res.json()) as AdminAuthStatus;
    setAuthStatus(data);
    if (data.adminEmail) {
      setAuthEmail(data.adminEmail);
    }
  }, []);

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  const fetchDashboard = useCallback(async (authToken: string) => {
    setLoadingDash(true);
    try {
      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        setToken(null);
        return;
      }
      const data = (await res.json()) as DashboardData;
      setDashboard(data);
      setConfigDraft(data.config);
      if (data.categories.length > 0) {
        setNewProdCategory((prev) => prev || data.categories[0].id);
      }
    } finally {
      setLoadingDash(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      fetchDashboard(token);
    }
  }, [token, fetchDashboard]);

  const showNotice = (msg: string) => {
    setActionMessage(msg);
    setTimeout(() => setActionMessage(null), 3000);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = authStatus?.claimed ? '/api/admin/auth/login' : '/api/admin/auth/claim';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authEmail, password: authPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha na autenticação.');
      setToken(data.token);
      setAuthPassword('');
      await fetchAuthStatus();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erro ao autenticar.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUpdateOrder = async (orderNumber: string, orderStatus: OrderStatus, trackingCode?: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/orders/${orderNumber}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ orderStatus, trackingCode }),
    });
    if (res.ok) {
      await fetchDashboard(token);
      onStoreDataChanged();
      showNotice(`Pedido ${orderNumber} atualizado.`);
    }
  };

  const handleUpdateStock = async (variantId: number, newStock: number) => {
    if (!token) return;
    const res = await fetch(`/api/admin/variants/${variantId}/stock`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ stock: newStock }),
    });
    if (res.ok) {
      await fetchDashboard(token);
      onStoreDataChanged();
      showNotice('Estoque atualizado.');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const priceCents = Math.round(Number(newProdPriceBRL.replace(',', '.')) * 100);
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: newProdName,
        subtitle: newProdSubtitle,
        description: newProdDesc || newProdSubtitle,
        category_id: Number(newProdCategory),
        price_cents: priceCents,
        material: newProdMaterial,
        featured: true,
        variants: [
          {
            sku: newProdSku,
            size: newProdSize,
            color_name: newProdColor,
            color_hex: '#0B4F2C',
            stock: Number(newProdStock) || 0,
          },
        ],
      }),
    });
    if (res.ok) {
      setShowNewProduct(false);
      setNewProdName('');
      setNewProdSubtitle('');
      setNewProdDesc('');
      await fetchDashboard(token);
      onStoreDataChanged();
      showNotice('Novo produto adicionado ao catálogo.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newCatName.trim()) return;
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: newCatName, description: newCatDesc }),
    });
    if (res.ok) {
      setNewCatName('');
      setNewCatDesc('');
      await fetchDashboard(token);
      onStoreDataChanged();
      showNotice('Categoria criada.');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !configDraft) return;
    const res = await fetch('/api/admin/store-config', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(configDraft),
    });
    if (res.ok) {
      await fetchDashboard(token);
      onStoreDataChanged();
      showNotice('Configurações da loja salvas.');
    }
  };

  // Tela de Login / Primeiro Acesso
  if (!token) {
    const isClaimMode = authStatus ? !authStatus.claimed : false;
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#4B5563] hover:text-[#0B4F2C] mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para a loja</span>
        </button>

        <div className="bg-white border border-[#E5E7EB] rounded-lg p-7 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md bg-[#0B4F2C] text-white flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[#111315]">
                {isClaimMode ? 'Configurar acesso administrativo' : 'Painel Administrativo'}
              </h1>
              <p className="text-xs text-[#6B7280]">
                {isClaimMode
                  ? 'Defina o e-mail e a senha inicial de administrador (primeiro acesso).'
                  : 'Autentique-se para gerenciar catálogo, estoque e pedidos.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">E-mail administrativo</label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="admin@brasilrural.com.br"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#0B4F2C]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                {isClaimMode ? 'Nova senha (mínimo 6 caracteres)' : 'Senha de acesso'}
              </label>
              <input
                type="password"
                required
                minLength={isClaimMode ? 6 : 1}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#0B4F2C]"
              />
            </div>

            {authError && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] p-2.5 rounded-md font-medium">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-[#0B4F2C] hover:bg-[#083D22] text-white font-semibold text-sm py-3 rounded-md transition-colors"
            >
              {authLoading ? 'Autenticando...' : isClaimMode ? 'Criar acesso administrativo' : 'Entrar no painel'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0B4F2C]">
            Gestão da Loja · {authStatus?.adminEmail}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111315]">
            Painel Administrativo BRASIL RURAL
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToStore}
            className="px-4 py-2 text-xs sm:text-sm font-medium bg-white border border-[#D1D5DB] rounded-md hover:border-[#111315]"
          >
            Ver vitrine
          </button>
          <button
            type="button"
            onClick={() => setToken(null)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium bg-[#111315] text-white rounded-md hover:bg-[#272A2E]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="bg-[#E9F3EE] border border-[#0B4F2C]/30 text-[#0B4F2C] px-4 py-2.5 rounded-md text-sm font-medium flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* KPIs */}
      {dashboard && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E5E7EB] rounded-lg p-5">
            <p className="text-xs text-[#6B7280] uppercase tracking-wider">Receita aprovada</p>
            <p className="font-display text-2xl font-bold text-[#0B4F2C] mt-1 tabular-nums">
              {formatBRL(dashboard.summary.revenueCents)}
            </p>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-lg p-5">
            <p className="text-xs text-[#6B7280] uppercase tracking-wider">Pedidos totais</p>
            <p className="font-display text-2xl font-bold text-[#111315] mt-1 tabular-nums">
              {dashboard.summary.totalOrders}
            </p>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-lg p-5">
            <p className="text-xs text-[#6B7280] uppercase tracking-wider">Produtos ativos</p>
            <p className="font-display text-2xl font-bold text-[#111315] mt-1 tabular-nums">
              {dashboard.summary.totalProducts}
            </p>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-lg p-5">
            <p className="text-xs text-[#6B7280] uppercase tracking-wider">SKUs com estoque baixo</p>
            <p className="font-display text-2xl font-bold text-[#B45309] mt-1 tabular-nums">
              {dashboard.summary.lowStockCount}
            </p>
          </div>
        </div>
      )}

      {/* Navegação por abas */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5E7EB] pb-3">
        {[
          { id: 'orders', label: 'Pedidos & Envios', icon: ShoppingCart },
          { id: 'products', label: 'Produtos & Estoque', icon: Package },
          { id: 'categories', label: 'Categorias', icon: Tag },
          { id: 'emails', label: 'E-mails Enviados', icon: Mail },
          { id: 'settings', label: 'Configurações', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                active ? 'bg-[#0B4F2C] text-white' : 'bg-[#F3F4F2] text-[#374151] hover:bg-[#E5E7EB]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {loadingDash && !dashboard ? (
        <p className="text-sm text-[#6B7280] py-8">Carregando dados do painel...</p>
      ) : null}

      {/* Aba Pedidos */}
      {dashboard && tab === 'orders' && (
        <div className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
          {dashboard.orders.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6B7280]">
              Nenhum pedido realizado ainda. Faça uma compra de teste pelo checkout da loja.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F3F4F2] text-xs uppercase text-[#4B5563]">
                  <tr>
                    <th className="px-4 py-3">Pedido</th>
                    <th className="px-4 py-3">Cliente</th>
                    <th className="px-4 py-3">Pagamento</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Status do Envio</th>
                    <th className="px-4 py-3">Rastreio &amp; Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {dashboard.orders.map((order) => (
                    <tr key={order.id} className="align-top">
                      <td className="px-4 py-3.5 font-mono text-xs">
                        <p className="font-semibold text-[#111315]">{order.order_number}</p>
                        <p className="text-[#6B7280] mt-0.5">{order.items.length} item(ns)</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-semibold text-[#111315]">{order.customer_name}</p>
                        <p className="text-[#6B7280]">{order.customer_email}</p>
                        <p className="text-[#6B7280]">
                          {order.shipping_city}/{order.shipping_state} · {order.shipping_cep}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-medium text-[#111315]">
                          {PAYMENT_METHOD_LABELS[order.payment_method]}
                        </p>
                        <p className="text-[#6B7280]">
                          {PAYMENT_STATUS_LABELS[order.payment_status]} ({order.payment_provider})
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#111315] tabular-nums">
                        {formatBRL(order.total_cents)}
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          value={order.order_status}
                          onChange={(e) =>
                            handleUpdateOrder(
                              order.order_number,
                              e.target.value as OrderStatus,
                              trackingDrafts[order.order_number] ?? order.tracking_code ?? ''
                            )
                          }
                          className="text-xs border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white"
                        >
                          {Object.entries(ORDER_STATUS_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Código rastreio"
                            value={trackingDrafts[order.order_number] ?? order.tracking_code ?? ''}
                            onChange={(e) =>
                              setTrackingDrafts((prev) => ({ ...prev, [order.order_number]: e.target.value }))
                            }
                            className="w-32 text-xs font-mono border border-[#D1D5DB] rounded px-2 py-1.5"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateOrder(
                                order.order_number,
                                'shipped',
                                trackingDrafts[order.order_number] ?? order.tracking_code ?? ''
                              )
                            }
                            className="px-2.5 py-1.5 text-xs font-semibold bg-[#0B4F2C] text-white rounded hover:bg-[#083D22] whitespace-nowrap"
                          >
                            Enviar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Aba Produtos & Estoque */}
      {dashboard && tab === 'products' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowNewProduct((p) => !p)}
              className="inline-flex items-center gap-2 bg-[#E5A913] hover:bg-[#CC940C] text-[#111315] font-semibold text-sm px-4 py-2.5 rounded-md"
            >
              <Plus className="w-4 h-4" />
              <span>{showNewProduct ? 'Fechar formulário' : 'Novo produto'}</span>
            </button>
          </div>

          {showNewProduct && (
            <form
              onSubmit={handleCreateProduct}
              className="bg-white border border-[#E5E7EB] rounded-lg p-6 grid grid-cols-1 sm:grid-cols-3 gap-4"
            >
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#374151] mb-1">Nome do produto *</label>
                <input
                  type="text"
                  required
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">Categoria *</label>
                <select
                  value={newProdCategory}
                  onChange={(e) => setNewProdCategory(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md bg-white"
                >
                  {dashboard.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#374151] mb-1">Subtítulo curto</label>
                <input
                  type="text"
                  value={newProdSubtitle}
                  onChange={(e) => setNewProdSubtitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">Preço (R$) *</label>
                <input
                  type="text"
                  required
                  value={newProdPriceBRL}
                  onChange={(e) => setNewProdPriceBRL(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D1D5DB] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">SKU da variação *</label>
                <input
                  type="text"
                  required
                  value={newProdSku}
                  onChange={(e) => setNewProdSku(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D1D5DB] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">Tamanho / Cor *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={newProdSize}
                    onChange={(e) => setNewProdSize(e.target.value)}
                    className="w-1/2 px-3 py-2 text-sm border border-[#D1D5DB] rounded-md"
                    placeholder="M"
                  />
                  <input
                    type="text"
                    required
                    value={newProdColor}
                    onChange={(e) => setNewProdColor(e.target.value)}
                    className="w-1/2 px-3 py-2 text-sm border border-[#D1D5DB] rounded-md"
                    placeholder="Cor"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">Estoque inicial *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={newProdStock}
                  onChange={(e) => setNewProdStock(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D1D5DB] rounded-md"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-[#374151] mb-1">Material</label>
                <input
                  type="text"
                  value={newProdMaterial}
                  onChange={(e) => setNewProdMaterial(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md"
                />
              </div>
              <div className="sm:col-span-3 flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#0B4F2C] text-white text-sm font-semibold rounded-md"
                >
                  Salvar produto
                </button>
              </div>
            </form>
          )}

          <div className="space-y-4">
            {dashboard.products.map((product) => (
              <div key={product.id} className="bg-white border border-[#E5E7EB] rounded-lg p-5">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#E5E7EB]">
                  <div>
                    <p className="text-xs text-[#6B7280]">
                      {product.category_name} · {product.sku_prefix}
                    </p>
                    <h3 className="font-display text-base font-bold text-[#111315]">{product.name}</h3>
                  </div>
                  <p className="text-base font-bold text-[#0B4F2C] tabular-nums">
                    {formatBRL(product.price_cents)}
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {product.variants.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between p-2.5 bg-[#F3F4F2] rounded-md text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#111315]">
                          {v.size} · {v.color_name}
                        </p>
                        <p className="font-mono text-[#6B7280]">{v.sku}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[#6B7280]">Qtd:</span>
                        <input
                          type="number"
                          min={0}
                          defaultValue={v.stock}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (val !== v.stock) handleUpdateStock(v.id, val);
                          }}
                          className="w-16 px-2 py-1 text-xs font-mono bg-white border border-[#D1D5DB] rounded text-right"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Aba Categorias */}
      {dashboard && tab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateCategory}
            className="lg:col-span-4 bg-white border border-[#E5E7EB] rounded-lg p-5 space-y-3 h-fit"
          >
            <h2 className="font-display text-base font-bold text-[#111315]">Nova categoria</h2>
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Ex.: Selaria & Montaria"
              className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md"
            />
            <input
              type="text"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              placeholder="Descrição curta"
              className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#0B4F2C] text-white text-sm font-semibold rounded-md"
            >
              Adicionar categoria
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-[#E5E7EB] rounded-lg divide-y divide-[#E5E7EB]">
            {dashboard.categories.map((cat) => (
              <div key={cat.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-sm text-[#111315]">{cat.name}</p>
                  <p className="text-xs text-[#6B7280]">{cat.description}</p>
                </div>
                <span className="text-xs font-mono text-[#6B7280] tabular-nums">
                  {cat.product_count ?? 0} produtos
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Aba E-mails */}
      {dashboard && tab === 'emails' && (
        <div className="bg-white border border-[#E5E7EB] rounded-lg divide-y divide-[#E5E7EB]">
          {dashboard.emails.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#6B7280]">
              Nenhum e-mail transacional disparado ainda.
            </p>
          ) : (
            dashboard.emails.map((mail) => (
              <div key={mail.id} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#111315]">{mail.subject}</p>
                  <span className="text-xs font-mono text-[#0B4F2C]">
                    {mail.provider} · {mail.status}
                  </span>
                </div>
                <p className="text-xs text-[#6B7280]">Para: {mail.recipient_email}</p>
                <pre className="text-xs font-mono bg-[#F3F4F2] p-3 rounded whitespace-pre-wrap text-[#374151]">
                  {mail.body_preview}
                </pre>
              </div>
            ))
          )}
        </div>
      )}

      {/* Aba Configurações Editáveis */}
      {dashboard && tab === 'settings' && configDraft && (
        <form onSubmit={handleSaveConfig} className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#111315]">
            Conteúdo e regras comerciais (editável sem código)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#374151] mb-1">Faixa promocional superior</label>
              <input
                type="text"
                value={configDraft.promoBannerText}
                onChange={(e) => setConfigDraft({ ...configDraft, promoBannerText: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#D1D5DB] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Título principal do Hero</label>
              <input
                type="text"
                value={configDraft.heroTitle}
                onChange={(e) => setConfigDraft({ ...configDraft, heroTitle: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#D1D5DB] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Subtítulo do Hero</label>
              <input
                type="text"
                value={configDraft.heroSubtitle}
                onChange={(e) => setConfigDraft({ ...configDraft, heroSubtitle: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#D1D5DB] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                Frete grátis PAC acima de (centavos)
              </label>
              <input
                type="number"
                value={configDraft.freeShippingThresholdCents}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, freeShippingThresholdCents: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2 text-sm font-mono border border-[#D1D5DB] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Desconto Pix (%)</label>
              <input
                type="number"
                min={0}
                max={30}
                value={configDraft.pixDiscountPercent}
                onChange={(e) => setConfigDraft({ ...configDraft, pixDiscountPercent: Number(e.target.value) })}
                className="w-full px-3.5 py-2 text-sm font-mono border border-[#D1D5DB] rounded-md"
              />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#0B4F2C] hover:bg-[#083D22] text-white text-sm font-semibold rounded-md"
            >
              Salvar alterações na loja
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
