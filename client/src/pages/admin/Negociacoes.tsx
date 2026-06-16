import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api, type Negociacao, type Veiculo, type Cliente, type StatusNegociacao } from '@/lib/api';
import { fmtBRL, fmtData } from '@/lib/format';

const STATUS_LABEL: Record<StatusNegociacao, string> = {
  lead: 'Lead',
  em_negociacao: 'Em negociação',
  proposta: 'Proposta enviada',
  aguardando_financ: 'Aguardando financ.',
  aprovada: 'Aprovada',
  fechada: 'Fechada',
  perdida: 'Perdida',
};

const STATUS_PILL: Record<StatusNegociacao, string> = {
  lead: 'pill border-granite-300 text-granite-600 bg-snow',
  em_negociacao: 'pill border-amber/60 text-ink bg-ink/5',
  proposta: 'pill border-amber/60 text-ink bg-ink/5',
  aguardando_financ: 'pill border-amber/60 text-ink bg-ink/5',
  aprovada: 'pill border-olive/60 text-olive bg-olive/5',
  fechada: 'pill border-olive/60 text-olive bg-olive/5',
  perdida: 'pill border-racing/60 text-racing bg-racing/5',
};

export default function Negociacoes() {
  const qc = useQueryClient();
  const [editandoId, setEditandoId] = useState<number | 'novo' | null>(null);
  const [filtroStatus, setFiltroStatus] = useState<StatusNegociacao | 'todos'>('todos');

  const { data: negs = [] } = useQuery({ queryKey: ['negociacoes'], queryFn: () => api.get<Negociacao[]>('/api/negociacoes') });

  const del = useMutation({
    mutationFn: (id: number) => api.del(`/api/negociacoes/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['negociacoes'] }),
  });

  const filtradas = filtroStatus === 'todos' ? negs : negs.filter((n) => n.status === filtroStatus);

  // Kanban: contagem por status
  const counts: Record<StatusNegociacao, number> = {
    lead: 0, em_negociacao: 0, proposta: 0, aguardando_financ: 0, aprovada: 0, fechada: 0, perdida: 0,
  };
  negs.forEach((n) => { counts[n.status] = (counts[n.status] || 0) + 1; });

  if (editandoId !== null) {
    const neg = editandoId === 'novo' ? undefined : negs.find((n) => n.id === editandoId);
    return <NegociacaoForm neg={neg} onDone={() => { setEditandoId(null); qc.invalidateQueries({ queryKey: ['negociacoes'] }); }} onCancel={() => setEditandoId(null)}/>;
  }

  return (
    <div>
      <header className="border-b border-granite-200 px-8 lg:px-12 pt-10 pb-6">
        <div className="flex items-end justify-between gap-6 reveal reveal-1">
          <div>
            <div className="label-data mb-3">Pipeline comercial · {negs.length}</div>
            <h1 className="vx-h1">
              Negociações<span className="italic">.</span>
            </h1>
          </div>
          <button onClick={() => setEditandoId('novo')} className="btn-amber h-12 px-6"><Plus size={16}/> Nova negociação</button>
        </div>

        {/* Filtros / mini kanban */}
        <div className="mt-8 flex flex-wrap gap-2 reveal reveal-2">
          <button onClick={() => setFiltroStatus('todos')} className={`pill ${filtroStatus === 'todos' ? 'border-ink text-ink bg-ink/5' : 'border-granite-300 text-granite-600 bg-snow'}`}>
            Todos · {negs.length}
          </button>
          {(Object.keys(STATUS_LABEL) as StatusNegociacao[]).map((s) => (
            <button key={s} onClick={() => setFiltroStatus(s)} className={`pill ${filtroStatus === s ? 'border-ink text-ink bg-ink/5' : 'border-granite-300 text-granite-600 bg-snow'}`}>
              {STATUS_LABEL[s]} · {counts[s]}
            </button>
          ))}
        </div>
      </header>

      <ul>
        {filtradas.map((n, i) => (
          <li key={n.id}>
            <div className="grid grid-cols-12 gap-4 items-center py-5 px-8 lg:px-12 border-b border-granite-200 hover:bg-granite-50 transition reveal" style={{ animationDelay: `${i * 0.02}s` }}>
              <span className="col-span-1 font-mono text-[11px] text-granite-400 tabular-nums">{String(i + 1).padStart(3, '0')}</span>
              <div className="col-span-3 min-w-0">
                <div className="display text-xl tracking-tightest leading-none truncate">{n.veiculo?.marca ?? '—'} {n.veiculo?.modelo}</div>
                <div className="text-xs text-granite-400 font-mono mt-1 truncate">{n.veiculo?.placa ?? '—'}</div>
              </div>
              <div className="col-span-2 min-w-0">
                <div className="text-sm text-ink truncate">{n.cliente?.nome ?? '—'}</div>
                <div className="text-xs text-granite-400 truncate">{n.cliente?.telefone ?? ''}</div>
              </div>
              <div className="col-span-2 text-right">
                <div className="num-display text-lg leading-none">{n.proposta ? fmtBRL(n.proposta) : '—'}</div>
                {n.desconto && Number(n.desconto) > 0 && <div className="text-xs text-ink mt-1">−{fmtBRL(n.desconto)}</div>}
              </div>
              <div className="col-span-1 text-center">
                <span className={STATUS_PILL[n.status]}>{STATUS_LABEL[n.status]}</span>
              </div>
              <div className="col-span-2 text-xs text-granite-500">
                {n.proximaAcao && <div className="truncate">{n.proximaAcao}</div>}
                {n.dataProxContato && <div className="text-granite-400">{fmtData(n.dataProxContato)}</div>}
              </div>
              <div className="col-span-1 flex justify-end gap-1">
                <button onClick={() => setEditandoId(n.id)} className="btn-icon"><Pencil size={13}/></button>
                <button onClick={() => confirm('Excluir negociação?') && del.mutate(n.id)} className="btn-icon hover:border-racing hover:text-racing"><Trash2 size={13}/></button>
              </div>
            </div>
          </li>
        ))}
        {filtradas.length === 0 && (
          <li className="py-20 text-center text-granite-400">Nenhuma negociação {filtroStatus !== 'todos' ? `em ${STATUS_LABEL[filtroStatus]}` : ''}.</li>
        )}
      </ul>
    </div>
  );
}

function NegociacaoForm({ neg, onDone, onCancel }: { neg?: Negociacao; onDone: () => void; onCancel: () => void }) {
  const [erro, setErro] = useState('');
  const { data: veiculos = [] } = useQuery({ queryKey: ['veiculos'], queryFn: () => api.get<Veiculo[]>('/api/veiculos') });
  const { data: clientes = [] } = useQuery({ queryKey: ['clientes'], queryFn: () => api.get<Cliente[]>('/api/clientes') });

  const salvar = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      neg ? api.put(`/api/negociacoes/${neg.id}`, data) : api.post('/api/negociacoes', data),
    onSuccess: () => onDone(),
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro'),
  });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErro('');
    const fd = new FormData(e.currentTarget);
    const obj = Object.fromEntries(fd.entries()) as Record<string, unknown>;
    // Limpar campos vazios opcionais
    Object.keys(obj).forEach((k) => { if (obj[k] === '') obj[k] = null; });
    salvar.mutate(obj);
  };

  return (
    <div>
      <div className="sticky top-0 z-30 bg-bone/90 vx-glass backdrop-blur border-b border-granite-200 px-8 lg:px-12 py-4">
        <button onClick={onCancel} className="btn-link">← Cancelar</button>
      </div>
      <header className="px-8 lg:px-12 pt-10 pb-10 border-b border-granite-200 reveal reveal-1">
        <div className="label-data mb-3">{neg ? 'Editar negociação' : 'Nova negociação'}</div>
        <h1 className="vx-h1">{neg?.veiculo ? `${neg.veiculo.marca} ${neg.veiculo.modelo}` : 'Nova'}<span className="italic">.</span></h1>
      </header>

      <form onSubmit={submit} className="px-8 lg:px-12 py-10 max-w-5xl reveal reveal-2 space-y-10">
        <Bloco titulo="Identificação">
          <div className="grid lg:grid-cols-2 gap-6">
            <Field label="Veículo">
              <select name="veiculoId" defaultValue={neg?.veiculoId ?? ''} className="input">
                <option value="" className="bg-snow">— selecionar —</option>
                {veiculos.map((v) => <option key={v.id} value={v.id} className="bg-snow">{v.marca} {v.modelo} {v.placa ? `· ${v.placa}` : ''}</option>)}
              </select>
            </Field>
            <Field label="Cliente">
              <select name="clienteId" defaultValue={neg?.clienteId ?? ''} className="input">
                <option value="" className="bg-snow">— selecionar —</option>
                {clientes.filter((c) => c.papel !== 'fornecedor').map((c) => <option key={c.id} value={c.id} className="bg-snow">{c.nome}</option>)}
              </select>
            </Field>
          </div>
        </Bloco>

        <Bloco titulo="Valores">
          <div className="grid lg:grid-cols-3 gap-6">
            <Field label="Preço anunciado">
              <input name="precoAnunciado" type="number" step="0.01" defaultValue={neg?.precoAnunciado ?? ''} className="input"/>
            </Field>
            <Field label="Proposta do cliente">
              <input name="proposta" type="number" step="0.01" defaultValue={neg?.proposta ?? ''} className="input"/>
            </Field>
            <Field label="Entrada">
              <input name="entrada" type="number" step="0.01" defaultValue={neg?.entrada ?? ''} className="input"/>
            </Field>
            <Field label="Forma de pagamento">
              <select name="formaPagamento" defaultValue={neg?.formaPagamento ?? ''} className="input">
                <option value="" className="bg-snow">—</option>
                {['dinheiro', 'pix', 'transferencia', 'financiamento', 'cartao', 'misto', 'troca'].map((f) => (
                  <option key={f} value={f} className="bg-snow capitalize">{f}</option>
                ))}
              </select>
            </Field>
            <Field label="Financiamento?">
              <select name="financiamento" defaultValue={neg?.financiamento ? 'true' : 'false'} className="input">
                <option value="false" className="bg-snow">Não</option>
                <option value="true" className="bg-snow">Sim</option>
              </select>
            </Field>
            <Field label="Banco / Financeira">
              <input name="banco" defaultValue={neg?.banco ?? ''} className="input"/>
            </Field>
          </div>
        </Bloco>

        <Bloco titulo="Troca">
          <div className="grid lg:grid-cols-2 gap-6">
            <Field label="Carro de troca (descrição)">
              <input name="trocaVeiculo" defaultValue={neg?.trocaVeiculo ?? ''} className="input"/>
            </Field>
            <Field label="Valor da troca">
              <input name="valorTroca" type="number" step="0.01" defaultValue={neg?.valorTroca ?? ''} className="input"/>
            </Field>
          </div>
        </Bloco>

        <Bloco titulo="Status e acompanhamento">
          <div className="grid lg:grid-cols-3 gap-6">
            <Field label="Status">
              <select name="status" defaultValue={neg?.status ?? 'lead'} className="input">
                {(Object.keys(STATUS_LABEL) as StatusNegociacao[]).map((s) => (
                  <option key={s} value={s} className="bg-snow">{STATUS_LABEL[s]}</option>
                ))}
              </select>
            </Field>
            <Field label="Próxima ação">
              <input name="proximaAcao" defaultValue={neg?.proximaAcao ?? ''} className="input" placeholder="ex: Ligar amanhã"/>
            </Field>
            <Field label="Data próx. contato">
              <input name="dataProxContato" type="date" defaultValue={neg?.dataProxContato?.slice(0, 10) ?? ''} className="input"/>
            </Field>
          </div>
          <Field label="Observações">
            <textarea name="observacoes" rows={3} defaultValue={neg?.observacoes ?? ''} className="input-boxed"/>
          </Field>
        </Bloco>

        {erro && <div className="text-sm text-racing border-l-2 border-racing pl-3">{erro}</div>}

        <div className="border-t border-granite-200 pt-6 flex items-center justify-between">
          <button type="button" onClick={onCancel} className="btn-link">Cancelar</button>
          <button type="submit" disabled={salvar.isPending} className="btn-amber h-12 px-8">
            {salvar.isPending ? 'Salvando…' : 'Salvar →'}
          </button>
        </div>
      </form>
    </div>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="space-y-5">
      <div className="label-data pb-2 border-b border-granite-200">{titulo}</div>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}
