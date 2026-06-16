import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { FileText, ExternalLink } from 'lucide-react';
import { api, type Venda } from '@/lib/api';
import { fmtBRL, fmtData, fmtPlaca } from '@/lib/format';

interface VendaFull extends Venda {
  veiculo?: { id: number; marca: string; modelo: string; anoModelo: number; placa: string | null } | null;
  cliente?: { id: number; nome: string; documento: string | null } | null;
  vendedor?: { id: number; name: string } | null;
}

const STATUS_PILL: Record<Venda['status'], string> = {
  concluida: 'pill border-olive/60 text-olive bg-olive/5',
  pendente: 'pill border-amber/60 text-ink bg-ink/5',
  cancelada: 'pill border-racing/60 text-racing bg-racing/5',
};

const STATUS_LABEL: Record<Venda['status'], string> = {
  concluida: 'Concluída', pendente: 'Pendente', cancelada: 'Cancelada',
};

export default function VendasPage() {
  const { data: vendas = [] } = useQuery({ queryKey: ['vendas'], queryFn: () => api.get<VendaFull[]>('/api/vendas') });

  const totalFat = vendas.filter((v) => v.status === 'concluida').reduce((s, v) => s + Number(v.valorVenda), 0);
  const totalCom = vendas.filter((v) => v.status === 'concluida').reduce((s, v) => s + Number(v.comissao ?? 0), 0);

  return (
    <div className="pb-24">
      <header className="border-b border-granite-200 px-8 lg:px-12 pt-10 pb-6 reveal reveal-1">
        <div className="label-data mb-3">Vendas · {vendas.length}</div>
        <h1 className="vx-h1">
          Vendas<span className="italic">.</span>
        </h1>
        <p className="text-lg text-granite-600 mt-5 max-w-2xl">
          Vendas registradas e contratos gerados. Para vender um carro novo: vá em Estoque → abra o veículo → "Registrar venda".
        </p>

        <div className="mt-8 grid grid-cols-3 gap-4 reveal reveal-2">
          <div className="border-l-2 border-olive/50 bg-granite-50 p-5">
            <div className="label-data mb-2">Faturamento total</div>
            <div className="num-display text-xl text-olive">{fmtBRL(totalFat)}</div>
          </div>
          <div className="border-l-2 border-amber/50 bg-granite-50 p-5">
            <div className="label-data mb-2">Comissões geradas</div>
            <div className="num-display text-xl text-ink">{fmtBRL(totalCom)}</div>
          </div>
          <div className="border-l-2 border-granite-300 bg-granite-50 p-5">
            <div className="label-data mb-2">Vendas concluídas</div>
            <div className="num-display text-xl text-ink">{vendas.filter((v) => v.status === 'concluida').length}</div>
          </div>
        </div>
      </header>

      <table className="w-full">
        <thead>
          <tr className="text-left label-data border-b border-granite-200">
            <th className="py-3 pl-8 lg:pl-12">Data</th>
            <th>Veículo</th>
            <th>Cliente</th>
            <th>Vendedor</th>
            <th className="text-right">Valor</th>
            <th className="text-right">Comissão</th>
            <th className="text-center">Forma</th>
            <th className="text-center">Status</th>
            <th className="pr-8 lg:pr-12"></th>
          </tr>
        </thead>
        <tbody>
          {vendas.map((v) => (
            <tr key={v.id} className="border-b border-granite-200 hover:bg-granite-50">
              <td className="py-4 pl-8 lg:pl-12 text-sm text-granite-600">{fmtData(v.dataVenda)}</td>
              <td className="text-sm">
                {v.veiculo ? (
                  <Link to={`/admin/v/${v.veiculo.id}`} className="hover:text-ink">
                    {v.veiculo.marca} {v.veiculo.modelo} <span className="text-granite-400 font-mono text-xs">· {v.veiculo.placa ? fmtPlaca(v.veiculo.placa) : '—'}</span>
                  </Link>
                ) : '—'}
              </td>
              <td className="text-sm text-granite-600">{v.cliente?.nome ?? '—'}</td>
              <td className="text-sm text-granite-600">{v.vendedor?.name ?? '—'}</td>
              <td className="text-right tabular-nums num-display text-base text-ink">{fmtBRL(v.valorVenda)}</td>
              <td className="text-right tabular-nums text-granite-600">{v.comissao ? fmtBRL(v.comissao) : '—'}</td>
              <td className="text-center text-xs capitalize text-granite-500">{v.formaPagamento}</td>
              <td className="text-center"><span className={STATUS_PILL[v.status]}>{STATUS_LABEL[v.status]}</span></td>
              <td className="pr-8 lg:pr-12 text-right">
                {v.veiculo && (
                  <Link to={`/admin/v/${v.veiculo.id}`} className="btn-icon" title="Ver veículo / contratos">
                    <ExternalLink size={13}/>
                  </Link>
                )}
              </td>
            </tr>
          ))}
          {vendas.length === 0 && (
            <tr><td colSpan={9} className="py-20 text-center text-granite-400">Nenhuma venda registrada ainda.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
