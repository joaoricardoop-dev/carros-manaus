/**
 * Preview/demo server — sobe sem banco, sem Replit, com dados em memória.
 * Modelo car-centered: tudo gravita em torno do veículo.
 */
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import {
  gerarContrato, gerarContratoDeTemplate, renderTemplateHtml, type TipoContrato,
  TEMPLATES_PADRAO, VARIAVEIS_CONTRATO, papelTimbradoPadrao, type PapelTimbradoResolvido,
  gerarDemonstrativoSocio, renderDemonstrativoHtml,
} from './lib/contratos.js';

const PORT = Number(process.env.PORT ?? 3000);
const JWT_SECRET = 'preview-secret';

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// ─── Tipos ──────────────────────────────────────────────────────────────────
type Veiculo = {
  id: number;
  marca: string;
  modelo: string;
  versao: string | null;
  anoFabricacao: number;
  anoModelo: number;
  cor: string;
  placa: string | null;
  chassi: string | null;
  renavam: string | null;
  km: number;
  combustivel: string;
  cambio: string;
  portas: number;
  precoCompra: string;
  precoVenda: string;
  precoFipe: string | null;
  status: 'disponivel' | 'reservado' | 'vendido' | 'manutencao';
  destaque: boolean;
  descricao: string | null;
  opcionais: string[];
  fornecedorId: number | null;
  dataEntrada: Date;
  dataVenda: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
type Cliente = any;
type Venda = any;
type Despesa = any;
type Interessado = any;
type User = any;
type Foto = any;
type Documento = any;
type PagamentoCompra = any;
type ContratoGerado = any;

const passwordHash = bcrypt.hashSync('admin123', 10);
const passwordHashV = bcrypt.hashSync('vendedor123', 10);
const dataAtual = new Date();  // usa data real do sistema para cálculo de dias em estoque

/* ============================================================
   Dados reais — extraídos da planilha "Aurion Controle de Carros.xlsx"
   ============================================================
   Origem:
     · Estoque: V001 — BMW 320i Sport, placa PHR-9G96
     · Fluxo de Caixa: FC001..FC005 (1 compra + 4 despesas)
     · Compradores/Negociações/Vendas: ainda sem dados na planilha
   ============================================================ */
const store = {
  users: [
    { id: 1, email: 'admin@vexamotors.com', name: 'Administrador', role: 'admin', passwordHash, lojaId: 1, createdAt: new Date('2026-05-01') },
    { id: 2, email: 'vendedor@vexamotors.com', name: 'Vendedor', role: 'vendedor', passwordHash: passwordHashV, lojaId: 1, createdAt: new Date('2026-05-01') },
  ] as User[],
  clientes: [
    // Único fornecedor identificado na planilha (origem do BMW)
    {
      id: 1, nome: 'Parvi Seminovos', tipo: 'pj', documento: null,
      rg: null, rgEmissor: null, dataNascimento: null,
      nacionalidade: null, estadoCivil: null, profissao: null,
      email: null, telefone: null,
      endereco: null, numero: null, complemento: null, bairro: null,
      cidade: null, uf: null, cep: null,
      cnhNumero: null, cnhCategoria: null, cnhEmissao: null, cnhValidade: null, cnhPrimeiraHabilitacao: null, cnhUf: null,
      inscricaoEstadual: null, inscricaoMunicipal: null,
      papel: 'fornecedor', observacoes: 'Origem do BMW 320i Sport (V001)',
      createdAt: new Date('2026-05-11'), updatedAt: new Date('2026-05-11'),
    },
  ] as Cliente[],
  clienteDocumentos: [] as any[],
  veiculos: [
    // V001 — BMW 320i Sport (Garagem Adrianópolis — planilha real)
    {
      id: 1,
      lojaId: 1,
      tipoCarroceria: 'sedan',
      marca: 'BMW',
      modelo: '320i',
      versao: 'Sport',
      anoFabricacao: 2018,
      anoModelo: 2018,
      cor: 'Preta',
      placa: 'PHR9G96',
      chassi: '98M8N9002J4A79953',
      renavam: '1194340625',
      km: 54159,
      combustivel: 'gasolina',
      cambio: 'automatico',
      portas: 4,
      precoCompra: '91500.00',
      precoVenda: '129900.00',
      precoFipe: null,
      status: 'disponivel',
      destaque: true,
      descricao: 'BMW 320i Sport 2018 em ótimo estado. Único dono, todas as revisões em concessionária. Pneus novos, sistema multimídia original, bancos em couro. Manutenção em dia.',
      opcionais: ['Ar-condicionado digital', 'Direção elétrica', 'Bancos em couro', 'Sensor de estacionamento', 'Multimídia', 'Faróis em LED'],
      fornecedorId: 1,
      dataEntrada: new Date(),
      dataVenda: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    // ─── Demonstração de marketplace multi-loja ───
    {
      id: 2, lojaId: 2, tipoCarroceria: 'suv',
      marca: 'Jeep', modelo: 'Compass', versao: 'Limited 2.0 Diesel 4x4',
      anoFabricacao: 2022, anoModelo: 2022, cor: 'Cinza',
      placa: 'JKL4D56', chassi: '988122EJ3N0123456', renavam: '45678901234',
      km: 56700, combustivel: 'diesel', cambio: 'automatico', portas: 4,
      precoCompra: '0', precoVenda: '189900.00', precoFipe: '186000.00',
      status: 'disponivel', destaque: true,
      descricao: 'Jeep Compass Limited Diesel 4x4 — tração nas 4 rodas, teto solar panorâmico, bancos em couro caramelo.',
      opcionais: ['4x4', 'Teto solar panorâmico', 'Bancos em couro', 'Som premium', 'Rodas 18"'],
      fornecedorId: null, dataEntrada: new Date('2026-04-15'), dataVenda: null,
      createdAt: new Date('2026-04-15'), updatedAt: new Date('2026-04-15'),
    },
    {
      id: 3, lojaId: 2, tipoCarroceria: 'sedan',
      marca: 'Toyota', modelo: 'Corolla', versao: 'XEi 2.0 Flex Aut.',
      anoFabricacao: 2022, anoModelo: 2023, cor: 'Prata',
      placa: 'ABC1A23', chassi: '9BR53ZEC0L4123456', renavam: '12345678901',
      km: 28500, combustivel: 'flex', cambio: 'automatico', portas: 4,
      precoCompra: '0', precoVenda: '142000.00', precoFipe: '139500.00',
      status: 'disponivel', destaque: true,
      descricao: 'Toyota Corolla XEi 2023 em estado impecável. Pneus novos, multimídia com Apple CarPlay e Android Auto.',
      opcionais: ['Multimídia 9"', 'Câmera de ré', 'Sensor de estacionamento', 'Bancos em couro', 'Faróis full LED'],
      fornecedorId: null, dataEntrada: new Date('2026-05-01'), dataVenda: null,
      createdAt: new Date('2026-05-01'), updatedAt: new Date('2026-05-01'),
    },
    {
      id: 4, lojaId: 3, tipoCarroceria: 'suv',
      marca: 'Volkswagen', modelo: 'T-Cross', versao: 'Highline 1.4 TSI Aut.',
      anoFabricacao: 2023, anoModelo: 2023, cor: 'Branco',
      placa: 'GHI3C45', chassi: '9BWZZZ377NP123456', renavam: '34567890123',
      km: 18900, combustivel: 'flex', cambio: 'automatico', portas: 4,
      precoCompra: '0', precoVenda: '134500.00', precoFipe: '132000.00',
      status: 'disponivel', destaque: false,
      descricao: 'T-Cross Highline 200 TSI. Único dono, garantia de fábrica.',
      opcionais: ['VW Play', 'Sensor estacionamento', 'Câmera ré', 'Faróis LED', 'Rodas 17"'],
      fornecedorId: null, dataEntrada: new Date('2026-04-20'), dataVenda: null,
      createdAt: new Date('2026-04-20'), updatedAt: new Date('2026-04-20'),
    },
    {
      id: 5, lojaId: 3, tipoCarroceria: 'hatch',
      marca: 'Honda', modelo: 'Civic', versao: 'Touring 1.5 Turbo CVT',
      anoFabricacao: 2021, anoModelo: 2022, cor: 'Preto',
      placa: 'DEF2B34', chassi: '93HFB2670M1234567', renavam: '23456789012',
      km: 42100, combustivel: 'gasolina', cambio: 'cvt', portas: 4,
      precoCompra: '0', precoVenda: '155900.00', precoFipe: '152000.00',
      status: 'disponivel', destaque: true,
      descricao: 'Honda Civic Touring Turbo, top de linha. Teto solar, rodas 18", interior em couro.',
      opcionais: ['Teto solar', 'Couro', 'Rodas 18"', 'Honda Sensing', 'Carregador wireless'],
      fornecedorId: null, dataEntrada: new Date('2026-04-12'), dataVenda: null,
      createdAt: new Date('2026-04-12'), updatedAt: new Date('2026-04-12'),
    },
    {
      id: 6, lojaId: 4, tipoCarroceria: 'hatch',
      marca: 'Fiat', modelo: 'Pulse', versao: 'Impetus 1.0 Turbo CVT',
      anoFabricacao: 2023, anoModelo: 2024, cor: 'Azul',
      placa: 'PQR6F78', chassi: 'ZFA363000P1234567', renavam: '67890123456',
      km: 12300, combustivel: 'flex', cambio: 'cvt', portas: 4,
      precoCompra: '0', precoVenda: '104900.00', precoFipe: '102500.00',
      status: 'disponivel', destaque: false,
      descricao: 'Vendendo meu Pulse Impetus 2024 zerinho, ainda na garantia de fábrica.',
      opcionais: ['Multimídia 10,1"', 'Câmera 360°', 'Carregador wireless'],
      fornecedorId: null, dataEntrada: new Date('2026-05-10'), dataVenda: null,
      createdAt: new Date('2026-05-10'), updatedAt: new Date('2026-05-10'),
    },
    {
      id: 7, lojaId: 2, tipoCarroceria: 'hatch',
      marca: 'Hyundai', modelo: 'HB20', versao: 'Comfort Plus 1.0 Flex',
      anoFabricacao: 2020, anoModelo: 2021, cor: 'Vermelho',
      placa: 'MNO5E67', chassi: 'YGZ23X1L0LK123456', renavam: '56789012345',
      km: 67800, combustivel: 'flex', cambio: 'manual', portas: 4,
      precoCompra: '0', precoVenda: '64900.00', precoFipe: '63000.00',
      status: 'disponivel', destaque: false,
      descricao: 'HB20 Comfort Plus, ideal para primeiro carro. Econômico, sem detalhes.',
      opcionais: ['Ar', 'Direção hidráulica', 'Vidros elétricos', 'Travas elétricas'],
      fornecedorId: null, dataEntrada: new Date('2026-04-25'), dataVenda: null,
      createdAt: new Date('2026-04-25'), updatedAt: new Date('2026-04-25'),
    },
    {
      id: 8, lojaId: 1, tipoCarroceria: 'picape',
      marca: 'Toyota', modelo: 'Hilux', versao: 'SRX 2.8 Diesel 4x4 Aut.',
      anoFabricacao: 2022, anoModelo: 2022, cor: 'Branca',
      placa: 'XYZ7H89', chassi: '8AJER22G2M5789012', renavam: '78901234567',
      km: 45200, combustivel: 'diesel', cambio: 'automatico', portas: 4,
      precoCompra: '0', precoVenda: '289900.00', precoFipe: '285000.00',
      status: 'disponivel', destaque: true,
      descricao: 'Hilux SRX top de linha. 4x4, bancos em couro, faróis adaptativos, capota marítima.',
      opcionais: ['4x4', 'Couro', 'Capota marítima', 'Rodas aro 18', 'Toyota Safety Sense'],
      fornecedorId: null, dataEntrada: new Date('2026-05-05'), dataVenda: null,
      createdAt: new Date('2026-05-05'), updatedAt: new Date('2026-05-05'),
    },
  ] as Veiculo[],
  fotos: [
    { id: 1, veiculoId: 1, url: '/fotos/bmw-02.jpg', ordem: 0, createdAt: new Date('2026-05-11') }, // 3/4 frontal — capa
    { id: 2, veiculoId: 1, url: '/fotos/bmw-04.jpg', ordem: 1, createdAt: new Date('2026-05-11') }, // 3/4 frontal alt
    { id: 3, veiculoId: 1, url: '/fotos/bmw-07.jpg', ordem: 2, createdAt: new Date('2026-05-11') }, // traseira completa
    { id: 4, veiculoId: 1, url: '/fotos/bmw-08.jpg', ordem: 3, createdAt: new Date('2026-05-11') }, // traseira 3/4
    { id: 5, veiculoId: 1, url: '/fotos/bmw-09.jpg', ordem: 4, createdAt: new Date('2026-05-11') }, // interior / volante
    { id: 6, veiculoId: 1, url: '/fotos/bmw-05.jpg', ordem: 5, createdAt: new Date('2026-05-11') }, // farol direito close
    { id: 7, veiculoId: 1, url: '/fotos/bmw-01.jpg', ordem: 6, createdAt: new Date('2026-05-11') }, // farol esquerdo close
    { id: 8, veiculoId: 1, url: '/fotos/bmw-06.jpg', ordem: 7, createdAt: new Date('2026-05-11') }, // roda
    { id: 9, veiculoId: 1, url: '/fotos/bmw-03.jpg', ordem: 8, createdAt: new Date('2026-05-11') }, // detalhe parachoque (após pintura FC004)
  ] as Foto[],
  documentos: [] as Documento[],
  pagamentosCompra: [
    // FC001 — Valor de compra do veículo
    { id: 1, veiculoId: 1, fornecedorId: 1, valor: '91500.00', formaPagamento: 'transferencia', entrada: '91500.00', parcelas: 0, valorParcela: null, banco: null, observacoes: 'FC001 — Valor de compra do veículo (planilha)', dataCompra: new Date('2026-05-18'), createdAt: new Date('2026-05-18') },
  ] as PagamentoCompra[],
  vendas: [] as Venda[],
  despesas: [
    // FC002 — Taxa Autoavaliar
    { id: 1, veiculoId: 1, descricao: 'Taxa de Compra AutoAvaliar', categoria: 'documentacao', valor: '999.00', dataDespesa: new Date('2026-05-14'), dataPagamento: new Date('2026-05-14'), formaPagamento: 'transferencia', pago: true, observacoes: 'FC002', createdAt: new Date('2026-05-14') },
    // FC003 — Pacote de transferência Parvi
    { id: 2, veiculoId: 1, descricao: 'Pacote de transferência Parvi', categoria: 'documentacao', valor: '1200.00', dataDespesa: new Date('2026-05-18'), dataPagamento: new Date('2026-05-18'), formaPagamento: 'transferencia', pago: true, observacoes: 'FC003 — Taxa de transferência', createdAt: new Date('2026-05-18') },
    // FC004 — Pintura parachoque
    { id: 3, veiculoId: 1, descricao: 'Pintura parachoque', categoria: 'preparacao', valor: '700.00', dataDespesa: new Date('2026-05-19'), dataPagamento: new Date('2026-05-19'), formaPagamento: 'dinheiro', pago: true, observacoes: 'FC004 — Funilaria e Pintura', createdAt: new Date('2026-05-19') },
    // FC005 — Lavagem
    { id: 4, veiculoId: 1, descricao: 'Lavagem', categoria: 'preparacao', valor: '120.00', dataDespesa: new Date('2026-05-20'), dataPagamento: new Date('2026-05-20'), formaPagamento: 'dinheiro', pago: true, observacoes: 'FC005 — Lavagem e Estética', createdAt: new Date('2026-05-20') },
  ] as Despesa[],
  interessados: [] as Interessado[],
  contratosGerados: [] as ContratoGerado[],
  // Templates editáveis dos contratos — seedados a partir dos padrões
  contratoTemplates: (Object.entries(TEMPLATES_PADRAO) as [TipoContrato, { nome: string; corpo: string }][])
    .map(([tipo, t], i) => ({
      id: i + 1,
      tipo,
      nome: t.nome,
      corpo: t.corpo,
      atualizadoEm: new Date('2026-05-01'),
    })) as any[],
  // Papel timbrado (cabeçalho/rodapé/logo dos contratos)
  papelTimbrado: papelTimbradoPadrao() as any,
  negociacoes: [] as any[],
  comissoes: [] as any[],
  contasPagar: [
    // Espelho financeiro do Fluxo de Caixa (planilha): tudo já pago.
    // FC001 — Compra do veículo
    { id: 1, fornecedorId: 1, veiculoId: 1, despesaId: null, descricao: 'Aquisição BMW 320i Sport (PHR-9G96)', categoria: 'veiculo', valor: '91500.00', parcela: 1, totalParcelas: 1, vencimento: new Date('2026-05-18'), dataPagamento: new Date('2026-05-18'), status: 'pago', banco: 'Transferência', observacoes: 'FC001 — Valor de compra', createdAt: new Date('2026-05-18') },
    // FC002 — Taxa Autoavaliar
    { id: 2, fornecedorId: null, veiculoId: 1, despesaId: 1, descricao: 'Taxa de Compra AutoAvaliar', categoria: 'documentacao', valor: '999.00', parcela: 1, totalParcelas: 1, vencimento: new Date('2026-05-14'), dataPagamento: new Date('2026-05-14'), status: 'pago', banco: 'Transferência', observacoes: 'FC002', createdAt: new Date('2026-05-14') },
    // FC003 — Transferência Parvi
    { id: 3, fornecedorId: 1, veiculoId: 1, despesaId: 2, descricao: 'Pacote de transferência Parvi', categoria: 'documentacao', valor: '1200.00', parcela: 1, totalParcelas: 1, vencimento: new Date('2026-05-18'), dataPagamento: new Date('2026-05-18'), status: 'pago', banco: 'Transferência', observacoes: 'FC003', createdAt: new Date('2026-05-18') },
    // FC004 — Pintura parachoque
    { id: 4, fornecedorId: null, veiculoId: 1, despesaId: 3, descricao: 'Pintura parachoque', categoria: 'preparacao', valor: '700.00', parcela: 1, totalParcelas: 1, vencimento: new Date('2026-05-19'), dataPagamento: new Date('2026-05-19'), status: 'pago', banco: 'Dinheiro', observacoes: 'FC004 — Funilaria e Pintura', createdAt: new Date('2026-05-19') },
    // FC005 — Lavagem
    { id: 5, fornecedorId: null, veiculoId: 1, despesaId: 4, descricao: 'Lavagem', categoria: 'preparacao', valor: '120.00', parcela: 1, totalParcelas: 1, vencimento: new Date('2026-05-20'), dataPagamento: new Date('2026-05-20'), status: 'pago', banco: 'Dinheiro', observacoes: 'FC005 — Lavagem e Estética', createdAt: new Date('2026-05-20') },
  ] as any[],
  contasReceber: [] as any[],
  metas: [] as any[],
  vistorias: [] as any[],
  /* ─── MARKETPLACE: lojas e anunciantes ───────────────────── */
  lojas: [
    {
      id: 1,
      slug: 'garagem-adrianopolis',
      tipo: 'pj',
      nome: 'Garagem Adrianópolis',
      razaoSocial: 'Garagem Adrianópolis Comércio de Veículos LTDA',
      cnpj: '00.000.000/0001-00',
      descricao: 'Seminovos curados em Manaus. Vistoria cautelar, garantia 90 dias em motor e câmbio, financiamento direto.',
      logoUrl: null,
      bannerUrl: null,
      cidade: 'Manaus',
      uf: 'AM',
      endereco: 'Av. Djalma Batista, 1234',
      cep: '69050-010',
      whatsapp: '5592912345678',
      telefone: '(92) 3234-5678',
      email: 'contato@garagemadrianopolis.com.br',
      site: 'https://garagemadrianopolis.com.br',
      creci: null,
      avaliacao: 4.9,
      avaliacoesCount: 127,
      plano: 'pro',
      verificado: true,
      destaque: true,
      createdAt: new Date('2026-04-01'),
    },
    {
      id: 2,
      slug: 'parvi-seminovos',
      tipo: 'pj',
      nome: 'Parvi Seminovos',
      razaoSocial: 'Parvi Distribuidora de Veículos LTDA',
      cnpj: '11.111.111/0001-11',
      descricao: 'Maior rede de seminovos do Norte. Mais de 30 anos de tradição.',
      logoUrl: null,
      bannerUrl: null,
      cidade: 'Manaus',
      uf: 'AM',
      endereco: 'Av. Torquato Tapajós, 5000',
      cep: '69093-000',
      whatsapp: '5592987654321',
      telefone: '(92) 3641-1234',
      email: 'comercial@parvi.com.br',
      site: 'https://parviseminovos.com.br',
      creci: null,
      avaliacao: 4.5,
      avaliacoesCount: 458,
      plano: 'enterprise',
      verificado: true,
      destaque: true,
      createdAt: new Date('2026-01-15'),
    },
    {
      id: 3,
      slug: 'auto-norte',
      tipo: 'pj',
      nome: 'Auto Norte Veículos',
      razaoSocial: 'Auto Norte Comércio de Veículos LTDA',
      cnpj: '22.222.222/0001-22',
      descricao: 'Carros importados e nacionais com procedência garantida.',
      logoUrl: null,
      bannerUrl: null,
      cidade: 'Manaus',
      uf: 'AM',
      endereco: 'Av. Constantino Nery, 2000',
      cep: '69053-000',
      whatsapp: '5592933334444',
      telefone: '(92) 3232-9999',
      email: 'vendas@autonorte.com.br',
      site: null,
      creci: null,
      avaliacao: 4.2,
      avaliacoesCount: 89,
      plano: 'basic',
      verificado: true,
      destaque: false,
      createdAt: new Date('2026-02-20'),
    },
    {
      id: 4,
      slug: 'joao-silva',
      tipo: 'pf',
      nome: 'João Silva',
      razaoSocial: null,
      cnpj: null,
      cpf: '123.456.789-00',
      descricao: 'Vendo meu carro particular, único dono.',
      logoUrl: null,
      bannerUrl: null,
      cidade: 'Manaus',
      uf: 'AM',
      endereco: null,
      cep: null,
      whatsapp: '5592999998888',
      telefone: null,
      email: 'joao@email.com',
      site: null,
      creci: null,
      avaliacao: null,
      avaliacoesCount: 0,
      plano: 'free',
      verificado: false,
      destaque: false,
      createdAt: new Date('2026-05-10'),
    },
  ] as any[],
  /* ─── FLUXO DE CAIXA / FUNDO ──────────────────────────────────── */
  socios: [] as any[],          // pessoas que aportam capital (incluindo dono "Casa")
  aportes: [] as any[],         // movimentações de capital (caixa inicial, aportes, retiradas)
  veiculoSocios: [] as any[],   // cap table de cada veículo (quem tem % de qual carro)
  ids: { user: 3, cliente: 2, veiculo: 9, foto: 10, doc: 1, clienteDoc: 1, pagCompra: 2, venda: 1, despesa: 5, interessado: 1, contrato: 1, negociacao: 1, comissao: 1, contaPagar: 6, contaReceber: 1, meta: 1, vistoriaFoto: 1, loja: 5, socio: 1, aporte: 1, veiculoSocio: 1 },
};

// ─── Persistência em disco ──────────────────────────────────────────────────
// O modo preview guarda tudo em RAM. Sem isto, cada restart do `tsx watch`
// (que ocorre a cada edição do backend) recarregaria o seed e perderia as
// alterações do usuário. Aqui salvamos o store num JSON e recarregamos no boot.
const DATA_FILE = path.resolve(process.cwd(), '.preview-data.json');

// Replacer/reviver pra preservar Date através do JSON
function persistStore() {
  try {
    const json = JSON.stringify(store, function (this: any, key: string, value: any) {
      // this[key] ainda é o valor original (Date), mesmo que value já seja string ISO
      return this[key] instanceof Date ? { __date: (this[key] as Date).toISOString() } : value;
    });
    fs.writeFileSync(DATA_FILE, json);
  } catch (e) {
    console.warn('[persist] falha ao salvar:', (e as Error).message);
  }
}

function carregarStore() {
  if (!fs.existsSync(DATA_FILE)) return;
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const loaded = JSON.parse(raw, (_k, v) =>
      v && typeof v === 'object' && typeof v.__date === 'string' ? new Date(v.__date) : v,
    );
    // Sobrescreve as coleções do store mantendo a referência
    for (const k of Object.keys(loaded)) (store as any)[k] = loaded[k];
    console.log('✓ Dados restaurados de .preview-data.json (alterações preservadas)');
  } catch (e) {
    console.warn('[persist] arquivo inválido, usando seed:', (e as Error).message);
  }
}

carregarStore();

// Salva após qualquer request que altera dados (POST/PUT/PATCH/DELETE)
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    res.on('finish', () => {
      // Só persiste em respostas de sucesso
      if (res.statusCode < 400) persistStore();
    });
  }
  next();
});

