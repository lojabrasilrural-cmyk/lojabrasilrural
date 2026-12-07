# BRASIL RURAL — Loja Virtual Country, Western Wear & Agro

Aplicação full-stack completa de e-commerce construída com **React, TypeScript, Tailwind CSS, Express e SQLite**.

## Recursos incluídos

- **Catálogo comercial**: listagem com filtros por categoria, tamanho, cor, disponibilidade em estoque, ordenação e busca em tempo real.
- **Página de produto (PDP)**: galeria, seletor de variações (tamanho e cor), estoque real por SKU, cálculo de frete por CEP e tabela de parcelas/Pix.
- **Carrinho persistente**: salvo localmente, com ajuste de quantidades respeitando o estoque em banco, remoção de itens e cálculo de subtotal.
- **Checkout completo**: identificação do cliente (Nome, E-mail, CPF, WhatsApp), endereço com CEP, cálculo de frete regional (PAC, SEDEX e Expresso Agro) e escolha de pagamento (Cartão, Pix com desconto ou Boleto).
- **Pagamentos & Webhooks**: integração pronta para **Stripe** e **Mercado Pago**, com modo Sandbox interativo que dispara webhooks assinados (`/api/webhooks/payment` e `/api/webhooks/stripe`) e reserva/estorna estoque de forma atômica no SQLite.
- **Painel Administrativo protegido**: autenticação com criação de senha inicial no primeiro acesso (ou via variável `ADMIN_PASSCODE`), gestão de produtos, estoque por variação, categorias, pedidos, código de rastreio, configurações da vitrine e registro de e-mails.
- **E-mails transacionais**: envio via SMTP (Nodemailer) quando configurado, com registro automático de todas as mensagens na tabela `email_logs`.

## Instalação e Execução Local

1. **Instalar dependências**:
   ```bash
   npm install
   ```

2. **Configurar variáveis de ambiente** (opcional para modo sandbox local; obrigatório em produção):
   Copie `.env.example` para `.env` e preencha conforme sua conta:
   ```bash
   cp .env.example .env
   ```
   - `ADMIN_PASSCODE`: senha mestra do Painel Admin (se deixada em branco, a tela `/admin` exibe o formulário de criação da senha inicial no primeiro acesso).
   - `ADMIN_EMAIL`: e-mail do administrador (opcional se `ADMIN_PASSCODE` não estiver definido).
   - `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET`: credenciais Stripe (modo teste `sk_test_...` ou produção).
   - `MERCADO_PAGO_ACCESS_TOKEN` e `MERCADO_PAGO_WEBHOOK_SECRET`: credenciais Mercado Pago.
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: servidor SMTP para disparo real de e-mails de pedido.

3. **Executar em desenvolvimento** (porta 3000):
   ```bash
   npm run dev
   ```

4. **Gerar build e rodar em produção**:
   ```bash
   npm run build
   npm start
   ```

## Como personalizar dados da loja

- **Textos, banners, frete grátis e desconto Pix**: altere em `server/config.ts` (`DEFAULT_STORE_CONFIG`) ou diretamente pela aba **Configurações** no Painel Administrativo.
- **Produtos de exemplo**: gerados automaticamente na primeira execução em `server/db.ts` (`seedIfEmpty`). Podem ser editados ou substituídos pelo Painel Admin.
- **Tabela de frete por CEP**: configurável em `server/shipping.ts` (`REGIONAL_SHIPPING_RULES`).
