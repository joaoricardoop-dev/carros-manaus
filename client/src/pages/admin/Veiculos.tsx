import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Plus, Search, ArrowRight, ShoppingBag, CheckSquare, Square, X, Trash2,
  Tag, Star, Loader2, AlertCircle, Check,
} from 'lucide-react';
import { api, type Veiculo, type StatusVeiculo } from '@/lib/api';
import { fmtBRLcompacto, fmtKm, fmtPlaca } from '@/lib/format';
import StatusPill from '@/components/StatusPill';

const FILTROS: { id: 'todos' | StatusVeiculo; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'disponivel', label: 'Disponíveis' },
  { id: 'reservado', label: 'Reservados' },
  { id: 'vendido', label: 'Vendidos' },
  { id: 'manutencao', label: 'Manutenção' },
];

const STATUS_LOTE: { id: StatusVeiculo; label: string }[] = [
  { id: 'disponivel', label: 'Disponível' },
  { id: 'reservado', label: 'Reservado' },
  { id: 'manutencao', label: 'Manutenção' },
  { id: 'vendido', label: 'Vendido' },
];

export default function Veiculos() {
  const qc = useQueryClient();
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<'todos' | StatusVeiculo>('todos');

  // Modo seleção
  const [selecionando, setSelecionando] = useState(false);
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set());
  const [flash, setFlash] = useState<{ tipo: 'ok' | 'erro'; msg: string } | null>(null);
  const [statusMenu, setStatusMenu] = useState(false);

  const { data: veiculos = [], isLoading } = useQuery({
    queryKey: ['veiculos'],
    queryFn: () => api.get<Veiculo[]>('/api/veiculos'),
  });

  const counts = useMemo(() => {
    const c = { todos: veiculos.length, disponivel: 0, reservado: 0, vendido: 0, manutencao: 0 } as Record<string, number>;
    for (const v of veiculos) c[v.status]++;
    return c;
  }, [veiculos]);

  const lista = useMemo(() => {
    let l = [...veiculos];
    if (filtro !== 'todos') l = l.filter((v) => v.status === filtro);
    if (busca) {
      const q = busca.toLowerCase();
      l = l.filter((v) =>
        `${v.marca} ${v.modelo} ${v.versao ?? ''} ${v.placa ?? ''}`.toLowerCase().includes(q),
      );
    }
    return l.sort((a, b) => new Date(b.dataEntrada).getTime() - new Date(a.dataEntrada).getTime());
  }, [veiculos, busca, filtro]);

  // ─── Seleção ──────────────────────────────────────────
  const toggleSel = (id: number) => {
    setSelecionados((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };
  const idsVisiveis = lista.map((v) => v.id);
  const todosVisiveisSelecionados = idsVisiveis.length > 0 && idsVisiveis.every((id) => selecionados.has(id));
  const toggleTodos = () => {
    setSelecionados((s) => {
      if (todosVisiveisSelecionados) {
        const n = new Set(s);
        idsVisiveis.forEach((id) => n.delete(id));
        return n;
      }
      return new Set([...s, ...idsVisiveis]);
    });
  };
  const sairSelecao = () => { setSelecionando(false); setSelecionados(new Set()); setStatusMenu(false); };

  const invalidar = () => {
    qc.invalidateQueries({ queryKey: ['veiculos'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };

  // ─── Mutations em lote ────────────────────────────────
  const apagar = useMutation({
    mutationFn: (ids: number[]) => api.post('/api/veiculos/bulk/delete', { ids }),
    onSuccess: (_d, ids) => { invalidar(); setFlash({ tipo: 'ok', msg: `${ids.length} veículo(s) removido(s).` }); sairSelecao(); },
    onError: (e: any) => setFlash({ tipo: 'erro', msg: e?.message || 'Erro ao remover' }),
  });
  const mudarStatus = useMutation({
    mutationFn: ({ ids, status }: { ids: number[]; status: StatusVeiculo }) =>
      api.post('/api/veiculos/bulk/status', { ids, status }),
    onSuccess: (_d, { ids }) => { invalidar(); setFlash({ tipo: 'ok', msg: `Status atualizado em ${ids.length} veículo(s).` }); sairSelecao(); },
    onError: (e: any) => setFlash({ tipo: 'erro', msg: e?.message || 'Erro ao atualizar' }),
  });
  const marcarDestaque = useMutation({
    mutationFn: ({ ids, destaque }: { ids: number[]; destaque: boolean }) =>
      api.post('/api/veiculos/bulk/destaque', { ids, destaque }),
    onSuccess: (_d, { ids, destaque }) => { invalidar(); setFlash({ tipo: 'ok', msg: `${ids.length} veículo(s) ${destaque ? 'marcados como destaque' : 'sem destaque'}.` }); sairSelecao(); },
    onError: (e: any) => setFlash({ tipo: 'erro', msg: e?.message || 'Erro ao atualizar' }),
  });

  const selArr = [...selecionados];
  const ocupado = apagar.isPending || mudarStatus.isPending || marcarDestaque.isPending;

  return (
    <div>
      {/* Header */}
      <header className="border-b border-granite-200">
        <div className="px-8 lg:px-12 pt-10 pb-6">
          <div className="flex items-end justify-between gap-6">
            <div>
              <div className="label-data mb-3">Estoque · {veiculos.length} veículos</div>
              <h1 className="vx-h1">
                Garagem<span className="text-granite-400">.</span>
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => (selecionando ? sairSelecao() : setSelecionando(true))}
                className={`h-12 px-5 rounded-pill text-sm font-semibold inline-flex items-center gap-2 border transition-colors ${
                  selecionando ? 'border-ink bg-ink text-bone' : 'border-granite-300 text-ink hover:border-ink'
                }`}
              >
                {selecionando ? <><X size={16}/> Cancelar</> : <><CheckSquare size={16}/> Selecionar</>}
              </button>
              <Link to="/admin/v/novo" className="btn-amber h-12 px-6">
                <Plus size={16}/> Novo veículo
              </Link>
            </div>
          </div>

          {/* Filtros + busca */}
          <div className="mt-10 flex flex-col lg:flex-row lg:items-center gap-4">
            <div className="flex items-center gap-1 flex-wrap">
              {FILTROS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFiltro(f.id)}
                  className={`px-4 h-9 text-xs uppercase tracking-[0.18em] border transition ${
                    filtro === f.id
                      ? 'bg-ink-100 text-ink border-granite-100'
                      : 'border-granite-200 text-granite-600 hover:border-granite-300 hover:text-ink'
                  }`}
                >
                  {f.label} <span className="ml-1.5 font-mono opacity-60">{counts[f.id]}</span>
                </button>
              ))}
            </div>
            <div className="relative flex-1 max-w-md ml-auto">
              <Search className="absolute left-0 top-1/2 -translate-y-1/2 text-granite-400" size={14}/>
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Marca, modelo, placa…"
                className="input pl-6"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Flash */}
      {flash && (
        <div className="px-8 lg:px-12 pt-4">
          <div
            className={`flex items-center gap-2 p-3 rounded-md text-[13px] font-medium ${flash.tipo === 'erro' ? 'bg-danger/5 border border-danger/30' : ''}`}
            style={flash.tipo === 'ok' ? { backgroundColor: 'rgba(0,143,92,0.1)', color: 'var(--cm-green-deep)' } : { color: 'var(--vx-danger)' }}
          >
            {flash.tipo === 'ok' ? <Check size={15} strokeWidth={3}/> : <AlertCircle size={15}/>}
            {flash.msg}
            <button onClick={() => setFlash(null)} className="ml-auto text-granite-400 hover:text-ink"><X size={14}/></button>
          </div>
        </div>
      )}

      {/* Barra "selecionar todos" no modo seleção */}
      {selecionando && (
        <div className="px-8 lg:px-12 py-3 border-b border-granite-200 bg-snow flex items-center gap-3">
          <button onClick={toggleTodos} className="inline-flex items-center gap-2 text-[13px] font-medium text-ink">
            {todosVisiveisSelecionados ? <CheckSquare size={16}/> : <Square size={16} className="text-granite-400"/>}
            Selecionar todos ({idsVisiveis.length})
          </button>
          {selecionados.size > 0 && (
            <span className="text-[12px] text-granite-500">· {selecionados.size} selecionado(s)</span>
          )}
        </div>
      )}

      {/* Lista */}
      <div className={selecionando && selecionados.size > 0 ? 'pb-24' : ''}>
        {isLoading ? (
          <div className="px-12 py-32 text-center text-granite-500">Carregando…</div>
        ) : lista.length === 0 ? (
          <div className="px-12 py-32 text-center text-granite-500">
            Nenhum veículo encontrado. <Link to="/admin/v/novo" className="text-ink underline">Cadastrar agora</Link>.
          </div>
        ) : (
          <ul>
            {lista.map((v, idx) => (
              <li key={v.id}>
                <LinhaVeiculo
                  v={v}
                  index={idx}
                  selecionando={selecionando}
                  selecionado={selecionados.has(v.id)}
                  onToggleSel={() => toggleSel(v.id)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Barra de ações em lote (sticky bottom) */}
      {selecionando && selecionados.size > 0 && (
        <div className="fixed bottom-0 left-60 right-0 z-40 bg-ink text-bone border-t border-granite-700 shadow-4">
          <div className="px-8 lg:px-12 py-3 flex items-center gap-4 flex-wrap">
            <div className="text-[14px] font-semibold">
              {selecionados.size} selecionado{selecionados.size > 1 ? 's' : ''}
            </div>
            <button onClick={() => setSelecionados(new Set())} className="text-[12px] text-bone/60 hover:text-bone underline">
              limpar
            </button>

            <div className="flex items-center gap-2 ml-auto">
              {/* Mudar status */}
              <div className="relative">
                <button
                  onClick={() => setStatusMenu((s) => !s)}
                  disabled={ocupado}
                  className="h-9 px-4 rounded-md bg-bone/10 hover:bg-bone/20 text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
                >
                  <Tag size={14}/> Mudar status
                </button>
                {statusMenu && (
                  <div className="absolute bottom-11 right-0 bg-bone text-ink rounded-md shadow-4 border border-granite-200 py-1 min-w-[180px]">
                    {STATUS_LOTE.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => { setStatusMenu(false); mudarStatus.mutate({ ids: selArr, status: s.id }); }}
                        className="w-full text-left px-3 py-2 text-[13px] hover:bg-snow flex items-center gap-2"
                      >
                        <StatusPill status={s.id}/> {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Destaque */}
              <button
                onClick={() => marcarDestaque.mutate({ ids: selArr, destaque: true })}
                disabled={ocupado}
                className="h-9 px-4 rounded-md bg-bone/10 hover:bg-bone/20 text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
                title="Marcar como destaque"
              >
                <Star size={14}/> Destacar
              </button>

              {/* Apagar */}
              <button
                onClick={() => {
                  if (confirm(`Apagar ${selecionados.size} veículo(s)? Fotos, despesas e documentos vinculados também serão removidos. Não dá pra desfazer.`)) {
                    apagar.mutate(selArr);
                  }
                }}
                disabled={ocupado}
                className="h-9 px-4 rounded-md text-bone font-semibold text-[13px] inline-flex items-center gap-2 transition-colors"
                style={{ backgroundColor: 'var(--vx-danger)' }}
              >
                {apagar.isPending ? <Loader2 size={14} className="animate-spin"/> : <Trash2 size={14}/>}
                Apagar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LinhaVeiculo({
  v, index, selecionando, selecionado, onToggleSel,
}: {
  v: Veiculo;
  index: number;
  selecionando: boolean;
  selecionado: boolean;
  onToggleSel: () => void;
}) {
  const capa = v.fotos?.[0]?.url;
  const margemPct = v.economics?.margemPct ?? 0;
  const dias = v.economics?.diasEmEstoque ?? 0;

  // No modo seleção, a linha inteira é um botão de toggle (não navega)
  const Wrapper: any = selecionando ? 'div' : Link;
  const wrapperProps = selecionando
    ? { onClick: onToggleSel, role: 'button' as const }
    : { to: `/admin/v/${v.id}` };

  return (
    <Wrapper
      {...wrapperProps}
      className={`group flex items-stretch border-b border-granite-200 transition-colors duration-200 ease-editorial cursor-pointer ${
        selecionado ? 'bg-ink/[0.04]' : 'hover:bg-granite-50'
      }`}
    >
      {/* Checkbox (modo seleção) OU número */}
      <div className="w-16 shrink-0 flex items-start pt-7 pl-8">
        {selecionando ? (
          <span className={`w-5 h-5 rounded border-2 inline-flex items-center justify-center transition-colors ${
            selecionado ? 'bg-ink border-ink' : 'border-granite-300 bg-bone'
          }`}>
            {selecionado && <Check size={13} strokeWidth={3} className="text-bone"/>}
          </span>
        ) : (
          <span className="font-mono text-[11px] text-granite-400 tabular-nums">
            {String(index + 1).padStart(2, '0')}
          </span>
        )}
      </div>

      {/* Foto */}
      <div className="w-44 shrink-0 aspect-[4/3] bg-snow overflow-hidden mr-8 my-4 relative">
        {capa ? (
          <img src={capa} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-editorial"/>
        ) : (
          <div className="w-full h-full grid place-items-center text-granite-400 text-xs uppercase tracking-wider">sem foto</div>
        )}
        {v.destaque && (
          <span className="absolute top-2 left-2 px-1.5 h-5 bg-ink text-bone text-[9px] font-mono uppercase tracking-wider inline-flex items-center gap-1 rounded-sm">
            <Star size={8} fill="currentColor"/> destaque
          </span>
        )}
      </div>

      {/* Conteúdo */}
      <div className="flex-1 min-w-0 py-6 pr-8 flex items-center gap-8">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 mb-1.5">
            <StatusPill status={v.status}/>
            {v.placa && <span className="font-mono text-xs text-granite-500 tracking-widest">{fmtPlaca(v.placa)}</span>}
          </div>
          <h3 className="vx-h3 text-ink">
            {v.marca} <span className="italic text-granite-600">{v.modelo}</span>
          </h3>
          {v.versao && <p className="text-sm text-granite-500 mt-1">{v.versao}</p>}
          <div className="flex items-center gap-3 mt-3 text-[13px] text-granite-500">
            <span>{v.anoFabricacao}/{v.anoModelo}</span>
            <span className="text-granite-300">·</span>
            <span>{fmtKm(v.km)}</span>
            <span className="text-granite-300">·</span>
            <span className="capitalize">{v.combustivel}</span>
            <span className="text-granite-300">·</span>
            <span className="capitalize">{v.cambio}</span>
          </div>
        </div>

        {/* Indicadores */}
        <div className="hidden lg:grid grid-cols-3 gap-6 w-[400px] shrink-0">
          <Mini label="Compra" valor={fmtBRLcompacto(v.precoCompra)}/>
          <Mini label="Venda" valor={fmtBRLcompacto(v.precoVenda)} accent/>
          <Mini label="Margem" valor={`${margemPct >= 0 ? '+' : ''}${margemPct.toFixed(0)}%`} cor={margemPct >= 12 ? 'olive' : margemPct >= 5 ? 'amber' : 'racing'}/>
        </div>

        {/* Tempo */}
        <div className="hidden xl:flex flex-col items-end gap-2 w-32 shrink-0">
          <div className="num-display text-xl leading-tight">{dias}<span className="text-base text-granite-500 ml-1">d</span></div>
          <div className="label-data text-granite-400">em estoque</div>
        </div>

        {/* Ação rápida — escondida no modo seleção */}
        {!selecionando && (v.status === 'disponivel' || v.status === 'reservado') && (
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              window.location.href = `/admin/v/${v.id}?venda=1`;
            }}
            className="btn-ink h-9 px-4 shrink-0"
            title="Abrir formulário de venda"
          >
            <ShoppingBag size={14}/> Iniciar venda
          </button>
        )}

        {!selecionando && (
          <ArrowRight size={18} className="text-granite-400 group-hover:text-ink group-hover:translate-x-1 transition-all"/>
        )}
      </div>
    </Wrapper>
  );
}

function Mini({ label, valor, accent, cor }: { label: string; valor: string; accent?: boolean; cor?: 'olive' | 'amber' | 'racing' }) {
  const corCls = cor === 'olive' ? 'text-olive' : cor === 'amber' ? 'text-ink' : cor === 'racing' ? 'text-racing' : accent ? 'text-ink' : 'text-ink';
  return (
    <div>
      <div className="label-data mb-1">{label}</div>
      <div className={`num-vx-h3 leading-none ${corCls}`}>{valor}</div>
    </div>
  );
}