// Reset de fábrica: apaga o arquivo persistido. O seed original volta no
// próximo restart do servidor (ou ao editar qualquer arquivo do backend).
app.post('/api/dev/reset', (_req, res) => {
  let removido = false;
  try { if (fs.existsSync(DATA_FILE)) { fs.unlinkSync(DATA_FILE); removido = true; } } catch { /* noop */ }
  res.json({ ok: true, removido, msg: 'Arquivo de dados apagado. Reinicie o servidor preview para recarregar o seed original (8 carros).' });
});

// ─── Cálculos de economics ──────────────────────────────────────────────────
function calcEconomics(veiculo: Veiculo) {
  const compra = Number(veiculo.precoCompra);
  const venda = Number(veiculo.precoVenda);
  const fipe = Number(veiculo.precoFipe ?? 0);
  const despesasVeiculo = store.despesas.filter((d) => d.veiculoId === veiculo.id);
  const totalDespesas = despesasVeiculo.reduce((s, d) => s + Number(d.valor), 0);
  const custoTotal = compra + totalDespesas;
  const margemBruta = venda - compra;
  const margemLiquida = venda - custoTotal;
  const margemPct = compra > 0 ? (margemLiquida / compra) * 100 : 0;
  const fimEstoque = veiculo.dataVenda ? new Date(veiculo.dataVenda) : dataAtual;
  const diasEmEstoque = Math.max(0, Math.floor((fimEstoque.getTime() - new Date(veiculo.dataEntrada).getTime()) / 86400000));
  const venda_real = store.vendas.find((v) => v.veiculoId === veiculo.id);
  const valorVendido = venda_real ? Number(venda_real.valorVenda) : null;
  const margemReal = valorVendido !== null ? valorVendido - custoTotal : null;
  const fipeDelta = fipe > 0 ? venda - fipe : null;
  return {
    compra,
    venda,
    fipe,
    fipeDelta,
    despesasTotal: totalDespesas,
    despesasQtd: despesasVeiculo.length,
    custoTotal,
    margemBruta,
    margemLiquida,
    margemPct,
    margemReal,
    valorVendido,
    diasEmEstoque,
    statusEstoque: veiculo.status,
  };
}

// ─── Auth helpers ───────────────────────────────────────────────────────────
function signToken(payload: { userId: number; role: string }) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

function authMiddleware(req: any, res: any, next: any) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Token ausente' });
  try {
    req.auth = jwt.verify(header.slice(7), JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido' });
  }
}

function requireRole(...roles: string[]) {
  return (req: any, res: any, next: any) => {
    if (!req.auth || !roles.includes(req.auth.role)) return res.status(403).json({ error: 'Permissão insuficiente' });
    next();
  };
}

// ─── Upload (disco) ────────────────────────────────────────────────────────
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

app.get('/uploads/:filename', (req, res) => {
  const fp = path.join(UPLOAD_DIR, req.params.filename);
  if (!fs.existsSync(fp)) return res.status(404).send('Arquivo não encontrado');
  res.sendFile(fp);
});

