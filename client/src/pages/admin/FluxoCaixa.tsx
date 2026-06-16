import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus, Wallet, Target, X, Calendar, Car, Pencil, Download,
  ArrowUpRight, ArrowDownRight, Trash2, Users, Coins, PiggyBank, AlertCircle, Save,
  TrendingUp, FileText, Eye, Loader2, ChevronRight,
} from 'lucide-react';
import { api } from '@/lib/api';
import { fmtBRLinteiro } from '@/lib/format';
import MoneyInput from '@/components/MoneyInput';

// ─── Tipos ──────────────────────────────────────────────────────────────────
type Saldo = {
  saldo: number; entradas: number; saidas: number; lucroAcumulado: number;
  breakdown: {
    aportesTotal: number; retiradasTotal: number;
    vendasTotal: number; comprasTotal: number; despesasTotal: number;
  };
  qtdMovimentos: number;
};

type Mov = {
  origem: 'aporte' | 'compra' | 'despesa' | 'venda';
  origemId: number;
  tipo: string;
  categoria: string;
  sinal: 1 | -1;
  valor: number;
  data: string;
  descricao: string;
  saldoApos: number;
  socio?: { id: number; nome: string } | null;
  veiculo?: { id: number; marca: string; modelo: string } | null;
};

type Socio = {
  id: number; nome: string; email?: string; telefone?: string;
  aportadoTotal: number; retiradoTotal: number; aporteLiquido: number;
  quotaPct: number;
  veiculos: { veiculoId: number; percentual: number; valorAportado: number; veiculo: string | null }[];
};

type Evolucao = {
  serie: { data: string; saldoFundo: number; saldoCaixa?: number; saldoEstoque?: number; saldoCdi: number }[];
  cdiAnual: number; principal: number;
  semAportes?: boolean;
  estoqueAtual?: number;
  rendimentoFundoPct: number; rendimentoCdiPct: number; rendimentoFundoAnualizadoPct: number;
  diasDecorridos: number;
};

type VeiculoMini = { id: number; marca: string; modelo: string; precoVenda: string };

