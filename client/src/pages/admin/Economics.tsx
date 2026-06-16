import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, TrendingUp, TrendingDown, Clock, Boxes } from 'lucide-react';
import { api, type EconomicsPayload } from '@/lib/api';
import { fmtBRL, fmtBRLcompacto, fmtPct, fmtPlaca } from '@/lib/format';
import StatusPill from '@/components/StatusPill';

export default function Economics() {
  const { data, isLoading } = useQuery({
    queryKey: ['economics'],
    queryFn: () => api.get<EconomicsPayload>('/api/economics'),
  });

  if (isLoading || !data) return <div className="p-32 text-center text-granite-500">Carregando…</div>;

  const { consolidado, veiculos } = data;

  return (
    <div className="pb-24">
      <header className="border-b border-granite-200 px-8 lg:px-12 pt-10 pb-8 reveal reveal-1">
        <div className="vx-eyebrow mb-3">Análise consolidada</div>
        <h1 className="vx-h1" style={{ fontSize: 56 }}>
          Economics<span className="italic font-display">.</span>
        </h1>
        <p className="text-base text-granite-600 mt-4 max-w-2xl">
          Cada veículo gera o próprio P&L. Aqui você vê o estoque inteiro lado a lado: capital parado,
          tempo médio, margem e os carros que estão custando muito tempo.
        </p>
      </header>

      {/* KPIs consolidados */}
      <section className="px-8 lg:px-12 pt-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KPI icon={Boxes} label="Capital parado" valor={fmtBRLcompacto(consolidado.capitalParado)} sub={`${consolidado.qtdEstoque} disponíveis`}/>
          <KPI icon={Clock} label="Tempo médio em estoque" valor={`${consolidado.tempoMedioEstoque}`} unit="dias" sub="entre veículos disponíveis"/>
          <KPI icon={TrendingUp} label="Margem média projetada" valor={`${consolidado.margemMediaPct}%`} sub="venda esperada vs. compra"/>
          <KPI icon={TrendingUp} label="Lucro realizado" valor={fmtBRLcompacto(consolidado.lucroRealizado)} sub={`${consolidado.qtdVendido} vendas concluídas`}/>
        </div>
      </section>

      {/* Tabela de veículos por dias em estoque */}
      <section className="px-8 lg:px-12 pt-10">
        <div className="flex items-end justify-between mb-4 pb-2 border-b border-granite-200">
          <div>
            <h2 className="vx-h3">Por veículo</h2>
            <div className="vx-eyebrow mt-2">Ordenado pelos mais antigos no estoque</div>
          </div>
        </div>

        <ul>
          {veiculos.map((row, i) => (
            <li key={row.veiculo.id}>
              <Link
                to={`/admin/v/${row.veiculo.id}`}
                className="group grid grid-cols-12 gap-6 items-center py-5 border-b border-granite-200 hover:bg-granite-50 transition"
                style={{ animationDelay: `${i * 0.03}s` }}
              >
                <div className="col-span-1 font-mono text-xs text-granite-400 tabular-nums">{String(i + 1).padStart(2, '0')}</div>
                <div className="col-span-3">
                  <div className="flex items-center gap-2 mb-1">
                    <StatusPill status={row.veiculo.status}/>
                  </div>
                  <h4 className="display text-2xl leading-none tracking-tightest">
                    {row.veiculo.marca} <span className="italic text-granite-600">{row.veiculo.modelo}</span>
                  </h4>
                  <div className="font-mono text-[11px] text-granite-400 mt-1.5 tracking-wider">
                    {row.veiculo.placa ? fmtPlaca(row.veiculo.placa) : '—'} · {row.veiculo.anoModelo}
                  </div>
                </div>
                <Cell label="Compra" valor={fmtBRLcompacto(row.compra)}/>
                <Cell label="Venda" valor={fmtBRLcompacto(row.venda)}/>
                <Cell label="Custo total" valor={fmtBRLcompacto(row.custoTotal)} mono/>
                <Cell label="Margem líq." valor={fmtBRLcompacto(row.margemLiquida)} cor={row.margemLiquida >= 0 ? 'olive' : 'racing'}/>
                <Cell label="Margem %" valor={fmtPct(row.margemPct, 0)} cor={row.margemPct >= 12 ? 'olive' : row.margemPct >= 5 ? 'amber' : 'racing'}/>
                <div className="col-span-1 text-right">
                  <div className="num-display text-3xl leading-none">{row.diasEmEstoque}<span className="text-base text-granite-500">d</span></div>
                  <div className="label-data mt-1 text-granite-400">estoque</div>
                </div>
                <ArrowRight size={16} className="text-granite-400 group-hover:text-ink group-hover:translate-x-1 transition-all col-span-1 ml-auto"/>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function KPI({ icon: Icon, label, valor, unit, sub }: { icon: React.ElementType; label: string; valor: string; unit?: string; sub?: string }) {
  return (
    <div className="bg-bone border border-granite-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="vx-eyebrow text-granite-600">{label}</div>
        <Icon size={14} className="text-granite-500"/>
      </div>
      <div className="num-display text-3xl leading-none text-ink">
        {valor}{unit && <span className="text-base text-granite-500 ml-1.5">{unit}</span>}
      </div>
      {sub && <div className="text-xs text-granite-500 mt-2 normal-case">{sub}</div>}
    </div>
  );
}

function Cell({ label, valor, cor, mono }: { label: string; valor: string; cor?: 'olive' | 'racing' | 'amber'; mono?: boolean }) {
  const cls = cor === 'olive' ? 'text-olive' : cor === 'racing' ? 'text-racing' : cor === 'amber' ? 'text-ink' : 'text-ink';
  return (
    <div className="col-span-1">
      <div className="label-data mb-1">{label}</div>
      <div className={`${mono ? 'font-mono text-sm' : 'num-display text-lg'} ${cls}`}>{valor}</div>
    </div>
  );
}