// ─── Auth ──────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ ok: true, mode: 'preview', ts: Date.now() }));

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  const user = store.users.find((u) => u.email === email);
  if (!user) return res.status(401).json({ error: 'Credenciais inválidas' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Credenciais inválidas' });
  res.json({ token: signToken({ userId: user.id, role: user.role }), user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

app.get('/api/auth/me', authMiddleware, (req: any, res) => {
  const user = store.users.find((u) => u.id === req.auth.userId);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
  res.json({ id: user.id, email: user.email, name: user.name, role: user.role });
});

// ─── Lookup por placa (mock — substitua por API real em produção) ──────────
const BANCO_PLACAS: Record<string, any> = {
  ABC1A23: { marca: 'Toyota', modelo: 'Corolla', anoFabricacao: 2022, anoModelo: 2023, cor: 'Prata', combustivel: 'flex', chassi: '9BR53ZEC0L4123456', renavam: '12345678901', municipio: 'São Paulo', uf: 'SP' },
};
app.get('/api/placa/:placa', authMiddleware, (req, res) => {
  const placa = String(req.params.placa).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z]{3}\d[A-Z\d]\d{2}$|^[A-Z]{3}\d{4}$/.test(placa)) {
    return res.status(400).json({ error: 'Formato de placa inválido' });
  }
  if (BANCO_PLACAS[placa]) return res.json({ placa, ...BANCO_PLACAS[placa] });
  // Simulação: gera dados plausíveis baseados na placa
  const marcas = [
    { marca: 'Toyota', modelos: ['Corolla', 'Yaris', 'Hilux', 'Etios'] },
    { marca: 'Honda', modelos: ['Civic', 'Fit', 'HR-V', 'City'] },
    { marca: 'Volkswagen', modelos: ['T-Cross', 'Polo', 'Virtus', 'Nivus'] },
    { marca: 'Chevrolet', modelos: ['Onix', 'Tracker', 'S10', 'Cruze'] },
    { marca: 'Hyundai', modelos: ['HB20', 'Creta', 'Tucson'] },
    { marca: 'Fiat', modelos: ['Pulse', 'Argo', 'Cronos', 'Toro'] },
  ];
  const idx = placa.charCodeAt(0) % marcas.length;
  const m = marcas[idx];
  const modelo = m.modelos[placa.charCodeAt(1) % m.modelos.length];
  const cores = ['Prata', 'Preto', 'Branco', 'Cinza', 'Vermelho', 'Azul'];
  const ano = 2018 + (placa.charCodeAt(2) % 6);
  setTimeout(() => {
    res.json({
      placa,
      marca: m.marca,
      modelo,
      versao: null,
      anoFabricacao: ano,
      anoModelo: ano + 1,
      cor: cores[placa.charCodeAt(3) % cores.length],
      combustivel: 'flex',
      chassi: `9BR${placa}${Math.random().toString().slice(2, 13).toUpperCase()}`,
      renavam: String(Math.floor(Math.random() * 90000000000) + 10000000000),
      municipio: 'São Paulo',
      uf: 'SP',
      _mock: true,
    });
  }, 600);
});

// ─── Veículos ──────────────────────────────────────────────────────────────

// Helper: aplica fotos + dados da loja em um veículo
function montaVeiculoPublico(v: any) {
  const loja = (v as any).lojaId ? store.lojas.find((l) => l.id === (v as any).lojaId) : null;
  return {
    ...v,
    fotos: store.fotos.filter((f) => f.veiculoId === v.id).sort((a, b) => a.ordem - b.ordem),
    loja: loja ? { id: loja.id, slug: loja.slug, nome: loja.nome, tipo: loja.tipo, cidade: loja.cidade, uf: loja.uf, logoUrl: loja.logoUrl, verificado: loja.verificado, plano: loja.plano, avaliacao: loja.avaliacao, avaliacoesCount: loja.avaliacoesCount, whatsapp: loja.whatsapp } : null,
  };
}

app.get('/api/veiculos/public', (req, res) => {
  let list = store.veiculos.filter((v) => v.status === 'disponivel');

  // Helper: aceita "Toyota" ou "Toyota,Honda,BMW" (CSV) e devolve array
  const multi = (raw: any): string[] => {
    if (!raw) return [];
    const s = String(raw);
    return s.split(',').map((x) => x.trim()).filter(Boolean);
  };

  // Busca textual
  const q = (req.query.q as string)?.toLowerCase();
  if (q) list = list.filter((v) => `${v.marca} ${v.modelo} ${v.versao ?? ''}`.toLowerCase().includes(q));

  // Multi-select filtros
  const marcas = multi(req.query.marca);
  const modelos = multi(req.query.modelo);
  const carrocerias = multi(req.query.tipoCarroceria);
  const combustiveis = multi(req.query.combustivel);
  const cambios = multi(req.query.cambio);
  const cores = multi(req.query.cor);
  const cidades = multi(req.query.cidade);
  const lojas = multi(req.query.lojaId).map((x) => Number(x));

  if (marcas.length)        list = list.filter((v) => marcas.includes(v.marca));
  if (modelos.length)       list = list.filter((v) => modelos.includes(v.modelo));
  if (carrocerias.length)   list = list.filter((v) => carrocerias.includes((v as any).tipoCarroceria));
  if (combustiveis.length)  list = list.filter((v) => combustiveis.includes(v.combustivel));
  if (cambios.length)       list = list.filter((v) => cambios.includes(v.cambio));
  if (cores.length)         list = list.filter((v) => cores.includes(v.cor));
  if (lojas.length)         list = list.filter((v) => lojas.includes((v as any).lojaId));
  if (cidades.length) {
    list = list.filter((v) => {
      const loja = store.lojas.find((l) => l.id === (v as any).lojaId);
      return loja && cidades.includes(loja.cidade);
    });
  }

  // Faixas numéricas
  const precoMin = req.query.precoMin ? Number(req.query.precoMin) : null;
  const precoMax = req.query.precoMax ? Number(req.query.precoMax) : null;
  const anoMin = req.query.anoMin ? Number(req.query.anoMin) : null;
  const anoMax = req.query.anoMax ? Number(req.query.anoMax) : null;
  const kmMax = req.query.kmMax ? Number(req.query.kmMax) : null;
  if (precoMin != null) list = list.filter((v) => Number(v.precoVenda) >= precoMin);
  if (precoMax != null) list = list.filter((v) => Number(v.precoVenda) <= precoMax);
  if (anoMin != null)   list = list.filter((v) => v.anoModelo >= anoMin);
  if (anoMax != null)   list = list.filter((v) => v.anoModelo <= anoMax);
  if (kmMax != null)    list = list.filter((v) => v.km <= kmMax);

  // Ordenação
  const sort = (req.query.sort as string) || 'relevancia';
  if (sort === 'preco_asc')   list.sort((a, b) => Number(a.precoVenda) - Number(b.precoVenda));
  else if (sort === 'preco_desc')  list.sort((a, b) => Number(b.precoVenda) - Number(a.precoVenda));
  else if (sort === 'ano_novo')    list.sort((a, b) => b.anoModelo - a.anoModelo);
  else if (sort === 'km_baixo')    list.sort((a, b) => a.km - b.km);
  else if (sort === 'recente')     list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  else /* relevancia */            list.sort((a, b) => {
    // destaque + plano da loja + recencia
    const ad = Number(b.destaque) - Number(a.destaque);
    if (ad !== 0) return ad;
    const pa = store.lojas.find((l) => l.id === (a as any).lojaId);
    const pb = store.lojas.find((l) => l.id === (b as any).lojaId);
    const planoRank = (p?: string) => p === 'enterprise' ? 3 : p === 'pro' ? 2 : p === 'basic' ? 1 : 0;
    const pp = planoRank(pb?.plano) - planoRank(pa?.plano);
    if (pp !== 0) return pp;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  res.json(list.map(montaVeiculoPublico));
});

app.get('/api/veiculos/public/:id', (req, res) => {
  const v = store.veiculos.find((x) => x.id === Number(req.params.id));
  if (!v) return res.status(404).json({ error: 'Veículo não encontrado' });
  // Similares: mesma carroceria ou marca, exceto o atual
  const similares = store.veiculos
    .filter((x) => x.id !== v.id && x.status === 'disponivel' && ((x as any).tipoCarroceria === (v as any).tipoCarroceria || x.marca === v.marca))
    .slice(0, 6)
    .map(montaVeiculoPublico);
  res.json({ ...montaVeiculoPublico(v), similares });
});

// ─── Anunciante (loja/PF) — cadastro, painel, anúncios, mensagens ─────────
//
// Endpoints públicos: POST /cadastrar (cria loja + user + JWT).
// Endpoints protegidos: usam authMiddleware + escopo da loja do usuário logado.

/** Devolve a loja do usuário logado, ou 401 se não há. */
function lojaDoUsuario(req: any): any | null {
  const user = store.users.find((u) => u.id === req.auth?.userId);
  if (!user?.lojaId) return null;
  return store.lojas.find((l) => l.id === user.lojaId) ?? null;
}

/** Slugifica string: lowercase + sem acento + hífens. */
function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Cadastro: cria loja + usuário, devolve JWT
app.post('/api/anunciante/cadastrar', async (req, res) => {
  const {
    tipo = 'pj',        // 'pf' ou 'pj'
    nome,               // nome da loja (PJ) ou nome do anunciante (PF)
    nomeContato,        // pessoa de contato (PJ apenas)
    cnpj,
    cpf,
    email,
    senha,
    telefone,
    whatsapp,
    cidade = 'Manaus',
    uf = 'AM',
    endereco,
    cep,
    descricao,
  } = req.body ?? {};

  if (!nome || !email || !senha) {
    return res.status(400).json({ error: 'Nome, e-mail e senha são obrigatórios' });
  }
  if (senha.length < 6) {
    return res.status(400).json({ error: 'Senha deve ter pelo menos 6 caracteres' });
  }
  if (store.users.some((u) => u.email === email)) {
    return res.status(409).json({ error: 'E-mail já cadastrado' });
  }

  // Garante slug único
  let slug = slugify(nome);
  let i = 1;
  while (store.lojas.some((l) => l.slug === slug)) {
    slug = `${slugify(nome)}-${++i}`;
  }

  // Cria loja
  const novaLoja: any = {
    id: (store.lojas.at(-1)?.id ?? 0) + 1,
    slug,
    tipo,
    nome,
    razaoSocial: tipo === 'pj' ? nome : null,
    cnpj: tipo === 'pj' ? cnpj ?? null : null,
    cpf: tipo === 'pf' ? cpf ?? null : null,
    descricao: descricao ?? null,
    logoUrl: null,
    bannerUrl: null,
    cidade, uf,
    endereco: endereco ?? null,
    cep: cep ?? null,
    whatsapp: whatsapp ?? telefone ?? null,
    telefone: telefone ?? null,
    email,
    site: null,
    avaliacao: null,
    avaliacoesCount: 0,
    plano: 'free',
    verificado: false,
    destaque: false,
    nomeContato: nomeContato ?? nome,
    createdAt: new Date(),
  };
  store.lojas.push(novaLoja);

  // Cria usuário "dono" da loja (role anunciante)
  const passwordHashUser = await bcrypt.hash(senha, 10);
  const novoUser: any = {
    id: (store.users.at(-1)?.id ?? 0) + 1,
    email,
    name: nomeContato ?? nome,
    role: 'anunciante',
    passwordHash: passwordHashUser,
    lojaId: novaLoja.id,
    createdAt: new Date(),
  };
  store.users.push(novoUser);

  // Devolve token + user + loja
  const token = signToken({ userId: novoUser.id, role: novoUser.role });
  res.status(201).json({
    token,
    user: { id: novoUser.id, email: novoUser.email, name: novoUser.name, role: novoUser.role },
    loja: novaLoja,
  });
});

// "Quem sou eu" enriquecido — user + loja + stats rápidas
app.get('/api/anunciante/me', authMiddleware, (req: any, res) => {
  const user = store.users.find((u) => u.id === req.auth.userId);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
  const loja = user.lojaId ? store.lojas.find((l) => l.id === user.lojaId) : null;
  res.json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    loja,
  });
});

// Dashboard — números do painel
app.get('/api/anunciante/dashboard', authMiddleware, (req: any, res) => {
  const loja = lojaDoUsuario(req);
  if (!loja) return res.status(403).json({ error: 'Usuário sem loja vinculada' });

  const meusVeiculos = store.veiculos.filter((v) => (v as any).lojaId === loja.id);
  const veiculoIds = new Set(meusVeiculos.map((v) => v.id));
  const meusInteressados = store.interessados.filter((i: any) => veiculoIds.has(i.veiculoId));

  res.json({
    anunciosAtivos: meusVeiculos.filter((v) => v.status === 'disponivel').length,
    anunciosReservados: meusVeiculos.filter((v) => v.status === 'reservado').length,
    anunciosVendidos: meusVeiculos.filter((v) => v.status === 'vendido').length,
    leadsNovos: meusInteressados.filter((i: any) => i.status === 'novo').length,
    leadsTotal: meusInteressados.length,
    valorEstoque: meusVeiculos
      .filter((v) => v.status === 'disponivel')
      .reduce((acc, v) => acc + Number(v.precoVenda), 0),
    ultimosLeads: meusInteressados
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5)
      .map((i: any) => ({
        ...i,
        veiculo: meusVeiculos.find((v) => v.id === i.veiculoId)
          ? { id: i.veiculoId, marca: meusVeiculos.find((v) => v.id === i.veiculoId)!.marca, modelo: meusVeiculos.find((v) => v.id === i.veiculoId)!.modelo }
          : null,
      })),
  });
});

// Anúncios — lista, criação, atualização, deleção (escopo da própria loja)
app.get('/api/anunciante/anuncios', authMiddleware, (req: any, res) => {
  const loja = lojaDoUsuario(req);
  if (!loja) return res.status(403).json({ error: 'Usuário sem loja vinculada' });
  const veiculos = store.veiculos
    .filter((v) => (v as any).lojaId === loja.id)
    .map((v) => ({
      ...v,
      fotos: store.fotos.filter((f) => f.veiculoId === v.id).sort((a, b) => a.ordem - b.ordem),
      leadsCount: store.interessados.filter((i: any) => i.veiculoId === v.id).length,
      leadsNovos: store.interessados.filter((i: any) => i.veiculoId === v.id && i.status === 'novo').length,
    }));
  res.json(veiculos);
});

app.post('/api/anunciante/anuncios', authMiddleware, (req: any, res) => {
  const loja = lojaDoUsuario(req);
  if (!loja) return res.status(403).json({ error: 'Usuário sem loja vinculada' });
  const novo: any = {
    ...req.body,
    id: store.ids.veiculo++,
    lojaId: loja.id,
    // Novo anúncio nasce como rascunho — não aparece no site público até o lojista ativar
    status: req.body.status ?? 'rascunho',
    destaque: !!req.body.destaque,
    dataEntrada: req.body.dataEntrada ?? new Date().toISOString().slice(0, 10),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  store.veiculos.push(novo);
  res.status(201).json(novo);
});

// Ativar anúncio: rascunho/manutencao → disponivel. Faz validações mínimas
// pra não publicar anúncio quebrado (sem marca/modelo/preço/km).
app.post('/api/anunciante/anuncios/:id/ativar', authMiddleware, (req: any, res) => {
  const loja = lojaDoUsuario(req);
  if (!loja) return res.status(403).json({ error: 'Usuário sem loja vinculada' });
  const i = store.veiculos.findIndex((v) => v.id === Number(req.params.id) && (v as any).lojaId === loja.id);
  if (i === -1) return res.status(404).json({ error: 'Anúncio não encontrado' });

  const v = store.veiculos[i] as any;
  const faltando: string[] = [];
  if (!v.marca?.trim()) faltando.push('marca');
  if (!v.modelo?.trim()) faltando.push('modelo');
  if (!Number(v.precoVenda)) faltando.push('preço');
  if (v.km == null || v.km < 0) faltando.push('quilometragem');

  if (faltando.length) {
    return res.status(400).json({
      error: `Faltam dados pra publicar: ${faltando.join(', ')}.`,
      faltando,
    });
  }

  store.veiculos[i] = { ...v, status: 'disponivel', updatedAt: new Date() };
  res.json(store.veiculos[i]);
});

// Pausar anúncio: disponivel → manutencao (volta a ficar fora da vitrine)
app.post('/api/anunciante/anuncios/:id/pausar', authMiddleware, (req: any, res) => {
  const loja = lojaDoUsuario(req);
  if (!loja) return res.status(403).json({ error: 'Usuário sem loja vinculada' });
  const i = store.veiculos.findIndex((v) => v.id === Number(req.params.id) && (v as any).lojaId === loja.id);
  if (i === -1) return res.status(404).json({ error: 'Anúncio não encontrado' });
  store.veiculos[i] = { ...store.veiculos[i], status: 'manutencao', updatedAt: new Date() } as any;
  res.json(store.veiculos[i]);
});

app.put('/api/anunciante/anuncios/:id', authMiddleware, (req: any, res) => {
  const loja = lojaDoUsuario(req);
  if (!loja) return res.status(403).json({ error: 'Usuário sem loja vinculada' });
  const i = store.veiculos.findIndex((v) => v.id === Number(req.params.id) && (v as any).lojaId === loja.id);
  if (i === -1) return res.status(404).json({ error: 'Anúncio não encontrado' });
  store.veiculos[i] = { ...store.veiculos[i], ...req.body, updatedAt: new Date() };
  res.json(store.veiculos[i]);
});

app.delete('/api/anunciante/anuncios/:id', authMiddleware, (req: any, res) => {
  const loja = lojaDoUsuario(req);
  if (!loja) return res.status(403).json({ error: 'Usuário sem loja vinculada' });
  const id = Number(req.params.id);
  const v = store.veiculos.find((x) => x.id === id && (x as any).lojaId === loja.id);
  if (!v) return res.status(404).json({ error: 'Anúncio não encontrado' });
  store.veiculos = store.veiculos.filter((x) => x.id !== id);
  store.fotos = store.fotos.filter((f) => f.veiculoId !== id);
  store.interessados = store.interessados.filter((i: any) => i.veiculoId !== id);
  res.json({ ok: true });
});

// Mensagens (interessados) — inbox do anunciante
app.get('/api/anunciante/mensagens', authMiddleware, (req: any, res) => {
  const loja = lojaDoUsuario(req);
  if (!loja) return res.status(403).json({ error: 'Usuário sem loja vinculada' });
  const meusVeiculos = store.veiculos.filter((v) => (v as any).lojaId === loja.id);
  const veiculoIds = new Set(meusVeiculos.map((v) => v.id));
  const lista = store.interessados
    .filter((i: any) => veiculoIds.has(i.veiculoId))
    .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((i: any) => {
      const v = meusVeiculos.find((x) => x.id === i.veiculoId);
      return {
        ...i,
        veiculo: v ? { id: v.id, marca: v.marca, modelo: v.modelo, anoModelo: v.anoModelo, precoVenda: v.precoVenda } : null,
      };
    });
  res.json(lista);
});

app.put('/api/anunciante/mensagens/:id', authMiddleware, (req: any, res) => {
  const loja = lojaDoUsuario(req);
  if (!loja) return res.status(403).json({ error: 'Usuário sem loja vinculada' });
  const id = Number(req.params.id);
  const i = store.interessados.findIndex((x: any) => x.id === id);
  if (i === -1) return res.status(404).json({ error: 'Mensagem não encontrada' });
  // Check de escopo: o veículo precisa ser da loja
  const v = store.veiculos.find((x) => x.id === (store.interessados[i] as any).veiculoId);
  if (!v || (v as any).lojaId !== loja.id) return res.status(403).json({ error: 'Sem permissão' });
  store.interessados[i] = { ...store.interessados[i], ...req.body, ultimaInteracao: new Date() };
  res.json(store.interessados[i]);
});

// Perfil da loja — edição
app.put('/api/anunciante/perfil', authMiddleware, (req: any, res) => {
  const loja = lojaDoUsuario(req);
  if (!loja) return res.status(403).json({ error: 'Usuário sem loja vinculada' });
  const i = store.lojas.findIndex((l) => l.id === loja.id);
  // Campos imutáveis (id, slug, plano, verificado, createdAt) ficam de fora
  const { id, slug, plano, verificado, createdAt, ...editaveis } = req.body ?? {};
  store.lojas[i] = { ...store.lojas[i], ...editaveis };
  res.json(store.lojas[i]);
});

// ─── Marketplace: lojas e filtros ──────────────────────────────────────────
app.get('/api/public/lojas', (_req, res) => {
  // Lista pública de lojas com contagem de veículos
  const list = store.lojas.map((l) => ({
    ...l,
    veiculosCount: store.veiculos.filter((v) => (v as any).lojaId === l.id && v.status === 'disponivel').length,
  }));
  res.json(list);
});

app.get('/api/public/lojas/:slug', (req, res) => {
  const loja = store.lojas.find((l) => l.slug === req.params.slug);
  if (!loja) return res.status(404).json({ error: 'Loja não encontrada' });
  const veiculos = store.veiculos
    .filter((v) => (v as any).lojaId === loja.id && v.status === 'disponivel')
    .map(montaVeiculoPublico);
  res.json({ ...loja, veiculos, veiculosCount: veiculos.length });
});

app.get('/api/public/filtros', (req, res) => {
  // Filtros já aplicados (pra contagem facetada — ignora o próprio campo na hora de contar)
  const multi = (raw: any): string[] => {
    if (!raw) return [];
    return String(raw).split(',').map((x) => x.trim()).filter(Boolean);
  };
  const marcaSel = multi(req.query.marca);
  const modeloSel = multi(req.query.modelo);
  const carrSel = multi(req.query.tipoCarroceria);
  const combSel = multi(req.query.combustivel);
  const cambSel = multi(req.query.cambio);
  const corSel = multi(req.query.cor);
  const cidadeSel = multi(req.query.cidade);

  // Aplica todos os filtros menos o que estamos contando
  const baseList = store.veiculos.filter((v) => v.status === 'disponivel');
  const filtrar = (excluir: string) => baseList.filter((v) => {
    const loja = store.lojas.find((l) => l.id === (v as any).lojaId);
    if (excluir !== 'marca' && marcaSel.length && !marcaSel.includes(v.marca)) return false;
    if (excluir !== 'modelo' && modeloSel.length && !modeloSel.includes(v.modelo)) return false;
    if (excluir !== 'tipoCarroceria' && carrSel.length && !carrSel.includes((v as any).tipoCarroceria)) return false;
    if (excluir !== 'combustivel' && combSel.length && !combSel.includes(v.combustivel)) return false;
    if (excluir !== 'cambio' && cambSel.length && !cambSel.includes(v.cambio)) return false;
    if (excluir !== 'cor' && corSel.length && !corSel.includes(v.cor)) return false;
    if (excluir !== 'cidade' && cidadeSel.length && (!loja || !cidadeSel.includes(loja.cidade))) return false;
    return true;
  });

  const contar = (campo: string, fn: (v: any) => string | undefined | null) => {
    const list = filtrar(campo);
    const counts: Record<string, number> = {};
    list.forEach((v) => {
      const k = fn(v);
      if (k) counts[k] = (counts[k] ?? 0) + 1;
    });
    return Object.entries(counts).map(([valor, count]) => ({ valor, count })).sort((a, b) => b.count - a.count);
  };

  const marcasCount = contar('marca', (v) => v.marca);
  const modelosCount = contar('modelo', (v) => v.modelo);
  const carroceriasCount = contar('tipoCarroceria', (v) => v.tipoCarroceria);
  const combustiveisCount = contar('combustivel', (v) => v.combustivel);
  const cambiosCount = contar('cambio', (v) => v.cambio);
  const coresCount = contar('cor', (v) => v.cor);
  const cidadesCount = contar('cidade', (v) => {
    const l = store.lojas.find((x) => x.id === (v as any).lojaId);
    return l?.cidade;
  });

  // Modelos dependentes da marca (se há marca selecionada)
  const modelosDaMarca = marcaSel.length
    ? [...new Set(baseList.filter((v) => marcaSel.includes(v.marca)).map((v) => v.modelo))].sort()
    : [];

  const todosDisponiveis = baseList;

  res.json({
    // Listas básicas (compatibilidade)
    marcas: marcasCount.map((x) => x.valor),
    modelos: modelosCount.map((x) => x.valor),
    combustiveis: combustiveisCount.map((x) => x.valor),
    cambios: cambiosCount.map((x) => x.valor),
    cores: coresCount.map((x) => x.valor),
    carrocerias: carroceriasCount.map((x) => x.valor),
    cidades: cidadesCount.map((x) => x.valor),
    // Contagens facetadas
    marcasCount: marcasCount.map(({ valor, count }) => ({ marca: valor, count })),
    modelosCount: modelosCount.map(({ valor, count }) => ({ modelo: valor, count })),
    carroceriasCount: carroceriasCount.map(({ valor, count }) => ({ carroceria: valor, count })),
    combustiveisCount: combustiveisCount.map(({ valor, count }) => ({ combustivel: valor, count })),
    cambiosCount: cambiosCount.map(({ valor, count }) => ({ cambio: valor, count })),
    coresCount: coresCount.map(({ valor, count }) => ({ cor: valor, count })),
    cidadesCount: cidadesCount.map(({ valor, count }) => ({ cidade: valor, count })),
    modelosDaMarca,
    totalVeiculos: todosDisponiveis.length,
    precoMin: Math.min(...todosDisponiveis.map((v) => Number(v.precoVenda))),
    precoMax: Math.max(...todosDisponiveis.map((v) => Number(v.precoVenda))),
    anoMin: Math.min(...todosDisponiveis.map((v) => v.anoModelo)),
    anoMax: Math.max(...todosDisponiveis.map((v) => v.anoModelo)),
  });
});

app.get('/api/veiculos', authMiddleware, (_req, res) => {
  res.json(store.veiculos.map((v) => ({
    ...v,
    fotos: store.fotos.filter((f) => f.veiculoId === v.id).sort((a, b) => a.ordem - b.ordem),
    economics: calcEconomics(v),
    interessadosQtd: store.interessados.filter((i) => i.veiculoId === v.id).length,
    despesasQtd: store.despesas.filter((d) => d.veiculoId === v.id).length,
  })));
});

// FULL: tudo do veículo agregado num único response
app.get('/api/veiculos/:id/full', authMiddleware, (req, res) => {
  const v = store.veiculos.find((x) => x.id === Number(req.params.id));
  if (!v) return res.status(404).json({ error: 'Veículo não encontrado' });
  const fornecedor = store.clientes.find((c) => c.id === v.fornecedorId) ?? null;
  const pagCompra = store.pagamentosCompra.find((p) => p.veiculoId === v.id) ?? null;
  const venda = store.vendas.find((vd) => vd.veiculoId === v.id) ?? null;
  const cliente = venda ? store.clientes.find((c) => c.id === venda.clienteId) : null;
  const vendedor = venda ? store.users.find((u) => u.id === venda.vendedorId) : null;
  res.json({
    ...v,
    fotos: store.fotos.filter((f) => f.veiculoId === v.id).sort((a, b) => a.ordem - b.ordem),
    documentos: store.documentos.filter((d) => d.veiculoId === v.id),
    despesas: store.despesas.filter((d) => d.veiculoId === v.id).sort((a, b) => b.dataDespesa.getTime() - a.dataDespesa.getTime()),
    interessados: store.interessados.filter((i) => i.veiculoId === v.id).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    contratosGerados: store.contratosGerados.filter((c) => c.veiculoId === v.id),
    fornecedor,
    pagamentoCompra: pagCompra,
    venda,
    cliente,
    vendedor: vendedor ? { id: vendedor.id, name: vendedor.name } : null,
    economics: calcEconomics(v),
  });
});

app.get('/api/veiculos/:id', authMiddleware, (req, res) => {
  const v = store.veiculos.find((x) => x.id === Number(req.params.id));
  if (!v) return res.status(404).json({ error: 'Veículo não encontrado' });
  res.json({ ...v, fotos: store.fotos.filter((f) => f.veiculoId === v.id).sort((a, b) => a.ordem - b.ordem) });
});

function parseVeiculo(body: any) {
  const out: any = { ...body };
  if (out.dataEntrada) out.dataEntrada = new Date(out.dataEntrada);
  if (out.dataVenda) out.dataVenda = new Date(out.dataVenda);
  if (out.anoFabricacao !== undefined && out.anoFabricacao !== '') out.anoFabricacao = Number(out.anoFabricacao);
  if (out.anoModelo !== undefined && out.anoModelo !== '') out.anoModelo = Number(out.anoModelo);
  if (out.km !== undefined && out.km !== '') out.km = Number(out.km);
  if (out.portas !== undefined && out.portas !== '') out.portas = Number(out.portas);
  if (out.fornecedorId !== undefined && out.fornecedorId !== '') out.fornecedorId = Number(out.fornecedorId);
  return out;
}

app.post('/api/veiculos', authMiddleware, (req, res) => {
  const parsed = parseVeiculo(req.body);
  const novo = { id: store.ids.veiculo++, ...parsed, createdAt: new Date(), updatedAt: new Date(), dataEntrada: parsed.dataEntrada ?? new Date(), dataVenda: parsed.dataVenda ?? null };
  store.veiculos.push(novo);
  res.status(201).json(novo);
});

app.put('/api/veiculos/:id', authMiddleware, (req, res) => {
  const i = store.veiculos.findIndex((v) => v.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Veículo não encontrado' });
  store.veiculos[i] = { ...store.veiculos[i], ...parseVeiculo(req.body), updatedAt: new Date() };
  res.json(store.veiculos[i]);
});

app.delete('/api/veiculos/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  store.veiculos = store.veiculos.filter((v) => v.id !== id);
  store.fotos = store.fotos.filter((f) => f.veiculoId !== id);
  store.documentos = store.documentos.filter((d) => d.veiculoId !== id);
  store.despesas = store.despesas.filter((d) => d.veiculoId !== id);
  store.interessados = store.interessados.filter((i) => i.veiculoId !== id);
  store.pagamentosCompra = store.pagamentosCompra.filter((p) => p.veiculoId !== id);
  res.json({ ok: true });
});

// Ações em lote — recebe { ids: number[] }
app.post('/api/veiculos/bulk/delete', authMiddleware, requireRole('admin'), (req, res) => {
  const ids: number[] = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : [];
  if (!ids.length) return res.status(400).json({ error: 'Nenhum veículo selecionado' });
  const set = new Set(ids);
  store.veiculos = store.veiculos.filter((v) => !set.has(v.id));
  store.fotos = store.fotos.filter((f) => !set.has(f.veiculoId));
  store.documentos = store.documentos.filter((d) => !set.has(d.veiculoId));
  store.despesas = store.despesas.filter((d) => !set.has(d.veiculoId));
  store.interessados = store.interessados.filter((i) => !set.has(i.veiculoId));
  store.pagamentosCompra = store.pagamentosCompra.filter((p) => !set.has(p.veiculoId));
  res.json({ ok: true, removidos: ids.length });
});

app.post('/api/veiculos/bulk/status', authMiddleware, requireRole('admin'), (req, res) => {
  const ids: number[] = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : [];
  const status = String(req.body?.status ?? '');
  const validos = ['disponivel', 'reservado', 'vendido', 'manutencao', 'rascunho'];
  if (!ids.length) return res.status(400).json({ error: 'Nenhum veículo selecionado' });
  if (!validos.includes(status)) return res.status(400).json({ error: 'Status inválido' });
  const set = new Set(ids);
  let n = 0;
  store.veiculos = store.veiculos.map((v) => {
    if (set.has(v.id)) { n++; return { ...v, status, updatedAt: new Date() } as any; }
    return v;
  });
  res.json({ ok: true, atualizados: n });
});

app.post('/api/veiculos/bulk/destaque', authMiddleware, requireRole('admin'), (req, res) => {
  const ids: number[] = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : [];
  const destaque = !!req.body?.destaque;
  if (!ids.length) return res.status(400).json({ error: 'Nenhum veículo selecionado' });
  const set = new Set(ids);
  let n = 0;
  store.veiculos = store.veiculos.map((v) => {
    if (set.has(v.id)) { n++; return { ...v, destaque, updatedAt: new Date() } as any; }
    return v;
  });
  res.json({ ok: true, atualizados: n });
});

app.post('/api/veiculos/:id/fotos', authMiddleware, upload.array('fotos', 20), (req, res) => {
  const id = Number(req.params.id);
  const files = (req.files as Express.Multer.File[]) ?? [];
  const ordemAtual = store.fotos.filter((f) => f.veiculoId === id).reduce((max, f) => Math.max(max, f.ordem), -1);
  const inseridas = files.map((f, i) => {
    const filename = `${randomUUID()}${path.extname(f.originalname).toLowerCase()}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), f.buffer);
    return { id: store.ids.foto++, veiculoId: id, url: `/uploads/${filename}`, ordem: ordemAtual + 1 + i, createdAt: new Date() };
  });
  store.fotos.push(...inseridas);
  res.status(201).json(inseridas);
});

app.delete('/api/veiculos/:id/fotos/:fotoId', authMiddleware, (req, res) => {
  store.fotos = store.fotos.filter((f) => f.id !== Number(req.params.fotoId));
  res.json({ ok: true });
});

// ─── Despesas (sempre vinculadas a veículo) ────────────────────────────────
app.get('/api/veiculos/:id/despesas', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  res.json(store.despesas.filter((d) => d.veiculoId === id).sort((a, b) => b.dataDespesa.getTime() - a.dataDespesa.getTime()));
});

app.post('/api/veiculos/:id/despesas', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  const nova = { id: store.ids.despesa++, veiculoId: id, ...req.body, dataDespesa: new Date(req.body.dataDespesa ?? new Date()), createdAt: new Date() };
  store.despesas.push(nova);

  // ─── Trigger: gera entrada em Contas a Pagar para refletir no financeiro ───
  const veic = store.veiculos.find((v) => v.id === id);
  const contaPagar = {
    id: store.ids.contaPagar++,
    fornecedorId: null,
    veiculoId: id,
    despesaId: nova.id,
    descricao: nova.descricao,
    categoria: nova.categoria ?? 'outros',
    valor: String(nova.valor),
    parcela: 1,
    totalParcelas: 1,
    vencimento: nova.dataDespesa,
    dataPagamento: nova.pago ? (nova.dataPagamento ? new Date(nova.dataPagamento) : new Date()) : null,
    status: nova.pago ? 'pago' : 'em_aberto',
    banco: nova.formaPagamento ?? null,
    observacoes: `Despesa #${nova.id} · ${veic ? veic.marca + ' ' + veic.modelo : 'veículo'}`,
    createdAt: new Date(),
  };
  store.contasPagar.push(contaPagar);

  res.status(201).json(nova);
});

// ─── Documentos do veículo ─────────────────────────────────────────────────
app.get('/api/veiculos/:id/documentos', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  res.json(store.documentos.filter((d) => d.veiculoId === id).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()));
});

app.post('/api/veiculos/:id/documentos', authMiddleware, upload.array('arquivos', 10), (req, res) => {
  const id = Number(req.params.id);
  const files = (req.files as Express.Multer.File[]) ?? [];
  const tipo = (req.body.tipo as string) || 'outro';
  const observacoes = (req.body.observacoes as string) || null;
  const inseridos = files.map((f) => {
    const filename = `doc-${randomUUID()}${path.extname(f.originalname).toLowerCase()}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), f.buffer);
    return {
      id: store.ids.doc++,
      veiculoId: id,
      tipo,
      nome: f.originalname,
      url: `/uploads/${filename}`,
      mimeType: f.mimetype,
      tamanhoBytes: f.size,
      observacoes,
      createdAt: new Date(),
    };
  });
  store.documentos.push(...inseridos);
  res.status(201).json(inseridos);
});

app.delete('/api/veiculos/:id/documentos/:docId', authMiddleware, (req, res) => {
  const docId = Number(req.params.docId);
  const doc = store.documentos.find((d) => d.id === docId);
  if (doc?.url?.startsWith('/uploads/')) {
    const fp = path.join(UPLOAD_DIR, doc.url.replace('/uploads/', ''));
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
  store.documentos = store.documentos.filter((d) => d.id !== docId);
  res.json({ ok: true });
});

// Lista TODOS os documentos de veículos com info do veículo embutida — base central
app.get('/api/documentos', authMiddleware, (req, res) => {
  const veiculoFiltro = req.query.veiculoId ? Number(req.query.veiculoId) : null;
  const tipoFiltro = req.query.tipo ? String(req.query.tipo) : null;
  const q = (req.query.q as string)?.toLowerCase();

  let lista = [...store.documentos];
  if (veiculoFiltro != null) lista = lista.filter((d) => d.veiculoId === veiculoFiltro);
  if (tipoFiltro) lista = lista.filter((d) => d.tipo === tipoFiltro);

  const enriquecidos = lista
    .map((d) => {
      const v = store.veiculos.find((x) => x.id === d.veiculoId);
      return {
        ...d,
        veiculo: v ? {
          id: v.id,
          marca: v.marca,
          modelo: v.modelo,
          placa: v.placa,
          anoModelo: v.anoModelo,
          status: v.status,
        } : null,
      };
    })
    .filter((d) => !q || (
      d.nome.toLowerCase().includes(q) ||
      d.tipo.toLowerCase().includes(q) ||
      (d.observacoes ?? '').toLowerCase().includes(q) ||
      `${d.veiculo?.marca ?? ''} ${d.veiculo?.modelo ?? ''} ${d.veiculo?.placa ?? ''}`.toLowerCase().includes(q)
    ))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Stats agregados pra cabeçalho da página
  const tipos = Object.entries(
    store.documentos.reduce<Record<string, number>>((acc, d) => {
      acc[d.tipo] = (acc[d.tipo] ?? 0) + 1;
      return acc;
    }, {})
  ).map(([tipo, count]) => ({ tipo, count }));

  const veiculosComDocs = Object.entries(
    store.documentos.reduce<Record<number, number>>((acc, d) => {
      acc[d.veiculoId] = (acc[d.veiculoId] ?? 0) + 1;
      return acc;
    }, {})
  ).map(([vid, count]) => {
    const v = store.veiculos.find((x) => x.id === Number(vid));
    return v ? { veiculoId: v.id, marca: v.marca, modelo: v.modelo, placa: v.placa, count } : null;
  }).filter(Boolean).sort((a: any, b: any) => b.count - a.count);

  res.json({
    documentos: enriquecidos,
    total: store.documentos.length,
    totalFiltrado: enriquecidos.length,
    tamanhoTotalBytes: store.documentos.reduce((s, d) => s + (d.tamanhoBytes ?? 0), 0),
    tipos,
    veiculosComDocs,
  });
});

// ─── Documentos do cliente (CNH, RG, comprovantes) ────────────────────────
app.get('/api/clientes/:id/documentos', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  res.json(store.clienteDocumentos.filter((d) => d.clienteId === id).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()));
});

app.post('/api/clientes/:id/documentos', authMiddleware, upload.array('arquivos', 10), (req, res) => {
  const id = Number(req.params.id);
  const files = (req.files as Express.Multer.File[]) ?? [];
  const tipo = (req.body.tipo as string) || 'outro';
  const observacoes = (req.body.observacoes as string) || null;
  const inseridos = files.map((f) => {
    const filename = `cli-${randomUUID()}${path.extname(f.originalname).toLowerCase()}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), f.buffer);
    return {
      id: store.ids.clienteDoc++,
      clienteId: id,
      tipo,
      nome: f.originalname,
      url: `/uploads/${filename}`,
      mimeType: f.mimetype,
      tamanhoBytes: f.size,
      observacoes,
      createdAt: new Date(),
    };
  });
  store.clienteDocumentos.push(...inseridos);
  res.status(201).json(inseridos);
});