// ─── Página ─────────────────────────────────────────────────────────────────
export default function FluxoCaixa() {
  const qc = useQueryClient();
  const [aba, setAba] = useState<'fluxo' | 'socios'>('fluxo');
  const [modalAberto, setModalAberto] = useState(false);
  const [editandoMov, setEditandoMov] = useState<Mov | null>(null);
  const [filtroOrigem, setFiltroOrigem] = useState<'todos' | Mov['origem']>('todos');

  const { data: saldo } = useQuery({
    queryKey: ['fluxo-saldo'],
    queryFn: () => api.get<Saldo>('/api/fluxo/saldo'),
  });
  const { data: movs = [] } = useQuery({
    queryKey: ['fluxo-movs'],
    queryFn: () => api.get<Mov[]>('/api/fluxo'),
  });
  const { data: socios = [] } = useQuery({
    queryKey: ['socios'],
    queryFn: () => api.get<Socio[]>('/api/socios'),
  });
  const { data: evolucao } = useQuery({
    queryKey: ['fluxo-evolucao'],
    queryFn: () => api.get<Evolucao>('/api/fluxo/evolucao'),
  });
  const { data: veiculos = [] } = useQuery({
    queryKey: ['veiculos-mini'],
    queryFn: () => api.get<VeiculoMini[]>('/api/veiculos'),
  });

  const movsFiltrados = useMemo(
    () => filtroOrigem === 'todos' ? movs : movs.filter((m) => m.origem === filtroOrigem),
    [movs, filtroOrigem],
  );

  const removerAporte = useMutation({
    mutationFn: (id: number) => api.del(`/api/aportes/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fluxo-saldo'] });
      qc.invalidateQueries({ queryKey: ['fluxo-movs'] });
      qc.invalidateQueries({ queryKey: ['fluxo-evolucao'] });
      qc.invalidateQueries({ queryKey: ['socios'] });
    },
  });

  return (
    <div className="px-8 lg:px-12 py-8">

      {/* Cabeçalho */}
      <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
        <div>
          <div className="label-data text-granite-500 mb-1">Financeiro</div>
          <h1 className="vx-h1" style={{ fontSize: 36 }}>Fluxo de caixa</h1>
          <p className="text-[13px] text-granite-600 mt-1">
            Evolução do fundo, aportes e sócios.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {aba === 'fluxo' && (
            <button
              onClick={() => exportarCSV(movs)}
              disabled={movs.length === 0}
              className="h-11 px-4 rounded-md border border-granite-300 hover:border-ink text-[13px] font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="Exportar movimentos para CSV"
            >
              <Download size={14}/> Exportar CSV
            </button>
          )}
          <button
            onClick={() => setModalAberto(true)}
            className="btn-ink h-11 px-5"
          >
            <Plus size={15}/> Novo movimento
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-granite-200">
        <button
          onClick={() => setAba('fluxo')}
          className={`px-4 h-10 text-[13px] font-medium inline-flex items-center gap-2 border-b-2 -mb-px transition-colors ${
            aba === 'fluxo' ? 'border-ink text-ink' : 'border-transparent text-granite-500 hover:text-ink'
          }`}
        >
          <Wallet size={14}/> Fluxo & movimentos
        </button>
        <button
          onClick={() => setAba('socios')}
          className={`px-4 h-10 text-[13px] font-medium inline-flex items-center gap-2 border-b-2 -mb-px transition-colors ${
            aba === 'socios' ? 'border-ink text-ink' : 'border-transparent text-granite-500 hover:text-ink'
          }`}
        >
          <Users size={14}/> Resultado dos sócios
          {socios.length > 0 && <span className="px-1.5 h-4 inline-flex items-center text-[10px] font-mono bg-snow rounded-full">{socios.length}</span>}
        </button>
      </div>

      {aba === 'socios' && <AbaSocios socios={socios}/>}

      {aba === 'fluxo' && <>

      {/* Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard
          icon={Wallet}
          label="Saldo do fundo"
          valor={saldo ? fmtBRLinteiro(saldo.saldo) : '—'}
          sub={saldo ? `${saldo.qtdMovimentos} movimento(s)` : '—'}
          accent={saldo && saldo.saldo >= 0 ? 'ink' : 'danger'}
        />
        <StatCard
          icon={ArrowDownRight}
          label="Entradas"
          valor={saldo ? fmtBRLinteiro(saldo.entradas) : '—'}
          sub={saldo ? `aportes ${fmtBRLinteiro(saldo.breakdown.aportesTotal)} + vendas ${fmtBRLinteiro(saldo.breakdown.vendasTotal)}` : '—'}
          accent="success"
        />
        <StatCard
          icon={ArrowUpRight}
          label="Saídas"
          valor={saldo ? fmtBRLinteiro(saldo.saidas) : '—'}
          sub={saldo ? `compras ${fmtBRLinteiro(saldo.breakdown.comprasTotal)} + despesas ${fmtBRLinteiro(saldo.breakdown.despesasTotal)}` : '—'}
          accent="danger"
        />
        <StatCard
          icon={Target}
          label="Lucro acumulado"
          valor={saldo ? fmtBRLinteiro(saldo.lucroAcumulado) : '—'}
          sub="vendas − (compras + despesas)"
          accent={saldo && saldo.lucroAcumulado >= 0 ? 'success' : 'danger'}
        />
      </div>

      {/* Evolução vs CDI */}
      <section className="bg-bone border border-granite-200 rounded-lg p-5 lg:p-6 mb-6">
        <div className="flex items-end justify-between gap-4 flex-wrap mb-4">
          <div>
            <h2 className="text-[16px] font-bold text-ink">Evolução do patrimônio vs CDI</h2>
            <p className="text-[12px] text-granite-500 mt-0.5">
              Patrimônio do fundo = caixa + estoque a custo (comprar um carro não derruba a linha; o lucro entra na venda) vs os aportes rendendo {evolucao ? `CDI ${((evolucao.cdiAnual ?? 0) * 100).toFixed(2)}% a.a.` : 'CDI'}
            </p>
            {evolucao && (evolucao.estoqueAtual ?? 0) > 0 && (
              <p className="text-[11px] text-granite-400 mt-1">
                Inclui <strong className="text-granite-600">{fmtBRLinteiro(evolucao.estoqueAtual)}</strong> em estoque a custo (carros ainda não vendidos).
              </p>
            )}
          </div>
          {evolucao && evolucao.principal > 0 && (
            <div className="flex gap-5 text-right">
              <Indicador
                label="Patrimônio"
                valor={pct(evolucao.rendimentoFundoPct)}
                sub={`em ${evolucao.diasDecorridos}d`}
                positivo={(evolucao.rendimentoFundoPct ?? 0) >= 0}
              />
              <Indicador
                label="CDI"
                valor={pct(evolucao.rendimentoCdiPct)}
                sub={`em ${evolucao.diasDecorridos}d`}
                positivo
                muted
              />
              <Indicador
                label="Vantagem vs CDI"
                valor={pct((evolucao.rendimentoFundoPct ?? 0) - (evolucao.rendimentoCdiPct ?? 0))}
                sub="fundo − cdi"
                positivo={((evolucao.rendimentoFundoPct ?? 0) - (evolucao.rendimentoCdiPct ?? 0)) >= 0}
              />
            </div>
          )}
        </div>
        {evolucao && evolucao.serie.length > 1 ? (
          <>
            {evolucao.semAportes && (
              <div className="mb-3 flex items-start gap-2 p-3 rounded-md text-[12px]" style={{ backgroundColor: 'rgba(0,176,197,0.06)', color: 'var(--cm-river)' }}>
                <PiggyBank size={14} className="shrink-0 mt-0.5"/>
                <span>
                  Registre o <strong>caixa inicial</strong> (Novo movimento → Caixa inicial) pra a linha do CDI ter base de comparação.
                  Sem aporte não há capital de referência pra medir o rendimento do patrimônio.
                </span>
              </div>
            )}
            <ChartFundoVsCdi serie={evolucao.serie}/>
          </>
        ) : (
          <div className="py-12 text-center text-[13px] text-granite-500">
            <PiggyBank size={32} className="mx-auto text-granite-300 mb-2"/>
            Adicione o caixa inicial pra começar a trackar o fundo.
          </div>
        )}
      </section>

      {/* Sócios + Movimentos */}
      <div className="grid lg:grid-cols-[360px_1fr] gap-6">

        {/* Sócios */}
        <section className="bg-bone border border-granite-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3 pb-3 border-b border-granite-100">
            <h2 className="text-[15px] font-bold text-ink flex items-center gap-2">
              <Users size={14}/> Sócios ({socios.length})
            </h2>
          </div>
          {socios.length === 0 ? (
            <div className="text-center py-8 text-granite-500 text-[12px]">
              <Coins size={24} className="mx-auto text-granite-300 mb-2"/>
              Sem sócios ainda. Use "Novo movimento" pra adicionar um aporte.
            </div>
          ) : (
            <div className="space-y-3">
              {socios.map((s) => <CardSocio key={s.id} s={s}/>)}
            </div>
          )}
        </section>

        {/* Movimentos */}
        <section className="bg-bone border border-granite-200 rounded-lg">
          <div className="px-5 pt-5 pb-3 flex items-center justify-between border-b border-granite-200 gap-3 flex-wrap">
            <h2 className="text-[15px] font-bold text-ink">Movimentos ({movsFiltrados.length})</h2>
            <div className="flex gap-1">
              {(['todos', 'aporte', 'compra', 'despesa', 'venda'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFiltroOrigem(f)}
                  className={`h-8 px-3 rounded-md text-[11px] font-medium uppercase tracking-wider transition-colors ${
                    filtroOrigem === f ? 'bg-ink text-bone' : 'text-granite-600 hover:bg-snow'
                  }`}
                >
                  {f === 'todos' ? 'Todos' : f === 'aporte' ? 'Aportes' : f === 'compra' ? 'Compras' : f === 'despesa' ? 'Despesas' : 'Vendas'}
                </button>
              ))}
            </div>
          </div>
          {movsFiltrados.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-granite-500">
              Nenhum movimento ainda.
            </div>
          ) : (
            <div className="divide-y divide-granite-100">
              {movsFiltrados.map((m) => (
                <LinhaMov
                  key={`${m.origem}-${m.origemId}`}
                  m={m}
                  onEditar={() => setEditandoMov(m)}
                  onRemover={m.origem === 'aporte' ? () => {
                    if (confirm('Remover este aporte?')) removerAporte.mutate(m.origemId);
                  } : undefined}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      </>}

      {modalAberto && (
        <ModalMovimento
          veiculos={veiculos}
          socios={socios}
          onClose={() => setModalAberto(false)}
          onSuccess={() => {
            setModalAberto(false);
            qc.invalidateQueries({ queryKey: ['fluxo-saldo'] });
            qc.invalidateQueries({ queryKey: ['fluxo-movs'] });
            qc.invalidateQueries({ queryKey: ['fluxo-evolucao'] });
            qc.invalidateQueries({ queryKey: ['socios'] });
          }}
        />
      )}

      {editandoMov && (
        <ModalEdicao
          mov={editandoMov}
          onClose={() => setEditandoMov(null)}
          onSuccess={() => {
            setEditandoMov(null);
            qc.invalidateQueries({ queryKey: ['fluxo-saldo'] });
            qc.invalidateQueries({ queryKey: ['fluxo-movs'] });
            qc.invalidateQueries({ queryKey: ['fluxo-evolucao'] });
            qc.invalidateQueries({ queryKey: ['socios'] });
          }}
        />
      )}
    </div>
  );
}

// ─── Export CSV ──────────────────────────────────────────────────────────────
function exportarCSV(movs: Mov[]) {
  if (movs.length === 0) return;
  const hoje = new Date().toISOString().slice(0, 10);
  const esc = (v: any) => {
    const s = String(v ?? '');
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ['Data', 'Tipo', 'Categoria', 'Descrição', 'Sócio', 'Veículo', 'Placa', 'Entrada (R$)', 'Saída (R$)', 'Saldo após (R$)'];
  // Ordena ascendente por data pra ficar mais natural em planilha
  const ordenados = [...movs].sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime());
  const linhas = ordenados.map((m) => [
    new Date(m.data).toLocaleDateString('pt-BR'),
    m.origem,
    m.categoria,
    m.descricao,
    m.socio?.nome ?? '',
    m.veiculo ? `${m.veiculo.marca} ${m.veiculo.modelo}` : '',
    '',
    m.sinal > 0 ? m.valor.toFixed(2).replace('.', ',') : '',
    m.sinal < 0 ? m.valor.toFixed(2).replace('.', ',') : '',
    m.saldoApos.toFixed(2).replace('.', ','),
  ].map(esc).join(';'));
  // BOM UTF-8 pro Excel reconhecer acentos
  const csv = '﻿' + [header.join(';'), ...linhas].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fluxo-caixa-${hoje}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ─── StatCard ────────────────────────────────────────────────────────────────
function StatCard({
  icon: Icon, label, valor, sub, accent,
}: {
  icon: React.ElementType;
  label: string; valor: string; sub: string;
  accent: 'ink' | 'success' | 'danger';
}) {
  const accentColor = accent === 'success' ? 'var(--cm-green)' : accent === 'danger' ? 'var(--vx-danger)' : 'var(--vx-ink)';
  return (
    <div className="bg-bone border border-granite-200 rounded-lg p-4">
      <div className="flex items-start justify-between mb-3">
        <div
          className="w-9 h-9 rounded-md grid place-items-center text-bone shrink-0"
          style={{ backgroundColor: accentColor }}
        >
          <Icon size={16}/>
        </div>
      </div>
      <div className="text-[22px] font-bold text-ink leading-none tracking-tight">{valor}</div>
      <div className="text-[12px] text-granite-700 font-medium mt-1.5">{label}</div>
      <div className="text-[10px] text-granite-500 mt-0.5 leading-snug">{sub}</div>
    </div>
  );
}

// ─── Indicador ───────────────────────────────────────────────────────────────
function Indicador({
  label, valor, sub, positivo, muted,
}: {
  label: string; valor: string; sub: string;
  positivo: boolean; muted?: boolean;
}) {
  const cor = muted ? 'var(--vx-granite-600)' : positivo ? 'var(--cm-green-deep)' : 'var(--vx-danger)';
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-granite-500 font-mono mb-1">{label}</div>
      <div className="text-[20px] font-bold leading-none" style={{ color: cor }}>{valor}</div>
      <div className="text-[10px] text-granite-400 mt-1">{sub}</div>
    </div>
  );
}

// ─── Chart inline SVG ────────────────────────────────────────────────────────
function ChartFundoVsCdi({ serie }: { serie: Evolucao['serie'] }) {
  const W = 720;
  const H = 240;
  const padX = 50;
  const padY = 20;
  const innerW = W - padX * 2;
  const innerH = H - padY * 2;

  const num = (v: any) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const valores = serie.flatMap((p) => [num(p.saldoFundo), num(p.saldoCdi)]);
  const min = Math.min(...valores, 0);
  const max = Math.max(...valores, 1);
  const range = max - min || 1;

  const x = (i: number) => padX + (i / Math.max(serie.length - 1, 1)) * innerW;
  const y = (v: number) => padY + innerH - ((num(v) - min) / range) * innerH;

  const pathFundo = serie.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(num(p.saldoFundo))}`).join(' ');
  const pathCdi = serie.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(num(p.saldoCdi))}`).join(' ');

  // 4 gridlines horizontais
  const gridY = [0, 0.25, 0.5, 0.75, 1].map((p) => padY + innerH * p);

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" style={{ minWidth: 500 }}>
        {/* Gridlines */}
        {gridY.map((gy, i) => (
          <line key={i} x1={padX} x2={W - padX} y1={gy} y2={gy} stroke="var(--vx-granite-200)" strokeWidth={1} strokeDasharray={i === 4 ? undefined : '2 3'}/>
        ))}
        {/* Labels Y */}
        {gridY.map((gy, i) => {
          const v = max - ((i / 4) * range);
          return (
            <text key={`l-${i}`} x={padX - 8} y={gy + 4} fontSize="10" textAnchor="end" fill="var(--vx-granite-500)" fontFamily="ui-monospace, monospace">
              {fmtAbrev(v)}
            </text>
          );
        })}
        {/* Labels X — primeiro, meio, último */}
        {[0, Math.floor(serie.length / 2), serie.length - 1].map((i) => (
          <text key={`x-${i}`} x={x(i)} y={H - 4} fontSize="10" textAnchor="middle" fill="var(--vx-granite-500)" fontFamily="ui-monospace, monospace">
            {fmtData(serie[i].data)}
          </text>
        ))}
        {/* CDI linha (tracejada, cinza) */}
        <path d={pathCdi} fill="none" stroke="var(--vx-granite-500)" strokeWidth={1.5} strokeDasharray="4 3" strokeLinecap="round" strokeLinejoin="round"/>
        {/* Fundo linha (verde sólida) */}
        <path d={pathFundo} fill="none" stroke="var(--cm-green)" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"/>
        {/* Ponto final do fundo */}
        <circle cx={x(serie.length - 1)} cy={y(serie[serie.length - 1].saldoFundo)} r={4} fill="var(--cm-green)"/>
      </svg>
      <div className="flex items-center justify-center gap-5 mt-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 text-granite-700">
          <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: 'var(--cm-green)' }}/> Patrimônio
        </span>
        <span className="inline-flex items-center gap-1.5 text-granite-500">
          <span className="w-3 h-0.5 inline-block border-t border-dashed border-granite-500"/> CDI
        </span>
      </div>
    </div>
  );
}

function fmtAbrev(v: number) {
  if (Math.abs(v) >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 1_000) return `R$ ${(v / 1_000).toFixed(0)}k`;
  return `R$ ${v.toFixed(0)}`;
}
function fmtData(d: string) {
  const [, m, dd] = d.split('-');
  return `${dd}/${m}`;
}
/** Formata percentual defensivo — tolera null/NaN vindos do backend (JSON serializa NaN como null). */
function pct(v: number | null | undefined): string {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : 0;
  return `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;
}

// ─── Card de sócio ───────────────────────────────────────────────────────────
function CardSocio({ s }: { s: Socio }) {
  return (
    <div className="border border-granite-200 rounded-md p-3">
      <div className="flex items-start gap-3">
        <div
          className="w-9 h-9 rounded-md grid place-items-center text-bone text-[13px] font-bold shrink-0"
          style={{ backgroundColor: 'var(--cm-river)' }}
        >
          {s.nome.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold text-ink truncate">{s.nome}</div>
          <div className="text-[11px] text-granite-500 mt-0.5">
            quota <strong className="text-ink">{s.quotaPct.toFixed(1)}%</strong>
            {s.aporteLiquido > 0 && <> · {fmtBRLinteiro(s.aporteLiquido)}</>}
          </div>
        </div>
      </div>
      {s.veiculos.length > 0 && (
        <div className="mt-2 pl-12 space-y-1">
          {s.veiculos.map((vs) => (
            <div key={vs.veiculoId} className="text-[11px] text-granite-600 flex items-center gap-2">
              <Car size={10} className="text-granite-400"/>
              <span className="truncate">{vs.veiculo}</span>
              <span className="text-ink font-semibold ml-auto shrink-0">{vs.percentual}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Linha de movimento ──────────────────────────────────────────────────────
function LinhaMov({
  m, onEditar, onRemover,
}: {
  m: Mov;
  onEditar?: () => void;
  onRemover?: () => void;
}) {
  const cores: Record<Mov['origem'], { bg: string; fg: string; icon: React.ReactNode }> = {
    aporte:  { bg: 'rgba(0, 143, 92, 0.12)', fg: '#014734', icon: <Coins size={11}/> },
    venda:   { bg: 'rgba(0, 143, 92, 0.08)', fg: '#014734', icon: <ArrowDownRight size={11}/> },
    compra:  { bg: 'rgba(255, 59, 92, 0.08)', fg: '#A6172B', icon: <Car size={11}/> },
    despesa: { bg: 'rgba(110, 110, 115, 0.12)', fg: '#424245', icon: <ArrowUpRight size={11}/> },
  };
  const c = cores[m.origem];

  return (
    <div className="px-5 py-3 flex items-center gap-3 group hover:bg-snow/50 transition-colors">
      <span
        className="inline-flex items-center gap-1 px-2 h-5 rounded-full text-[9px] font-bold uppercase tracking-wider shrink-0"
        style={{ backgroundColor: c.bg, color: c.fg }}
      >
        {c.icon} {m.origem}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-[13px] text-ink font-medium truncate">{m.descricao}</div>
        <div className="text-[10px] text-granite-500 flex items-center gap-2 mt-0.5">
          <Calendar size={9}/> {new Date(m.data).toLocaleDateString('pt-BR')}
          {m.socio && <> · {m.socio.nome}</>}
          {m.veiculo && m.origem !== 'aporte' && <> · {m.veiculo.marca} {m.veiculo.modelo}</>}
        </div>
      </div>
      <div className="text-right shrink-0">
        <div
          className="text-[14px] font-bold font-mono"
          style={{ color: m.sinal > 0 ? 'var(--cm-green-deep)' : 'var(--vx-ink)' }}
        >
          {m.sinal > 0 ? '+' : '−'} {fmtBRLinteiro(m.valor)}
        </div>
        <div className="text-[10px] text-granite-500 mt-0.5">
          saldo {fmtBRLinteiro(m.saldoApos)}
        </div>
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        {onEditar && (
          <button
            onClick={onEditar}
            className="w-7 h-7 grid place-items-center text-granite-400 hover:text-ink hover:bg-snow rounded transition-colors"
            title="Editar"
          >
            <Pencil size={12}/>
          </button>
        )}
        {onRemover && (
          <button
            onClick={onRemover}
            className="w-7 h-7 grid place-items-center text-granite-400 hover:text-danger hover:bg-danger/5 rounded transition-colors"
            title="Remover"
          >
            <Trash2 size={12}/>
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Modal: Novo movimento ───────────────────────────────────────────────────
type TipoMov = 'caixa_inicial' | 'aporte_geral' | 'aporte_veiculo' | 'retirada';

function ModalMovimento({
  veiculos, socios, onClose, onSuccess,
}: {
  veiculos: VeiculoMini[];
  socios: Socio[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [tipo, setTipo] = useState<TipoMov>('caixa_inicial');
  const [socioId, setSocioId] = useState<string>('');
  const [novoSocioNome, setNovoSocioNome] = useState('');
  const [veiculoId, setVeiculoId] = useState<string>('');
  const [percentual, setPercentual] = useState('50');
  const [valor, setValor] = useState('');
  const [data, setData] = useState(new Date().toISOString().slice(0, 10));
  const [descricao, setDescricao] = useState('');
  const [erro, setErro] = useState('');

  const criarSocio = useMutation({
    mutationFn: (nome: string) => api.post<Socio>('/api/socios', { nome }),
  });
  const criarAporte = useMutation({
    mutationFn: (data: any) => api.post('/api/aportes', data),
    onSuccess,
    onError: (err: any) => setErro(err?.message || 'Erro ao salvar'),
  });

  const precisaSocio = tipo !== 'caixa_inicial';
  const precisaVeiculo = tipo === 'aporte_veiculo';

  const onSalvar = async () => {
    setErro('');
    if (!Number(valor) || Number(valor) <= 0) return setErro('Informe um valor válido');

    let sId: number | null = null;
    if (precisaSocio) {
      if (socioId === 'novo') {
        if (!novoSocioNome.trim()) return setErro('Informe o nome do novo sócio');
        const s = await criarSocio.mutateAsync(novoSocioNome.trim());
        sId = s.id;
      } else if (socioId) {
        sId = Number(socioId);
      } else {
        return setErro('Selecione o sócio');
      }
    }
    if (precisaVeiculo && !veiculoId) return setErro('Selecione o veículo');

    criarAporte.mutate({
      tipo,
      socioId: sId,
      veiculoId: precisaVeiculo ? Number(veiculoId) : null,
      valor: Number(valor),
      percentual: precisaVeiculo ? Number(percentual) : null,
      data,
      descricao: descricao || null,
    });
  };

  const tipos: { v: TipoMov; titulo: string; descricao: string; icon: React.ElementType }[] = [
    { v: 'caixa_inicial', titulo: 'Caixa inicial', descricao: 'Aporte inicial do dono pra começar o fundo', icon: PiggyBank },
    { v: 'aporte_geral', titulo: 'Aporte de sócio', descricao: 'Sócio entra no fundo com capital — vira quota proporcional', icon: Coins },
    { v: 'aporte_veiculo', titulo: 'Sócio em veículo', descricao: 'Sócio entra na operação de um carro específico (cap table)', icon: Car },
    { v: 'retirada', titulo: 'Retirada', descricao: 'Sócio tira dinheiro do fundo', icon: ArrowUpRight },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-bone rounded-xl shadow-4 max-w-[640px] w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-bone border-b border-granite-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-ink">Novo movimento</h2>
          <button onClick={onClose} className="w-9 h-9 grid place-items-center rounded-md hover:bg-snow text-granite-500 hover:text-ink"><X size={18}/></button>
        </div>

        <div className="p-6 space-y-5">
          {/* Tipo */}
          <div className="grid sm:grid-cols-2 gap-2">
            {tipos.map((t) => (
              <button
                key={t.v}
                onClick={() => { setTipo(t.v); setErro(''); }}
                className={`text-left p-3 rounded-md border-2 transition-all ${
                  tipo === t.v ? 'border-ink bg-snow' : 'border-granite-200 hover:border-granite-400'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className="w-8 h-8 rounded grid place-items-center text-bone shrink-0"
                    style={{ backgroundColor: tipo === t.v ? 'var(--cm-green)' : 'var(--vx-granite-400)' }}
                  >
                    <t.icon size={14}/>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-ink">{t.titulo}</div>
                    <div className="text-[11px] text-granite-600 leading-snug mt-0.5">{t.descricao}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Sócio */}
          {precisaSocio && (
            <div>
              <label className="text-[12px] text-granite-600 font-medium block mb-1.5">Sócio</label>
              <select
                value={socioId}
                onChange={(e) => setSocioId(e.target.value)}
                className="w-full h-10 px-3 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
              >
                <option value="">— Selecione —</option>
                {socios.map((s) => (
                  <option key={s.id} value={s.id}>{s.nome}</option>
                ))}
                <option value="novo">+ Cadastrar novo sócio</option>
              </select>
              {socioId === 'novo' && (
                <input
                  value={novoSocioNome}
                  onChange={(e) => setNovoSocioNome(e.target.value)}
                  placeholder="Nome do novo sócio"
                  className="mt-2 w-full h-10 px-3 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
                />
              )}
            </div>
          )}

          {/* Veículo + percentual */}
          {precisaVeiculo && (
            <div className="grid sm:grid-cols-[1fr_120px] gap-3">
              <div>
                <label className="text-[12px] text-granite-600 font-medium block mb-1.5">Veículo</label>
                <select
                  value={veiculoId}
                  onChange={(e) => setVeiculoId(e.target.value)}
                  className="w-full h-10 px-3 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
                >
                  <option value="">— Selecione —</option>
                  {veiculos.map((v) => (
                    <option key={v.id} value={v.id}>{v.marca} {v.modelo} · {fmtBRLinteiro(v.precoVenda)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[12px] text-granite-600 font-medium block mb-1.5">Participação (%)</label>
                <input
                  type="number" min={1} max={100}
                  value={percentual}
                  onChange={(e) => setPercentual(e.target.value)}
                  className="w-full h-10 px-3 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
                />
              </div>
            </div>
          )}

          {/* Valor + data */}
          <div className="grid sm:grid-cols-[1fr_180px] gap-3">
            <div>
              <label className="text-[12px] text-granite-600 font-medium block mb-1.5">Valor</label>
              <MoneyInput
                value={valor}
                onChange={setValor}
                className="w-full h-10 px-3 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
              />
            </div>
            <div>
              <label className="text-[12px] text-granite-600 font-medium block mb-1.5">Data</label>
              <input
                type="date" value={data} onChange={(e) => setData(e.target.value)}
                className="w-full h-10 px-3 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
              />
            </div>
          </div>

          {/* Descrição */}
          <div>
            <label className="text-[12px] text-granite-600 font-medium block mb-1.5">Descrição (opcional)</label>
            <input
              value={descricao} onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: Aporte pra compra do BMW"
              className="w-full h-10 px-3 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
            />
          </div>

          {erro && (
            <div className="flex items-start gap-2 p-3 rounded-md bg-danger/5 border border-danger/30 text-[13px] text-danger-deep">
              <AlertCircle size={14} className="shrink-0 mt-0.5"/>
              {erro}
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-bone border-t border-granite-200 px-6 py-4 flex justify-end gap-2">
          <button onClick={onClose} className="h-10 px-4 rounded-md border border-granite-200 hover:border-ink text-[13px] text-granite-700 hover:text-ink">Cancelar</button>
          <button
            onClick={onSalvar}
            disabled={criarAporte.isPending || criarSocio.isPending}
            className="btn-ink h-10 px-5 disabled:opacity-60"
          >
            {criarAporte.isPending ? 'Salvando…' : 'Adicionar movimento'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal: Editar movimento ─────────────────────────────────────────────────
function ModalEdicao({
  mov, onClose, onSuccess,
}: {
  mov: Mov;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [valor, setValor] = useState(String(mov.valor));
  const [data, setData] = useState(new Date(mov.data).toISOString().slice(0, 10));
  const [descricao, setDescricao] = useState(mov.descricao);
  const [erro, setErro] = useState('');

  // Roteia o PUT pro endpoint certo conforme a origem
  const editar = useMutation({
    mutationFn: async () => {
      const v = Number(valor);
      if (!v || v <= 0) throw new Error('Informe um valor válido');

      if (mov.origem === 'aporte') {
        return api.put(`/api/aportes/${mov.origemId}`, { valor: v, data, descricao });
      }
      if (mov.origem === 'despesa') {
        return api.put(`/api/despesas/${mov.origemId}`, {
          valor: v, dataDespesa: data, descricao,
        });
      }
      if (mov.origem === 'compra') {
        return api.put(`/api/pagamentos-compra/${mov.origemId}`, {
          valor: v, dataCompra: data, observacoes: descricao,
        });
      }
      if (mov.origem === 'venda') {
        if (!mov.veiculo) throw new Error('Venda sem veículo vinculado');
        return api.put(`/api/veiculos/${mov.veiculo.id}/venda`, {
          valorVenda: v, dataVenda: data,
        });
      }
      throw new Error('Origem desconhecida');
    },
    onSuccess,
    onError: (err: any) => setErro(err?.message || 'Erro ao salvar'),
  });

  const labelTipo: Record<Mov['origem'], string> = {
    aporte: 'Aporte',
    despesa: 'Despesa',
    compra: 'Compra de veículo',
    venda: 'Venda de veículo',
  };

  const podeDescricao = mov.origem !== 'venda'; // venda não tem descrição livre no nosso schema

  return (
    <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-bone rounded-xl shadow-4 max-w-[520px] w-full" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-granite-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-[18px] font-bold text-ink">Editar movimento</h2>
            <div className="text-[12px] text-granite-500 mt-0.5">{labelTipo[mov.origem]}</div>
          </div>
          <button onClick={onClose} className="w-9 h-9 grid place-items-center rounded-md hover:bg-snow text-granite-500 hover:text-ink">
            <X size={18}/>
          </button>
        </div>

        <div className="p-6 space-y-5">

          {/* Contexto readonly */}
          <div className="bg-snow rounded-md p-3 text-[12px] text-granite-700 space-y-1">
            {mov.socio && <div><strong className="text-ink">Sócio:</strong> {mov.socio.nome}</div>}
            {mov.veiculo && <div><strong className="text-ink">Veículo:</strong> {mov.veiculo.marca} {mov.veiculo.modelo}</div>}
            <div><strong className="text-ink">Categoria:</strong> {mov.categoria}</div>
          </div>

          {/* Valor + data */}
          <div className="grid sm:grid-cols-[1fr_180px] gap-3">
            <div>
              <label className="text-[12px] text-granite-600 font-medium block mb-1.5">Valor *</label>
              <MoneyInput
                value={valor}
                onChange={setValor}
                className="w-full h-10 px-3 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
              />
            </div>
            <div>
              <label className="text-[12px] text-granite-600 font-medium block mb-1.5">Data *</label>
              <input
                type="date" value={data} onChange={(e) => setData(e.target.value)}
                className="w-full h-10 px-3 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
              />
            </div>
          </div>

          {/* Descrição */}
          {podeDescricao && (
            <div>
              <label className="text-[12px] text-granite-600 font-medium block mb-1.5">
                {mov.origem === 'compra' ? 'Observações' : 'Descrição'}
              </label>
              <input
                value={descricao} onChange={(e) => setDescricao(e.target.value)}
                className="w-full h-10 px-3 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
              />
            </div>
          )}

          {erro && (
            <div className="flex items-start gap-2 p-3 rounded-md bg-danger/5 border border-danger/30 text-[13px] text-danger-deep">
              <AlertCircle size={14} className="shrink-0 mt-0.5"/>
              {erro}
            </div>
          )}
        </div>

        <div className="border-t border-granite-200 px-6 py-4 flex justify-end gap-2">
          <button onClick={onClose} className="h-10 px-4 rounded-md border border-granite-200 hover:border-ink text-[13px] text-granite-700 hover:text-ink">
            Cancelar
          </button>
          <button
            onClick={() => editar.mutate()}
            disabled={editar.isPending}
            className="btn-ink h-10 px-5 disabled:opacity-60"
          >
            <Save size={14}/> {editar.isPending ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// ABA: RESULTADO DOS SÓCIOS
// ═══════════════════════════════════════════════════════════════════════════
type ResultadoSocio = {
  socio: { id: number; nome: string; email?: string | null; telefone?: string | null };
  veiculos: Array<{
    veiculoId: number; marca: string; modelo: string; versao?: string | null;
    placa?: string | null; anoModelo?: number | null; status: string;
    percentual: number; valorAportado: number;
    compra: number; despesasTotal: number; custoTotal: number; receita: number; lucro: number; vendido: boolean;
    custoSocio: number; despesasSocio: number; receitaSocio: number; lucroSocio: number;
  }>;
  totais: {
    compraSocio: number; despesasSocio: number; custoSocio: number; receitaSocio: number;
    lucroSocio: number; lucroRealizado: number; lucroProjetado: number;
    roiPct: number; aportesGerais: number; retiradas: number;
  };
};

const STATUS_LABEL: Record<string, string> = {
  disponivel: 'Em estoque', reservado: 'Reservado', vendido: 'Vendido', manutencao: 'Em preparação', rascunho: 'Rascunho',
};

function AbaSocios({ socios }: { socios: Socio[] }) {
  const qc = useQueryClient();
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewNome, setPreviewNome] = useState('');
  const [loadingId, setLoadingId] = useState<number | null>(null);

  const apagarSocio = useMutation({
    mutationFn: (id: number) => api.del(`/api/socios/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['socios'] });
      qc.invalidateQueries({ queryKey: ['fluxo-saldo'] });
      qc.invalidateQueries({ queryKey: ['fluxo-movs'] });
      qc.invalidateQueries({ queryKey: ['fluxo-evolucao'] });
    },
  });

  if (socios.length === 0) {
    return (
      <div className="bg-bone border border-dashed border-granite-300 rounded-lg py-16 text-center">
        <Users size={32} className="mx-auto text-granite-300 mb-3"/>
        <h3 className="text-[16px] font-bold text-ink mb-1">Nenhum sócio cadastrado</h3>
        <p className="text-[13px] text-granite-600 max-w-md mx-auto">
          Use "Novo movimento" → "Sócio em veículo" pra colocar um sócio numa operação (ex: Mateus 50% no BMW).
          O retorno dele aparece aqui.
        </p>
      </div>
    );
  }

  const verPreview = async (id: number, nome: string) => {
    setLoadingId(id);
    try {
      const { html } = await api.get<{ html: string }>(`/api/socios/${id}/resultado/html`);
      setPreviewHtml(html);
      setPreviewNome(nome);
    } finally {
      setLoadingId(null);
    }
  };

  const baixarPdf = async (id: number, nome: string) => {
    try {
      const url = await api.pdfUrlGet(`/api/socios/${id}/resultado/pdf`);
      const a = document.createElement('a');
      a.href = url;
      a.download = `demonstrativo-${nome.replace(/\s+/g, '-').toLowerCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch { /* noop */ }
  };

  return (
    <div className="space-y-4">
      {socios.map((s) => (
        <CardResultadoSocio
          key={s.id}
          socioId={s.id}
          nome={s.nome}
          onPreview={() => verPreview(s.id, s.nome)}
          onPdf={() => baixarPdf(s.id, s.nome)}
          onApagar={() => {
            if (confirm(`Apagar o sócio "${s.nome}"? Os aportes e participações dele em veículos também serão removidos. Não dá pra desfazer.`)) {
              apagarSocio.mutate(s.id);
            }
          }}
          loadingPreview={loadingId === s.id}
        />
      ))}

      {previewHtml && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setPreviewHtml(null)}>
          <div className="bg-bone rounded-xl shadow-4 w-full max-w-[860px] h-[90vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-granite-200 px-5 py-3 flex items-center justify-between">
              <div className="text-[15px] font-bold text-ink flex items-center gap-2"><FileText size={15}/> Demonstrativo — {previewNome}</div>
              <button onClick={() => setPreviewHtml(null)} className="w-9 h-9 grid place-items-center rounded-md hover:bg-snow text-granite-500 hover:text-ink"><X size={18}/></button>
            </div>
            <iframe srcDoc={previewHtml} title="Demonstrativo" className="flex-1 w-full bg-granite-100" sandbox=""/>
          </div>
        </div>
      )}
    </div>
  );
}

function CardResultadoSocio({
  socioId, nome, onPreview, onPdf, onApagar, loadingPreview,
}: {
  socioId: number; nome: string;
  onPreview: () => void; onPdf: () => void; onApagar: () => void; loadingPreview: boolean;
}) {
  const { data: r, isLoading } = useQuery({
    queryKey: ['socio-resultado', socioId],
    queryFn: () => api.get<ResultadoSocio>(`/api/socios/${socioId}/resultado`),
  });

  if (isLoading || !r) {
    return <div className="bg-bone border border-granite-200 rounded-lg h-40 animate-pulse"/>;
  }

  const t = r.totais;
  const lucroPos = t.lucroSocio >= 0;

  return (
    <section className="bg-bone border border-granite-200 rounded-lg overflow-hidden">
      {/* Header do sócio */}
      <div className="p-5 flex items-center gap-4 border-b border-granite-100">
        <div className="w-11 h-11 rounded-md grid place-items-center text-bone text-[15px] font-bold shrink-0" style={{ backgroundColor: 'var(--cm-river)' }}>
          {nome.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[16px] font-bold text-ink">{nome}</div>
          <div className="text-[12px] text-granite-500">
            {r.veiculos.length} {r.veiculos.length === 1 ? 'veículo' : 'veículos'} · ROI {t.roiPct >= 0 ? '+' : ''}{t.roiPct.toFixed(1)}%
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onPreview} disabled={loadingPreview} className="h-9 px-3 rounded-md border border-granite-300 hover:border-ink text-[12px] font-medium text-ink inline-flex items-center gap-1.5 transition-colors disabled:opacity-60">
            {loadingPreview ? <Loader2 size={13} className="animate-spin"/> : <Eye size={13}/>} Demonstrativo
          </button>
          <button onClick={onPdf} className="h-9 px-3 rounded-md bg-ink text-bone hover:bg-granite-800 text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors">
            <Download size={13}/> PDF
          </button>
          <button onClick={onApagar} title="Apagar sócio" className="w-9 h-9 grid place-items-center rounded-md border border-granite-200 text-granite-500 hover:border-danger hover:text-danger transition-colors">
            <Trash2 size={13}/>
          </button>
        </div>
      </div>

      {/* Stats da cota */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-granite-100 border-b border-granite-100">
        <MiniStat label="Investido (custo)" valor={fmtBRLinteiro(t.custoSocio)}/>
        <MiniStat label="Receita projetada" valor={fmtBRLinteiro(t.receitaSocio)}/>
        <MiniStat label="Lucro da cota" valor={fmtBRLinteiro(t.lucroSocio)} cor={lucroPos ? 'green' : 'danger'}/>
        <MiniStat label="ROI" valor={`${t.roiPct >= 0 ? '+' : ''}${t.roiPct.toFixed(1)}%`} cor={lucroPos ? 'green' : 'danger'}/>
      </div>

      {/* Tabela de veículos */}
      {r.veiculos.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-granite-500 border-b border-granite-100">
                <th className="text-left font-semibold px-5 py-2.5">Veículo</th>
                <th className="text-center font-semibold px-2 py-2.5">Cota</th>
                <th className="text-right font-semibold px-2 py-2.5">Custo (dele)</th>
                <th className="text-right font-semibold px-2 py-2.5">Receita (dele)</th>
                <th className="text-right font-semibold px-5 py-2.5">Lucro (dele)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-granite-50">
              {r.veiculos.map((v) => (
                <tr key={v.veiculoId} className="hover:bg-snow/50">
                  <td className="px-5 py-3">
                    <div className="font-semibold text-ink">{v.marca} {v.modelo}</div>
                    <div className="text-[10px] text-granite-500 flex items-center gap-1.5">
                      {v.placa && <span className="font-mono">{v.placa}</span>}
                      <span className="px-1.5 h-4 inline-flex items-center rounded-full text-[9px] font-bold uppercase tracking-wider"
                        style={v.vendido
                          ? { backgroundColor: 'rgba(0,143,92,0.12)', color: '#014734' }
                          : { backgroundColor: 'rgba(110,110,115,0.12)', color: '#424245' }}>
                        {STATUS_LABEL[v.status] ?? v.status}
                      </span>
                    </div>
                  </td>
                  <td className="text-center px-2 py-3 font-mono text-ink">{v.percentual}%</td>
                  <td className="text-right px-2 py-3 text-granite-700">{fmtBRLinteiro(v.custoSocio)}</td>
                  <td className="text-right px-2 py-3 text-granite-700">{fmtBRLinteiro(v.receitaSocio)}</td>
                  <td className="text-right px-5 py-3 font-bold" style={{ color: v.lucroSocio >= 0 ? 'var(--cm-green-deep)' : 'var(--vx-danger)' }}>
                    {v.lucroSocio >= 0 ? '+' : ''}{fmtBRLinteiro(v.lucroSocio)}
                    <div className="text-[9px] font-normal text-granite-400">{v.vendido ? 'realizado' : 'projetado'}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="px-5 py-6 text-[12px] text-granite-500">Sem participação em veículos ainda.</div>
      )}
    </section>
  );
}

function MiniStat({ label, valor, cor }: { label: string; valor: string; cor?: 'green' | 'danger' }) {
  const c = cor === 'green' ? 'var(--cm-green-deep)' : cor === 'danger' ? 'var(--vx-danger)' : 'var(--vx-ink)';
  return (
    <div className="px-5 py-3">
      <div className="text-[16px] font-bold leading-none" style={{ color: c }}>{valor}</div>
      <div className="text-[10px] text-granite-500 uppercase tracking-wider mt-1">{label}</div>
    </div>
  );
}
