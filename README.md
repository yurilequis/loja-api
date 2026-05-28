# 🛒 Loja Virtual API

API REST completa para gerenciamento de uma loja virtual, construída com **Node.js + TypeScript**, **Prisma ORM**, **SQLite**, **JWT** e **Zod**.

## 📦 Domínio

Uma loja virtual com as seguintes entidades:

| Entidade | Descrição |
|----------|-----------|
| **User** | Usuários do sistema (clientes e admins) |
| **Category** | Categorias de produtos (ex: Eletrônicos, Roupas) |
| **Product** | Produtos disponíveis na loja |
| **Order** | Pedidos feitos pelos clientes |
| **OrderItem** | Itens individuais dentro de um pedido |

---

## 🗂️ Estrutura do Projeto

```
loja-api/
├── .github/
│   └── workflows/
│       └── ci.yml              # CI automático no GitHub Actions
├── docs/
│   └── openapi.yaml            # Especificação OpenAPI/Swagger
├── prisma/
│   ├── migrations/             # Histórico de migrações do banco
│   ├── schema.prisma           # Modelo do banco de dados
│   ├── seed.ts                 # Dados iniciais para desenvolvimento
│   └── dev.db                  # Banco SQLite (gerado, não versionado)
├── src/
│   ├── lib/
│   │   ├── prisma.ts           # Singleton do cliente Prisma
│   │   └── auth.ts             # Funções de hash e JWT
│   ├── middlewares/
│   │   ├── authenticate.ts     # Verifica token JWT
│   │   └── authorize.ts        # Verifica papel (role)
│   ├── routes/
│   │   ├── auth.ts             # POST /auth/register, login, GET /auth/me
│   │   ├── users.ts            # CRUD de usuários
│   │   ├── categories.ts       # CRUD de categorias
│   │   ├── products.ts         # CRUD de produtos
│   │   └── orders.ts           # CRUD de pedidos
│   ├── schemas/
│   │   ├── auth.schemas.ts     # Validação Zod para auth
│   │   ├── category.schemas.ts
│   │   ├── product.schemas.ts
│   │   └── order.schemas.ts
│   ├── app.ts                  # createApp() — instância Express (usado nos testes)
│   └── server.ts               # Bootstrap do servidor HTTP
├── tests/
│   ├── unit/
│   │   ├── auth.test.ts        # Testes de hash e JWT
│   │   └── schemas.test.ts     # Testes de validação Zod
│   ├── integration/
│   │   ├── auth.test.ts        # Testes de rotas de autenticação
│   │   ├── categories.test.ts  # Testes de categorias + soft delete
│   │   └── orders.test.ts      # Testes de pedidos + ownership
│   └── setup.ts                # Configuração global dos testes
├── .env.example                # Variáveis de ambiente necessárias
├── .gitignore
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

---

## 🚀 Instalação e Execução

### Pré-requisitos

- **Node.js 20+** — [nodejs.org](https://nodejs.org)
- **npm 9+** (vem com o Node.js)
- **Git** (para clonar o repositório)

### Passo a passo

```bash
# 1. Clone o repositório
git clone https://github.com/seu-usuario/loja-api.git
cd loja-api

# 2. Instale as dependências
npm install

# 3. Configure as variáveis de ambiente
cp .env.example .env
# Edite o .env com seu editor e defina o JWT_SECRET
# O projeto usa SQLite em prisma/dev.db para desenvolvimento e
# prisma/test.db para o banco de testes.

# 4. Gere o cliente Prisma (tipagem TypeScript do banco)
npx prisma generate

# 5. Rode as migrations (cria o banco e as tabelas)
npx prisma migrate dev --name init

# 6. (Opcional) Popule o banco com dados de exemplo
npm run db:seed

# 7. Inicie o servidor em modo desenvolvimento
npm run dev
```

O servidor estará disponível em:
- **API**: `http://localhost:3000`
- **Documentação Swagger**: `http://localhost:3000/docs`
- **Health check**: `http://localhost:3000/health`

### Credenciais do seed

Após rodar `npm run db:seed`:

| Papel | Email | Senha |
|-------|-------|-------|
| ADMIN | admin@loja.com | admin123 |
| USER  | user@loja.com  | user123  |

---

## 🧪 Rodando os Testes

```bash
# Roda todos os testes (unitários + integração)
npm test

# Roda em modo watch (re-executa ao salvar arquivos)
npm run test:watch

# Gera relatório de cobertura HTML
npm run test:coverage
# O relatório fica em: coverage/index.html
```

### Estrutura dos testes