app.delete('/api/clientes/:id/documentos/:docId', authMiddleware, (req, res) => {
  const docId = Number(req.params.docId);
  const doc = store.clienteDocumentos.find((d) => d.id === docId);
  if (doc?.url?.startsWith('/uploads/')) {
    const fp = path.join(UPLOAD_DIR, doc.url.replace('/uploads/', ''));
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
  store.clienteDocumentos = store.clienteDocumentos.filter((d) => d.id !== docId);
  res.json({ ok: true });
});

// ─── Vistoria Carros Manaus (laudo de inspeção do veículo) ───────────────
app.get('/api/veiculos/:id/vistoria', authMiddleware, (req, res) => {
  const veiculoId = Number(req.params.id);
  const v = store.vistorias.find((x) => x.veiculoId === veiculoId);
  res.json(v ?? null);
});

app.put('/api/veiculos/:id/vistoria', authMiddleware, (req, res) => {
  const veiculoId = Number(req.params.id);
  const i = store.vistorias.findIndex((x) => x.veiculoId === veiculoId);
  const body: any = { ...req.body };
  if (body.dataVistoria) body.dataVistoria = new Date(body.dataVistoria);

  if (i === -1) {
    const nova = {
      veiculoId,
      ...body,
      fotos: body.fotos ?? [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    store.vistorias.push(nova);
    return res.status(201).json(nova);
  }
  store.vistorias[i] = { ...store.vistorias[i], ...body, updatedAt: new Date() };
  res.json(store.vistorias[i]);
});

app.delete('/api/veiculos/:id/vistoria', authMiddleware, (req, res) => {
  const veiculoId = Number(req.params.id);
  // Apaga arquivos físicos das fotos
  const v = store.vistorias.find((x) => x.veiculoId === veiculoId);
  v?.fotos?.forEach((f: any) => {
    if (f?.url?.startsWith('/uploads/')) {
      const fp = path.join(UPLOAD_DIR, f.url.replace('/uploads/', ''));
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
  });
  store.vistorias = store.vistorias.filter((x) => x.veiculoId !== veiculoId);
  res.json({ ok: true });
});

app.post('/api/veiculos/:id/vistoria/fotos', authMiddleware, upload.array('arquivos', 30), (req, res) => {
  const veiculoId = Number(req.params.id);
  const files = (req.files as Express.Multer.File[]) ?? [];
  const item = (req.body.item as string) || 'geral';
  const legenda = (req.body.legenda as string) || null;

  let vistoria = store.vistorias.find((x) => x.veiculoId === veiculoId);
  if (!vistoria) {
    vistoria = { veiculoId, fotos: [], createdAt: new Date(), updatedAt: new Date() };
    store.vistorias.push(vistoria);
  }
  if (!vistoria.fotos) vistoria.fotos = [];

  const inseridas = files.map((f) => {
    const filename = `vist-${randomUUID()}${path.extname(f.originalname).toLowerCase()}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), f.buffer);
    return {
      id: store.ids.vistoriaFoto++,
      url: `/uploads/${filename}`,
      item,           // ex: 'frontal', 'lateral_esquerda', 'painel', 'motor', 'chassi'
      legenda,
      mimeType: f.mimetype,
      tamanhoBytes: f.size,
      createdAt: new Date(),
    };
  });
  vistoria.fotos.push(...inseridas);
  vistoria.updatedAt = new Date();
  res.status(201).json(inseridas);
});

app.delete('/api/veiculos/:id/vistoria/fotos/:fotoId', authMiddleware, (req, res) => {
  const veiculoId = Number(req.params.id);
  const fotoId = Number(req.params.fotoId);
  const vistoria = store.vistorias.find((x) => x.veiculoId === veiculoId);
  if (!vistoria) return res.status(404).json({ error: 'Vistoria não encontrada' });
  const foto = vistoria.fotos?.find((f: any) => f.id === fotoId);
  if (foto?.url?.startsWith('/uploads/')) {
    const fp = path.join(UPLOAD_DIR, foto.url.replace('/uploads/', ''));
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
  vistoria.fotos = vistoria.fotos.filter((f: any) => f.id !== fotoId);
  vistoria.updatedAt = new Date();
  res.json({ ok: true });
});

app.put('/api/despesas/:id', authMiddleware, (req, res) => {
  const despesaId = Number(req.params.id);
  const i = store.despesas.findIndex((d) => d.id === despesaId);
  if (i === -1) return res.status(404).json({ error: 'Despesa não encontrada' });
  const body: any = { ...req.body };
  if (body.dataDespesa) body.dataDespesa = new Date(body.dataDespesa);
  if (body.dataPagamento) body.dataPagamento = new Date(body.dataPagamento);
  store.despesas[i] = { ...store.despesas[i], ...body };

  // Sincroniza conta a pagar espelho
  const cpIdx = store.contasPagar.findIndex((c) => c.despesaId === despesaId);
  if (cpIdx !== -1) {
    const d = store.despesas[i];
    store.contasPagar[cpIdx] = {
      ...store.contasPagar[cpIdx],
      descricao: d.descricao,
      categoria: d.categoria ?? store.contasPagar[cpIdx].categoria,
      valor: String(d.valor),
      vencimento: d.dataDespesa,
      banco: d.formaPagamento ?? store.contasPagar[cpIdx].banco,
      status: d.pago ? 'pago' : 'em_aberto',
      dataPagamento: d.pago ? (d.dataPagamento ? new Date(d.dataPagamento) : (store.contasPagar[cpIdx].dataPagamento ?? new Date())) : null,
    };
  }

  res.json(store.despesas[i]);
});

app.delete('/api/despesas/:id', authMiddleware, (req, res) => {
  const despesaId = Number(req.params.id);
  store.despesas = store.despesas.filter((d) => d.id !== despesaId);
  // Remove conta a pagar espelho
  store.contasPagar = store.contasPagar.filter((c) => c.despesaId !== despesaId);
  res.json({ ok: true });
});

// ─── Interessados ──────────────────────────────────────────────────────────
app.post('/api/veiculos/:id/interessados', (req, res) => {
  const id = Number(req.params.id);
  const novo = { id: store.ids.interessado++, veiculoId: id, ...req.body, status: 'novo', origem: req.body.origem ?? 'site', ultimaInteracao: new Date(), createdAt: new Date() };
  store.interessados.push(novo);
  res.status(201).json({ ok: true, id: novo.id });
});

app.put('/api/interessados/:id', authMiddleware, (req, res) => {
  const i = store.interessados.findIndex((x) => x.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Interessado não encontrado' });
  store.interessados[i] = { ...store.interessados[i], ...req.body, ultimaInteracao: new Date() };
  res.json(store.interessados[i]);
});

app.delete('/api/interessados/:id', authMiddleware, (req, res) => {
  store.interessados = store.interessados.filter((x) => x.id !== Number(req.params.id));
  res.json({ ok: true });
});

// ─── Pagamento de compra ───────────────────────────────────────────────────
app.put('/api/veiculos/:id/pagamento-compra', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  const i = store.pagamentosCompra.findIndex((p) => p.veiculoId === id);
  if (i === -1) {
    const novo = { id: store.ids.pagCompra++, veiculoId: id, ...req.body, dataCompra: new Date(req.body.dataCompra ?? new Date()), createdAt: new Date() };
    store.pagamentosCompra.push(novo);
    return res.status(201).json(novo);
  }
  store.pagamentosCompra[i] = { ...store.pagamentosCompra[i], ...req.body };
  res.json(store.pagamentosCompra[i]);
});

// ─── Venda ─────────────────────────────────────────────────────────────────
app.put('/api/veiculos/:id/venda', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  const veic = store.veiculos.find((v) => v.id === id);
  if (!veic) return res.status(404).json({ error: 'Veículo não encontrado' });

  const i = store.vendas.findIndex((v) => v.veiculoId === id);
  if (i === -1) {
    const nova = {
      id: store.ids.venda++,
      veiculoId: id,
      ...req.body,
      clienteId: Number(req.body.clienteId),
      vendedorId: req.body.vendedorId ? Number(req.body.vendedorId) : null,
      dataVenda: new Date(req.body.dataVenda ?? new Date()),
      createdAt: new Date(),
    };
    store.vendas.push(nova);
    veic.status = nova.status === 'concluida' ? 'vendido' : nova.status === 'pendente' ? 'reservado' : 'disponivel';
    if (nova.status === 'concluida') veic.dataVenda = nova.dataVenda;
    return res.status(201).json(nova);
  }

  store.vendas[i] = { ...store.vendas[i], ...req.body };
  if (req.body.status) {
    veic.status = req.body.status === 'concluida' ? 'vendido' : req.body.status === 'pendente' ? 'reservado' : 'disponivel';
    if (req.body.status === 'concluida') veic.dataVenda = store.vendas[i].dataVenda;
  }
  res.json(store.vendas[i]);
});

app.delete('/api/veiculos/:id/venda', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  store.vendas = store.vendas.filter((v) => v.veiculoId !== id);
  const veic = store.veiculos.find((v) => v.id === id);
  if (veic) {
    veic.status = 'disponivel';
    veic.dataVenda = null;
  }
  res.json({ ok: true });
});

// ─── Clientes ──────────────────────────────────────────────────────────────
app.get('/api/clientes', authMiddleware, (req, res) => {
  let list = [...store.clientes];
  if (req.query.papel) list = list.filter((c) => c.papel === req.query.papel || c.papel === 'ambos');
  res.json(list);
});

app.get('/api/clientes/:id', authMiddleware, (req, res) => {
  const c = store.clientes.find((x) => x.id === Number(req.params.id));
  if (!c) return res.status(404).json({ error: 'Cliente não encontrado' });
  res.json(c);
});

function parseCliente(body: any) {
  const d = { ...body };
  const dateFields = ['dataNascimento', 'cnhEmissao', 'cnhValidade', 'cnhPrimeiraHabilitacao'];
  for (const f of dateFields) {
    if (d[f]) d[f] = new Date(d[f]);
    else if (d[f] === '' || d[f] === null) d[f] = null;
  }
  return d;
}

app.post('/api/clientes', authMiddleware, (req, res) => {
  const novo = { id: store.ids.cliente++, ...parseCliente(req.body), createdAt: new Date(), updatedAt: new Date() };
  store.clientes.push(novo);
  res.status(201).json(novo);
});

app.put('/api/clientes/:id', authMiddleware, (req, res) => {
  const i = store.clientes.findIndex((c) => c.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Cliente não encontrado' });
  store.clientes[i] = { ...store.clientes[i], ...parseCliente(req.body), updatedAt: new Date() };
  res.json(store.clientes[i]);
});

app.delete('/api/clientes/:id', authMiddleware, (req, res) => {
  store.clientes = store.clientes.filter((c) => c.id !== Number(req.params.id));
  res.json({ ok: true });
});

// ─── Economics consolidado ─────────────────────────────────────────────────
app.get('/api/economics', authMiddleware, requireRole('admin'), (_req, res) => {
  const linhas = store.veiculos.map((v) => ({
    veiculo: { id: v.id, marca: v.marca, modelo: v.modelo, versao: v.versao, anoModelo: v.anoModelo, placa: v.placa, status: v.status },
    ...calcEconomics(v),
  }));

  const disp = linhas.filter((l) => l.statusEstoque === 'disponivel');
  const totalCapital = disp.reduce((s, l) => s + l.compra + l.despesasTotal, 0);
  const margemMediaPct = disp.length ? disp.reduce((s, l) => s + l.margemPct, 0) / disp.length : 0;
  const tempoMedio = disp.length ? Math.round(disp.reduce((s, l) => s + l.diasEmEstoque, 0) / disp.length) : 0;

  const vendidos = linhas.filter((l) => l.statusEstoque === 'vendido' && l.margemReal !== null);
  const lucroRealizado = vendidos.reduce((s, l) => s + (l.margemReal ?? 0), 0);
  const margemRealMediaPct = vendidos.length
    ? vendidos.reduce((s, l) => s + ((l.margemReal ?? 0) / l.compra) * 100, 0) / vendidos.length
    : 0;

  res.json({
    consolidado: {
      capitalParado: totalCapital.toFixed(2),
      qtdEstoque: disp.length,
      qtdReservado: linhas.filter((l) => l.statusEstoque === 'reservado').length,
      qtdVendido: linhas.filter((l) => l.statusEstoque === 'vendido').length,
      tempoMedioEstoque: tempoMedio,
      margemMediaPct: margemMediaPct.toFixed(1),
      lucroRealizado: lucroRealizado.toFixed(2),
      margemRealMediaPct: margemRealMediaPct.toFixed(1),
    },
    veiculos: linhas.sort((a, b) => b.diasEmEstoque - a.diasEmEstoque),
  });
});

// ─── Usuários ──────────────────────────────────────────────────────────────
app.get('/api/usuarios', authMiddleware, requireRole('admin'), (_req, res) => {
  res.json(store.users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt })));
});

app.post('/api/usuarios', authMiddleware, requireRole('admin'), async (req, res) => {
  if (store.users.some((u) => u.email === req.body.email)) return res.status(409).json({ error: 'E-mail já cadastrado' });
  const novo = { id: store.ids.user++, name: req.body.name, email: req.body.email, role: req.body.role, passwordHash: await bcrypt.hash(req.body.password, 10), createdAt: new Date() };
  store.users.push(novo);
  res.status(201).json({ id: novo.id, name: novo.name, email: novo.email, role: novo.role });
});

app.put('/api/usuarios/:id', authMiddleware, requireRole('admin'), async (req, res) => {
  const i = store.users.findIndex((u) => u.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Usuário não encontrado' });
  if (req.body.password) store.users[i].passwordHash = await bcrypt.hash(req.body.password, 10);
  if (req.body.name) store.users[i].name = req.body.name;
  if (req.body.email) store.users[i].email = req.body.email;
  if (req.body.role) store.users[i].role = req.body.role;
  const u = store.users[i];
  res.json({ id: u.id, name: u.name, email: u.email, role: u.role });
});

app.delete('/api/usuarios/:id', authMiddleware, requireRole('admin'), (req: any, res) => {
  const id = Number(req.params.id);
  if (id === req.auth.userId) return res.status(400).json({ error: 'Não é possível excluir você mesmo' });
  store.users = store.users.filter((u) => u.id !== id);
  res.json({ ok: true });
});

// ─── Contratos PDF ─────────────────────────────────────────────────────────
app.get('/api/contratos/:vendaId/:tipo', authMiddleware, (req, res) => {
  const v = store.vendas.find((x) => x.id === Number(req.params.vendaId));
  if (!v) return res.status(404).json({ error: 'Venda não encontrada' });
  const veiculo = store.veiculos.find((x) => x.id === v.veiculoId);
  const cliente = store.clientes.find((x) => x.id === v.clienteId);
  if (!veiculo || !cliente) return res.status(404).json({ error: 'Dados incompletos' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${req.params.tipo}-venda-${v.id}.pdf"`);
  store.contratosGerados.push({ id: store.ids.contrato++, veiculoId: veiculo.id, vendaId: v.id, tipo: req.params.tipo, geradoPor: (req as any).auth?.userId ?? null, createdAt: new Date() });

  // Usa o template editável se existir; senão cai no gerador hardcoded
  const tpl = store.contratoTemplates.find((t: any) => t.tipo === req.params.tipo);
  const papel = papelResolvido();
  const doc = tpl
    ? gerarContratoDeTemplate(req.params.tipo as TipoContrato, tpl.corpo, { venda: v, veiculo, cliente }, papel)
    : gerarContrato(req.params.tipo as TipoContrato, { venda: v, veiculo, cliente }, papel);
  doc.pipe(res);
  doc.end();
});

// ─── Templates de contrato (editáveis) ─────────────────────────────────────
app.get('/api/contrato-templates', authMiddleware, (_req, res) => {
  res.json({
    templates: store.contratoTemplates,
    variaveis: VARIAVEIS_CONTRATO,
  });
});

app.get('/api/contrato-templates/:id', authMiddleware, (req, res) => {
  const t = store.contratoTemplates.find((x: any) => x.id === Number(req.params.id));
  if (!t) return res.status(404).json({ error: 'Template não encontrado' });
  res.json(t);
});

app.put('/api/contrato-templates/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const i = store.contratoTemplates.findIndex((x: any) => x.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Template não encontrado' });
  store.contratoTemplates[i] = {
    ...store.contratoTemplates[i],
    nome: req.body.nome ?? store.contratoTemplates[i].nome,
    corpo: req.body.corpo ?? store.contratoTemplates[i].corpo,
    atualizadoEm: new Date(),
  };
  res.json(store.contratoTemplates[i]);
});

// Restaura o template pro corpo padrão de fábrica
app.post('/api/contrato-templates/:id/reset', authMiddleware, requireRole('admin'), (req, res) => {
  const i = store.contratoTemplates.findIndex((x: any) => x.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Template não encontrado' });
  const padrao = (TEMPLATES_PADRAO as any)[store.contratoTemplates[i].tipo];
  if (!padrao) return res.status(400).json({ error: 'Sem padrão para este tipo' });
  store.contratoTemplates[i] = {
    ...store.contratoTemplates[i],
    nome: padrao.nome,
    corpo: padrao.corpo,
    atualizadoEm: new Date(),
  };
  res.json(store.contratoTemplates[i]);
});

// Resolve o papel timbrado do store -> config com logoPath absoluto validado
function papelResolvido(): PapelTimbradoResolvido {
  const p = store.papelTimbrado;
  let logoPath: string | null = null;
  if (p.mostrarLogo && p.logoUrl?.startsWith('/uploads/')) {
    const fp = path.join(UPLOAD_DIR, p.logoUrl.replace('/uploads/', ''));
    // PDFKit só renderiza PNG/JPG
    if (fs.existsSync(fp) && /\.(png|jpe?g)$/i.test(fp)) logoPath = fp;
  }
  return { ...p, logoPath };
}

// Monta dados de preview: usa venda real se houver, senão exemplo
function dadosPreviewContrato(): any {
  const venda = store.vendas[0];
  if (venda) {
    const veiculo = store.veiculos.find((x) => x.id === venda.veiculoId);
    const cliente = store.clientes.find((x) => x.id === venda.clienteId);
    if (veiculo && cliente) return { venda, veiculo, cliente };
  }
  return {
    venda: { valorVenda: '89900', formaPagamento: 'pix', entrada: '0', dataVenda: new Date() },
    veiculo: store.veiculos[0] ?? {
      marca: 'Toyota', modelo: 'Corolla', versao: 'XEi', anoFabricacao: 2022, anoModelo: 2023,
      cor: 'Prata', placa: 'ABC-1D23', chassi: '9BR00000000000000', renavam: '00000000000',
      km: 42000, combustivel: 'Flex', cambio: 'Automático',
    },
    cliente: {
      nome: 'João da Silva', tipo: 'pf', documento: '000.000.000-00', rg: '0000000',
      endereco: 'Rua Exemplo, 123', cidade: 'Manaus', uf: 'AM', telefone: '(92) 99999-9999',
      email: 'joao@exemplo.com', cnhNumero: '00000000000',
    },
  };
}

// Preview em PDF (download / abrir em aba)
app.post('/api/contrato-templates/:id/preview', authMiddleware, (req, res) => {
  const t = store.contratoTemplates.find((x: any) => x.id === Number(req.params.id));
  if (!t) return res.status(404).json({ error: 'Template não encontrado' });
  const corpo = req.body.corpo ?? t.corpo;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="preview-${t.tipo}.pdf"`);
  const doc = gerarContratoDeTemplate(t.tipo as TipoContrato, corpo, dadosPreviewContrato(), papelResolvido());
  doc.pipe(res);
  doc.end();
});

// Preview em HTML (exibição inline no editor — funciona em qualquer ambiente)
app.post('/api/contrato-templates/:id/preview-html', authMiddleware, (req, res) => {
  const t = store.contratoTemplates.find((x: any) => x.id === Number(req.params.id));
  if (!t) return res.status(404).json({ error: 'Template não encontrado' });
  const corpo = req.body.corpo ?? t.corpo;
  // Permite preview do papel timbrado em edição (sem salvar) via req.body.papel
  const papel = req.body.papel ? resolverPapelBody(req.body.papel) : papelResolvido();
  const html = renderTemplateHtml(t.tipo as TipoContrato, corpo, dadosPreviewContrato(), papel);
  res.json({ html });
});

// Resolve um papel timbrado vindo do body (edição não-salva)
function resolverPapelBody(p: any): PapelTimbradoResolvido {
  let logoPath: string | null = null;
  if (p.mostrarLogo && p.logoUrl?.startsWith('/uploads/')) {
    const fp = path.join(UPLOAD_DIR, p.logoUrl.replace('/uploads/', ''));
    if (fs.existsSync(fp) && /\.(png|jpe?g)$/i.test(fp)) logoPath = fp;
  }
  return { ...papelTimbradoPadrao(), ...p, logoPath };
}

// ─── Papel timbrado (cabeçalho/rodapé/logo) ─────────────────────────────────
app.get('/api/papel-timbrado', authMiddleware, (_req, res) => {
  res.json(store.papelTimbrado);
});

app.put('/api/papel-timbrado', authMiddleware, requireRole('admin'), (req, res) => {
  const atual = store.papelTimbrado;
  store.papelTimbrado = {
    ...atual,
    ...req.body,
    // empresa é merge profundo pra não perder campos
    empresa: { ...atual.empresa, ...(req.body.empresa ?? {}) },
  };
  res.json(store.papelTimbrado);
});

app.post('/api/papel-timbrado/reset', authMiddleware, requireRole('admin'), (_req, res) => {
  store.papelTimbrado = papelTimbradoPadrao() as any;
  res.json(store.papelTimbrado);
});

// Upload do logo (PNG/JPG)
app.post('/api/papel-timbrado/logo', authMiddleware, requireRole('admin'), upload.single('logo'), (req, res) => {
  const f = req.file;
  if (!f) return res.status(400).json({ error: 'Nenhum arquivo enviado' });
  if (!/^image\/(png|jpe?g)$/i.test(f.mimetype)) {
    return res.status(400).json({ error: 'Use PNG ou JPG (o PDF não suporta SVG/WebP)' });
  }
  const filename = `logo-${randomUUID()}${path.extname(f.originalname).toLowerCase() || '.png'}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), f.buffer);
  store.papelTimbrado.logoUrl = `/uploads/${filename}`;
  store.papelTimbrado.mostrarLogo = true;
  res.status(201).json(store.papelTimbrado);
});

app.delete('/api/papel-timbrado/logo', authMiddleware, requireRole('admin'), (_req, res) => {
  const url = store.papelTimbrado.logoUrl;
  if (url?.startsWith('/uploads/')) {
    const fp = path.join(UPLOAD_DIR, url.replace('/uploads/', ''));
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
  store.papelTimbrado.logoUrl = null;
  store.papelTimbrado.mostrarLogo = false;
  res.json(store.papelTimbrado);
});

// ─── Leads (alias para interessados) ──────────────────────────────────────
app.get('/api/leads', authMiddleware, (_req, res) => {
  const lista = store.interessados.map((l) => {
    const veiculo = l.veiculoId ? store.veiculos.find((v) => v.id === l.veiculoId) : null;
    return {
      ...l,
      veiculo: veiculo ? { id: veiculo.id, marca: veiculo.marca, modelo: veiculo.modelo, placa: veiculo.placa } : null,
    };
  });
  res.json(lista);
});

app.put('/api/leads/:id', authMiddleware, (req, res) => {
  const i = store.interessados.findIndex((x) => x.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Lead não encontrado' });
  store.interessados[i] = { ...store.interessados[i], ...req.body, ultimaInteracao: new Date() };
  res.json(store.interessados[i]);
});

app.delete('/api/leads/:id', authMiddleware, (req, res) => {
  store.interessados = store.interessados.filter((x) => x.id !== Number(req.params.id));
  res.json({ ok: true });
});

// ─── Vendas (lista consolidada) ───────────────────────────────────────────
app.get('/api/vendas', authMiddleware, (_req, res) => {
  res.json(store.vendas.map((v) => {
    const veiculo = store.veiculos.find((x) => x.id === v.veiculoId);
    const cliente = store.clientes.find((x) => x.id === v.clienteId);
    const vendedor = store.users.find((u) => u.id === v.vendedorId);
    return {
      ...v,
      veiculo: veiculo ? { id: veiculo.id, marca: veiculo.marca, modelo: veiculo.modelo, anoModelo: veiculo.anoModelo, placa: veiculo.placa } : null,
      cliente: cliente ? { id: cliente.id, nome: cliente.nome, documento: cliente.documento } : null,
      vendedor: vendedor ? { id: vendedor.id, name: vendedor.name } : null,
    };
  }));
});

// ─── Negociações ─────────────────────────────────────────────────────────
app.get('/api/negociacoes', authMiddleware, (_req, res) => {
  res.json(store.negociacoes.map((n) => {
    const veiculo = n.veiculoId ? store.veiculos.find((x) => x.id === n.veiculoId) : null;
    const cliente = n.clienteId ? store.clientes.find((x) => x.id === n.clienteId) : null;
    const vendedor = n.vendedorId ? store.users.find((u) => u.id === n.vendedorId) : null;
    return {
      ...n,
      veiculo: veiculo ? { id: veiculo.id, marca: veiculo.marca, modelo: veiculo.modelo, versao: veiculo.versao, placa: veiculo.placa, precoVenda: veiculo.precoVenda } : null,
      cliente: cliente ? { id: cliente.id, nome: cliente.nome, telefone: cliente.telefone, email: cliente.email } : null,
      vendedor: vendedor ? { id: vendedor.id, name: vendedor.name } : null,
    };
  }));
});

app.post('/api/negociacoes', authMiddleware, (req, res) => {
  const novo = {
    id: store.ids.negociacao++,
    ...req.body,
    dataAbertura: new Date(req.body.dataAbertura ?? new Date()),
    dataProxContato: req.body.dataProxContato ? new Date(req.body.dataProxContato) : null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  if (novo.proposta && novo.precoAnunciado) {
    novo.desconto = String(Number(novo.precoAnunciado) - Number(novo.proposta));
  }
  store.negociacoes.push(novo);
  res.status(201).json(novo);
});

app.put('/api/negociacoes/:id', authMiddleware, (req, res) => {
  const i = store.negociacoes.findIndex((n) => n.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Negociação não encontrada' });
  const updates: any = { ...req.body, updatedAt: new Date() };
  if (updates.dataProxContato) updates.dataProxContato = new Date(updates.dataProxContato);
  if (updates.proposta && updates.precoAnunciado) {
    updates.desconto = String(Number(updates.precoAnunciado) - Number(updates.proposta));
  }
  store.negociacoes[i] = { ...store.negociacoes[i], ...updates };
  res.json(store.negociacoes[i]);
});

app.delete('/api/negociacoes/:id', authMiddleware, (req, res) => {
  store.negociacoes = store.negociacoes.filter((n) => n.id !== Number(req.params.id));
  res.json({ ok: true });
});

// ─── Comissões ───────────────────────────────────────────────────────────
app.get('/api/comissoes', authMiddleware, (_req, res) => {
  res.json(store.comissoes.map((c) => {
    const venda = store.vendas.find((v) => v.id === c.vendaId);
    const vendedor = c.vendedorId ? store.users.find((u) => u.id === c.vendedorId) : null;
    const veiculo = venda ? store.veiculos.find((v) => v.id === venda.veiculoId) : null;
    return {
      ...c,
      venda: venda ? { id: venda.id, valorVenda: venda.valorVenda, dataVenda: venda.dataVenda, veiculoId: venda.veiculoId } : null,
      vendedor: vendedor ? { id: vendedor.id, name: vendedor.name } : null,
      veiculo: veiculo ? { id: veiculo.id, marca: veiculo.marca, modelo: veiculo.modelo, placa: veiculo.placa } : null,
    };
  }));
});

app.get('/api/comissoes/resumo-vendedor', authMiddleware, (_req, res) => {
  const grupos: Record<number, any> = {};
  store.comissoes.forEach((c) => {
    const id = c.vendedorId ?? 0;
    if (!grupos[id]) {
      const u = c.vendedorId ? store.users.find((x) => x.id === c.vendedorId) : null;
      grupos[id] = { vendedorId: c.vendedorId, vendedor: u?.name ?? null, total: 0, pagas: 0, pendentes: 0, qtd: 0 };
    }
    grupos[id].total += Number(c.valor);
    grupos[id].qtd += 1;
    if (c.status === 'paga') grupos[id].pagas += Number(c.valor);
    if (c.status === 'pendente') grupos[id].pendentes += Number(c.valor);
  });
  res.json(Object.values(grupos).map((g: any) => ({
    ...g,
    total: g.total.toFixed(2),
    pagas: g.pagas.toFixed(2),
    pendentes: g.pendentes.toFixed(2),
  })));
});

app.post('/api/comissoes', authMiddleware, (req, res) => {
  const nova = { id: store.ids.comissao++, ...req.body, createdAt: new Date() };
  store.comissoes.push(nova);
  res.status(201).json(nova);
});

app.put('/api/comissoes/:id', authMiddleware, (req, res) => {
  const i = store.comissoes.findIndex((c) => c.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Comissão não encontrada' });
  const updates: any = { ...req.body };
  if (updates.dataPagamento) updates.dataPagamento = new Date(updates.dataPagamento);
  store.comissoes[i] = { ...store.comissoes[i], ...updates };
  res.json(store.comissoes[i]);
});

app.delete('/api/comissoes/:id', authMiddleware, (req, res) => {
  store.comissoes = store.comissoes.filter((c) => c.id !== Number(req.params.id));
  res.json({ ok: true });
});

// ─── Contas a Pagar ──────────────────────────────────────────────────────
function rebuildStatus(rec: any) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  if (rec.status === 'em_aberto' && new Date(rec.vencimento) < hoje) return { ...rec, status: 'atrasado' };
  return rec;
}

app.get('/api/contas/pagar', authMiddleware, requireRole('admin'), (_req, res) => {
  res.json(store.contasPagar.map((c) => {
    const fornecedor = c.fornecedorId ? store.clientes.find((x) => x.id === c.fornecedorId) : null;
    const veiculo = c.veiculoId ? store.veiculos.find((x) => x.id === c.veiculoId) : null;
    return {
      ...rebuildStatus(c),
      fornecedor: fornecedor ? { id: fornecedor.id, nome: fornecedor.nome } : null,
      veiculo: veiculo ? { id: veiculo.id, marca: veiculo.marca, modelo: veiculo.modelo, placa: veiculo.placa } : null,
    };
  }));
});

app.post('/api/contas/pagar', authMiddleware, requireRole('admin'), (req, res) => {
  const nova = {
    id: store.ids.contaPagar++,
    ...req.body,
    vencimento: new Date(req.body.vencimento),
    dataPagamento: req.body.dataPagamento ? new Date(req.body.dataPagamento) : null,
    createdAt: new Date(),
  };
  store.contasPagar.push(nova);
  res.status(201).json(nova);
});

app.put('/api/contas/pagar/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const i = store.contasPagar.findIndex((c) => c.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Conta não encontrada' });
  const updates: any = { ...req.body };
  if (updates.vencimento) updates.vencimento = new Date(updates.vencimento);
  if (updates.dataPagamento) updates.dataPagamento = new Date(updates.dataPagamento);
  store.contasPagar[i] = { ...store.contasPagar[i], ...updates };
  res.json(store.contasPagar[i]);
});

app.delete('/api/contas/pagar/:id', authMiddleware, requireRole('admin'), (req, res) => {
  store.contasPagar = store.contasPagar.filter((c) => c.id !== Number(req.params.id));
  res.json({ ok: true });
});

app.post('/api/contas/pagar/:id/pagar', authMiddleware, requireRole('admin'), (req, res) => {
  const i = store.contasPagar.findIndex((c) => c.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Conta não encontrada' });
  store.contasPagar[i] = { ...store.contasPagar[i], status: 'pago', dataPagamento: new Date() };
  res.json(store.contasPagar[i]);
});

// ─── Contas a Receber ────────────────────────────────────────────────────
app.get('/api/contas/receber', authMiddleware, requireRole('admin'), (_req, res) => {
  res.json(store.contasReceber.map((c) => {
    const cliente = c.clienteId ? store.clientes.find((x) => x.id === c.clienteId) : null;
    const veiculo = c.veiculoId ? store.veiculos.find((x) => x.id === c.veiculoId) : null;
    return {
      ...rebuildStatus(c),
      cliente: cliente ? { id: cliente.id, nome: cliente.nome } : null,
      veiculo: veiculo ? { id: veiculo.id, marca: veiculo.marca, modelo: veiculo.modelo, placa: veiculo.placa } : null,
    };
  }));
});

app.post('/api/contas/receber', authMiddleware, requireRole('admin'), (req, res) => {
  const nova = {
    id: store.ids.contaReceber++,
    ...req.body,
    vencimento: new Date(req.body.vencimento),
    dataRecebimento: req.body.dataRecebimento ? new Date(req.body.dataRecebimento) : null,
    createdAt: new Date(),
  };
  store.contasReceber.push(nova);
  res.status(201).json(nova);
});

app.put('/api/contas/receber/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const i = store.contasReceber.findIndex((c) => c.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Conta não encontrada' });
  const updates: any = { ...req.body };
  if (updates.vencimento) updates.vencimento = new Date(updates.vencimento);
  if (updates.dataRecebimento) updates.dataRecebimento = new Date(updates.dataRecebimento);
  store.contasReceber[i] = { ...store.contasReceber[i], ...updates };
  res.json(store.contasReceber[i]);
});

