import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api, type Meta, type AcompanhamentoMeta, type Usuario } from '@/lib/api';
import { fmtBRL, fmtBRLcompacto } from '@/lib/format';

const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

export default function Metas() {
  const qc = useQueryClient();
  const [ano, setAno] = useState(new Date().getFullYear());
  const [editando, setEditando] = useState<Meta | 'novo' | null>(null);

  const { data: metas = [] } = useQuery({
    queryKey: ['metas', ano],
    queryFn: () => api.get<Meta[]>(`/api/metas?ano=${ano}`),
  });
  const { data: acomp } = useQuery({
    queryKey: ['metas-acomp', ano],
    queryFn: () => api.get<AcompanhamentoMeta>(`/api/metas/acompanhamento?ano=${ano}`),
  });
  const { data: usuarios = [] } = useQuery({ queryKey: ['usuarios'], queryFn: () => api.get<Usuario[]>('/api/usuarios') });

  const del = useMutation({
    mutationFn: (id: number) => api.del(`/api/metas/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['metas'] }),
  });

  if (editando !== null) {
    return <MetaForm meta={editando === 'novo' ? undefined : editando} ano={ano} usuarios={usuarios} onDone={() => { setEditando(null); qc.invalidateQueries({ queryKey: ['metas'] }); }} onCancel={() => setEditando(null)}/>;
  }

  // Consolidar: meta total por mês + realizado por mês
  const linhas = MESES.map((nomeMes, idx) => {
    const mes = idx + 1;
    const metasMes = metas.filter((m) => m.mes === mes);
    const metaQtd = metasMes.reduce((s, m) => s + m.metaQuantidade, 0);
    const metaFat = metasMes.reduce((s, m) => s + Number(m.metaFaturamento), 0);
    const realMes = acomp?.realizado.filter((r) => r.mes === mes) ?? [];
    const realQtd = realMes.reduce((s, r) => s + Number(r.qtd), 0);
    const realFat = realMes.reduce((s, r) => s + Number(r.total), 0);
    return {
      mes, nomeMes,
      metaQtd, metaFat, realQtd, realFat,
      pctQtd: metaQtd > 0 ? (realQtd / metaQtd) * 100 : 0,
      pctFat: metaFat > 0 ? (realFat / metaFat) * 100 : 0,
    };
  });

  const totalMetaQtd = linhas.reduce((s, l) => s + l.metaQtd, 0);
  const totalMetaFat = linhas.reduce((s, l) => s + l.metaFat, 0);
  const totalRealQtd = linhas.reduce((s, l) => s + l.realQtd, 0);
  const totalRealFat = linhas.reduce((s, l) => s + l.realFat, 0);

  return (
    <div className="pb-24">
      <header className="border-b border-granite-200 px-8 lg:px-12 pt-10 pb-6">
        <div className="flex items-end justify-between gap-6 reveal reveal-1">
          <div>
            <div className="label-data mb-3">Metas mensais · ano {ano}</div>
            <h1 className="vx-h1">
              Metas<span className="italic">.</span>
            </h1>
          </div>
          <div className="flex gap-3 items-end">
            <div>
              <label className="label">Ano</label>
              <select value={ano} onChange={(e) => setAno(Number(e.target.value))} className="input-boxed">
                {[ano-2, ano-1, ano, ano+1].map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <button onClick={() => setEditando('novo')} className="btn-amber h-12 px-6"><Plus size={16}/> Nova meta</button>
          </div>
        </div>
      </header>

      {/* Tabela meta vs realizado por mês */}
      <section className="px-8 lg:px-12 pt-10 reveal reveal-2">
        <div className="label-data mb-4 pb-2 border-b border-granite-200">Acompanhamento {ano}</div>
        <table className="w-full">
          <thead>
            <tr className="text-left label-data border-b border-granite-200">
              <th className="py-3">Mês</th>
              <th className="text-right">Meta qtd</th>
              <th className="text-right">Realizado qtd</th>
              <th className="text-right">% atingido</th>
              <th className="text-right">Meta faturamento</th>
              <th className="text-right">Realizado faturamento</th>
              <th className="text-right">% atingido</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.mes} className="border-b border-granite-200 hover:bg-granite-50">
                <td className="py-3 text-sm text-ink">{l.nomeMes}</td>
                <td className="text-right tabular-nums text-granite-600">{l.metaQtd || '—'}</td>
                <td className="text-right tabular-nums">{l.realQtd}</td>
                <td className={`text-right tabular-nums ${l.pctQtd >= 100 ? 'text-olive' : l.pctQtd >= 70 ? 'text-ink' : 'text-granite-500'}`}>
                  {l.metaQtd > 0 ? `${l.pctQtd.toFixed(0)}%` : '—'}
                </td>
                <td className="text-right tabular-nums text-granite-600">{l.metaFat > 0 ? fmtBRLcompacto(l.metaFat) : '—'}</td>
                <td className="text-right tabular-nums">{fmtBRLcompacto(l.realFat)}</td>
                <td className={`text-right tabular-nums ${l.pctFat >= 100 ? 'text-olive' : l.pctFat >= 70 ? 'text-ink' : 'text-granite-500'}`}>
                  {l.metaFat > 0 ? `${l.pctFat.toFixed(0)}%` : '—'}
                </td>
              </tr>
            ))}
            <tr className="border-t-2 border-granite-300 bg-granite-50">
              <td className="py-4 font-bold text-ink">TOTAL {ano}</td>
              <td className="text-right tabular-nums font-bold text-ink">{totalMetaQtd}</td>
              <td className="text-right tabular-nums font-bold text-ink">{totalRealQtd}</td>
              <td className={`text-right tabular-nums font-bold ${totalMetaQtd > 0 && totalRealQtd / totalMetaQtd >= 1 ? 'text-olive' : 'text-ink'}`}>
                {totalMetaQtd > 0 ? `${((totalRealQtd / totalMetaQtd) * 100).toFixed(0)}%` : '—'}
              </td>
              <td className="text-right tabular-nums font-bold text-ink">{fmtBRLcompacto(totalMetaFat)}</td>
              <td className="text-right tabular-nums font-bold text-ink">{fmtBRLcompacto(totalRealFat)}</td>
              <td className={`text-right tabular-nums font-bold ${totalMetaFat > 0 && totalRealFat / totalMetaFat >= 1 ? 'text-olive' : 'text-ink'}`}>
                {totalMetaFat > 0 ? `${((totalRealFat / totalMetaFat) * 100).toFixed(0)}%` : '—'}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* Lista de metas cadastradas */}
      <section className="px-8 lg:px-12 pt-12 reveal reveal-3">
        <div className="label-data mb-4 pb-2 border-b border-granite-200">Metas cadastradas</div>
        <table className="w-full">
          <thead>
            <tr className="text-left label-data border-b border-granite-200">
              <th className="py-3">Mês</th>
              <th>Vendedor</th>
              <th className="text-right">Meta qtd</th>
              <th className="text-right">Meta faturamento</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {metas.map((m) => (
              <tr key={m.id} className="border-b border-granite-200 hover:bg-granite-50">
                <td className="py-3 text-sm">{MESES[m.mes - 1]}/{m.ano}</td>
                <td className="text-sm">{m.vendedor?.name ?? 'Equipe'}</td>
                <td className="text-right tabular-nums">{m.metaQuantidade}</td>
                <td className="text-right tabular-nums">{fmtBRL(m.metaFaturamento)}</td>
                <td className="text-right">
                  <button onClick={() => setEditando(m)} className="btn-icon"><Pencil size={13}/></button>
                  <button onClick={() => confirm('Excluir meta?') && del.mutate(m.id)} className="btn-icon hover:border-racing hover:text-racing ml-1"><Trash2 size={13}/></button>
                </td>
              </tr>
            ))}
            {metas.length === 0 && <tr><td colSpan={5} className="py-12 text-center text-granite-400">Nenhuma meta cadastrada para {ano}.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function MetaForm({ meta, ano, usuarios, onDone, onCancel }: {
  meta?: Meta; ano: number; usuarios: Usuario[]; onDone: () => void; onCancel: () => void;
}) {
  const [erro, setErro] = useState('');
  const salvar = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      meta ? api.put(`/api/metas/${meta.id}`, data) : api.post('/api/metas', data),
    onSuccess: () => onDone(),
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro'),
  });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErro('');
    const fd = new FormData(e.currentTarget);
    const obj = Object.fromEntries(fd.entries()) as Record<string, unknown>;
    if (obj.vendedorId === '') obj.vendedorId = null;
    salvar.mutate(obj);
  };

  return (
    <div>
      <div className="sticky top-0 z-30 bg-bone/90 vx-glass backdrop-blur border-b border-granite-200 px-8 lg:px-12 py-4">
        <button onClick={onCancel} className="btn-link">← Cancelar</button>
      </div>
      <header className="px-8 lg:px-12 pt-10 pb-10 border-b border-granite-200">
        <div className="label-data mb-3">{meta ? 'Editar meta' : 'Nova meta'}</div>
        <h1 className="vx-h1">{meta ? `${MESES[meta.mes - 1]}/${meta.ano}` : 'Nova'}<span className="italic">.</span></h1>
      </header>

      <form onSubmit={submit} className="px-8 lg:px-12 py-10 max-w-3xl space-y-6">
        <div className="grid lg:grid-cols-2 gap-6">
          <div><label className="label">Ano</label><input name="ano" type="number" required defaultValue={meta?.ano ?? ano} className="input"/></div>
          <div><label className="label">Mês</label>
            <select name="mes" required defaultValue={meta?.mes ?? 1} className="input">
              {MESES.map((m, i) => <option key={i} value={i + 1} className="bg-snow">{m}</option>)}
            </select>
          </div>
          <div className="lg:col-span-2"><label className="label">Vendedor (em branco = equipe inteira)</label>
            <select name="vendedorId" defaultValue={meta?.vendedorId ?? ''} className="input">
              <option value="" className="bg-snow">Equipe inteira</option>
              {usuarios.map((u) => <option key={u.id} value={u.id} className="bg-snow">{u.name}</option>)}
            </select>
          </div>
          <div><label className="label">Meta de quantidade (un.)</label><input name="metaQuantidade" type="number" min="0" defaultValue={meta?.metaQuantidade ?? 0} className="input"/></div>
          <div><label className="label">Meta de faturamento (R$)</label><input name="metaFaturamento" type="number" step="0.01" min="0" defaultValue={meta?.metaFaturamento ?? 0} className="input"/></div>
          <div className="lg:col-span-2"><label className="label">Observações</label><textarea name="observacoes" rows={3} defaultValue={meta?.observacoes ?? ''} className="input-boxed"/></div>
        </div>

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
