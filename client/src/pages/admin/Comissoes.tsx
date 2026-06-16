import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { api, type Comissao, type ResumoVendedor } from '@/lib/api';
import { fmtBRL, fmtBRLcompacto, fmtData } from '@/lib/format';

export default function Comissoes() {
  const qc = useQueryClient();
  const [filtroStatus, setFiltroStatus] = useState<'todas' | 'pendente' | 'paga'>('todas');

  const { data: comissoes = [] } = useQuery({
    queryKey: ['comissoes'],
    queryFn: () => api.get<Comissao[]>('/api/comissoes'),
  });
  const { data: resumo = [] } = useQuery({
    queryKey: ['comissoes', 'resumo'],
    queryFn: () => api.get<ResumoVendedor[]>('/api/comissoes/resumo-vendedor'),
  });

  const marcarPaga = useMutation({
    mutationFn: (id: number) => api.put(`/api/comissoes/${id}`, { status: 'paga', dataPagamento: new Date() }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['comissoes'] });
    },
  });

  const filtradas = filtroStatus === 'todas' ? comissoes : comissoes.filter((c) => c.status === filtroStatus);

  return (
    <div className="pb-24">
      <header className="border-b border-granite-200 px-8 lg:px-12 pt-10 pb-6 reveal reveal-1">
        <div className="label-data mb-3">Comissões · {comissoes.length}</div>
        <h1 className="vx-h1">
          Comissões<span className="italic">.</span>
        </h1>
        <p className="text-lg text-granite-600 mt-5 max-w-2xl">
          Comissões geradas automaticamente por venda. Aprove e pague conforme o ciclo financeiro da loja.
        </p>
      </header>

      {/* Resumo por vendedor */}
      <section className="px-8 lg:px-12 pt-10 reveal reveal-2">
        <div className="label-data mb-4 pb-2 border-b border-granite-200">Resumo por vendedor</div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {resumo.map((r) => (
            <div key={r.vendedorId ?? 0} className="border border-granite-200 p-5 bg-granite-50">
              <div className="text-sm text-ink truncate">{r.vendedor ?? '— sem vendedor'}</div>
              <div className="num-display text-xl text-ink mt-2 leading-none">{fmtBRLcompacto(r.total)}</div>
              <div className="text-xs text-granite-500 mt-2">
                <span className="text-olive">{fmtBRLcompacto(r.pagas)} pagas</span> · <span className="text-ink">{fmtBRLcompacto(r.pendentes)} pendentes</span>
              </div>
              <div className="label-data mt-1">{r.qtd} comissões</div>
            </div>
          ))}
          {resumo.length === 0 && <div className="col-span-4 py-8 text-center text-granite-400 border border-dashed border-granite-200">Nenhuma comissão registrada</div>}
        </div>
      </section>

      {/* Filtros */}
      <div className="px-8 lg:px-12 pt-10 flex gap-2 reveal reveal-3">
        {(['todas', 'pendente', 'paga'] as const).map((s) => (
          <button key={s} onClick={() => setFiltroStatus(s)} className={`pill ${filtroStatus === s ? 'border-ink text-ink bg-ink/5' : 'border-granite-300 text-granite-600 bg-snow'}`}>
            {s}
          </button>
        ))}
      </div>

      {/* Tabela */}
      <table className="w-full mt-4">
        <thead>
          <tr className="text-left label-data border-b border-granite-200">
            <th className="py-3 pl-8 lg:pl-12">Venda</th>
            <th>Vendedor</th>
            <th>Veículo</th>
            <th className="text-right">Base</th>
            <th className="text-right">%</th>
            <th className="text-right">Comissão</th>
            <th className="text-center">Status</th>
            <th className="pr-8 lg:pr-12">Pagamento</th>
            <th className="pr-8 lg:pr-12"></th>
          </tr>
        </thead>
        <tbody>
          {filtradas.map((c) => (
            <tr key={c.id} className="border-b border-granite-200 hover:bg-granite-50">
              <td className="py-4 pl-8 lg:pl-12 font-mono text-xs text-granite-600">#{c.vendaId}</td>
              <td className="text-sm">{c.vendedor?.name ?? '—'}</td>
              <td className="text-sm">{c.veiculo ? `${c.veiculo.marca} ${c.veiculo.modelo}` : '—'}</td>
              <td className="text-right tabular-nums">{fmtBRL(c.valorBase)}</td>
              <td className="text-right tabular-nums text-granite-600">{(Number(c.percentual) * 100).toFixed(1)}%</td>
              <td className="text-right tabular-nums text-ink">{fmtBRL(c.valor)}</td>
              <td className="text-center">
                <span className={`pill ${c.status === 'paga' ? 'border-olive/60 text-olive bg-olive/5' : c.status === 'pendente' ? 'border-amber/60 text-ink bg-ink/5' : 'border-granite-300 text-granite-500 bg-snow'}`}>
                  {c.status}
                </span>
              </td>
              <td className="pr-8 lg:pr-12 text-xs text-granite-500">{fmtData(c.dataPagamento)}</td>
              <td className="pr-8 lg:pr-12 text-right">
                {c.status !== 'paga' && (
                  <button onClick={() => marcarPaga.mutate(c.id)} className="btn-icon" title="Marcar como paga">
                    <CheckCircle2 size={13} className="text-olive"/>
                  </button>
                )}
              </td>
            </tr>
          ))}
          {filtradas.length === 0 && (
            <tr><td colSpan={9} className="py-16 text-center text-granite-400">Nenhuma comissão {filtroStatus !== 'todas' ? filtroStatus : ''}.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