app.delete('/api/contas/receber/:id', authMiddleware, requireRole('admin'), (req, res) => {
  store.contasReceber = store.contasReceber.filter((c) => c.id !== Number(req.params.id));
  res.json({ ok: true });
});

app.post('/api/contas/receber/:id/receber', authMiddleware, requireRole('admin'), (req, res) => {
  const i = store.contasReceber.findIndex((c) => c.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Conta não encontrada' });
  store.contasReceber[i] = { ...store.contasReceber[i], status: 'pago', dataRecebimento: new Date() };
  res.json(store.contasReceber[i]);
});

// ─── Metas ──────────────────────────────────────────────────────────────
app.get('/api/metas', authMiddleware, (req, res) => {
  const ano = Number(req.query.ano ?? new Date().getFullYear());
  const lista = store.metas.filter((m) => m.ano === ano).map((m) => {
    const vendedor = m.vendedorId ? store.users.find((u) => u.id === m.vendedorId) : null;
    return { ...m, vendedor: vendedor ? { id: vendedor.id, name: vendedor.name } : null };
  });
  res.json(lista);
});

function parseMeta(body: any) {
  const out: any = { ...body };
  if (out.ano !== undefined && out.ano !== null && out.ano !== '') out.ano = Number(out.ano);
  if (out.mes !== undefined && out.mes !== null && out.mes !== '') out.mes = Number(out.mes);
  if (out.metaQuantidade !== undefined && out.metaQuantidade !== null && out.metaQuantidade !== '') out.metaQuantidade = Number(out.metaQuantidade);
  if (out.metaFaturamento !== undefined && out.metaFaturamento !== null && out.metaFaturamento !== '') out.metaFaturamento = String(out.metaFaturamento);
  if (out.vendedorId !== undefined && out.vendedorId !== null && out.vendedorId !== '') out.vendedorId = Number(out.vendedorId);
  else if (out.vendedorId === '' || out.vendedorId === null) out.vendedorId = null;
  return out;
}

app.post('/api/metas', authMiddleware, requireRole('admin'), (req, res) => {
  const nova = { id: store.ids.meta++, ...parseMeta(req.body), createdAt: new Date(), updatedAt: new Date() };
  store.metas.push(nova);
  res.status(201).json(nova);
});

app.put('/api/metas/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const i = store.metas.findIndex((m) => m.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Meta não encontrada' });
  store.metas[i] = { ...store.metas[i], ...parseMeta(req.body), updatedAt: new Date() };
  res.json(store.metas[i]);
});

