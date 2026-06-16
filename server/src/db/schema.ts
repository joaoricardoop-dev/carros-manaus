import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  numeric,
  boolean,
  jsonb,
  unique,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull().default('admin'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const clientes = pgTable('clientes', {
  id: serial('id').primaryKey(),
  nome: text('nome').notNull(),
  tipo: text('tipo').notNull().default('pf'),
  documento: text('documento'),
  rg: text('rg'),
  rgEmissor: text('rg_emissor'),
  dataNascimento: timestamp('data_nascimento'),
  nacionalidade: text('nacionalidade'),
  estadoCivil: text('estado_civil'),
  profissao: text('profissao'),
  email: text('email'),
  telefone: text('telefone'),
  endereco: text('endereco'),
  numero: text('numero'),
  complemento: text('complemento'),
  bairro: text('bairro'),
  cidade: text('cidade'),
  uf: text('uf'),
  cep: text('cep'),
  /* CNH */
  cnhNumero: text('cnh_numero'),
  cnhCategoria: text('cnh_categoria'),
  cnhEmissao: timestamp('cnh_emissao'),
  cnhValidade: timestamp('cnh_validade'),
  cnhPrimeiraHabilitacao: timestamp('cnh_primeira_habilitacao'),
  cnhUf: text('cnh_uf'),
  /* Dados PJ */
  inscricaoEstadual: text('inscricao_estadual'),
  inscricaoMunicipal: text('inscricao_municipal'),
  /* Sistema */
  papel: text('papel').notNull().default('cliente'),
  observacoes: text('observacoes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const clienteDocumentos = pgTable('cliente_documentos', {
  id: serial('id').primaryKey(),
  clienteId: integer('cliente_id').references(() => clientes.id, { onDelete: 'cascade' }).notNull(),
  tipo: text('tipo').notNull(),  // 'cnh', 'rg', 'cpf', 'comprovante_residencia', 'comprovante_renda', 'contrato', 'outro'
  nome: text('nome').notNull(),
  url: text('url').notNull(),
  mimeType: text('mime_type'),
  tamanhoBytes: integer('tamanho_bytes'),
  observacoes: text('observacoes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const veiculos = pgTable('veiculos', {
  id: serial('id').primaryKey(),
  marca: text('marca').notNull(),
  modelo: text('modelo').notNull(),
  versao: text('versao'),
  anoFabricacao: integer('ano_fabricacao').notNull(),
  anoModelo: integer('ano_modelo').notNull(),
  cor: text('cor').notNull(),
  placa: text('placa'),
  chassi: text('chassi'),
  renavam: text('renavam'),
  km: integer('km').notNull().default(0),
  combustivel: text('combustivel').notNull(),
  cambio: text('cambio').notNull(),
  portas: integer('portas').default(4),
  precoCompra: numeric('preco_compra', { precision: 12, scale: 2 }).notNull(),
  precoVenda: numeric('preco_venda', { precision: 12, scale: 2 }).notNull(),
  precoFipe: numeric('preco_fipe', { precision: 12, scale: 2 }),
  fipeCodigo: text('fipe_codigo'),
  status: text('status').notNull().default('disponivel'),
  destaque: boolean('destaque').notNull().default(false),
  descricao: text('descricao'),
  opcionais: jsonb('opcionais').$type<string[]>().default([]),
  fornecedorId: integer('fornecedor_id').references(() => clientes.id, { onDelete: 'set null' }),
  dataEntrada: timestamp('data_entrada').defaultNow().notNull(),
  dataVenda: timestamp('data_venda'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const veiculoFotos = pgTable('veiculo_fotos', {
  id: serial('id').primaryKey(),
  veiculoId: integer('veiculo_id').references(() => veiculos.id, { onDelete: 'cascade' }).notNull(),
  url: text('url').notNull(),
  ordem: integer('ordem').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const veiculoDocumentos = pgTable('veiculo_documentos', {
  id: serial('id').primaryKey(),
  veiculoId: integer('veiculo_id').references(() => veiculos.id, { onDelete: 'cascade' }).notNull(),
  tipo: text('tipo').notNull(),
  nome: text('nome').notNull(),
  url: text('url').notNull(),
  mimeType: text('mime_type'),
  tamanhoBytes: integer('tamanho_bytes'),
  observacoes: text('observacoes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pagamentosCompra = pgTable('pagamentos_compra', {
  id: serial('id').primaryKey(),
  veiculoId: integer('veiculo_id').references(() => veiculos.id, { onDelete: 'cascade' }).notNull().unique(),
  fornecedorId: integer('fornecedor_id').references(() => clientes.id, { onDelete: 'set null' }),
  valor: numeric('valor', { precision: 12, scale: 2 }).notNull(),
  formaPagamento: text('forma_pagamento').notNull(),
  entrada: numeric('entrada', { precision: 12, scale: 2 }).default('0'),
  parcelas: integer('parcelas').default(0),
  valorParcela: numeric('valor_parcela', { precision: 12, scale: 2 }),
  banco: text('banco'),
  observacoes: text('observacoes'),
  dataCompra: timestamp('data_compra').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vendas = pgTable('vendas', {
  id: serial('id').primaryKey(),
  veiculoId: integer('veiculo_id').references(() => veiculos.id, { onDelete: 'restrict' }).notNull().unique(),
  clienteId: integer('cliente_id').references(() => clientes.id, { onDelete: 'restrict' }).notNull(),
  vendedorId: integer('vendedor_id').references(() => users.id, { onDelete: 'set null' }),
  valorVenda: numeric('valor_venda', { precision: 12, scale: 2 }).notNull(),
  formaPagamento: text('forma_pagamento').notNull(),
  entrada: numeric('entrada', { precision: 12, scale: 2 }).default('0'),
  parcelas: integer('parcelas').default(0),
  valorParcela: numeric('valor_parcela', { precision: 12, scale: 2 }),
  banco: text('banco'),
  comissao: numeric('comissao', { precision: 12, scale: 2 }).default('0'),
  observacoes: text('observacoes'),
  status: text('status').notNull().default('concluida'),
  dataVenda: timestamp('data_venda').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const despesas = pgTable('despesas', {
  id: serial('id').primaryKey(),
  veiculoId: integer('veiculo_id').references(() => veiculos.id, { onDelete: 'cascade' }),
  descricao: text('descricao').notNull(),
  categoria: text('categoria').notNull(),
  valor: numeric('valor', { precision: 12, scale: 2 }).notNull(),
  dataDespesa: timestamp('data_despesa').notNull(),
  dataPagamento: timestamp('data_pagamento'),
  formaPagamento: text('forma_pagamento'),
  pago: boolean('pago').notNull().default(false),
  observacoes: text('observacoes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const receitas = pgTable('receitas', {
  id: serial('id').primaryKey(),
  descricao: text('descricao').notNull(),
  categoria: text('categoria').notNull(),
  valor: numeric('valor', { precision: 12, scale: 2 }).notNull(),
  dataReceita: timestamp('data_receita').notNull(),
  dataRecebimento: timestamp('data_recebimento'),
  recebido: boolean('recebido').notNull().default(false),
  observacoes: text('observacoes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/* ─── ERP: Negociações (pipeline entre lead e venda) ─────────── */
export const negociacoes = pgTable('negociacoes', {
  id: serial('id').primaryKey(),
  veiculoId: integer('veiculo_id').references(() => veiculos.id, { onDelete: 'set null' }),
  clienteId: integer('cliente_id').references(() => clientes.id, { onDelete: 'set null' }),
  leadId: integer('lead_id').references(() => interessados.id, { onDelete: 'set null' }),
  vendedorId: integer('vendedor_id').references(() => users.id, { onDelete: 'set null' }),
  precoAnunciado: numeric('preco_anunciado', { precision: 12, scale: 2 }),
  proposta: numeric('proposta', { precision: 12, scale: 2 }),
  desconto: numeric('desconto', { precision: 12, scale: 2 }),
  entrada: numeric('entrada', { precision: 12, scale: 2 }),
  formaPagamento: text('forma_pagamento'),
  financiamento: boolean('financiamento').default(false),
  banco: text('banco'),
  trocaVeiculo: text('troca_veiculo'),
  valorTroca: numeric('valor_troca', { precision: 12, scale: 2 }),
  status: text('status').notNull().default('lead'),
  proximaAcao: text('proxima_acao'),
  dataProxContato: timestamp('data_prox_contato'),
  observacoes: text('observacoes'),
  dataAbertura: timestamp('data_abertura').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/* ─── ERP: Comissões geradas por venda ─────────────────────── */
export const comissoes = pgTable('comissoes', {
  id: serial('id').primaryKey(),
  vendaId: integer('venda_id').references(() => vendas.id, { onDelete: 'cascade' }).notNull(),
  vendedorId: integer('vendedor_id').references(() => users.id, { onDelete: 'set null' }),
  percentual: numeric('percentual', { precision: 5, scale: 4 }).notNull().default('0.02'),
  valorBase: numeric('valor_base', { precision: 12, scale: 2 }).notNull(),
  valor: numeric('valor', { precision: 12, scale: 2 }).notNull(),
  status: text('status').notNull().default('pendente'),
  dataPagamento: timestamp('data_pagamento'),
  observacoes: text('observacoes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/* ─── ERP: Contas a Pagar (parcelas com vencimento) ────────── */
export const contasPagar = pgTable('contas_pagar', {
  id: serial('id').primaryKey(),
  fornecedorId: integer('fornecedor_id').references(() => clientes.id, { onDelete: 'set null' }),
  veiculoId: integer('veiculo_id').references(() => veiculos.id, { onDelete: 'set null' }),
  despesaId: integer('despesa_id').references(() => despesas.id, { onDelete: 'set null' }),
  descricao: text('descricao').notNull(),
  categoria: text('categoria').notNull().default('outros'),
  valor: numeric('valor', { precision: 12, scale: 2 }).notNull(),
  parcela: integer('parcela').notNull().default(1),
  totalParcelas: integer('total_parcelas').notNull().default(1),
  vencimento: timestamp('vencimento').notNull(),
  dataPagamento: timestamp('data_pagamento'),
  status: text('status').notNull().default('em_aberto'),
  banco: text('banco'),
  observacoes: text('observacoes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/* ─── ERP: Contas a Receber (parcelas com vencimento) ──────── */
export const contasReceber = pgTable('contas_receber', {
  id: serial('id').primaryKey(),
  clienteId: integer('cliente_id').references(() => clientes.id, { onDelete: 'set null' }),
  veiculoId: integer('veiculo_id').references(() => veiculos.id, { onDelete: 'set null' }),
  vendaId: integer('venda_id').references(() => vendas.id, { onDelete: 'cascade' }),
  descricao: text('descricao').notNull(),
  valor: numeric('valor', { precision: 12, scale: 2 }).notNull(),
  parcela: integer('parcela').notNull().default(1),
  totalParcelas: integer('total_parcelas').notNull().default(1),
  vencimento: timestamp('vencimento').notNull(),
  dataRecebimento: timestamp('data_recebimento'),
  status: text('status').notNull().default('em_aberto'),
  banco: text('banco'),
  observacoes: text('observacoes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/* ─── ERP: Metas mensais por usuário ───────────────────────── */
export const metas = pgTable('metas', {
  id: serial('id').primaryKey(),
  vendedorId: integer('vendedor_id').references(() => users.id, { onDelete: 'cascade' }),
  ano: integer('ano').notNull(),
  mes: integer('mes').notNull(),
  metaQuantidade: integer('meta_quantidade').notNull().default(0),
  metaFaturamento: numeric('meta_faturamento', { precision: 12, scale: 2 }).notNull().default('0'),
  observacoes: text('observacoes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const interessados = pgTable('interessados', {
  id: serial('id').primaryKey(),
  veiculoId: integer('veiculo_id').references(() => veiculos.id, { onDelete: 'cascade' }),
  nome: text('nome').notNull(),
  telefone: text('telefone').notNull(),
  email: text('email'),
  mensagem: text('mensagem'),
  origem: text('origem').notNull().default('site'),
  status: text('status').notNull().default('novo'),
  ultimaInteracao: timestamp('ultima_interacao').defaultNow(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contratosGerados = pgTable('contratos_gerados', {
  id: serial('id').primaryKey(),
  veiculoId: integer('veiculo_id').references(() => veiculos.id, { onDelete: 'cascade' }).notNull(),
  vendaId: integer('venda_id').references(() => vendas.id, { onDelete: 'set null' }),
  tipo: text('tipo').notNull(),
  geradoPor: integer('gerado_por').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/* ─── ERP: Sócios do fundo (capital + cap table por veículo) ── */
export const socios = pgTable('socios', {
  id: serial('id').primaryKey(),
  nome: text('nome').notNull(),
  email: text('email'),
  telefone: text('telefone'),
  observacoes: text('observacoes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Movimentações de capital do fundo: caixa inicial, aporte geral, aporte em
// veículo (sincroniza cap table), retirada. valor/percentual como numeric.
export const aportes = pgTable('aportes', {
  id: serial('id').primaryKey(),
  tipo: text('tipo').notNull(), // caixa_inicial | aporte_geral | aporte_veiculo | retirada
  socioId: integer('socio_id').references(() => socios.id, { onDelete: 'cascade' }),
  veiculoId: integer('veiculo_id').references(() => veiculos.id, { onDelete: 'set null' }),
  valor: numeric('valor', { precision: 12, scale: 2 }).notNull(),
  percentual: numeric('percentual', { precision: 5, scale: 2 }),
  data: timestamp('data').defaultNow().notNull(),
  descricao: text('descricao'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Cap table de cada veículo (quem tem % de qual carro).
export const veiculoSocios = pgTable('veiculo_socios', {
  id: serial('id').primaryKey(),
  veiculoId: integer('veiculo_id').references(() => veiculos.id, { onDelete: 'cascade' }).notNull(),
  socioId: integer('socio_id').references(() => socios.id, { onDelete: 'cascade' }).notNull(),
  percentual: numeric('percentual', { precision: 5, scale: 2 }).notNull(),
  valorAportado: numeric('valor_aportado', { precision: 12, scale: 2 }).default('0'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({ uniqVeicSocio: unique('uniq_veiculo_socio').on(t.veiculoId, t.socioId) }));

/* ─── Contratos: templates editáveis + papel timbrado ──────── */
export const contratoTemplates = pgTable('contrato_templates', {
  id: serial('id').primaryKey(),
  tipo: text('tipo').notNull(),
  nome: text('nome').notNull(),
  corpo: text('corpo').notNull(),
  atualizadoEm: timestamp('atualizado_em').defaultNow().notNull(),
});

// Singleton (linha id=1): cabeçalho/rodapé/logo dos contratos e demonstrativos.
export const papelTimbrado = pgTable('papel_timbrado', {
  id: serial('id').primaryKey(),
  logoUrl: text('logo_url'),
  mostrarLogo: boolean('mostrar_logo').notNull().default(false),
  empresaNome: text('empresa_nome'),
  empresaRazaoSocial: text('empresa_razao_social'),
  empresaCnpj: text('empresa_cnpj'),
  empresaEndereco: text('empresa_endereco'),
  empresaCidade: text('empresa_cidade'),
  empresaCep: text('empresa_cep'),
  empresaTelefone: text('empresa_telefone'),
  empresaEmail: text('empresa_email'),
  rodapeTexto: text('rodape_texto'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const veiculosRelations = relations(veiculos, ({ many, one }) => ({
  fotos: many(veiculoFotos),
  documentos: many(veiculoDocumentos),
  despesas: many(despesas),
  interessados: many(interessados),
  contratosGerados: many(contratosGerados),
  fornecedor: one(clientes, { fields: [veiculos.fornecedorId], references: [clientes.id] }),
  pagamentoCompra: one(pagamentosCompra),
  venda: one(vendas),
}));

export const veiculoFotosRelations = relations(veiculoFotos, ({ one }) => ({
  veiculo: one(veiculos, { fields: [veiculoFotos.veiculoId], references: [veiculos.id] }),
}));

export const veiculoDocumentosRelations = relations(veiculoDocumentos, ({ one }) => ({
  veiculo: one(veiculos, { fields: [veiculoDocumentos.veiculoId], references: [veiculos.id] }),
}));

export const vendasRelations = relations(vendas, ({ one }) => ({
  veiculo: one(veiculos, { fields: [vendas.veiculoId], references: [veiculos.id] }),
  cliente: one(clientes, { fields: [vendas.clienteId], references: [clientes.id] }),
  vendedor: one(users, { fields: [vendas.vendedorId], references: [users.id] }),
}));

export const pagamentosCompraRelations = relations(pagamentosCompra, ({ one }) => ({
  veiculo: one(veiculos, { fields: [pagamentosCompra.veiculoId], references: [veiculos.id] }),
  fornecedor: one(clientes, { fields: [pagamentosCompra.fornecedorId], references: [clientes.id] }),
}));

export const despesasRelations = relations(despesas, ({ one }) => ({
  veiculo: one(veiculos, { fields: [despesas.veiculoId], references: [veiculos.id] }),
}));

export const interessadosRelations = relations(interessados, ({ one }) => ({
  veiculo: one(veiculos, { fields: [interessados.veiculoId], references: [veiculos.id] }),
}));

export const negociacoesRelations = relations(negociacoes, ({ one }) => ({
  veiculo: one(veiculos, { fields: [negociacoes.veiculoId], references: [veiculos.id] }),
  cliente: one(clientes, { fields: [negociacoes.clienteId], references: [clientes.id] }),
  lead: one(interessados, { fields: [negociacoes.leadId], references: [interessados.id] }),
  vendedor: one(users, { fields: [negociacoes.vendedorId], references: [users.id] }),
}));

export const comissoesRelations = relations(comissoes, ({ one }) => ({
  venda: one(vendas, { fields: [comissoes.vendaId], references: [vendas.id] }),
  vendedor: one(users, { fields: [comissoes.vendedorId], references: [users.id] }),
}));

export const contasPagarRelations = relations(contasPagar, ({ one }) => ({
  fornecedor: one(clientes, { fields: [contasPagar.fornecedorId], references: [clientes.id] }),
  veiculo: one(veiculos, { fields: [contasPagar.veiculoId], references: [veiculos.id] }),
  despesa: one(despesas, { fields: [contasPagar.despesaId], references: [despesas.id] }),
}));

export const contasReceberRelations = relations(contasReceber, ({ one }) => ({
  cliente: one(clientes, { fields: [contasReceber.clienteId], references: [clientes.id] }),
  veiculo: one(veiculos, { fields: [contasReceber.veiculoId], references: [veiculos.id] }),
  venda: one(vendas, { fields: [contasReceber.vendaId], references: [vendas.id] }),
}));

export const metasRelations = relations(metas, ({ one }) => ({
  vendedor: one(users, { fields: [metas.vendedorId], references: [users.id] }),
}));

export const clienteDocumentosRelations = relations(clienteDocumentos, ({ one }) => ({
  cliente: one(clientes, { fields: [clienteDocumentos.clienteId], references: [clientes.id] }),
}));

export const clientesRelations = relations(clientes, ({ many }) => ({
  documentos: many(clienteDocumentos),
}));

export const sociosRelations = relations(socios, ({ many }) => ({
  aportes: many(aportes),
  participacoes: many(veiculoSocios),
}));

export const aportesRelations = relations(aportes, ({ one }) => ({
  socio: one(socios, { fields: [aportes.socioId], references: [socios.id] }),
  veiculo: one(veiculos, { fields: [aportes.veiculoId], references: [veiculos.id] }),
}));

export const veiculoSociosRelations = relations(veiculoSocios, ({ one }) => ({
  veiculo: one(veiculos, { fields: [veiculoSocios.veiculoId], references: [veiculos.id] }),
  socio: one(socios, { fields: [veiculoSocios.socioId], references: [socios.id] }),
}));

export type Veiculo = typeof veiculos.$inferSelect;
export type NovoVeiculo = typeof veiculos.$inferInsert;
export type Cliente = typeof clientes.$inferSelect;
export type NovoCliente = typeof clientes.$inferInsert;
export type Venda = typeof vendas.$inferSelect;
export type NovaVenda = typeof vendas.$inferInsert;
export type Despesa = typeof despesas.$inferSelect;
export type NovaDespesa = typeof despesas.$inferInsert;
export type Interessado = typeof interessados.$inferSelect;
export type User = typeof users.$inferSelect;
export type VeiculoFoto = typeof veiculoFotos.$inferSelect;
export type VeiculoDocumento = typeof veiculoDocumentos.$inferSelect;
export type PagamentoCompra = typeof pagamentosCompra.$inferSelect;
export type ContratoGerado = typeof contratosGerados.$inferSelect;
export type Receita = typeof receitas.$inferSelect;
export type NovaReceita = typeof receitas.$inferInsert;
export type Negociacao = typeof negociacoes.$inferSelect;
export type NovaNegociacao = typeof negociacoes.$inferInsert;
export type Comissao = typeof comissoes.$inferSelect;
export type NovaComissao = typeof comissoes.$inferInsert;
export type ContaPagar = typeof contasPagar.$inferSelect;
export type NovaContaPagar = typeof contasPagar.$inferInsert;
export type ContaReceber = typeof contasReceber.$inferSelect;
export type NovaContaReceber = typeof contasReceber.$inferInsert;
export type Meta = typeof metas.$inferSelect;
export type NovaMeta = typeof metas.$inferInsert;
export type ClienteDocumento = typeof clienteDocumentos.$inferSelect;
export type NovoClienteDocumento = typeof clienteDocumentos.$inferInsert;
export type Socio = typeof socios.$inferSelect;
export type NovoSocio = typeof socios.$inferInsert;
export type Aporte = typeof aportes.$inferSelect;
export type NovoAporte = typeof aportes.$inferInsert;
export type VeiculoSocio = typeof veiculoSocios.$inferSelect;
export type NovoVeiculoSocio = typeof veiculoSocios.$inferInsert;
export type ContratoTemplate = typeof contratoTemplates.$inferSelect;
export type NovoContratoTemplate = typeof contratoTemplates.$inferInsert;
export type PapelTimbradoRow = typeof papelTimbrado.$inferSelect;
