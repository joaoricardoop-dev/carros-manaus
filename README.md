# Carros Manaus — ERP

Portal interno de gestão para revenda de veículos: **controle de estoque**,
**fluxo de caixa (patrimônio vs CDI)**, **sócios do fundo**, **documentos** e
**contratos em PDF**. Sem site público — é um ERP administrativo.

## Stack

- **Frontend:** React 18 + Vite + TypeScript + Tailwind + TanStack Query + React Router
- **Backend:** Node + Express + TypeScript + Drizzle ORM + PDFKit
- **Banco:** PostgreSQL
- **Storage de fotos/anexos:** Replit Object Storage em produção; disco (`./uploads/`) em dev
- **Hospedagem:** Replit (Cloud Run)

## Principais módulos (`/admin`)

- **Estoque** — CRUD de veículos, fotos, despesas, documentos, ações em lote, economics por carro
- **Fluxo de caixa** — evolução do **patrimônio (NAV a custo = caixa + estoque a custo)** vs CDI,
  movimentos editáveis, exportação CSV
- **Sócios** — capital aportado, cap table por carro, resultado por sócio + demonstrativo em PDF
- **Documentos** — base central filtrada por veículo (incl. laudo cautelar, contrato de terceiro)
- **Contratos** — 5 modelos editáveis com placeholders + papel timbrado configurável → PDF
- **Cadastros** — clientes, fornecedores, usuários · **Comercial** — vendas, metas · **BI · DRE**

Login inicial: `admin@vexamotors.com` / `admin123` (admin) · `vendedor@vexamotors.com` / `vendedor123`.

## Arquitetura do servidor

O servidor (`server/src/index.ts`) roda via **tsx** (sem etapa de build do backend) e,
em produção, serve o front-end já buildado (`client/dist`) **e** a API na mesma porta.
O schema do banco vive em `server/src/db/schema.ts` (Drizzle) e o seed de fábrica
(8 veículos + financeiro + templates + caixa inicial) em `server/src/db/seed.ts` +
`seed-data.json` — roda automaticamente no primeiro boot com o banco vazio.

> `server/src/preview.ts` é um servidor em memória usado só para protótipo rápido; o app
> de verdade é o `index.ts` (Postgres).

## Rodar localmente

Precisa de um PostgreSQL acessível (local ou em nuvem).

```bash
npm run install:all              # instala raiz + server + client

cp .env.example server/.env      # configure DATABASE_URL e JWT_SECRET
npm --prefix server run db:push  # cria as tabelas no banco

npm run dev                      # server (3000) + client (5173)
```

Acesse `http://localhost:5173` (o Vite faz proxy de `/api` para a porta 3000).

## Deploy: GitHub → Replit

```bash
# 1) (uma vez) autentique o GitHub CLI e publique o repo
gh auth login                    # escolha github.com + browser
gh repo create carros-manaus --public --source=. --remote=origin --push
```

No Replit:

1. **Create Repl → Import from GitHub** → selecione o repositório.
2. Painel **Database → create PostgreSQL** (o `DATABASE_URL` é injetado automaticamente).
3. (Opcional) Painel **Object Storage → create bucket** para fotos/anexos sobreviverem a redeploys.
4. Painel **Secrets**: `JWT_SECRET` (string longa aleatória) e, se quiser fotos no bucket,
   `STORAGE_DRIVER=replit`.
5. Shell: `npm --prefix server run db:push` (cria as tabelas).
6. **Run** — o `.replit` já está configurado (dev). As tabelas vazias disparam o seed no boot.
7. **Deploy** (Cloud Run) para a versão pública — faz o build do client e roda o `index.ts`
   servindo tudo numa porta só.