app.delete('/api/metas/:id', authMiddleware, requireRole('admin'), (req, res) => {
  store.metas = store.metas.filter((m) => m.id !== Number(req.params.id));
  res.json({ ok: true });
});

app.get('/api/metas/acompanhamento', authMiddleware, (req, res) => {
  const ano = Number(req.query.ano ?? new Date().getFullYear());
  // Agrupar vendas por mes/vendedor
  const realizado: Record<string, { vendedorId: number | null; mes: number; qtd: number; total: number }> = {};
  store.vendas.filter((v) => v.status === 'concluida' && new Date(v.dataVenda).getFullYear() === ano).forEach((v) => {
    const mes = new Date(v.dataVenda).getMonth() + 1;
    const key = `${v.vendedorId ?? 'null'}-${mes}`;
    if (!realizado[key]) realizado[key] = { vendedorId: v.vendedorId, mes, qtd: 0, total: 0 };
    realizado[key].qtd += 1;
    realizado[key].total += Number(v.valorVenda);
  });
  const realArr = Object.values(realizado).map((r) => ({ ...r, total: r.total.toFixed(2) }));
  res.json({ ano, realizado: realArr, metas: store.metas.filter((m) => m.ano === ano) });
});

// ─── BI Dashboard ────────────────────────────────────────────────────────
app.get('/api/bi/dashboard', authMiddleware, requireRole('admin'), (req, res) => {
  const dataDe = req.query.de ? new Date(String(req.query.de)) : new Date(new Date().getFullYear(), 0, 1);
  const dataAte = req.query.ate ? new Date(String(req.query.ate)) : new Date();
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);

  const disp = store.veiculos.filter((v) => v.status === 'disponivel');
  const reserv = store.veiculos.filter((v) => v.status === 'reservado');
  const vend = store.veiculos.filter((v) => v.status === 'vendido');

  const valorEstoqueCompra = disp.reduce((s, v) => s + Number(v.precoCompra), 0)
                           + reserv.reduce((s, v) => s + Number(v.precoCompra), 0);
  const valorEstoqueVenda = disp.reduce((s, v) => s + Number(v.precoVenda), 0)
                          + reserv.reduce((s, v) => s + Number(v.precoVenda), 0);

  const despesasEstoque = store.despesas.filter((d) => {
    const veic = store.veiculos.find((v) => v.id === d.veiculoId);
    return veic && veic.status !== 'vendido';
  }).reduce((s, d) => s + Number(d.valor), 0);

  const margemPotencial = valorEstoqueVenda - valorEstoqueCompra - despesasEstoque;
  const margemPotencialPct = valorEstoqueCompra > 0 ? (margemPotencial / valorEstoqueCompra) * 100 : 0;

  // VENDAS
  const vendasNoPeriodo = store.vendas.filter((v) =>
    v.status === 'concluida' && new Date(v.dataVenda) >= dataDe && new Date(v.dataVenda) <= dataAte
  );
  const faturamento = vendasNoPeriodo.reduce((s, v) => s + Number(v.valorVenda), 0);
  const totalComissoes = vendasNoPeriodo.reduce((s, v) => s + Number(v.comissao ?? 0), 0);

  // PIPELINE
  const leadsCount = store.negociacoes.filter((n) => n.status === 'lead').length;
  const negCount = store.negociacoes.filter((n) => n.status === 'em_negociacao').length;
  const propCount = store.negociacoes.filter((n) => n.status === 'proposta').length;
  const aprovCount = store.negociacoes.filter((n) => n.status === 'aprovada').length;
  const valorPipeline = store.negociacoes
    .filter((n) => ['em_negociacao','proposta','aguardando_financ','aprovada'].includes(n.status))
    .reduce((s, n) => s + Number(n.proposta ?? 0), 0);

  // LEADS (interessados)
  const leadsNovos = store.interessados.filter((i) => i.status === 'novo').length;
  const leadsContato = store.interessados.filter((i) => i.status === 'contato').length;

  // FINANCEIRO
  const aPagarAtivas = store.contasPagar.filter((c) => ['em_aberto','atrasado'].includes(c.status));
  const aReceberAtivas = store.contasReceber.filter((c) => ['em_aberto','atrasado'].includes(c.status));
  const aPagarAtras = store.contasPagar.filter((c) => c.status === 'em_aberto' && new Date(c.vencimento) < hoje).length
                    + store.contasPagar.filter((c) => c.status === 'atrasado').length;
  const aReceberAtras = store.contasReceber.filter((c) => c.status === 'em_aberto' && new Date(c.vencimento) < hoje).length
                      + store.contasReceber.filter((c) => c.status === 'atrasado').length;

  // POR MARCA (últimos 12 meses)
  const umAno = new Date(); umAno.setFullYear(umAno.getFullYear() - 1);
  const vendasMarca: Record<string, { qtd: number; faturamento: number; custo: number }> = {};
  store.vendas.filter((v) => v.status === 'concluida' && new Date(v.dataVenda) >= umAno).forEach((v) => {
    const veic = store.veiculos.find((x) => x.id === v.veiculoId);
    if (!veic) return;
    if (!vendasMarca[veic.marca]) vendasMarca[veic.marca] = { qtd: 0, faturamento: 0, custo: 0 };
    vendasMarca[veic.marca].qtd += 1;
    vendasMarca[veic.marca].faturamento += Number(v.valorVenda);
    vendasMarca[veic.marca].custo += Number(veic.precoCompra);
  });
  const porMarca = Object.entries(vendasMarca).map(([marca, dados]) => ({
    marca, qtd: dados.qtd, faturamento: dados.faturamento.toFixed(2), custo: dados.custo.toFixed(2),
  })).sort((a, b) => b.qtd - a.qtd);

  // POR ORIGEM
  const porOrigemAgg: Record<string, { total: number; ganhos: number }> = {};
  store.interessados.forEach((i) => {
    if (!porOrigemAgg[i.origem]) porOrigemAgg[i.origem] = { total: 0, ganhos: 0 };
    porOrigemAgg[i.origem].total += 1;
    if (i.status === 'ganho') porOrigemAgg[i.origem].ganhos += 1;
  });
  const porOrigem = Object.entries(porOrigemAgg).map(([origem, d]) => ({ origem, total: d.total, ganhos: d.ganhos }));

  // DIAS EM ESTOQUE
  const diasArr = disp.map((v) => Math.floor((dataAtual.getTime() - new Date(v.dataEntrada).getTime()) / 86400000));
  const mediaDias = diasArr.length > 0 ? Math.round(diasArr.reduce((s, d) => s + d, 0) / diasArr.length) : 0;
  const maxDias = diasArr.length > 0 ? Math.max(...diasArr) : 0;
  const acima60 = diasArr.filter((d) => d > 60).length;
  const acima90 = diasArr.filter((d) => d > 90).length;

  const ticketMedio = vendasNoPeriodo.length > 0 ? faturamento / vendasNoPeriodo.length : 0;

  res.json({
    periodo: { de: dataDe, ate: dataAte },
    estoque: {
      qtdDisponiveis: disp.length,
      qtdReservados: reserv.length,
      qtdVendidos: vend.length,
      valorEstoqueCompra: valorEstoqueCompra.toFixed(2),
      valorEstoqueVenda: valorEstoqueVenda.toFixed(2),
      despesasEstoque: despesasEstoque.toFixed(2),
      margemPotencial: margemPotencial.toFixed(2),
      margemPotencialPct: margemPotencialPct.toFixed(2),
    },
    vendas: {
      qtd: vendasNoPeriodo.length,
      faturamento: faturamento.toFixed(2),
      ticketMedio: ticketMedio.toFixed(2),
      totalComissoes: totalComissoes.toFixed(2),
    },
    pipeline: {
      leads: leadsCount,
      emNegociacao: negCount,
      proposta: propCount,
      aprovadas: aprovCount,
      valorPipeline: valorPipeline.toFixed(2),
    },
    leads: {
      novos: leadsNovos,
      contato: leadsContato,
      total: store.interessados.length,
    },
    financeiro: {
      aPagar: {
        total: aPagarAtivas.reduce((s, c) => s + Number(c.valor), 0).toFixed(2),
        qtd: aPagarAtivas.length,
        atrasadas: aPagarAtras,
      },
      aReceber: {
        total: aReceberAtivas.reduce((s, c) => s + Number(c.valor), 0).toFixed(2),
        qtd: aReceberAtivas.length,
        atrasadas: aReceberAtras,
      },
    },
    porMarca,
    porOrigem,
    diasEstoque: { mediaDias, maxDias, acima60, acima90 },
  });
});

