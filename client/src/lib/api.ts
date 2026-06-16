const TOKEN_KEY = 'vexa.token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

async function request<T>(method: Method, url: string, body?: unknown, isForm = false): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!isForm && body) headers['Content-Type'] = 'application/json';

  const res = await fetch(url, {
    method,
    headers,
    body: isForm ? (body as FormData) : body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    clearToken();
    if (!url.includes('/auth/')) window.location.href = '/admin/login';
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(data?.error?.toString?.() || data?.error || `Erro ${res.status}`);
  return data as T;
}

async function downloadPdf(url: string, filename: string): Promise<void> {
  const token = getToken();
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error(`Erro ao baixar PDF: ${res.status}`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

async function openPdf(url: string): Promise<void> {
  const token = getToken();
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error(`Erro ao abrir PDF: ${res.status}`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, '_blank');
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

/** Abre PDF gerado por um POST (ex: preview de template com corpo em edição). */
async function openPdfPost(url: string, body: unknown): Promise<void> {
  const objectUrl = await pdfUrlPost(url, body);
  window.open(objectUrl, '_blank');
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

/** Gera um PDF via POST e devolve a object URL do blob (pra exibir inline em iframe). */
async function pdfUrlPost(url: string, body: unknown): Promise<string> {
  const token = getToken();
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Erro ao gerar PDF: ${res.status}`);
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

/** Gera um PDF via GET e devolve a object URL do blob (pra exibir inline em iframe). */
async function pdfUrlGet(url: string): Promise<string> {
  const token = getToken();
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error(`Erro ao gerar PDF: ${res.status}`);
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export const api = {
  get: <T,>(url: string) => request<T>('GET', url),
  post: <T,>(url: string, body?: unknown) => request<T>('POST', url, body),
  put: <T,>(url: string, body?: unknown) => request<T>('PUT', url, body),
  del: <T,>(url: string) => request<T>('DELETE', url),
  upload: <T,>(url: string, formData: FormData) => request<T>('POST', url, formData, true),
  downloadPdf,
  openPdf,
  openPdfPost,
  pdfUrlPost,
  pdfUrlGet,
};

// ─── Tipos ──────────────────────────────────────────────────────────────────
export type StatusVeiculo = 'disponivel' | 'reservado' | 'vendido' | 'manutencao';

export interface Veiculo {
  id: number;
  marca: string;
  modelo: string;
  versao?: string | null;
  anoFabricacao: number;
  anoModelo: number;
  cor: string;
  placa?: string | null;
  chassi?: string | null;
  renavam?: string | null;
  km: number;
  combustivel: string;
  cambio: string;
  portas: number;
  precoCompra: string;
  precoVenda: string;
  precoFipe?: string | null;
  status: StatusVeiculo;
  destaque: boolean;
  descricao?: string | null;
  opcionais?: string[] | null;
  fornecedorId?: number | null;
  dataEntrada: string;
  dataVenda?: string | null;
  fotos?: { id: number; url: string; ordem: number }[];
  economics?: Economics;
  interessadosQtd?: number;
  despesasQtd?: number;
}

export interface Economics {
  compra: number;
  venda: number;
  fipe: number;
  fipeDelta: number | null;
  despesasTotal: number;
  despesasQtd: number;
  custoTotal: number;
  margemBruta: number;
  margemLiquida: number;
  margemPct: number;
  margemReal: number | null;
  valorVendido: number | null;
  diasEmEstoque: number;
  statusEstoque: StatusVeiculo;
}

export interface Cliente {
  id: number;
  nome: string;
  tipo: 'pf' | 'pj';
  documento?: string | null;
  rg?: string | null;
  rgEmissor?: string | null;
  dataNascimento?: string | null;
  nacionalidade?: string | null;
  estadoCivil?: string | null;
  profissao?: string | null;
  email?: string | null;
  telefone?: string | null;
  endereco?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  cep?: string | null;
  /* CNH */
  cnhNumero?: string | null;
  cnhCategoria?: string | null;
  cnhEmissao?: string | null;
  cnhValidade?: string | null;
  cnhPrimeiraHabilitacao?: string | null;
  cnhUf?: string | null;
  /* PJ */
  inscricaoEstadual?: string | null;
  inscricaoMunicipal?: string | null;
  /* Sistema */
  papel: 'cliente' | 'fornecedor' | 'ambos';
  observacoes?: string | null;
}

export interface ClienteDocumento {
  id: number;
  clienteId: number;
  tipo: string;
  nome: string;
  url: string;
  mimeType?: string | null;
  tamanhoBytes?: number | null;
  observacoes?: string | null;
  createdAt: string;
}

export interface VeiculoDocumento {
  id: number;
  veiculoId: number;
  tipo: string;
  nome: string;
  url: string;
  mimeType?: string | null;
  tamanhoBytes?: number | null;
  observacoes?: string | null;
  createdAt: string;
}

export interface Despesa {
  id: number;
  veiculoId: number;
  descricao: string;
  categoria: string;
  valor: string;
  dataDespesa: string;
  dataPagamento?: string | null;
  formaPagamento?: string | null;
  pago: boolean;
  observacoes?: string | null;
}

export interface Interessado {
  id: number;
  veiculoId?: number | null;
  nome: string;
  telefone: string;
  email?: string | null;
  mensagem?: string | null;
  origem: 'site' | 'whatsapp' | 'presencial' | 'telefone' | string;
  status: 'novo' | 'contato' | 'negociacao' | 'perdido' | 'ganho';
  ultimaInteracao: string;
  createdAt: string;
}

export interface Documento {
  id: number;
  veiculoId: number;
  tipo: string;
  nome: string;
  url: string;
  observacoes?: string | null;
  createdAt: string;
}

export interface PagamentoCompra {
  id: number;
  veiculoId: number;
  fornecedorId?: number | null;
  valor: string;
  formaPagamento: string;
  entrada?: string | null;
  parcelas?: number | null;
  valorParcela?: string | null;
  banco?: string | null;
  observacoes?: string | null;
  dataCompra: string;
}

export interface Venda {
  id: number;
  veiculoId: number;
  clienteId: number;
  vendedorId?: number | null;
  valorVenda: string;
  formaPagamento: string;
  entrada?: string | null;
  parcelas?: number | null;
  valorParcela?: string | null;
  banco?: string | null;
  comissao?: string | null;
  observacoes?: string | null;
  status: 'concluida' | 'pendente' | 'cancelada';
  dataVenda: string;
}

export interface VeiculoFull extends Veiculo {
  documentos: Documento[];
  despesas: Despesa[];
  interessados: Interessado[];
  contratosGerados: { id: number; tipo: string; createdAt: string }[];
  fornecedor: Cliente | null;
  pagamentoCompra: PagamentoCompra | null;
  venda: Venda | null;
  cliente: Cliente | null;
  vendedor: { id: number; name: string } | null;
  economics: Economics;
}

export interface PlacaLookup {
  placa: string;
  marca: string;
  modelo: string;
  versao?: string | null;
  anoFabricacao: number;
  anoModelo: number;
  cor: string;
  combustivel: string;
  chassi?: string | null;
  renavam?: string | null;
  municipio?: string;
  uf?: string;
  _mock?: boolean;
}

export interface EconomicsPayload {
  consolidado: {
    capitalParado: string;
    qtdEstoque: number;
    qtdReservado: number;
    qtdVendido: number;
    tempoMedioEstoque: number;
    margemMediaPct: string;
    lucroRealizado: string;
    margemRealMediaPct: string;
  };
  veiculos: (Economics & {
    veiculo: { id: number; marca: string; modelo: string; versao: string | null; anoModelo: number; placa: string | null; status: StatusVeiculo };
  })[];
}

export interface Usuario {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'vendedor';
  createdAt?: string;
}

/* ─── ERP estendido ──────────────────────────────────────────── */

export type StatusNegociacao = 'lead' | 'em_negociacao' | 'proposta' | 'aguardando_financ' | 'aprovada' | 'fechada' | 'perdida';

export interface Negociacao {
  id: number;
  veiculoId?: number | null;
  clienteId?: number | null;
  leadId?: number | null;
  vendedorId?: number | null;
  precoAnunciado?: string | null;
  proposta?: string | null;
  desconto?: string | null;
  entrada?: string | null;
  formaPagamento?: string | null;
  financiamento?: boolean | null;
  banco?: string | null;
  trocaVeiculo?: string | null;
  valorTroca?: string | null;
  status: StatusNegociacao;
  proximaAcao?: string | null;
  dataProxContato?: string | null;
  observacoes?: string | null;
  dataAbertura: string;
  veiculo?: { id: number; marca: string; modelo: string; versao?: string | null; placa?: string | null; precoVenda?: string } | null;
  cliente?: { id: number; nome: string; telefone?: string | null; email?: string | null } | null;
  vendedor?: { id: number; name: string } | null;
}

export type StatusComissao = 'pendente' | 'aprovada' | 'paga' | 'cancelada';

export interface Comissao {
  id: number;
  vendaId: number;
  vendedorId?: number | null;
  percentual: string;
  valorBase: string;
  valor: string;
  status: StatusComissao;
  dataPagamento?: string | null;
  observacoes?: string | null;
  createdAt: string;
  venda?: { id: number; valorVenda: string; dataVenda: string; veiculoId: number } | null;
  vendedor?: { id: number; name: string } | null;
  veiculo?: { id: number; marca: string; modelo: string; placa?: string | null } | null;
}

export interface ResumoVendedor {
  vendedorId: number | null;
  vendedor: string | null;
  total: string;
  pagas: string;
  pendentes: string;
  qtd: number;
}

export type StatusConta = 'em_aberto' | 'pago' | 'atrasado' | 'cancelado';

export interface ContaPagar {
  id: number;
  fornecedorId?: number | null;
  veiculoId?: number | null;
  despesaId?: number | null;
  descricao: string;
  categoria: string;
  valor: string;
  parcela: number;
  totalParcelas: number;
  vencimento: string;
  dataPagamento?: string | null;
  status: StatusConta;
  banco?: string | null;
  observacoes?: string | null;
  fornecedor?: { id: number; nome: string } | null;
  veiculo?: { id: number; marca: string; modelo: string; placa?: string | null } | null;
}

export interface ContaReceber {
  id: number;
  clienteId?: number | null;
  veiculoId?: number | null;
  vendaId?: number | null;
  descricao: string;
  valor: string;
  parcela: number;
  totalParcelas: number;
  vencimento: string;
  dataRecebimento?: string | null;
  status: StatusConta;
  banco?: string | null;
  observacoes?: string | null;
  cliente?: { id: number; nome: string } | null;
  veiculo?: { id: number; marca: string; modelo: string; placa?: string | null } | null;
}

export interface Meta {
  id: number;
  vendedorId?: number | null;
  ano: number;
  mes: number;
  metaQuantidade: number;
  metaFaturamento: string;
  observacoes?: string | null;
  vendedor?: { id: number; name: string } | null;
}

export interface Dashboard {
  periodo: { de: string; ate: string };
  estoque: {
    qtdDisponiveis: number;
    qtdReservados: number;
    qtdVendidos: number;
    valorEstoqueCompra: string;
    valorEstoqueVenda: string;
    despesasEstoque: string;
    margemPotencial: string;
    margemPotencialPct: string;
  };
  vendas: { qtd: number; faturamento: string; ticketMedio: string; totalComissoes: string };
  pipeline: { leads: number; emNegociacao: number; proposta: number; aprovadas: number; valorPipeline: string };
  leads: { novos: number; contato: number; total: number };
  financeiro: {
    aPagar: { total: string; qtd: number; atrasadas: number };
    aReceber: { total: string; qtd: number; atrasadas: number };
  };
  porMarca: { marca: string; qtd: number; faturamento: string; custo: string }[];
  porOrigem: { origem: string; total: number; ganhos: number }[];
  diasEstoque: { mediaDias: number; maxDias: number; acima60: number; acima90: number };
}

export interface DRE {
  ano: number;
  trimestres: string[];
  receitas: number[];
  cmv: number[];
  comissoes: number[];
  despesasPorCategoria: Record<string, number[]>;
}

export interface AcompanhamentoMeta {
  ano: number;
  realizado: { vendedorId: number | null; mes: number; qtd: number; total: string }[];
  metas: Meta[];
}
