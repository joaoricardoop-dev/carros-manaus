import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Boxes, TrendingUp, ShoppingCart, Users, AlertTriangle, Clock, DollarSign, ArrowRight, Target } from 'lucide-react';
import { api, type Dashboard as DashboardData } from '@/lib/api';
import { fmtBRL, fmtBRLcompacto, fmtPct } from '@/lib/format';

export default function Dashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['bi-dashboard'],
    queryFn: () => api.get<DashboardData>('/api/bi/dashboard'),
  });

  if (isLoading || !data) return <div className="p-32 text-center text-granite-500">Carregando dashboard…</div>;

  const { estoque, vendas, pipeline, financeiro, porMarca, porOrigem, diasEstoque } = data;

  return (
    <div className="pb-24">
      <header className="border-b border-granite-200 px-8 lg:px-12 pt-8 pb-6 reveal reveal-1">
        <div className="vx-eyebrow mb-2">Visão executiva · {new Date().toLocaleDateString('pt-BR')}</div>
        <h1 className="vx-h1">
          Dashboard<span className="italic font-display">.</span>
        </h1>
        <p className="text-sm text-granite-600 mt-3 max-w-2xl">
          Estoque, pipeline, vendas e financeiro em uma única tela. Cada KPI leva para o módulo correspondente.
        </p>
      </header>

      {/* ESTOQUE */}
      <Section titulo="Estoque" link="/admin">
        <KpiGrid>
          <Kpi icon={Boxes} cor="amber" label="Disponíveis" valor={estoque.qtdDisponiveis} fmt="num"/>
          <Kpi cor="ink" label="Reservados" valor={estoque.qtdReservados} fmt="num"/>
          <Kpi cor="ink" label="Capital parado" valor={estoque.valorEstoqueCompra} fmt="brl"/>
          <Kpi cor="olive" label="Margem potencial" valor={estoque.margemPotencial} fmt="brl" sub={`${Number(estoque.margemPotencialPct).toFixed(1)}%`}/>
        </KpiGrid>
      </Section>

      {/* VENDAS */}
      <Section titulo="Vendas (período)" link="/admin/economics">
        <KpiGrid>
          <Kpi icon={ShoppingCart} cor="amber" label="Vendas realizadas" valor={vendas.qtd} fmt="num"/>
          <Kpi cor="ink" label="Faturamento" valor={vendas.faturamento} fmt="brl"/>
          <Kpi cor="ink" label="Ticket médio" valor={vendas.ticketMedio} fmt="brl"/>
          <Kpi cor="olive" label="Comissões geradas" valor={vendas.totalComissoes} fmt="brl"/>
        </KpiGrid>
      </Section>

      {/* PIPELINE */}
      <Section titulo="Pipeline comercial" link="/admin/negociacoes">
        <KpiGrid>
          <Kpi icon={Users} cor="ink" label="Leads" valor={pipeline.leads} fmt="num"/>
          <Kpi cor="amber" label="Em negociação" valor={pipeline.emNegociacao} fmt="num"/>
          <Kpi cor="amber" label="Aprovadas" valor={pipeline.aprovadas} fmt="num"/>
          <Kpi icon={Target} cor="olive" label="Valor em pipeline" valor={pipeline.valorPipeline} fmt="brl"/>
        </KpiGrid>
      </Section>

      {/* FINANCEIRO */}
      <Section titulo="Financeiro" link="/admin/contas-pagar">
        <KpiGrid>
          <Kpi icon={DollarSign} cor="olive" label="A receber (aberto)" valor={financeiro.aReceber.total} fmt="brl" sub={`${financeiro.aReceber.qtd} contas`}/>
          <Kpi icon={DollarSign} cor="racing" label="A pagar (aberto)" valor={financeiro.aPagar.total} fmt="brl" sub={`${financeiro.aPagar.qtd} contas`}/>
          <Kpi icon={AlertTriangle} cor="racing" label="Receber vencidas" valor={financeiro.aReceber.atrasadas} fmt="num"/>
          <Kpi icon={AlertTriangle} cor="racing" label="Pagar vencidas" valor={financeiro.aPagar.atrasadas} fmt="num"/>
        </KpiGrid>
      </Section>

      {/* ALERTAS */}
      <Section titulo="Alertas operacionais" link="/admin">
        <KpiGrid>
          <Kpi icon={Clock} cor="amber" label="Veículos > 60 dias" valor={diasEstoque.acima60} fmt="num"/>
          <Kpi icon={AlertTriangle} cor="racing" label="Veículos > 90 dias" valor={diasEstoque.acima90} fmt="num"/>
          <Kpi icon={Clock} cor="ink" label="Tempo médio estoque" valor={diasEstoque.mediaDias} fmt="dias"/>
          <Kpi icon={Clock} cor="ink" label="Mais antigo" valor={diasEstoque.maxDias} fmt="dias"/>
        </KpiGrid>
      </Section>

      {/* ANÁLISES */}
      <div className="px-8 lg:px-12 pt-16 grid lg:grid-cols-2 gap-12">
        {/* Por marca */}
        <div className="reveal reveal-3">
          <div className="flex items-end justify-between mb-6 pb-3 border-b border-granite-200">
            <h2 className="display text-3xl tracking-ultratight">Por marca</h2>
            <Link to="/admin/bi" className="btn-link">Ver mais <ArrowRight size={13}/></Link>
          </div>
          <table className="w-full">
            <thead>
              <tr className="text-left label-data border-b border-granite-200">
                <th className="py-3">Marca</th>
                <th className="text-right">Qtd</th>
                <th className="text-right">Faturado</th>
                <th className="text-right">Margem</th>
              </tr>
            </thead>
            <tbody>
              {porMarca.length === 0 && (
                <tr><td colSpan={4} className="py-8 text-center text-granite-400">Sem vendas no período</td></tr>
              )}
              {porMarca.map((m) => {
                const margem = Number(m.faturamento) - Number(m.custo);
                return (
                  <tr key={m.marca} className="border-b border-granite-200 hover:bg-granite-50">
                    <td className="py-3 text-ink">{m.marca}</td>
                    <td className="text-right tabular-nums text-granite-600">{m.qtd}</td>
                    <td className="text-right tabular-nums">{fmtBRLcompacto(m.faturamento)}</td>
                    <td className={`text-right tabular-nums ${margem >= 0 ? 'text-olive' : 'text-racing'}`}>{fmtBRLcompacto(margem)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Por origem */}
        <div className="reveal reveal-4">
          <div className="flex items-end justify-between mb-6 pb-3 border-b border-granite-200">
            <h2 className="display text-3xl tracking-ultratight">Origem dos leads</h2>
            <Link to="/admin/bi" className="btn-link">Ver mais <ArrowRight size={13}/></Link>
          </div>
          <table className="w-full">
            <thead>
              <tr className="text-left label-data border-b border-granite-200">
                <th className="py-3">Origem</th>
                <th className="text-right">Total</th>
                <th className="text-right">Ganhos</th>
                <th className="text-right">Conv.</th>
              </tr>
            </thead>
            <tbody>
              {porOrigem.length === 0 && (
                <tr><td colSpan={4} className="py-8 text-center text-granite-400">Sem dados ainda</td></tr>
              )}
              {porOrigem.map((o) => {
                const conv = o.total > 0 ? (o.ganhos / o.total) * 100 : 0;
                return (
                  <tr key={o.origem} className="border-b border-granite-200 hover:bg-granite-50">
                    <td className="py-3 text-ink capitalize">{o.origem}</td>
                    <td className="text-right tabular-nums text-granite-600">{o.total}</td>
                    <td className="text-right tabular-nums text-olive">{o.ganhos}</td>
                    <td className={`text-right tabular-nums ${conv >= 20 ? 'text-olive' : conv >= 10 ? 'text-ink' : 'text-granite-500'}`}>{conv.toFixed(0)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Section({ titulo, link, children }: { titulo: string; link?: string; children: React.ReactNode }) {
  return (
    <section className="px-8 lg:px-12 pt-8 reveal reveal-2">
      <div className="flex items-end justify-between mb-3 pb-2 border-b border-granite-200">
        <h2 className="vx-h3">{titulo}</h2>
        {link && <Link to={link} className="btn-link">Ver módulo <ArrowRight size={13}/></Link>}
      </div>
      {children}
    </section>
  );
}

function KpiGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{children}</div>;
}

function Kpi({ icon: Icon, label, valor, sub, cor, fmt }: {
  icon?: React.ElementType;
  label: string;
  valor: number | string;
  sub?: string;
  cor: 'amber' | 'olive' | 'racing' | 'ink';
  fmt: 'num' | 'brl' | 'dias';
}) {
  const corTexto = cor === 'amber' ? 'text-ink' : cor === 'olive' ? 'text-olive' : cor === 'racing' ? 'text-racing' : 'text-ink';
  const corBorda = cor === 'amber' ? 'border-amber/50' : cor === 'olive' ? 'border-olive/50' : cor === 'racing' ? 'border-racing/50' : 'border-granite-300';
  const val = fmt === 'brl' ? fmtBRLcompacto(valor) : fmt === 'dias' ? `${valor}d` : String(valor);
  return (
    <div className={`border-l-2 ${corBorda} bg-granite-50 p-4`}>
      <div className="flex items-center justify-between mb-2">
        <div className="vx-eyebrow">{label}</div>
        {Icon && <Icon size={13} className="text-granite-400"/>}
      </div>
      <div className={`num-display text-xl leading-tight ${corTexto}`}>{val}</div>
      {sub && <div className="text-xs text-granite-500 mt-1.5">{sub}</div>}
    </div>
  );
}
