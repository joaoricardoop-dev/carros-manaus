import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, CheckCircle2, Trash2, AlertTriangle } from 'lucide-react';
import { api, type ContaPagar, type ContaReceber, type StatusConta, type Cliente, type Veiculo } from '@/lib/api';
import { fmtBRL, fmtData } from '@/lib/format';

type Tipo = 'pagar' | 'receber';

export default function Contas({ tipo }: { tipo: Tipo }) {
  const qc = useQueryClient();
  const [editandoId, setEditandoId] = useState<number | 'novo' | null>(null);
  const [filtroStatus, setFiltroStatus] = useState<StatusConta | 'todas'>('todas');

  const url = tipo === 'pagar' ? '/api/contas/pagar' : '/api/contas/receber';
  const queryKey = ['contas', tipo];

  const { data: contas = [] } = useQuery<(ContaPagar | ContaReceber)[]>({
    queryKey,
    queryFn: () => api.get(url),
  });

  const del = useMutation({
    mutationFn: (id: number) => api.del(`${url}/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey }),
  });

  const marcarPago = useMutation({
    mutationFn: (id: number) => api.post(`${url}/${id}/${tipo === 'pagar' ? 'pagar' : 'receber'}`),
    onSuccess: () => qc.invalidateQueries({ queryKey }),
  });

  if (editandoId !== null) {
    const conta = editandoId === 'novo' ? undefined : contas.find((c) => c.id === editandoId);
    return <ContaForm tipo={tipo} conta={conta} onDone={() => { setEditandoId(null); qc.invalidateQueries({ queryKey }); }} onCancel={() => setEditandoId(null)}/>;
  }

  const filtradas = filtroStatus === 'todas' ? contas : contas.filter((c) => c.status === filtroStatus);

  const totais = {
    todas: contas.reduce((s, c) => s + Number(c.valor), 0),
    aberto: contas.filter((c) => c.status === 'em_aberto').reduce((s, c) => s + Number(c.valor), 0),
    atrasado: contas.filter((c) => c.status === 'atrasado').reduce((s, c) => s + Number(c.valor), 0),
    pago: contas.filter((c) => c.status === 'pago').reduce((s, c) => s + Number(c.valor), 0),
  };

  const titulo = tipo === 'pagar' ? 'A Pagar' : 'A Receber';
  const corPrimaria = tipo === 'pagar' ? 'racing' : 'olive';

  return (
    <div className="pb-24">
      <header className="border-b border-granite-200 px-8 lg:px-12 pt-10 pb-6">
        <div className="flex items-end justify-between gap-6 reveal reveal-1">
          <div>
            <div className="label-data mb-3">Contas {tipo === 'pagar' ? 'a pagar' : 'a receber'} · {contas.length}</div>
            <h1 className="vx-h1">
              {titulo}<span className="italic">.</span>
            </h1>
          </div>
          <button onClick={() => setEditandoId('novo')} className="btn-amber h-12 px-6"><Plus size={16}/> Nova conta</button>
        </div>

        {/* Cards de totais */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4 reveal reveal-2">
          <CardTotal label="Total" valor={totais.todas} cor="ink"/>
          <CardTotal label="Em aberto" valor={totais.aberto} cor="amber"/>
          <CardTotal label="Atrasado" valor={totais.atrasado} cor="racing"/>
          <CardTotal label={tipo === 'pagar' ? 'Pago' : 'Recebido'} valor={totais.pago} cor="olive"/>
        </div>

        <div className="mt-6 flex gap-2 reveal reveal-3">
          {(['todas', 'em_aberto', 'atrasado', 'pago'] as const).map((s) => (
            <button key={s} onClick={() => setFiltroStatus(s as any)} className={`pill ${filtroStatus === s ? 'border-ink text-ink bg-ink/5' : 'border-granite-300 text-granite-600 bg-snow'}`}>
              {s.replace('_', ' ')}
            </button>
          ))}
        </div>
      </header>

      <table className="w-full">
        <thead>
          <tr className="text-left label-data border-b border-granite-200">
            <th className="py-3 pl-8 lg:pl-12">Descrição</th>
            <th>{tipo === 'pagar' ? 'Fornecedor' : 'Cliente'}</th>
            <th>Veículo</th>
            <th className="text-center">Parc.</th>
            <th>Vencimento</th>
            <th className="text-right">Valor</th>
            <th className="text-center">Status</th>
            <th className="pr-8 lg:pr-12"></th>
          </tr>
        </thead>
        <tbody>
          {filtradas.map((c) => {
            const atrasada = c.status === 'atrasado';
            const pessoa = tipo === 'pagar' ? (c as ContaPagar).fornecedor : (c as ContaReceber).cliente;
            return (
              <tr key={c.id} className={`border-b border-granite-200 hover:bg-granite-50 ${atrasada ? 'bg-racing/5' : ''}`}>
                <td className="py-4 pl-8 lg:pl-12">
                  <div className="text-sm text-ink">{c.descricao}</div>
                  {(c as ContaPagar).categoria && <div className="label-data mt-1">{(c as ContaPagar).categoria}</div>}
                </td>
                <td className="text-sm text-granite-600">{pessoa?.nome ?? '—'}</td>
                <td className="text-sm text-granite-600">{c.veiculo ? `${c.veiculo.marca} ${c.veiculo.modelo}` : '—'}</td>
                <td className="text-center text-xs font-mono text-granite-500">{c.parcela}/{c.totalParcelas}</td>
                <td className="text-sm">
                  <span className={atrasada ? 'text-racing' : 'text-granite-600'}>{fmtData(c.vencimento)}</span>
                  {atrasada && <AlertTriangle size={12} className="inline ml-1 text-racing"/>}
                </td>
                <td className={`text-right tabular-nums num-display text-lg ${atrasada ? 'text-racing' : `text-${corPrimaria}`}`}>
                  {fmtBRL(c.valor)}
                </td>
                <td className="text-center">
                  <span className={`pill ${
                    c.status === 'pago' ? 'border-olive/60 text-olive bg-olive/5' :
                    c.status === 'atrasado' ? 'border-racing/60 text-racing bg-racing/5' :
                    c.status === 'em_aberto' ? 'border-amber/60 text-ink bg-ink/5' :
                    'border-granite-300 text-granite-500 bg-snow'
                  }`}>{c.status.replace('_', ' ')}</span>
                </td>
                <td className="pr-8 lg:pr-12 text-right">
                  <div className="flex gap-1 justify-end">
                    {c.status !== 'pago' && (
                      <button onClick={() => marcarPago.mutate(c.id)} className="btn-icon" title={tipo === 'pagar' ? 'Marcar como pago' : 'Marcar como recebido'}>
                        <CheckCircle2 size={13} className="text-olive"/>
                      </button>
                    )}
                    <button onClick={() => setEditandoId(c.id)} className="btn-icon text-xs">Editar</button>
                    <button onClick={() => confirm('Excluir conta?') && del.mutate(c.id)} className="btn-icon hover:border-racing hover:text-racing"><Trash2 size={13}/></button>
                  </div>
                </td>
              </tr>
            );
          })}
          {filtradas.length === 0 && (
            <tr><td colSpan={8} className="py-20 text-center text-granite-400">Nenhuma conta {filtroStatus !== 'todas' ? filtroStatus.replace('_', ' ') : ''}.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function CardTotal({ label, valor, cor }: { label: string; valor: number; cor: 'amber' | 'olive' | 'racing' | 'ink' }) {
  const corTexto = cor === 'amber' ? 'text-ink' : cor === 'olive' ? 'text-olive' : cor === 'racing' ? 'text-racing' : 'text-ink';
  return (
    <div className="border-l-2 border-granite-200 bg-granite-50 p-5">
      <div className="label-data mb-2">{label}</div>
      <div className={`num-display text-xl leading-tight ${corTexto}`}>{fmtBRL(valor)}</div>
    </div>
  );
}

function ContaForm({ tipo, conta, onDone, onCancel }: {
  tipo: Tipo; conta?: ContaPagar | ContaReceber; onDone: () => void; onCancel: () => void;
}) {
  const [erro, setErro] = useState('');
  const { data: clientes = [] } = useQuery({ queryKey: ['clientes'], queryFn: () => api.get<Cliente[]>('/api/clientes') });
  const { data: veiculos = [] } = useQuery({ queryKey: ['veiculos'], queryFn: () => api.get<Veiculo[]>('/api/veiculos') });

  const url = tipo === 'pagar' ? '/api/contas/pagar' : '/api/contas/receber';
  const pessoas = tipo === 'pagar'
    ? clientes.filter((c) => c.papel === 'fornecedor' || c.papel === 'ambos')
    : clientes.filter((c) => c.papel !== 'fornecedor');

  const salvar = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      conta ? api.put(`${url}/${conta.id}`, data) : api.post(url, data),
    onSuccess: () => onDone(),
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro'),
  });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErro('');
    const fd = new FormData(e.currentTarget);
    const obj = Object.fromEntries(fd.entries()) as Record<string, unknown>;
    Object.keys(obj).forEach((k) => { if (obj[k] === '') obj[k] = null; });
    salvar.mutate(obj);
  };

  return (
    <div>
      <div className="sticky top-0 z-30 bg-bone/90 vx-glass backdrop-blur border-b border-granite-200 px-8 lg:px-12 py-4">
        <button onClick={onCancel} className="btn-link">← Cancelar</button>
      </div>
      <header className="px-8 lg:px-12 pt-10 pb-10 border-b border-granite-200">
        <div className="label-data mb-3">Conta {tipo === 'pagar' ? 'a pagar' : 'a receber'}</div>
        <h1 className="vx-h1">{conta ? conta.descricao : 'Nova'}<span className="italic">.</span></h1>
      </header>

      <form onSubmit={submit} className="px-8 lg:px-12 py-10 max-w-4xl space-y-8">
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="lg:col-span-2"><label className="label">Descrição</label><input name="descricao" required defaultValue={conta?.descricao} className="input"/></div>

          {tipo === 'pagar' && (
            <div><label className="label">Categoria</label><select name="categoria" defaultValue={(conta as ContaPagar | undefined)?.categoria ?? 'outros'} className="input">
              {['veiculo','operacional','salario','aluguel','marketing','imposto','financeiro','outros'].map((c) => (
                <option key={c} value={c} className="bg-snow capitalize">{c}</option>
              ))}
            </select></div>
          )}

          <div><label className="label">{tipo === 'pagar' ? 'Fornecedor' : 'Cliente'}</label>
            <select name={tipo === 'pagar' ? 'fornecedorId' : 'clienteId'} defaultValue={(tipo === 'pagar' ? (conta as ContaPagar)?.fornecedorId : (conta as ContaReceber)?.clienteId) ?? ''} className="input">
              <option value="" className="bg-snow">—</option>
              {pessoas.map((c) => <option key={c.id} value={c.id} className="bg-snow">{c.nome}</option>)}
            </select>
          </div>

          <div><label className="label">Veículo (opcional)</label>
            <select name="veiculoId" defaultValue={conta?.veiculoId ?? ''} className="input">
              <option value="" className="bg-snow">—</option>
              {veiculos.map((v) => <option key={v.id} value={v.id} className="bg-snow">{v.marca} {v.modelo} {v.placa ?? ''}</option>)}
            </select>
          </div>

          <div><label className="label">Valor (R$)</label><input name="valor" type="number" step="0.01" required defaultValue={conta?.valor} className="input"/></div>
          <div><label className="label">Vencimento</label><input name="vencimento" type="date" required defaultValue={conta?.vencimento?.slice(0, 10)} className="input"/></div>
          <div><label className="label">Parcela</label><input name="parcela" type="number" min="1" defaultValue={conta?.parcela ?? 1} className="input"/></div>
          <div><label className="label">Total de parcelas</label><input name="totalParcelas" type="number" min="1" defaultValue={conta?.totalParcelas ?? 1} className="input"/></div>
          <div><label className="label">Banco / Conta</label><input name="banco" defaultValue={conta?.banco ?? ''} className="input"/></div>
          <div><label className="label">Status</label>
            <select name="status" defaultValue={conta?.status ?? 'em_aberto'} className="input">
              <option value="em_aberto" className="bg-snow">Em aberto</option>
              <option value="pago" className="bg-snow">{tipo === 'pagar' ? 'Pago' : 'Recebido'}</option>
              <option value="atrasado" className="bg-snow">Atrasado</option>
              <option value="cancelado" className="bg-snow">Cancelado</option>
            </select>
          </div>
          <div className="lg:col-span-2"><label className="label">Observações</label><textarea name="observacoes" rows={3} defaultValue={conta?.observacoes ?? ''} className="input-boxed"/></div>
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