// ─── BI DRE ──────────────────────────────────────────────────────────────
app.get('/api/bi/dre', authMiddleware, requireRole('admin'), (req, res) => {
  const ano = Number(req.query.ano ?? new Date().getFullYear());

  const receitas = [0, 0, 0, 0];
  const cmv = [0, 0, 0, 0];
  const comissoes = [0, 0, 0, 0];
  const categorias = ['veiculo', 'operacional', 'salario', 'aluguel', 'marketing', 'imposto', 'outros'];
  const despesasPorCategoria: Record<string, number[]> = {};
  categorias.forEach((c) => (despesasPorCategoria[c] = [0, 0, 0, 0]));

  store.vendas.filter((v) => v.status === 'concluida' && new Date(v.dataVenda).getFullYear() === ano).forEach((v) => {
    const mes = new Date(v.dataVenda).getMonth();
    const tri = Math.floor(mes / 3);
    receitas[tri] += Number(v.valorVenda);
    comissoes[tri] += Number(v.comissao ?? 0);
    const veic = store.veiculos.find((x) => x.id === v.veiculoId);
    if (veic) cmv[tri] += Number(veic.precoCompra);
  });

  store.despesas.filter((d) => new Date(d.dataDespesa).getFullYear() === ano).forEach((d) => {
    const mes = new Date(d.dataDespesa).getMonth();
    const tri = Math.floor(mes / 3);
    const cat = categorias.includes(d.categoria) ? d.categoria : 'outros';
    despesasPorCategoria[cat][tri] += Number(d.valor);
  });

  res.json({
    ano,
    trimestres: ['T1', 'T2', 'T3', 'T4'],
    receitas,
    cmv,
    comissoes,
    despesasPorCategoria,
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// FLUXO DE CAIXA / FUNDO DE INVESTIMENTO
// ═══════════════════════════════════════════════════════════════════════════
//
// Modelo: caixa único do fundo, com aportes/retiradas chronological.
//   - Caixa inicial: aporte do dono pra começar o fundo (sócio "Casa")
//   - Aporte geral: sócio coloca grana no fundo (vira quota proporcional)
//   - Aporte em veículo: sócio entra na operação de um carro específico
//     com % de participação (cap table do veículo)
//   - Retirada: sócio tira dinheiro do fundo
//
// O fluxo agregado inclui: aportes + compras de veículos + despesas + vendas.
// Saldo = sum(entradas) - sum(saídas).
// Lucro acumulado = vendas - (compras + despesas dos veículos vendidos).
// Evolução vs CDI: série diária do saldo, comparado com o mesmo valor inicial
// rendendo CDI ao longo do tempo.

const CDI_PADRAO_ANUAL = 0.1265; // 12.65% a.a. — referência atual SELIC/CDI

// ─── Sócios ──────────────────────────────────────────────────────────────────
app.get('/api/socios', authMiddleware, (_req, res) => {
  // Calcula aporte líquido e quota atual de cada sócio
  const totalAportado = store.aportes
    .filter((a: any) => a.tipo !== 'retirada')
    .reduce((s: number, a: any) => s + Number(a.valor), 0);

  const lista = store.socios.map((s: any) => {
    const aportes = store.aportes.filter((a: any) => a.socioId === s.id);
    const aportado = aportes
      .filter((a: any) => a.tipo !== 'retirada')
      .reduce((sum: number, a: any) => sum + Number(a.valor), 0);
    const retirado = aportes
      .filter((a: any) => a.tipo === 'retirada')
      .reduce((sum: number, a: any) => sum + Number(a.valor), 0);
    const veiculos = store.veiculoSocios
      .filter((vs: any) => vs.socioId === s.id)
      .map((vs: any) => {
        const v = store.veiculos.find((x) => x.id === vs.veiculoId);
        return { veiculoId: vs.veiculoId, percentual: vs.percentual, valorAportado: vs.valorAportado, veiculo: v ? `${v.marca} ${v.modelo}` : null };
      });
    return {
      ...s,
      aportadoTotal: aportado,
      retiradoTotal: retirado,
      aporteLiquido: aportado - retirado,
      quotaPct: totalAportado > 0 ? ((aportado - retirado) / totalAportado) * 100 : 0,
      veiculos,
    };
  });
  res.json(lista);
});

app.post('/api/socios', authMiddleware, (req, res) => {
  const { nome, email, telefone, observacoes } = req.body ?? {};
  if (!nome?.trim()) return res.status(400).json({ error: 'Nome obrigatório' });
  const novo = {
    id: store.ids.socio++,
    nome: nome.trim(),
    email: email ?? null,
    telefone: telefone ?? null,
    observacoes: observacoes ?? null,
    createdAt: new Date(),
  };
  store.socios.push(novo);
  res.status(201).json(novo);
});

app.put('/api/socios/:id', authMiddleware, (req, res) => {
  const i = store.socios.findIndex((s: any) => s.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ error: 'Sócio não encontrado' });
  store.socios[i] = { ...store.socios[i], ...req.body };
  res.json(store.socios[i]);
});

app.delete('/api/socios/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  if (!store.socios.some((s: any) => s.id === id)) {
    return res.status(404).json({ error: 'Sócio não encontrado' });
  }
  // Cascata: remove o sócio + seus aportes + participações em veículos
  const aportesRemovidos = store.aportes.filter((a: any) => a.socioId === id).length;
  store.aportes = store.aportes.filter((a: any) => a.socioId !== id);
  store.veiculoSocios = store.veiculoSocios.filter((vs: any) => vs.socioId !== id);
  store.socios = store.socios.filter((s: any) => s.id !== id);
  res.json({ ok: true, aportesRemovidos });
});

// ─── Resultado do sócio (rateio de custo/lucro por carro) ───────────────────
function calcularResultadoSocio(socioId: number): any {
  const socio = store.socios.find((s: any) => s.id === socioId);
  if (!socio) return null;

  const participacoes = store.veiculoSocios.filter((vs: any) => vs.socioId === socioId);

  const veiculos = participacoes.map((vs: any) => {
    const v = store.veiculos.find((x) => x.id === vs.veiculoId);
    const pct = Number(vs.percentual) / 100;

    const compra = v ? Number(v.precoCompra) : 0;
    const despesas = store.despesas
      .filter((d: any) => d.veiculoId === vs.veiculoId)
      .map((d: any) => ({ descricao: d.descricao, categoria: d.categoria, valor: Number(d.valor), data: d.dataDespesa ?? d.createdAt }));
    const despesasTotal = despesas.reduce((s: number, d: any) => s + d.valor, 0);
    const custoTotal = compra + despesasTotal;

    const venda = store.vendas.find((vd: any) => vd.veiculoId === vs.veiculoId);
    const vendido = !!venda || v?.status === 'vendido';
    const receita = vendido && venda ? Number(venda.valorVenda) : (v ? Number(v.precoVenda) : 0);
    const lucro = receita - custoTotal;

    return {
      veiculoId: vs.veiculoId,
      marca: v?.marca ?? '—',
      modelo: v?.modelo ?? '—',
      versao: v?.versao ?? null,
      placa: v?.placa ?? null,
      anoModelo: v?.anoModelo ?? null,
      status: v?.status ?? '—',
      percentual: Number(vs.percentual),
      valorAportado: Number(vs.valorAportado ?? 0),
      // veículo (100%)
      compra,
      despesas,
      despesasTotal,
      custoTotal,
      receita,
      lucro,
      vendido,
      // cota do sócio
      custoSocio: custoTotal * pct,
      despesasSocio: despesasTotal * pct,
      compraSocio: compra * pct,
      receitaSocio: receita * pct,
      lucroSocio: lucro * pct,
    };
  });

  const totais = veiculos.reduce(
    (acc: any, v: any) => ({
      compraSocio: acc.compraSocio + v.compraSocio,
      despesasSocio: acc.despesasSocio + v.despesasSocio,
      custoSocio: acc.custoSocio + v.custoSocio,
      receitaSocio: acc.receitaSocio + v.receitaSocio,
      lucroSocio: acc.lucroSocio + v.lucroSocio,
      lucroRealizado: acc.lucroRealizado + (v.vendido ? v.lucroSocio : 0),
      lucroProjetado: acc.lucroProjetado + (!v.vendido ? v.lucroSocio : 0),
    }),
    { compraSocio: 0, despesasSocio: 0, custoSocio: 0, receitaSocio: 0, lucroSocio: 0, lucroRealizado: 0, lucroProjetado: 0 },
  );

  // Aportes gerais do sócio (caixa do fundo, fora de veículo específico)
  const aportesGerais = store.aportes
    .filter((a: any) => a.socioId === socioId && a.tipo === 'aporte_geral')
    .reduce((s: number, a: any) => s + Number(a.valor), 0);
  const retiradas = store.aportes
    .filter((a: any) => a.socioId === socioId && a.tipo === 'retirada')
    .reduce((s: number, a: any) => s + Number(a.valor), 0);

  const roiPct = totais.custoSocio > 0 ? (totais.lucroSocio / totais.custoSocio) * 100 : 0;

  return {
    socio: { id: socio.id, nome: socio.nome, email: socio.email ?? null, telefone: socio.telefone ?? null },
    veiculos,
    totais: { ...totais, roiPct, aportesGerais, retiradas },
  };
}

app.get('/api/socios/:id/resultado', authMiddleware, (req, res) => {
  const r = calcularResultadoSocio(Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'Sócio não encontrado' });
  res.json(r);
});

