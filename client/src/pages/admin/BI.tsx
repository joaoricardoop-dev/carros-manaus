import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, type Dashboard, type DRE } from '@/lib/api';
import { fmtBRL, fmtBRLcompacto } from '@/lib/format';

export default function BI() {
  const [ano, setAno] = useState(new Date().getFullYear());

  const { data: dash } = useQuery({ queryKey: ['bi-dashboard'], queryFn: () => api.get<Dashboard>('/api/bi/dashboard') });
  const { data: dre } = useQuery({ queryKey: ['bi-dre', ano], queryFn: () => api.get<DRE>(`/api/bi/dre?ano=${ano}`) });

  if (!dash || !dre) return <div className="p-32 text-center text-granite-500">Carregando análises…</div>;

  // DRE - cálculos
  const receitaTotal = dre.receitas.map((r, i) => r + 0);
  const lucroBruto = dre.receitas.map((r, i) => r - dre.cmv[i]);
  const opCategorias = ['salario','aluguel','marketing','imposto','operacional'];
  const totalOp = dre.trimestres.map((_, i) => opCategorias.reduce((s, cat) => s + (dre.despesasPorCategoria[cat]?.[i] ?? 0), 0) + dre.comissoes[i]);
  const ebitda = lucroBruto.map((b, i) => b - totalOp[i]);
  const totalAno = (arr: number[]) => arr.reduce((s, x) => s + x, 0);

  return (
    <div className="pb-24">
      <header className="border-b border-granite-200 px-8 lg:px-12 pt-10 pb-6 reveal reveal-1">
        <div className="label-data mb-3">Inteligência de negócio</div>
        <h1 className="vx-h1">
          BI<span className="italic">.</span>
        </h1>
        <p className="text-lg text-granite-600 mt-5 max-w-2xl">
          Análise por marca, conversão por origem, indicadores operacionais e DRE gerencial.
        </p>
      </header>

      {/* Indicadores Operacionais */}
      <section className="px-8 lg:px-12 pt-12 reveal reveal-2">
        <div className="label-data mb-4 pb-2 border-b border-granite-200">Indicadores operacionais</div>
        <div className="grid lg:grid-cols-2 gap-x-12 gap-y-6">
          <Indicador label="Giro de estoque (dias médios)" valor={dash.diasEstoque.mediaDias.toString()}
            status={dash.diasEstoque.mediaDias <= 45 ? 'ok' : dash.diasEstoque.mediaDias <= 75 ? 'aten' : 'crit'} unidade="dias"/>
          <Indicador label="Ticket médio de venda" valor={fmtBRL(dash.vendas.ticketMedio)} status="neutro"/>
          <Indicador label="Faturamento (período)" valor={fmtBRL(dash.vendas.faturamento)} status="neutro"/>
          <Indicador label="Margem potencial em estoque" valor={fmtBRL(dash.estoque.margemPotencial)}
            status={Number(dash.estoque.margemPotencialPct) >= 15 ? 'ok' : Number(dash.estoque.margemPotencialPct) >= 8 ? 'aten' : 'crit'}/>
          <Indicador label="ROI potencial de estoque" valor={`${Number(dash.estoque.margemPotencialPct).toFixed(1)}%`}
            status={Number(dash.estoque.margemPotencialPct) >= 15 ? 'ok' : Number(dash.estoque.margemPotencialPct) >= 8 ? 'aten' : 'crit'}/>
          <Indicador label="Veículos > 90 dias em estoque" valor={dash.diasEstoque.acima90.toString()}
            status={dash.diasEstoque.acima90 === 0 ? 'ok' : dash.diasEstoque.acima90 <= 2 ? 'aten' : 'crit'}/>
          <Indicador label="Pipeline em valor (R$)" valor={fmtBRL(dash.pipeline.valorPipeline)} status="neutro"/>
          <Indicador label="Leads novos sem contato" valor={dash.leads.novos.toString()}
            status={dash.leads.novos === 0 ? 'ok' : dash.leads.novos <= 3 ? 'aten' : 'crit'}/>
        </div>
      </section>

      {/* Análise por Marca */}
      <section className="px-8 lg:px-12 pt-12 reveal reveal-3">
        <div className="flex items-end justify-between mb-4 pb-2 border-b border-granite-200">
          <div className="label-data">Análise por marca (últimos 12 meses)</div>
        </div>
        <table className="w-full">
          <thead>
            <tr className="text-left label-data border-b border-granite-200">
              <th className="py-3">Marca</th>
              <th className="text-right">Qtd vendida</th>
              <th className="text-right">Faturamento</th>
              <th className="text-right">Custo</th>
              <th className="text-right">Margem</th>
              <th className="text-right">Margem %</th>
            </tr>
          </thead>
          <tbody>
            {dash.porMarca.map((m) => {
              const margem = Number(m.faturamento) - Number(m.custo);
              const margemPct = Number(m.faturamento) > 0 ? (margem / Number(m.faturamento)) * 100 : 0;
              return (
                <tr key={m.marca} className="border-b border-granite-200 hover:bg-granite-50">
                  <td className="py-3 text-sm">{m.marca}</td>
                  <td className="text-right tabular-nums">{m.qtd}</td>
                  <td className="text-right tabular-nums">{fmtBRLcompacto(m.faturamento)}</td>
                  <td className="text-right tabular-nums text-granite-500">{fmtBRLcompacto(m.custo)}</td>
                  <td className={`text-right tabular-nums ${margem >= 0 ? 'text-olive' : 'text-racing'}`}>{fmtBRLcompacto(margem)}</td>
                  <td className={`text-right tabular-nums ${margemPct >= 15 ? 'text-olive' : margemPct >= 5 ? 'text-ink' : 'text-racing'}`}>{margemPct.toFixed(1)}%</td>
                </tr>
              );
            })}
            {dash.porMarca.length === 0 && <tr><td colSpan={6} className="py-12 text-center text-granite-400">Sem vendas registradas</td></tr>}
          </tbody>
        </table>
      </section>

      {/* Conversão por Origem */}
      <section className="px-8 lg:px-12 pt-12 reveal reveal-4">
        <div className="flex items-end justify-between mb-4 pb-2 border-b border-granite-200">
          <div className="label-data">Conversão por origem de lead</div>
        </div>
        <table className="w-full">
          <thead>
            <tr className="text-left label-data border-b border-granite-200">
              <th className="py-3">Origem</th>
              <th className="text-right">Leads</th>
              <th className="text-right">Convertidos</th>
              <th className="text-right">Taxa</th>
              <th className="text-right">Status</th>
            </tr>
          </thead>
          <tbody>
            {dash.porOrigem.map((o) => {
              const conv = o.total > 0 ? (o.ganhos / o.total) * 100 : 0;
              const status = o.total === 0 ? '—' : conv >= 20 ? 'Saudável' : conv >= 10 ? 'Atenção' : 'Crítico';
              const statusCor = status === 'Saudável' ? 'text-olive' : status === 'Atenção' ? 'text-ink' : status === 'Crítico' ? 'text-racing' : 'text-granite-500';
              return (
                <tr key={o.origem} className="border-b border-granite-200 hover:bg-granite-50">
                  <td className="py-3 text-sm capitalize">{o.origem}</td>
                  <td className="text-right tabular-nums">{o.total}</td>
                  <td className="text-right tabular-nums text-olive">{o.ganhos}</td>
                  <td className="text-right tabular-nums">{conv.toFixed(0)}%</td>
                  <td className={`text-right text-xs ${statusCor}`}>{status}</td>
                </tr>
              );
            })}
            {dash.porOrigem.length === 0 && <tr><td colSpan={5} className="py-12 text-center text-granite-400">Sem leads registrados</td></tr>}
          </tbody>
        </table>
      </section>

      {/* DRE Gerencial */}
      <section className="px-8 lg:px-12 pt-16 reveal reveal-5">
        <div className="flex items-end justify-between mb-4 pb-2 border-b border-granite-200">
          <div className="label-data">DRE gerencial · {ano}</div>
          <select value={ano} onChange={(e) => setAno(Number(e.target.value))} className="input-boxed w-32">
            {[ano-2, ano-1, ano, ano+1].map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>

        <table className="w-full">
          <thead>
            <tr className="text-left label-data border-b border-granite-200">
              <th className="py-3">Conta</th>
              {dre.trimestres.map((t) => <th key={t} className="text-right">{t}</th>)}
              <th className="text-right">Total ano</th>
            </tr>
          </thead>
          <tbody>
            <SecaoDRE titulo="RECEITA"/>
            <LinhaDRE label="Vendas de veículos" valores={dre.receitas}/>
            <LinhaDRE label="(=) Receita bruta" valores={receitaTotal} bold/>

            <SecaoDRE titulo="CMV"/>
            <LinhaDRE label="(−) Custo dos veículos vendidos" valores={dre.cmv.map((c) => -c)}/>
            <LinhaDRE label="(=) Lucro bruto" valores={lucroBruto} bold cor={(v) => v >= 0 ? 'olive' : 'racing'}/>

            <SecaoDRE titulo="DESPESAS OPERACIONAIS"/>
            <LinhaDRE label="Comissões" valores={dre.comissoes.map((c) => -c)}/>
            {opCategorias.map((cat) => (
              <LinhaDRE key={cat} label={cat.charAt(0).toUpperCase() + cat.slice(1)}
                valores={(dre.despesasPorCategoria[cat] ?? [0,0,0,0]).map((v) => -v)}/>
            ))}
            <LinhaDRE label="(=) EBITDA" valores={ebitda} bold cor={(v) => v >= 0 ? 'olive' : 'racing'}/>

            <SecaoDRE titulo="MARGEM"/>
            <LinhaDRE label="Margem bruta %" valores={lucroBruto.map((b, i) => dre.receitas[i] > 0 ? (b / dre.receitas[i]) * 100 : 0)} pct/>
            <LinhaDRE label="Margem EBITDA %" valores={ebitda.map((b, i) => dre.receitas[i] > 0 ? (b / dre.receitas[i]) * 100 : 0)} pct/>
          </tbody>
        </table>
      </section>
    </div>
  );
}

function SecaoDRE({ titulo }: { titulo: string }) {
  return (
    <tr className="bg-granite-100">
      <td colSpan={6} className="py-2 px-2 text-xs uppercase tracking-wider text-granite-600 font-bold">{titulo}</td>
    </tr>
  );
}

function LinhaDRE({ label, valores, bold, pct, cor }: {
  label: string; valores: number[]; bold?: boolean; pct?: boolean;
  cor?: (v: number) => 'olive' | 'racing' | 'amber' | 'ink';
}) {
  const total = valores.reduce((s, v) => s + v, 0);
  const fmtVal = (v: number) => pct ? `${v.toFixed(1)}%` : fmtBRLcompacto(v);
  return (
    <tr className={`border-b border-granite-200 ${bold ? 'bg-granite-50' : ''}`}>
      <td className={`py-2 text-sm ${bold ? 'text-ink font-bold' : 'text-granite-600'}`}>{label}</td>
      {valores.map((v, i) => {
        const c = cor ? cor(v) : 'ink';
        const corCls = c === 'olive' ? 'text-olive' : c === 'racing' ? 'text-racing' : c === 'amber' ? 'text-ink' : v < 0 ? 'text-granite-500' : 'text-ink';
        return <td key={i} className={`text-right tabular-nums text-sm ${corCls} ${bold ? 'font-bold' : ''}`}>{fmtVal(v)}</td>;
      })}
      <td className={`text-right tabular-nums text-sm font-bold ${total >= 0 ? 'text-ink' : 'text-racing'}`}>{fmtVal(total)}</td>
    </tr>
  );
}

function Indicador({ label, valor, status, unidade }: {
  label: string; valor: string; status: 'ok' | 'aten' | 'crit' | 'neutro'; unidade?: string;
}) {
  const cor = status === 'ok' ? 'text-olive' : status === 'aten' ? 'text-ink' : status === 'crit' ? 'text-racing' : 'text-ink';
  const corBorda = status === 'ok' ? 'border-olive/50' : status === 'aten' ? 'border-amber/50' : status === 'crit' ? 'border-racing/50' : 'border-granite-300';
  const statusLabel = status === 'ok' ? 'Saudável' : status === 'aten' ? 'Atenção' : status === 'crit' ? 'Crítico' : '';

  return (
    <div className={`border-l-2 ${corBorda} pl-5 py-3`}>
      <div className="flex items-center justify-between">
        <div className="label-data">{label}</div>
        {statusLabel && <span className={`text-[10px] uppercase tracking-wider font-mono ${cor}`}>{statusLabel}</span>}
      </div>
      <div className={`num-display text-xl leading-tight mt-2 ${cor}`}>{valor}{unidade && <span className="text-sm text-granite-500 ml-2">{unidade}</span>}</div>
    </div>
  );
}