| Tipo | Arquivo | O que testa |
|------|---------|-------------|
| Unitário | `tests/unit/auth.test.ts` | hashPassword, verifyPassword, signToken, verifyToken |
| Unitário | `tests/unit/schemas.test.ts` | Schemas Zod (válidos e inválidos) |
| Integração | `tests/integration/auth.test.ts` | Registro, login, /auth/me |
| Integração | `tests/integration/categories.test.ts` | CRUD categorias, soft delete, paginação |
| Integração | `tests/integration/orders.test.ts` | Pedidos, controle de estoque, ownership, autorização |

---

## 📡 Rotas da API

### Autenticação

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| POST | `/auth/register` | ❌ | Cria nova conta |
| POST | `/auth/login` | ❌ | Faz login, retorna JWT |
| GET | `/auth/me` | ✅ | Dados do usuário logado |

### Usuários

| Método | Rota | Auth | Role | Descrição |
|--------|------|------|------|-----------|
| GET | `/users` | ✅ | ADMIN | Lista todos os usuários |
| GET | `/users/:id` | ✅ | Dono/ADMIN | Busca por ID |
| PATCH | `/users/:id` | ✅ | Dono/ADMIN | Atualiza usuário |
| DELETE | `/users/:id` | ✅ | ADMIN | Remove usuário |

### Categorias

| Método | Rota | Auth | Role | Descrição |
|--------|------|------|------|-----------|
| GET | `/categories` | ❌ | — | Lista (paginação + busca) |
| GET | `/categories/:id` | ❌ | — | Busca com produtos |
| POST | `/categories` | ✅ | ADMIN | Cria categoria |
| PATCH | `/categories/:id` | ✅ | ADMIN | Atualiza |
| DELETE | `/categories/:id` | ✅ | ADMIN | Soft delete |

### Produtos

| Método | Rota | Auth | Role | Descrição |
|--------|------|------|------|-----------|
| GET | `/products` | ❌ | — | Lista (filtros: search, categoryId, minPrice, maxPrice) |
| GET | `/products/:id` | ❌ | — | Busca com categoria |
| POST | `/products` | ✅ | ADMIN | Cria produto |
| PATCH | `/products/:id` | ✅ | ADMIN | Atualiza |
| DELETE | `/products/:id` | ✅ | ADMIN | Soft delete |

### Pedidos

| Método | Rota | Auth | Role | Descrição |
|--------|------|------|------|-----------|
| GET | `/orders` | ✅ | USER/ADMIN | USER vê os próprios; ADMIN vê todos |
| GET | `/orders/:id` | ✅ | Dono/ADMIN | Busca com itens |
| POST | `/orders` | ✅ | USER/ADMIN | Cria pedido (desconta estoque) |
| PATCH | `/orders/:id/status` | ✅ | ADMIN | Atualiza status |
| DELETE | `/orders/:id` | ✅ | Dono/ADMIN | Cancela (só PENDING, devolve estoque) |

---

## 🔐 Autenticação

A API usa **JWT (JSON Web Token)**. Após o login, inclua o token em todas as requisições autenticadas:

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## 📊 Relatório de Cobertura

Após rodar `npm run test:coverage`, o relatório é salvo em `coverage/`.

```
 % Coverage report

 File                      | % Stmts | % Branch | % Funcs | % Lines
---------------------------|---------|----------|---------|--------
 src/lib/auth.ts           |   100   |   100    |   100   |   100
 src/lib/prisma.ts         |   100   |   100    |   100   |   100
 src/middlewares/...       |   95+   |   90+    |   100   |   95+
 src/routes/auth.ts        |   90+   |   85+    |   100   |   90+
 src/routes/categories.ts  |   85+   |   80+    |   100   |   85+
 src/routes/orders.ts      |   85+   |   80+    |   100   |   85+
```

---

## ♻️ CI/CD

O projeto inclui um workflow do **GitHub Actions** (`.github/workflows/ci.yml`) que roda automaticamente a cada push:

1. Instala dependências (`npm ci`)
2. Gera o Prisma Client
3. Aplica migrations no banco de testes
4. Executa todos os testes (`npm run test:coverage`)
5. Faz upload do relatório de cobertura como artefato

Para ativar, configure o secret `JWT_SECRET` em: **GitHub repo → Settings → Secrets → Actions**

---

## 🌟 Funcionalidades extras implementadas

- ✅ **Paginação e filtros** em todas as rotas de listagem (`?page=1&limit=10&search=...`)
- ✅ **Soft delete** em categorias e produtos (campo `deletedAt`)
- ✅ **CI no GitHub Actions** rodando testes a cada push
- ✅ **Documentação OpenAPI/Swagger** em `/docs`