app.get('/api/socios/:id/resultado/pdf', authMiddleware, (req, res) => {
  const r = calcularResultadoSocio(Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'Sócio não encontrado' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="demonstrativo-${r.socio.nome.replace(/\s+/g, '-').toLowerCase()}.pdf"`);
  const doc = gerarDemonstrativoSocio(r, papelResolvido());
  doc.pipe(res);
  doc.end();
});

// Preview HTML do demonstrativo (inline, funciona em qualquer ambiente)
app.get('/api/socios/:id/resultado/html', authMiddleware, (req, res) => {
  const r = calcularResultadoSocio(Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'Sócio não encontrado' });
  res.json({ html: renderDemonstrativoHtml(r, papelResolvido()) });
});

// ─── Aportes (caixa inicial, aportes, retiradas) ────────────────────────────
app.get('/api/aportes', authMiddleware, (_req, res) => {
  const lista = store.aportes.map((a: any) => {
    const socio = a.socioId ? store.socios.find((s: any) => s.id === a.socioId) : null;
    const veiculo = a.veiculoId ? store.veiculos.find((v) => v.id === a.veiculoId) : null;
    return {
      ...a,
      socio: socio ? { id: socio.id, nome: socio.nome } : null,
      veiculo: veiculo ? { id: veiculo.id, marca: veiculo.marca, modelo: veiculo.modelo } : null,
    };
  }).sort((a: any, b: any) => new Date(b.data).getTime() - new Date(a.data).getTime());
  res.json(lista);
});

app.post('/api/aportes', authMiddleware, (req, res) => {
  const { tipo, socioId, veiculoId, valor, percentual, data, descricao } = req.body ?? {};
  if (!['caixa_inicial', 'aporte_geral', 'aporte_veiculo', 'retirada'].includes(tipo)) {
    return res.status(400).json({ error: 'Tipo inválido' });
  }
  if (!Number(valor) || Number(valor) <= 0) {
    return res.status(400).json({ error: 'Valor deve ser maior que zero' });
  }
  if ((tipo === 'aporte_geral' || tipo === 'aporte_veiculo' || tipo === 'retirada') && !socioId) {
    return res.status(400).json({ error: 'Informe o sócio' });
  }
  if (tipo === 'aporte_veiculo' && (!veiculoId || !percentual)) {
    return res.status(400).json({ error: 'Para aporte em veículo, informe veículo e percentual' });
  }
  const novo: any = {
    id: store.ids.aporte++,
    tipo,
    socioId: socioId ?? null,
    veiculoId: veiculoId ?? null,
    valor: Number(valor),
    percentual: percentual ? Number(percentual) : null,
    data: data ? new Date(data) : new Date(),
    descricao: descricao ?? null,
    createdAt: new Date(),
  };
  store.aportes.push(novo);

  // Se for aporte em veículo, sincroniza o cap table
  if (tipo === 'aporte_veiculo' && veiculoId && percentual) {
    const existe = store.veiculoSocios.findIndex(
      (vs: any) => vs.veiculoId === veiculoId && vs.socioId === socioId,
    );
    if (existe >= 0) {
      store.veiculoSocios[existe].percentual = Number(percentual);
      store.veiculoSocios[existe].valorAportado = Number(valor);
    } else {
      store.veiculoSocios.push({
        id: store.ids.veiculoSocio++,
        veiculoId, socioId,
        percentual: Number(percentual),
        valorAportado: Number(valor),
        createdAt: new Date(),
      });
    }
  }

  res.status(201).json(novo);
});

app.put('/api/aportes/:id', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  const i = store.aportes.findIndex((a: any) => a.id === id);
  if (i === -1) return res.status(404).json({ error: 'Aporte não encontrado' });

  const original = store.aportes[i];
  const atualizado = {
    ...original,
    valor: req.body.valor != null ? Number(req.body.valor) : original.valor,
    data: req.body.data ? new Date(req.body.data) : original.data,
    descricao: req.body.descricao !== undefined ? req.body.descricao : original.descricao,
    percentual: req.body.percentual != null ? Number(req.body.percentual) : original.percentual,
  };
  store.aportes[i] = atualizado;

  // Se for aporte_veiculo, sincroniza o cap table
  if (atualizado.tipo === 'aporte_veiculo' && atualizado.veiculoId && atualizado.socioId) {
    const vsIdx = store.veiculoSocios.findIndex(
      (vs: any) => vs.veiculoId === atualizado.veiculoId && vs.socioId === atualizado.socioId,
    );
    if (vsIdx >= 0) {
      if (atualizado.percentual != null) store.veiculoSocios[vsIdx].percentual = atualizado.percentual;
      store.veiculoSocios[vsIdx].valorAportado = atualizado.valor;
    }
  }
  res.json(atualizado);
});

// Edita um pagamento de compra (valor, data, observações)
app.put('/api/pagamentos-compra/:id', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  const i = store.pagamentosCompra.findIndex((p: any) => p.id === id);
  if (i === -1) return res.status(404).json({ error: 'Pagamento não encontrado' });
  const original = store.pagamentosCompra[i];
  store.pagamentosCompra[i] = {
    ...original,
    valor: req.body.valor != null ? String(req.body.valor) : original.valor,
    dataCompra: req.body.dataCompra ? new Date(req.body.dataCompra) : original.dataCompra,
    observacoes: req.body.observacoes !== undefined ? req.body.observacoes : original.observacoes,
  };
  res.json(store.pagamentosCompra[i]);
});

app.delete('/api/aportes/:id', authMiddleware, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const a = store.aportes.find((x: any) => x.id === id);
  if (!a) return res.status(404).json({ error: 'Aporte não encontrado' });
  store.aportes = store.aportes.filter((x: any) => x.id !== id);
  // Se era aporte em veículo, remove do cap table também
  if (a.tipo === 'aporte_veiculo' && a.veiculoId && a.socioId) {
    store.veiculoSocios = store.veiculoSocios.filter(
      (vs: any) => !(vs.veiculoId === a.veiculoId && vs.socioId === a.socioId),
    );
  }
  res.json({ ok: true });
});

// ─── Cap table do veículo ────────────────────────────────────────────────────
app.get('/api/veiculos/:id/socios', authMiddleware, (req, res) => {
  const veiculoId = Number(req.params.id);
  const lista = store.veiculoSocios
    .filter((vs: any) => vs.veiculoId === veiculoId)
    .map((vs: any) => {
      const s = store.socios.find((x: any) => x.id === vs.socioId);
      return { ...vs, socio: s ? { id: s.id, nome: s.nome } : null };
    });
  res.json(lista);
});

app.post('/api/veiculos/:id/socios', authMiddleware, (req, res) => {
  const veiculoId = Number(req.params.id);
  const { socioId, percentual, valorAportado } = req.body ?? {};
  if (!socioId || !percentual) return res.status(400).json({ error: 'Sócio e percentual obrigatórios' });
  if (!store.socios.find((s: any) => s.id === socioId)) return res.status(404).json({ error: 'Sócio não existe' });

  const existe = store.veiculoSocios.findIndex(
    (vs: any) => vs.veiculoId === veiculoId && vs.socioId === socioId,
  );
  if (existe >= 0) {
    store.veiculoSocios[existe] = {
      ...store.veiculoSocios[existe],
      percentual: Number(percentual),
      valorAportado: valorAportado ? Number(valorAportado) : store.veiculoSocios[existe].valorAportado,
    };
    return res.json(store.veiculoSocios[existe]);
  }
  const novo = {
    id: store.ids.veiculoSocio++,
    veiculoId, socioId,
    percentual: Number(percentual),
    valorAportado: Number(valorAportado ?? 0),
    createdAt: new Date(),
  };
  store.veiculoSocios.push(novo);
  res.status(201).json(novo);
});

app.delete('/api/veiculos/:vid/socios/:sid', authMiddleware, (req, res) => {
  const vid = Number(req.params.vid);
  const sid = Number(req.params.sid);
  store.veiculoSocios = store.veiculoSocios.filter(
    (vs: any) => !(vs.veiculoId === vid && vs.socioId === sid),
  );
  res.json({ ok: true });
});

// ─── Fluxo de caixa consolidado ─────────────────────────────────────────────
// Junta TODAS as movimentações: aportes, compras, despesas, vendas — em ordem
// cronológica decrescente. Cada item vira { id, tipo, sinal, valor, data, ... }
function montarFluxo() {
  const movs: any[] = [];

  // Aportes (caixa inicial, aporte geral, aporte veículo) → entradas
  // Retiradas → saídas
  store.aportes.forEach((a: any) => {
    const socio = a.socioId ? store.socios.find((s: any) => s.id === a.socioId) : null;
    const veiculo = a.veiculoId ? store.veiculos.find((v) => v.id === a.veiculoId) : null;
    movs.push({
      origem: 'aporte',
      origemId: a.id,
      tipo: a.tipo,
      categoria: a.tipo === 'retirada' ? 'Retirada' : 'Aporte',
      sinal: a.tipo === 'retirada' ? -1 : 1,
      valor: Number(a.valor),
      data: new Date(a.data),
      descricao: a.descricao || (
        a.tipo === 'caixa_inicial' ? 'Caixa inicial do fundo'
        : a.tipo === 'retirada' ? `Retirada — ${socio?.nome ?? 'sócio'}`
        : `Aporte de ${socio?.nome ?? 'sócio'}${veiculo ? ` — ${veiculo.marca} ${veiculo.modelo}` : ''}`
      ),
      socioId: a.socioId,
      socio: socio ? { id: socio.id, nome: socio.nome } : null,
      veiculoId: a.veiculoId,
      veiculo: veiculo ? { id: veiculo.id, marca: veiculo.marca, modelo: veiculo.modelo } : null,
    });
  });

  // Compras de veículos → saídas
  store.pagamentosCompra.forEach((p: any) => {
    const veiculo = store.veiculos.find((v) => v.id === p.veiculoId);
    movs.push({
      origem: 'compra',
      origemId: p.id,
      tipo: 'compra_veiculo',
      categoria: 'Compra de veículo',
      sinal: -1,
      valor: Number(p.valor),
      data: new Date(p.dataCompra ?? p.createdAt),
      descricao: veiculo ? `Compra ${veiculo.marca} ${veiculo.modelo}` : 'Compra de veículo',
      veiculoId: p.veiculoId,
      veiculo: veiculo ? { id: veiculo.id, marca: veiculo.marca, modelo: veiculo.modelo } : null,
    });
  });

  // Despesas dos veículos → saídas
  store.despesas.forEach((d: any) => {
    const veiculo = store.veiculos.find((v) => v.id === d.veiculoId);
    movs.push({
      origem: 'despesa',
      origemId: d.id,
      tipo: 'despesa',
      categoria: d.categoria ?? 'Despesa',
      sinal: -1,
      valor: Number(d.valor),
      data: new Date(d.dataDespesa ?? d.dataPagamento ?? d.createdAt),
      descricao: d.descricao,
      veiculoId: d.veiculoId,
      veiculo: veiculo ? { id: veiculo.id, marca: veiculo.marca, modelo: veiculo.modelo } : null,
    });
  });

  // Vendas → entradas
  store.vendas.forEach((vd: any) => {
    const veiculo = store.veiculos.find((v) => v.id === vd.veiculoId);
    movs.push({
      origem: 'venda',
      origemId: vd.id,
      tipo: 'venda_veiculo',
      categoria: 'Venda de veículo',
      sinal: 1,
      valor: Number(vd.valorVenda ?? vd.valor),
      data: new Date(vd.dataVenda ?? vd.createdAt),
      descricao: veiculo ? `Venda ${veiculo.marca} ${veiculo.modelo}` : 'Venda',
      veiculoId: vd.veiculoId,
      veiculo: veiculo ? { id: veiculo.id, marca: veiculo.marca, modelo: veiculo.modelo } : null,
    });
  });

  // Ordena ascendente pra calcular saldo cumulativo
  movs.sort((a, b) => a.data.getTime() - b.data.getTime());
  let saldoAcum = 0;
  movs.forEach((m) => {
    saldoAcum += m.sinal * m.valor;
    m.saldoApos = Math.round(saldoAcum * 100) / 100;
  });

  return movs;
}

app.get('/api/fluxo', authMiddleware, (_req, res) => {
  const movs = montarFluxo();
  // Devolve em ordem decrescente (mais recente primeiro) pra UI
  res.json(movs.reverse());
});

app.get('/api/fluxo/saldo', authMiddleware, (_req, res) => {
  const movs = montarFluxo();
  const entradas = movs.filter((m) => m.sinal > 0).reduce((s, m) => s + m.valor, 0);
  const saidas = movs.filter((m) => m.sinal < 0).reduce((s, m) => s + m.valor, 0);
  const saldo = entradas - saidas;

  // Lucro = vendas - (compras + despesas) — ignora aportes (eles são "principal" investido)
  const vendas = movs.filter((m) => m.origem === 'venda').reduce((s, m) => s + m.valor, 0);
  const compras = movs.filter((m) => m.origem === 'compra').reduce((s, m) => s + m.valor, 0);
  const despesas = movs.filter((m) => m.origem === 'despesa').reduce((s, m) => s + m.valor, 0);
  const lucroAcumulado = vendas - compras - despesas;

  const totalAportes = movs.filter((m) => m.origem === 'aporte' && m.sinal > 0).reduce((s, m) => s + m.valor, 0);
  const totalRetiradas = movs.filter((m) => m.origem === 'aporte' && m.sinal < 0).reduce((s, m) => s + m.valor, 0);

  res.json({
    saldo: Math.round(saldo * 100) / 100,
    entradas: Math.round(entradas * 100) / 100,
    saidas: Math.round(saidas * 100) / 100,
    lucroAcumulado: Math.round(lucroAcumulado * 100) / 100,
    breakdown: {
      aportesTotal: Math.round(totalAportes * 100) / 100,
      retiradasTotal: Math.round(totalRetiradas * 100) / 100,
      vendasTotal: Math.round(vendas * 100) / 100,
      comprasTotal: Math.round(compras * 100) / 100,
      despesasTotal: Math.round(despesas * 100) / 100,
    },
    qtdMovimentos: movs.length,
  });
});

// Evolução: PATRIMÔNIO do fundo (NAV = caixa + estoque a custo) vs CDI
app.get('/api/fluxo/evolucao', authMiddleware, (req, res) => {
  // CDI inválido (NaN ou base ≤ 0, que quebraria Math.pow fracionário) → padrão
  let cdiAnual = req.query.cdi != null ? Number(req.query.cdi) : CDI_PADRAO_ANUAL;
  if (!Number.isFinite(cdiAnual) || 1 + cdiAnual <= 0) cdiAnual = CDI_PADRAO_ANUAL;
  const safe = (n: number, fallback = 0) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : fallback);

  // ─── Modelo de PATRIMÔNIO (NAV) a CUSTO ──────────────────────────────────
  // O fundo = dinheiro em caixa + estoque avaliado A CUSTO (compra + despesas
  // do carro). Comprar/preparar um carro NÃO derruba a linha: o caixa que sai
  // vira estoque de mesmo valor → patrimônio constante (sem "barrigadas"). O
  // lucro só aparece na VENDA, quando o custo do carro sai do estoque e entra
  // o valor de venda — a diferença é o lucro REALIZADO. Jamais contabiliza
  // margem não-realizada: o estoque fica a custo, nunca ao preço de venda.
  const movsRaw = montarFluxo();
  // Descarta linhas com valor não-numérico — uma só (NaN) contaminaria caixa,
  // estoque e todo o resto da série a partir daquele dia.
  const movs = movsRaw.filter((m) => Number.isFinite(Number(m.valor)));
  if (movs.length === 0) {
    return res.json({ serie: [], cdiAnual, principal: 0, semAportes: true, estoqueAtual: 0, rendimentoFundoPct: 0, rendimentoCdiPct: 0, rendimentoFundoAnualizadoPct: 0, diasDecorridos: 0 });
  }

  // Normaliza qualquer data pro DIA (meia-noite local).
  const diaDe = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  movs.sort((a, b) => a.data.getTime() - b.data.getTime());

  // ── Estoque por carro (a custo) ──────────────────────────────────────────
  // Cada carro acumula suas compras+despesas (custo) e sai INTEIRO do estoque
  // na venda. `carConta` filtra o que é inventário de verdade: só vira estoque
  // quem tem compra registrada OU está fisicamente em estoque (status ≠ vendido).
  // Assim uma despesa órfã (ex.: taxa de um negócio que não fechou, sem compra
  // e sem carro em estoque) é BAIXADA do patrimônio — vira prejuízo real — em
  // vez de virar "estoque fantasma" que mascara a perda.
  const carBasis: Record<number, { dia: number; valor: number }[]> = {};
  const carVendaDia: Record<number, number> = {};
  const carTemCompra: Record<number, boolean> = {};
  for (const m of movs) {
    const vid = m.veiculoId;
    if (vid == null) continue;
    const valor = Number(m.valor);
    if (m.origem === 'compra') {
      carTemCompra[vid] = true;
      (carBasis[vid] ??= []).push({ dia: diaDe(m.data), valor });
    } else if (m.origem === 'despesa') {
      (carBasis[vid] ??= []).push({ dia: diaDe(m.data), valor });
    } else if (m.origem === 'venda') {
      const d = diaDe(m.data);
      carVendaDia[vid] = carVendaDia[vid] != null ? Math.min(carVendaDia[vid], d) : d;
    }
  }
  const emEstoqueAgora = (vid: number) => {
    const v = store.veiculos.find((x) => x.id === vid);
    return v ? v.status !== 'vendido' : false; // disponível/reservado/manutenção = ainda é seu
  };
  const carConta: Record<number, boolean> = {};
  for (const vid of Object.keys(carBasis).map(Number)) {
    carConta[vid] = !!carTemCompra[vid] || emEstoqueAgora(vid);
  }
  // Estoque a custo no dia t: soma o custo acumulado (compras+despesas com
  // dia ≤ t) dos carros que contam e ainda não foram vendidos até t. Fórmula
  // direta (não incremental) → imune à ordem dos lançamentos (venda antes da
  // compra, mesmo dia, etc.).
  const estoqueEm = (t: number) => {
    let total = 0;
    for (const vidStr of Object.keys(carBasis)) {
      const vid = Number(vidStr);
      if (!carConta[vid]) continue;                              // órfã → baixada (não é estoque)
      if (carVendaDia[vid] != null && t >= carVendaDia[vid]) continue; // já vendido nesse dia
      for (const b of carBasis[vid]) if (b.dia <= t) total += b.valor;
    }
    return total;
  };

  const dataInicial = new Date(diaDe(movs[0].data));
  // Cobre venda com data no futuro (ex.: fuso empurra a venda pro dia seguinte):
  // a linha precisa chegar até o último lançamento, senão o salto da venda
  // (todo o ganho realizado) nunca renderiza e o gráfico fica falsamente plano.
  const ultimoMovDia = movs.reduce((mx, m) => Math.max(mx, diaDe(m.data)), diaDe(movs[0].data));
  const dataFinal = new Date(Math.max(diaDe(new Date()), ultimoMovDia));
  const taxaDiaria = Math.pow(1 + cdiAnual, 1 / 365) - 1;

  const serie: any[] = [];
  let caixa = 0;
  const cdiAportado: { valor: number; data: number }[] = []; // só aportes entram no CDI
  let idx = 0;

  for (let d = new Date(dataInicial); diaDe(d) <= diaDe(dataFinal); d.setDate(d.getDate() + 1)) {
    const t = diaDe(d);
    while (idx < movs.length && diaDe(movs[idx].data) <= t) {
      const m = movs[idx];
      const valor = Number(m.valor);
      caixa += m.sinal * valor; // caixa real: aporte +, compra/despesa −, venda +
      if (m.origem === 'aporte') cdiAportado.push({ valor: m.sinal * valor, data: diaDe(m.data) });
      idx++;
    }
    const estoque = estoqueEm(t);
    const nav = caixa + estoque; // patrimônio do fundo
    let cdi = 0;
    for (const ap of cdiAportado) {
      const dias = Math.max(0, Math.floor((t - ap.data) / 86400000));
      cdi += ap.valor * Math.pow(1 + taxaDiaria, dias);
    }
    serie.push({
      data: new Date(t).toISOString().slice(0, 10),
      saldoFundo: safe(nav),
      saldoCaixa: safe(caixa),
      saldoEstoque: safe(estoque),
      saldoCdi: safe(cdi),
    });
  }

  const principal = cdiAportado.reduce((s, a) => s + a.valor, 0);
  const ultimo = serie[serie.length - 1];
  const dias = Math.max(1, Math.floor((diaDe(dataFinal) - diaDe(dataInicial)) / 86400000));

  // Rendimentos só fazem sentido com aportes (capital de referência).
  // NAV − principal = lucro REALIZADO (estoque a custo não gera ganho).
  const rendimentoFundo = principal > 0 ? ((ultimo.saldoFundo - principal) / principal) * 100 : 0;
  const rendimentoCdi = principal > 0 ? ((ultimo.saldoCdi - principal) / principal) * 100 : 0;

  res.json({
    serie,
    cdiAnual,
    principal: safe(principal),
    semAportes: principal <= 0, // front mostra dica pra registrar caixa inicial
    estoqueAtual: safe(ultimo.saldoEstoque),
    rendimentoFundoPct: safe(rendimentoFundo),
    rendimentoCdiPct: safe(rendimentoCdi),
    rendimentoFundoAnualizadoPct: 0, // não anualizamos (evita extrapolar período curto)
    diasDecorridos: dias,
  });
});

app.use((err: Error, _req: any, res: any, _next: any) => {
  console.error('[erro]', err);
  res.status(500).json({ error: err.message ?? 'Erro interno' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✓ Carros Manaus PREVIEW em http://0.0.0.0:${PORT}`);
  console.log(`✓ Dados carregados da planilha Aurion (1 BMW · 1 compra · 4 despesas)`);
  console.log(`✓ Login admin: admin@vexamotors.com / admin123`);
  console.log(`✓ Login vendedor: vendedor@vexamotors.com / vendedor123`);
});
