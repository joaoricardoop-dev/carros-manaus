import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, ArrowRight, FileDown, Eye, Plus, Phone, Mail, MessageCircle,
  Check, CheckCircle2, Trash2, Pencil, Image as ImgIcon, FileText, Wallet, Receipt,
  Users, ScrollText, ExternalLink, X, ChevronLeft, ChevronRight, Loader2, FolderOpen, FileUp,
  Building2, Warehouse, UserCheck, MapPin,
} from 'lucide-react';
import { api, type VeiculoFull, type Cliente } from '@/lib/api';
import { fmtBRL, fmtBRLcompacto, fmtData, fmtDataLonga, fmtKm, fmtPct, fmtPlaca } from '@/lib/format';
import StatusPill from '@/components/StatusPill';
import DocumentosUpload from '@/components/DocumentosUpload';
import MoneyInput from '@/components/MoneyInput';

const SECOES = [
  { id: 'overview', label: 'Visão' },
  { id: 'timeline', label: 'Linha do tempo' },
  { id: 'fotos', label: 'Galeria' },
  { id: 'vistoria', label: 'Laudo cautelar' },
  { id: 'economics', label: 'Economics' },
  { id: 'compra', label: 'Compra' },
  { id: 'venda', label: 'Venda' },
  { id: 'despesas', label: 'Despesas' },
  { id: 'interessados', label: 'Interessados' },
  { id: 'docs', label: 'Documentos' },
  { id: 'contratos', label: 'Contratos' },
];

const CONTRATOS = [
  { id: 'compra-venda', nome: 'Contrato de compra e venda' },
  { id: 'recibo-venda', nome: 'Recibo de pagamento' },
  { id: 'recibo-reserva', nome: 'Recibo de sinal / reserva' },
  { id: 'termo-garantia', nome: 'Termo de garantia (90 dias)' },
  { id: 'termo-entrega', nome: 'Termo de entrega e vistoria' },
];

export default function VeiculoFullPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [secao, setSecao] = useState('overview');
  const [despesaEdit, setDespesaEdit] = useState<any>(null);
  const [compraOpen, setCompraOpen] = useState(false);
  const [vendaOpen, setVendaOpen] = useState(false);
  const [interessadoOpen, setInteressadoOpen] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const fotoInputRef = useRef<HTMLInputElement>(null);

  const uploadFotos = useMutation({
    mutationFn: (files: FileList) => {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('fotos', f));
      return api.upload(`/api/veiculos/${id}/fotos`, fd);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['veiculo-full', id] }),
  });

  const delFoto = useMutation({
    mutationFn: (fotoId: number) => api.del(`/api/veiculos/${id}/fotos/${fotoId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['veiculo-full', id] }),
  });

  const { data: v, isLoading } = useQuery({
    queryKey: ['veiculo-full', id],
    queryFn: () => api.get<VeiculoFull>(`/api/veiculos/${id}/full`),
    enabled: !!id,
  });

  const del = useMutation({
    mutationFn: () => api.del(`/api/veiculos/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['veiculos'] });
      navigate('/admin');
    },
  });

  const delDespesa = useMutation({
    mutationFn: (despesaId: number) => api.del(`/api/despesas/${despesaId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['veiculo-full', id] });
      qc.invalidateQueries({ queryKey: ['contas', 'pagar'] });
    },
  });

  // Detecta ?venda=1, ?compra=1 ou ?interessado=1 e abre o modal correspondente
  useEffect(() => {
    if (!v) return;
    if (searchParams.get('venda') === '1') {
      setVendaOpen(true);
      searchParams.delete('venda');
      setSearchParams(searchParams, { replace: true });
    } else if (searchParams.get('compra') === '1') {
      setCompraOpen(true);
      searchParams.delete('compra');
      setSearchParams(searchParams, { replace: true });
    } else if (searchParams.get('interessado') === '1') {
      setInteressadoOpen(true);
      searchParams.delete('interessado');
      setSearchParams(searchParams, { replace: true });
    }
  }, [v, searchParams, setSearchParams]);

  // Scroll spy para destacar item ativo no TOC
  useEffect(() => {
    if (!v) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setSecao(e.target.id);
        }
      },
      { rootMargin: '-30% 0px -65% 0px' },
    );
    SECOES.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [v]);

  if (isLoading || !v) {
    return <div className="p-32 text-center text-granite-500">Carregando…</div>;
  }

  const e = v.economics;
  const capa = v.fotos?.[0]?.url;

  return (
    <div className="pb-24">
      {/* Toolbar */}
      <div className="sticky top-0 z-30 bg-bone/90 vx-glass backdrop-blur border-b border-granite-200">
        <div className="px-8 lg:px-12 py-4 flex items-center justify-between">
          <Link to="/admin" className="btn-link">
            <ArrowLeft size={14}/> Estoque
          </Link>
          <div className="flex items-center gap-2">
            <StatusPill status={v.status} big/>
            <button onClick={() => navigate(`/admin/v/${v.id}/editar`)} className="btn-ghost h-9">
              <Pencil size={14}/> Editar
            </button>
            <button
              onClick={() => confirm(`Excluir ${v.marca} ${v.modelo}? Tudo (fotos, despesas, vendas) será removido.`) && del.mutate()}
              className="btn-icon hover:border-racing hover:text-racing"
              title="Excluir"
            >
              <Trash2 size={14}/>
            </button>
          </div>
        </div>
      </div>

      {/* HERO */}
      <section className="px-8 lg:px-12 pt-10 pb-16 reveal reveal-1">
        <div className="grid grid-cols-12 gap-8 items-end">
          <div className="col-span-12 lg:col-span-7">
            <div className="aspect-[16/10] bg-snow overflow-hidden relative reveal-from-left">
              {capa ? <img src={capa} alt="" className="w-full h-full object-cover"/> : (
                <div className="w-full h-full grid place-items-center text-granite-400 text-sm uppercase tracking-wider">sem foto</div>
              )}
              {v.destaque && <div className="absolute top-4 left-4 px-2.5 h-7 bg-ink text-ink text-[10px] font-mono uppercase tracking-[0.22em] inline-flex items-center">Destaque</div>}
              {v.placa && <div className="absolute bottom-4 left-4 px-3 h-9 bg-bone/85 backdrop-blur text-ink text-base font-mono tracking-[0.3em] inline-flex items-center">{fmtPlaca(v.placa)}</div>}
            </div>
          </div>
          <div className="col-span-12 lg:col-span-5 reveal reveal-2">
            <div className="vx-eyebrow mb-2">{v.marca}</div>
            <h1 className="vx-h1 mb-1">
              {v.modelo}
            </h1>
            {v.versao && <p className="font-display italic text-lg text-granite-600 mb-6">{v.versao}</p>}

            <div className="grid grid-cols-2 gap-y-4 gap-x-6 mt-6 mb-6">
              <Field label="Preço de venda" valor={fmtBRL(v.precoVenda)} highlight/>
              <Field label="Preço de compra" valor={fmtBRL(v.precoCompra)}/>
              <Field label="Margem líquida" valor={fmtBRL(e.margemLiquida)} cor={e.margemLiquida >= 0 ? 'olive' : 'racing'}/>
              <Field label="Tempo em estoque" valor={`${e.diasEmEstoque} dias`}/>
            </div>

            <div className="flex gap-2 pt-6 border-t border-granite-200">
              <a href={`/veiculo/${v.id}`} target="_blank" rel="noreferrer" className="btn-ghost h-10">
                <ExternalLink size={14}/> Ver no site
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SPECS GIGANTES */}
      <section className="border-y border-granite-200">
        <div className="px-8 lg:px-12 py-10">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-y-8">
            <Spec label="Ano fab/mod" valor={`${v.anoFabricacao}/${v.anoModelo}`}/>
            <Spec label="Quilometragem" valor={fmtKm(v.km)}/>
            <Spec label="Combustível" valor={v.combustivel}/>
            <Spec label="Câmbio" valor={v.cambio}/>
            <Spec label="Cor" valor={v.cor}/>
            <Spec label="Portas" valor={String(v.portas)}/>
          </div>
          {v.chassi && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-y-4 mt-8 pt-8 border-t border-granite-200 text-sm">
              <SpecMono label="Chassi" valor={v.chassi}/>
              {v.renavam && <SpecMono label="Renavam" valor={v.renavam}/>}
              <SpecMono label="Entrada no estoque" valor={fmtDataLonga(v.dataEntrada)}/>
            </div>
          )}
        </div>
      </section>

      {/* Layout duas colunas: TOC + Conteúdo */}
      <div className="grid grid-cols-12 gap-8 px-8 lg:px-12 pt-12">
        {/* TOC sticky */}
        <aside className="hidden lg:block col-span-2">
          <nav className="sticky top-24 space-y-1">
            <div className="label-data mb-3">Seções</div>
            {SECOES.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={`block py-1.5 text-sm transition ${
                  secao === s.id ? 'text-ink font-medium' : 'text-granite-500 hover:text-ink'
                }`}
              >
                {s.label}
              </a>
            ))}
          </nav>
        </aside>

        <div className="col-span-12 lg:col-span-10 space-y-24">
          {/* OVERVIEW */}
          <Section id="overview" titulo="Visão geral" sub="Resumo do veículo — fornecedor, financeiro e anúncio">
            {/* Quadro: fornecedor + financeiro + tempo */}
            <div className="grid lg:grid-cols-3 gap-px bg-granite-200 border border-granite-200 mb-6">
              <div className="bg-bone p-5">
                <div className="flex items-center gap-1.5 vx-eyebrow mb-2"><Building2 size={12}/> Comprado de</div>
                {v.fornecedor ? (
                  <>
                    <Link to="/admin/fornecedores" className="font-semibold text-ink text-[17px] hover:underline leading-tight block">
                      {v.fornecedor.nome}
                    </Link>
                    <div className="text-xs text-granite-500 mt-2 space-y-0.5">
                      {v.fornecedor.documento && <div>{v.fornecedor.tipo === 'pj' ? 'CNPJ' : 'CPF'} {v.fornecedor.documento}</div>}
                      {(v.fornecedor.cidade || v.fornecedor.uf) && (
                        <div className="flex items-center gap-1"><MapPin size={10}/> {[v.fornecedor.cidade, v.fornecedor.uf].filter(Boolean).join('/')}</div>
                      )}
                      {v.fornecedor.telefone && <div>{v.fornecedor.telefone}</div>}
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-granite-400 italic">
                    Fornecedor não informado.{' '}
                    <button onClick={() => setCompraOpen(true)} className="text-ink underline not-italic">Registrar na compra</button>
                  </div>
                )}
              </div>
              <div className="bg-bone p-5">
                <div className="vx-eyebrow mb-2">Posição financeira</div>
                <div className="num-display text-xl text-ink leading-tight">{fmtBRL(e.custoTotal)}</div>
                <div className="text-xs text-granite-500 mt-1">
                  custo total · {fmtBRLcompacto(e.compra)} compra + {fmtBRLcompacto(e.despesasTotal)} despesas
                </div>
                <div className={`text-xs mt-2 ${e.margemLiquida >= 0 ? 'text-success-deep' : 'text-danger-deep'}`}>
                  margem líquida potencial: <strong>{fmtBRL(e.margemLiquida)}</strong> ({fmtPct(e.margemPct)})
                </div>
              </div>
              <div className="bg-bone p-5">
                <div className="vx-eyebrow mb-2">Tempo & engajamento</div>
                <div className="flex items-baseline gap-2">
                  <div className="num-display text-xl text-ink leading-tight">{e.diasEmEstoque}</div>
                  <div className="text-xs text-granite-500">dias no estoque</div>
                </div>
                <div className="text-xs text-granite-500 mt-1">desde {fmtDataLonga(v.dataEntrada)}</div>
                <div className="text-xs text-granite-600 mt-2">
                  <strong>{v.interessados?.length ?? 0}</strong> interessado(s) · <strong>{v.despesas?.length ?? 0}</strong> despesa(s) · <strong>{v.fotos?.length ?? 0}</strong> foto(s)
                </div>
              </div>
            </div>

            {/* Descrição */}
            <div className="mb-8">
              <div className="vx-eyebrow mb-3">Descrição do anúncio</div>
              {v.descricao ? (
                <p className="text-base text-granite-700 leading-relaxed max-w-3xl">{v.descricao}</p>
              ) : (
                <p className="text-sm text-granite-400 italic">Sem descrição cadastrada. Edite o veículo para adicionar o texto que aparecerá no site público.</p>
              )}
            </div>

            {/* Opcionais */}
            {v.opcionais && v.opcionais.length > 0 ? (
              <div>
                <div className="vx-eyebrow mb-3">Opcionais e equipamentos · {v.opcionais.length}</div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-1">
                  {v.opcionais.map((o, i) => (
                    <div key={i} className="flex items-baseline gap-3 text-sm border-b border-granite-200 py-1.5">
                      <span className="font-mono text-[10px] text-granite-400">{String(i + 1).padStart(2, '0')}</span>
                      <span className="text-granite-700">{o}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <div className="vx-eyebrow mb-3">Opcionais</div>
                <p className="text-sm text-granite-400 italic">Nenhum opcional cadastrado.</p>
              </div>
            )}
          </Section>

          {/* TIMELINE */}
          <Section id="timeline" titulo="Linha do tempo" sub="Ciclo de vida do veículo na loja — da aquisição à venda">
            <TimelineCarro v={v}/>
          </Section>

          {/* FOTOS */}
          <Section id="fotos" titulo="Galeria" actions={
            <>
              <input
                ref={fotoInputRef}
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.length && uploadFotos.mutate(e.target.files)}
              />
              <button onClick={() => fotoInputRef.current?.click()} disabled={uploadFotos.isPending} className="btn-ink h-9">
                <Plus size={14}/> {uploadFotos.isPending ? 'Enviando…' : 'Adicionar fotos'}
              </button>
            </>
          }>
            {v.fotos && v.fotos.length > 0 ? (
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-1">
                {v.fotos.map((f, idx) => (
                  <div key={f.id} className="relative aspect-[4/3] bg-snow overflow-hidden group">
                    <button onClick={() => setLightboxIdx(idx)} className="block w-full h-full cursor-zoom-in" title="Ampliar">
                      <img src={f.url} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"/>
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); confirm('Excluir esta foto?') && delFoto.mutate(f.id); }}
                      className="absolute top-2 right-2 size-8 rounded-pill bg-bone/90 backdrop-blur grid place-items-center opacity-0 group-hover:opacity-100 transition hover:bg-danger hover:text-bone"
                      title="Excluir foto"
                    >
                      <Trash2 size={14}/>
                    </button>
                    {idx === 0 && (
                      <div className="absolute bottom-2 left-2 px-2 h-5 bg-ink text-bone text-[9px] font-mono uppercase tracking-wider inline-flex items-center">
                        capa
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <Empty icon={ImgIcon} text="Nenhuma foto cadastrada"/>
            )}
          </Section>

          {/* LAUDO CAUTELAR */}
          <Section
            id="vistoria"
            titulo="Laudo cautelar"
            sub="Anexe o laudo cautelar — fica registrado também na seção Documentos abaixo"
          >
            <DocumentosUpload
              ownerId={v.id}
              kind="veiculos"
              titulo="Laudo cautelar"
              tipos={['laudo_cautelar']}
              filtroTipos={['laudo_cautelar']}
              vazioTexto="Nenhum laudo cautelar anexado. Suba aqui ou pela seção Documentos — fica registrado nos dois lugares."
            />
          </Section>

          {/* ECONOMICS */}
          <Section id="economics" titulo="Economics">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-granite-200 border border-granite-200">
              <Big label="Custo total" valor={fmtBRL(e.custoTotal)} sub={`compra ${fmtBRLcompacto(e.compra)} + ${fmtBRLcompacto(e.despesasTotal)} despesas`}/>
              <Big label="Margem bruta" valor={fmtBRL(e.margemBruta)} sub={`venda − compra`} cor={e.margemBruta >= 0 ? 'olive' : 'racing'}/>
              <Big label="Margem líquida" valor={fmtBRL(e.margemLiquida)} sub={`venda − custo total`} cor={e.margemLiquida >= 0 ? 'olive' : 'racing'} highlight/>
              <Big label="ROI sobre compra" valor={fmtPct(e.margemPct)} sub="margem líq. / compra" cor={e.margemPct >= 12 ? 'olive' : e.margemPct >= 5 ? 'amber' : 'racing'}/>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-granite-200 border border-granite-200 border-t-0">
              <Big label="Em estoque há" valor={`${e.diasEmEstoque} dias`} sub={fmtData(v.dataEntrada)}/>
              <Big label="Despesas" valor={String(e.despesasQtd)} sub={fmtBRL(e.despesasTotal)}/>
              <Big label="FIPE" valor={e.fipe ? fmtBRLcompacto(e.fipe) : '—'} sub={e.fipeDelta !== null ? `venda ${e.fipeDelta >= 0 ? 'acima' : 'abaixo'} ${fmtBRLcompacto(Math.abs(e.fipeDelta))}` : ''}/>
              <Big label="Realizado" valor={e.valorVendido ? fmtBRL(e.valorVendido) : '—'} sub={e.margemReal !== null ? `margem real ${fmtBRL(e.margemReal)}` : 'aguardando venda'}/>
            </div>
          </Section>

          {/* COMPRA */}
          <Section id="compra" titulo="Pagamento de compra" actions={
            <button onClick={() => setCompraOpen(true)} className="btn-ink h-9">
              {v.pagamentoCompra ? <><Pencil size={14}/> Editar</> : <><Plus size={14}/> Registrar compra</>}
            </button>
          }>
            {v.pagamentoCompra ? (
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-y-6 gap-x-8">
                <Field label="Valor pago" valor={fmtBRL(v.pagamentoCompra.valor)} highlight/>
                <Field label="Forma" valor={v.pagamentoCompra.formaPagamento}/>
                <Field label="Data" valor={fmtData(v.pagamentoCompra.dataCompra)}/>
                <Field label="Fornecedor" valor={v.fornecedor?.nome ?? '—'}/>
                {Number(v.pagamentoCompra.entrada) > 0 && Number(v.pagamentoCompra.entrada) < Number(v.pagamentoCompra.valor) && (
                  <>
                    <Field label="Entrada" valor={fmtBRL(v.pagamentoCompra.entrada)}/>
                    <Field label="Parcelas" valor={`${v.pagamentoCompra.parcelas}x ${fmtBRL(v.pagamentoCompra.valorParcela ?? 0)}`}/>
                    {v.pagamentoCompra.banco && <Field label="Banco" valor={v.pagamentoCompra.banco}/>}
                  </>
                )}
                {v.pagamentoCompra.observacoes && (
                  <div className="col-span-full pt-4 border-t border-granite-200">
                    <div className="label-data mb-2">Observações</div>
                    <p className="text-sm text-granite-600">{v.pagamentoCompra.observacoes}</p>
                  </div>
                )}
              </div>
            ) : (
              <Empty icon={Wallet} text="Nenhum pagamento de compra registrado" cta="Registrar"/>
            )}
          </Section>

          {/* VENDA */}
          <Section
            id="venda"
            titulo="Pagamento de venda"
            actions={
              <button onClick={() => setVendaOpen(true)} className="btn-ink h-9">
                {v.venda ? <><Pencil size={14}/> Editar</> : <><Plus size={14}/> Registrar venda</>}
              </button>
            }
          >
            {v.venda ? (
              <>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-y-6 gap-x-8">
                  <Field label="Valor da venda" valor={fmtBRL(v.venda.valorVenda)} highlight/>
                  <Field label="Forma" valor={v.venda.formaPagamento}/>
                  <Field label="Data" valor={fmtData(v.venda.dataVenda)}/>
                  <Field label="Status" valor={v.venda.status}/>
                  <Field label="Cliente" valor={v.cliente?.nome ?? '—'}/>
                  <Field label="Vendedor" valor={v.vendedor?.name ?? '—'}/>
                  {Number(v.venda.entrada) > 0 && <Field label="Entrada" valor={fmtBRL(v.venda.entrada)}/>}
                  {(v.venda.parcelas ?? 0) > 0 && (
                    <Field label="Parcelas" valor={`${v.venda.parcelas}x ${fmtBRL(v.venda.valorParcela ?? 0)}`}/>
                  )}
                  {v.venda.banco && <Field label="Banco" valor={v.venda.banco}/>}
                  {Number(v.venda.comissao ?? 0) > 0 && <Field label="Comissão" valor={fmtBRL(v.venda.comissao ?? 0)}/>}
                </div>
              </>
            ) : (
              <Empty icon={Receipt} text="Aguardando venda" cta="Registrar venda"/>
            )}
          </Section>

          {/* DESPESAS */}
          <Section
            id="despesas"
            titulo="Despesas"
            sub={`${v.despesas.length} lançamento(s) · ${fmtBRL(e.despesasTotal)} total`}
            actions={
              <button onClick={() => setDespesaEdit('nova')} className="btn-ink h-9">
                <Plus size={14}/> Nova despesa
              </button>
            }
          >
            {v.despesas.length === 0 ? (
              <Empty icon={Receipt} text="Nenhuma despesa registrada"/>
            ) : (
              <ul className="border-t border-granite-200">
                {v.despesas.map((d) => (
                  <li key={d.id} className="border-b border-granite-200 py-4 flex items-center gap-6">
                    <div className="font-mono text-xs text-granite-500 tabular-nums w-20">{fmtData(d.dataDespesa)}</div>
                    <div className="flex-1">
                      <div className="text-sm text-ink">{d.descricao}</div>
                      <div className="vx-eyebrow mt-1">{d.categoria}</div>
                    </div>
                    {d.pago ? <span className="pill-paga">Paga</span> : <span className="pill-pendente">Pendente</span>}
                    <div className="num-display text-base text-ink w-32 text-right">{fmtBRL(d.valor)}</div>
                    <button onClick={() => setDespesaEdit(d)} className="btn-icon" title="Editar"><Pencil size={13}/></button>
                    <button onClick={() => confirm(`Excluir despesa "${d.descricao}"?`) && delDespesa.mutate(d.id)} className="btn-icon hover:text-danger hover:border-danger" title="Excluir"><Trash2 size={13}/></button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          {despesaEdit && <DespesaModal veiculoId={v.id} despesa={despesaEdit === 'nova' ? undefined : despesaEdit} onClose={() => setDespesaEdit(null)} onSaved={() => { setDespesaEdit(null); qc.invalidateQueries({ queryKey: ['veiculo-full', String(v.id)] }); qc.invalidateQueries({ queryKey: ['contas', 'pagar'] }); }}/>}
          {compraOpen && <CompraModal veiculoId={v.id} pagamento={v.pagamentoCompra} fornecedorAtual={v.fornecedor} onClose={() => setCompraOpen(false)} onSaved={() => { setCompraOpen(false); qc.invalidateQueries({ queryKey: ['veiculo-full', String(v.id)] }); }}/>}
          {vendaOpen && <VendaModal veiculoId={v.id} venda={v.venda} clienteAtual={v.cliente} onClose={() => setVendaOpen(false)} onSaved={() => { setVendaOpen(false); qc.invalidateQueries({ queryKey: ['veiculo-full', String(v.id)] }); qc.invalidateQueries({ queryKey: ['veiculos'] }); qc.invalidateQueries({ queryKey: ['vendas'] }); }}/>}
          {interessadoOpen && <InteressadoModal veiculoId={v.id} onClose={() => setInteressadoOpen(false)} onSaved={() => { setInteressadoOpen(false); qc.invalidateQueries({ queryKey: ['veiculo-full', String(v.id)] }); }}/>}
          {lightboxIdx !== null && v.fotos && v.fotos[lightboxIdx] && (
            <Lightbox
              fotos={v.fotos}
              idx={lightboxIdx}
              onClose={() => setLightboxIdx(null)}
              onNext={() => setLightboxIdx((i) => (i === null ? null : (i + 1) % v.fotos!.length))}
              onPrev={() => setLightboxIdx((i) => (i === null ? null : (i - 1 + v.fotos!.length) % v.fotos!.length))}
              onDelete={(fotoId) => { delFoto.mutate(fotoId); setLightboxIdx(null); }}
            />
          )}

          {/* INTERESSADOS */}
          <Section
            id="interessados"
            titulo="Interessados"
            sub={`${v.interessados.length} contato(s)`}
            actions={<button onClick={() => setInteressadoOpen(true)} className="btn-ink h-9"><Plus size={14}/> Adicionar contato</button>}
          >
            {v.interessados.length === 0 ? (
              <Empty icon={Users} text="Ninguém demonstrou interesse ainda"/>
            ) : (
              <div className="grid md:grid-cols-2 gap-px bg-granite-200 border border-granite-200">
                {v.interessados.map((i) => (
                  <div key={i.id} className="bg-bone p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h4 className="font-medium">{i.nome}</h4>
                        <div className="label-data text-granite-400 mt-1">{i.origem} · {fmtData(i.createdAt)}</div>
                      </div>
                      <span className={`pill ${
                        i.status === 'novo' ? 'pill-pendente' :
                        i.status === 'contato' ? 'border-amber/60 text-ink bg-ink/5' :
                        i.status === 'negociacao' ? 'border-amber/60 text-ink bg-ink/5' :
                        i.status === 'ganho' ? 'pill-paga' :
                        'pill-vendido'
                      }`}>{i.status}</span>
                    </div>
                    <div className="space-y-1.5 text-sm text-granite-600">
                      <div className="flex items-center gap-2"><Phone size={13} className="text-granite-400"/> {i.telefone}</div>
                      {i.email && <div className="flex items-center gap-2"><Mail size={13} className="text-granite-400"/> {i.email}</div>}
                    </div>
                    {i.mensagem && (
                      <p className="text-sm text-granite-600 mt-3 pt-3 border-t border-granite-200 italic">"{i.mensagem}"</p>
                    )}
                    <div className="flex items-center gap-2 mt-4">
                      <a href={`https://wa.me/55${i.telefone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="btn-ghost h-8 text-xs"><MessageCircle size={12}/> WhatsApp</a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* DOCUMENTOS */}
          <Section
            id="docs"
            titulo="Documentos"
            sub="CRLV, laudo cautelar, contratos e demais arquivos do veículo"
            actions={
              <Link to={`/admin/documentos?veiculoId=${v.id}`} className="btn-outline h-9">
                <FolderOpen size={14}/> Ver na base de documentos
              </Link>
            }
          >
            <DocumentosUpload
              ownerId={v.id}
              kind="veiculos"
              titulo=""
              tipos={['crlv','laudo_cautelar','manual','nota_fiscal','contrato_compra','contrato_venda','foto_anuncio','outro']}
            />
          </Section>

          {/* CONTRATOS */}
          <Section id="contratos" titulo="Contratos" sub="Gere pelos modelos da loja ou anexe um contrato feito por terceiro">

            {/* Gerados pelos modelos da loja */}
            <div className="label-data mb-4">Gerados pelos modelos da loja</div>
            {!v.venda ? (
              <Empty icon={ScrollText} text="Registre uma venda para gerar contratos pelos modelos"/>
            ) : (
              <div className="grid md:grid-cols-2 gap-px bg-granite-200 border border-granite-200">
                {CONTRATOS.map((c) => (
                  <div key={c.id} className="bg-bone p-5 flex items-center justify-between gap-4 hover:bg-snow transition">
                    <div>
                      <div className="font-medium text-ink">{c.nome}</div>
                      <div className="label-data text-granite-400 mt-1">PDF / A4</div>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => api.openPdf(`/api/contratos/${v.venda!.id}/${c.id}`)} className="btn-icon" title="Visualizar"><Eye size={13}/></button>
                      <button onClick={() => api.downloadPdf(`/api/contratos/${v.venda!.id}/${c.id}`, `${c.id}-${v.placa ?? v.id}.pdf`)} className="btn-icon" title="Baixar"><FileDown size={13}/></button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {v.contratosGerados.length > 0 && (
              <div className="mt-8 pt-6 border-t border-granite-200">
                <div className="label-data mb-4">Histórico de geração</div>
                <ul>
                  {v.contratosGerados.map((c) => (
                    <li key={c.id} className="flex items-center gap-4 py-2 text-sm">
                      <span className="font-mono text-xs text-granite-400 tabular-nums">{fmtData(c.createdAt)}</span>
                      <span className="text-granite-700">{c.tipo}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Contrato feito por terceiro (upload) */}
            <div className="mt-10 pt-8 border-t border-granite-200">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-9 h-9 rounded-md bg-snow grid place-items-center text-granite-700 shrink-0">
                  <FileUp size={16}/>
                </div>
                <div>
                  <div className="font-semibold text-ink text-[15px]">Contrato feito por terceiro</div>
                  <p className="text-[12px] text-granite-500 mt-0.5">
                    Anexe um contrato redigido fora do sistema (advogado, despachante, a outra parte). Fica registrado também na base de Documentos.
                  </p>
                </div>
              </div>
              <DocumentosUpload
                ownerId={v.id}
                kind="veiculos"
                titulo="Contratos de terceiro"
                tipos={['contrato_terceiro']}
                filtroTipos={['contrato_terceiro']}
                vazioTexto="Nenhum contrato de terceiro anexado. Suba o PDF ou a imagem do documento."
              />
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}

// ─── Subcomponentes ───────────────────────────────────────────────────────
function Section({ id, titulo, sub, actions, children }: { id: string; titulo: string; sub?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 pt-8">
      <div className="flex items-end justify-between mb-4 pb-2 border-b border-granite-200">
        <div>
          <h2 className="vx-h2">{titulo}</h2>
          {sub && <div className="vx-eyebrow mt-1.5">{sub}</div>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function InfoLine({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="flex items-baseline gap-3 text-sm">
      <span className="vx-eyebrow w-44 shrink-0">{label}</span>
      <span className="text-granite-700 truncate">{valor}</span>
    </div>
  );
}

function Field({ label, valor, highlight, cor }: { label: string; valor: string; highlight?: boolean; cor?: 'olive' | 'amber' | 'racing' }) {
  const cls = cor === 'olive' ? 'text-olive' : cor === 'amber' ? 'text-ink' : cor === 'racing' ? 'text-racing' : highlight ? 'text-ink' : 'text-ink';
  return (
    <div>
      <div className="vx-eyebrow mb-1">{label}</div>
      <div className={`num-display text-lg leading-tight capitalize ${cls}`}>{valor}</div>
    </div>
  );
}

function Spec({ label, valor }: { label: string; valor: string }) {
  return (
    <div>
      <div className="vx-eyebrow mb-1.5">{label}</div>
      <div className="vx-h4 capitalize">{valor}</div>
    </div>
  );
}

function SpecMono({ label, valor }: { label: string; valor: string }) {
  return (
    <div>
      <div className="label-data mb-1.5">{label}</div>
      <div className="font-mono text-sm text-granite-700 tracking-wider">{valor}</div>
    </div>
  );
}

function Big({ label, valor, sub, highlight, cor }: { label: string; valor: string; sub?: string; highlight?: boolean; cor?: 'olive' | 'amber' | 'racing' }) {
  const cls = cor === 'olive' ? 'text-olive' : cor === 'amber' ? 'text-ink' : cor === 'racing' ? 'text-racing' : highlight ? 'text-ink' : 'text-ink';
  return (
    <div className={`bg-bone border border-granite-200 p-4 ${highlight ? 'lg:row-span-1' : ''}`}>
      <div className="vx-eyebrow">{label}</div>
      <div className={`num-display text-xl leading-tight mt-1.5 ${cls}`}>{valor}</div>
      {sub && <div className="text-xs text-granite-500 mt-1.5 normal-case tracking-normal">{sub}</div>}
    </div>
  );
}

function Empty({ icon: Icon, text, cta }: { icon: React.ElementType; text: string; cta?: string }) {
  return (
    <div className="border border-dashed border-granite-200 py-16 text-center">
      <Icon className="mx-auto mb-3 text-granite-400" size={20}/>
      <p className="text-sm text-granite-500">{text}</p>
      {cta && <button className="btn-link mt-3 mx-auto">{cta} →</button>}
    </div>
  );
}


function DespesaModal({ veiculoId, despesa, onClose, onSaved }: {
  veiculoId: number;
  despesa?: { id: number; descricao: string; categoria: string; valor: string; dataDespesa: string; formaPagamento?: string | null; pago: boolean; observacoes?: string | null };
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!despesa;
  const [erro, setErro] = useState('');

  const save = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      isEdit
        ? api.put(`/api/despesas/${despesa!.id}`, data)
        : api.post(`/api/veiculos/${veiculoId}/despesas`, data),
    onSuccess: () => onSaved(),
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErro('');
    const fd = new FormData(e.currentTarget);
    const obj: Record<string, unknown> = {};
    fd.forEach((v, k) => { obj[k] = v === '' ? null : v; });
    obj.pago = (obj.pago as string) === 'on';
    save.mutate(obj);
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={onClose}>
      <div className="bg-bone w-full max-w-xl border border-granite-200 rounded-lg shadow-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-granite-200 flex items-center justify-between">
          <div>
            <div className="vx-eyebrow">{isEdit ? 'Editar despesa' : 'Nova despesa'}</div>
            <h3 className="vx-h3 mt-1">{isEdit ? despesa!.descricao : 'Lançamento'}</h3>
          </div>
          <button onClick={onClose} className="btn-icon" title="Fechar">×</button>
        </div>
        <form onSubmit={submit} className="p-6 space-y-5">
          <div>
            <label className="label">Descrição</label>
            <input name="descricao" required defaultValue={despesa?.descricao} className="input" placeholder="ex: Troca de pastilhas"/>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Valor</label>
              <MoneyInput name="valor" required defaultValue={despesa?.valor}/>
            </div>
            <div>
              <label className="label">Data</label>
              <input name="dataDespesa" type="date" required defaultValue={despesa?.dataDespesa?.slice(0, 10) ?? new Date().toISOString().slice(0, 10)} className="input"/>
            </div>
            <div>
              <label className="label">Categoria</label>
              <select name="categoria" defaultValue={despesa?.categoria ?? 'preparacao'} className="input">
                {['preparacao','manutencao','documentacao','marketing','funilaria','lavagem','imposto','outros'].map((c) => (
                  <option key={c} value={c} className="bg-bone capitalize">{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Forma pagamento</label>
              <select name="formaPagamento" defaultValue={despesa?.formaPagamento ?? ''} className="input">
                <option value="" className="bg-bone">—</option>
                {['dinheiro','pix','transferencia','cartao','boleto'].map((c) => (
                  <option key={c} value={c} className="bg-bone capitalize">{c}</option>
                ))}
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" name="pago" defaultChecked={despesa?.pago ?? false}/>
            <span className="text-sm">Despesa já paga</span>
          </label>
          <div>
            <label className="label">Observações</label>
            <textarea name="observacoes" rows={2} defaultValue={despesa?.observacoes ?? ''} className="input-boxed"/>
          </div>
          {erro && <div className="text-sm text-danger border-l-2 border-danger pl-3">{erro}</div>}
          <div className="flex items-center justify-between pt-4 border-t border-granite-200">
            <button type="button" onClick={onClose} className="btn-ghost">Cancelar</button>
            <button type="submit" disabled={save.isPending} className="btn-ink h-10 px-6">
              {save.isPending ? 'Salvando…' : isEdit ? 'Salvar alterações' : 'Lançar despesa'}
            </button>
          </div>
          {!isEdit && (
            <div className="text-xs text-granite-500 italic">
              Lançar uma despesa cria automaticamente uma entrada em <strong>Contas a pagar</strong>.
            </div>
          )}
        </form>
      </div>
    </div>
  );
}


/* ──────────────────────────────────────────────────────────────
   CompraModal — registra/edita pagamento de compra do veículo
   ────────────────────────────────────────────────────────────── */
function CompraModal({ veiculoId, pagamento, fornecedorAtual, onClose, onSaved }: {
  veiculoId: number;
  pagamento: any;
  fornecedorAtual: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [erro, setErro] = useState('');
  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes', 'fornecedores'],
    queryFn: () => api.get<Cliente[]>('/api/clientes'),
  });
  const fornecedores = clientes.filter((c) => c.papel === 'fornecedor' || c.papel === 'ambos');

  const save = useMutation({
    mutationFn: (data: Record<string, unknown>) => api.put(`/api/veiculos/${veiculoId}/pagamento-compra`, data),
    onSuccess: () => onSaved(),
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErro('');
    const fd = new FormData(e.currentTarget);
    const obj: Record<string, unknown> = {};
    fd.forEach((v, k) => { obj[k] = v === '' ? null : v; });
    save.mutate(obj);
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={onClose}>
      <div className="bg-bone w-full max-w-xl border border-granite-200 rounded-lg shadow-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-granite-200 flex items-center justify-between">
          <div>
            <div className="vx-eyebrow">{pagamento ? 'Editar compra' : 'Registrar compra'}</div>
            <h3 className="vx-h3 mt-1">Pagamento de aquisição</h3>
          </div>
          <button onClick={onClose} className="btn-icon" title="Fechar">×</button>
        </div>
        <form onSubmit={submit} className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Valor pago</label>
              <MoneyInput name="valor" required defaultValue={pagamento?.valor}/>
            </div>
            <div>
              <label className="label">Data da compra</label>
              <input name="dataCompra" type="date" required defaultValue={pagamento?.dataCompra?.slice(0, 10) ?? new Date().toISOString().slice(0, 10)} className="input"/>
            </div>
            <div>
              <label className="label">Forma de pagamento</label>
              <select name="formaPagamento" required defaultValue={pagamento?.formaPagamento ?? 'transferencia'} className="input">
                {['dinheiro','pix','transferencia','financiamento','cartao','misto'].map((f) => (
                  <option key={f} value={f} className="bg-bone capitalize">{f}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Fornecedor</label>
              <select name="fornecedorId" defaultValue={pagamento?.fornecedorId ?? fornecedorAtual?.id ?? ''} className="input">
                <option value="" className="bg-bone">—</option>
                {fornecedores.map((c) => <option key={c.id} value={c.id} className="bg-bone">{c.nome}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Entrada</label>
              <MoneyInput name="entrada" defaultValue={pagamento?.entrada ?? ''}/>
            </div>
            <div>
              <label className="label">Parcelas</label>
              <input name="parcelas" type="number" min="0" defaultValue={pagamento?.parcelas ?? 0} className="input"/>
            </div>
            <div>
              <label className="label">Valor da parcela</label>
              <MoneyInput name="valorParcela" defaultValue={pagamento?.valorParcela ?? ''}/>
            </div>
            <div>
              <label className="label">Banco / Financeira</label>
              <input name="banco" defaultValue={pagamento?.banco ?? ''} className="input" placeholder="ex: Santander"/>
            </div>
          </div>
          <div>
            <label className="label">Observações</label>
            <textarea name="observacoes" rows={2} defaultValue={pagamento?.observacoes ?? ''} className="input-boxed"/>
          </div>
          {erro && <div className="text-sm text-danger border-l-2 border-danger pl-3">{erro}</div>}
          <div className="flex items-center justify-between pt-4 border-t border-granite-200">
            <button type="button" onClick={onClose} className="btn-ghost">Cancelar</button>
            <button type="submit" disabled={save.isPending} className="btn-ink h-10 px-6">
              {save.isPending ? 'Salvando…' : pagamento ? 'Salvar alterações' : 'Registrar compra'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   VendaModal — registra/edita venda do veículo
   ────────────────────────────────────────────────────────────── */
function VendaModal({ veiculoId, venda, clienteAtual, onClose, onSaved }: {
  veiculoId: number;
  venda: any;
  clienteAtual: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [erro, setErro] = useState('');
  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => api.get<Cliente[]>('/api/clientes'),
  });
  const { data: usuarios = [] } = useQuery({
    queryKey: ['usuarios'],
    queryFn: () => api.get<{ id: number; name: string; role: string }[]>('/api/usuarios'),
  });
  const compradores = clientes.filter((c) => c.papel !== 'fornecedor');

  const save = useMutation({
    mutationFn: (data: Record<string, unknown>) => api.put(`/api/veiculos/${veiculoId}/venda`, data),
    onSuccess: () => onSaved(),
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErro('');
    const fd = new FormData(e.currentTarget);
    const obj: Record<string, unknown> = {};
    fd.forEach((v, k) => { obj[k] = v === '' ? null : v; });
    save.mutate(obj);
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={onClose}>
      <div className="bg-bone w-full max-w-2xl border border-granite-200 rounded-lg shadow-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-granite-200 flex items-center justify-between">
          <div>
            <div className="vx-eyebrow">{venda ? 'Editar venda' : 'Registrar venda'}</div>
            <h3 className="vx-h3 mt-1">Negócio fechado</h3>
          </div>
          <button onClick={onClose} className="btn-icon" title="Fechar">×</button>
        </div>
        <form onSubmit={submit} className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Cliente comprador *</label>
              <select name="clienteId" required defaultValue={venda?.clienteId ?? clienteAtual?.id ?? ''} className="input">
                <option value="" className="bg-bone">— selecionar —</option>
                {compradores.map((c) => <option key={c.id} value={c.id} className="bg-bone">{c.nome} {c.documento ? `· ${c.documento}` : ''}</option>)}
              </select>
              {compradores.length === 0 && <div className="text-xs text-danger mt-1">Nenhum cliente cadastrado. Vá em Clientes para criar.</div>}
            </div>
            <div>
              <label className="label">Vendedor</label>
              <select name="vendedorId" defaultValue={venda?.vendedorId ?? ''} className="input">
                <option value="" className="bg-bone">—</option>
                {usuarios.map((u) => <option key={u.id} value={u.id} className="bg-bone">{u.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Status</label>
              <select name="status" defaultValue={venda?.status ?? 'concluida'} className="input">
                <option value="pendente" className="bg-bone">Pendente / reserva</option>
                <option value="concluida" className="bg-bone">Concluída</option>
                <option value="cancelada" className="bg-bone">Cancelada</option>
              </select>
            </div>
            <div>
              <label className="label">Valor da venda *</label>
              <MoneyInput name="valorVenda" required defaultValue={venda?.valorVenda}/>
            </div>
            <div>
              <label className="label">Data da venda</label>
              <input name="dataVenda" type="date" required defaultValue={venda?.dataVenda?.slice(0, 10) ?? new Date().toISOString().slice(0, 10)} className="input"/>
            </div>
            <div>
              <label className="label">Forma de pagamento</label>
              <select name="formaPagamento" required defaultValue={venda?.formaPagamento ?? 'transferencia'} className="input">
                {['dinheiro','pix','transferencia','financiamento','cartao','misto'].map((f) => (
                  <option key={f} value={f} className="bg-bone capitalize">{f}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Comissão</label>
              <MoneyInput name="comissao" defaultValue={venda?.comissao ?? 0}/>
            </div>
            <div>
              <label className="label">Entrada</label>
              <MoneyInput name="entrada" defaultValue={venda?.entrada ?? 0}/>
            </div>
            <div>
              <label className="label">Parcelas</label>
              <input name="parcelas" type="number" min="0" defaultValue={venda?.parcelas ?? 0} className="input"/>
            </div>
            <div>
              <label className="label">Valor da parcela</label>
              <MoneyInput name="valorParcela" defaultValue={venda?.valorParcela ?? ''}/>
            </div>
            <div>
              <label className="label">Banco / Financeira</label>
              <input name="banco" defaultValue={venda?.banco ?? ''} className="input"/>
            </div>
          </div>
          <div>
            <label className="label">Observações</label>
            <textarea name="observacoes" rows={2} defaultValue={venda?.observacoes ?? ''} className="input-boxed"/>
          </div>
          {erro && <div className="text-sm text-danger border-l-2 border-danger pl-3">{erro}</div>}
          <div className="flex items-center justify-between pt-4 border-t border-granite-200">
            <button type="button" onClick={onClose} className="btn-ghost">Cancelar</button>
            <button type="submit" disabled={save.isPending} className="btn-ink h-10 px-6">
              {save.isPending ? 'Salvando…' : venda ? 'Salvar alterações' : 'Registrar venda'}
            </button>
          </div>
          {!venda && (
            <div className="text-xs text-granite-500 italic">
              Ao registrar, o veículo vai para status <strong>Vendido</strong> (ou Reservado, se status = pendente).
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   InteressadoModal — adiciona contato manual ao veículo
   ────────────────────────────────────────────────────────────── */
function InteressadoModal({ veiculoId, onClose, onSaved }: {
  veiculoId: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [erro, setErro] = useState('');
  const save = useMutation({
    mutationFn: (data: Record<string, unknown>) => api.post(`/api/veiculos/${veiculoId}/interessados`, data),
    onSuccess: () => onSaved(),
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErro('');
    const fd = new FormData(e.currentTarget);
    const obj: Record<string, unknown> = {};
    fd.forEach((v, k) => { obj[k] = v === '' ? null : v; });
    save.mutate(obj);
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={onClose}>
      <div className="bg-bone w-full max-w-lg border border-granite-200 rounded-lg shadow-4" onClick={(e) => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-granite-200 flex items-center justify-between">
          <div>
            <div className="vx-eyebrow">Novo contato</div>
            <h3 className="vx-h3 mt-1">Adicionar interessado</h3>
          </div>
          <button onClick={onClose} className="btn-icon" title="Fechar">×</button>
        </div>
        <form onSubmit={submit} className="p-6 space-y-5">
          <div>
            <label className="label">Nome *</label>
            <input name="nome" required className="input"/>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Telefone *</label>
              <input name="telefone" required className="input" placeholder="(11) 99999-9999"/>
            </div>
            <div>
              <label className="label">E-mail</label>
              <input name="email" type="email" className="input"/>
            </div>
            <div>
              <label className="label">Origem</label>
              <select name="origem" defaultValue="presencial" className="input">
                {['site','whatsapp','presencial','telefone','indicacao','instagram','facebook','olx','webmotors','outro'].map((o) => (
                  <option key={o} value={o} className="bg-bone capitalize">{o}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Status inicial</label>
              <select name="status" defaultValue="novo" className="input">
                {['novo','contato','negociacao'].map((s) => (
                  <option key={s} value={s} className="bg-bone capitalize">{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Mensagem / observação</label>
            <textarea name="mensagem" rows={3} className="input-boxed" placeholder="ex: quer testar amanhã, tem carro de troca…"/>
          </div>
          {erro && <div className="text-sm text-danger border-l-2 border-danger pl-3">{erro}</div>}
          <div className="flex items-center justify-between pt-4 border-t border-granite-200">
            <button type="button" onClick={onClose} className="btn-ghost">Cancelar</button>
            <button type="submit" disabled={save.isPending} className="btn-ink h-10 px-6">
              {save.isPending ? 'Salvando…' : 'Adicionar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Lightbox — visualizador fullscreen de fotos com navegação
   ────────────────────────────────────────────────────────────── */
function Lightbox({ fotos, idx, onClose, onNext, onPrev, onDelete }: {
  fotos: { id: number; url: string }[];
  idx: number;
  onClose: () => void;
  onNext: () => void;
  onPrev: () => void;
  onDelete: (id: number) => void;
}) {
  const atual = fotos[idx];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') onNext();
      else if (e.key === 'ArrowLeft') onPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onNext, onPrev]);

  return (
    <div className="fixed inset-0 z-50 bg-ink/95 flex items-center justify-center" onClick={onClose}>
      {/* Toolbar */}
      <div className="absolute top-0 left-0 right-0 flex items-center justify-between p-4 z-10">
        <div className="text-bone/60 font-mono text-xs tracking-wider">
          {String(idx + 1).padStart(2, '0')} / {String(fotos.length).padStart(2, '0')}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); confirm('Excluir esta foto?') && onDelete(atual.id); }}
            className="size-10 rounded-pill bg-bone/10 backdrop-blur grid place-items-center text-bone hover:bg-danger transition"
            title="Excluir foto"
          >
            <Trash2 size={16}/>
          </button>
          <a
            href={atual.url}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="size-10 rounded-pill bg-bone/10 backdrop-blur grid place-items-center text-bone hover:bg-bone/20 transition"
            title="Abrir em nova aba"
          >
            <ExternalLink size={16}/>
          </a>
          <button
            onClick={(e) => { e.stopPropagation(); onClose(); }}
            className="size-10 rounded-pill bg-bone/10 backdrop-blur grid place-items-center text-bone hover:bg-bone/20 transition"
            title="Fechar (Esc)"
          >
            <X size={18}/>
          </button>
        </div>
      </div>

      {/* Setas (só se tem mais de 1 foto) */}
      {fotos.length > 1 && (
        <>
          <button
            onClick={(e) => { e.stopPropagation(); onPrev(); }}
            className="absolute left-4 size-12 rounded-pill bg-bone/10 backdrop-blur grid place-items-center text-bone hover:bg-bone/20 transition z-10"
            title="Foto anterior (←)"
          >
            <ChevronLeft size={22}/>
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onNext(); }}
            className="absolute right-4 size-12 rounded-pill bg-bone/10 backdrop-blur grid place-items-center text-bone hover:bg-bone/20 transition z-10"
            title="Próxima foto (→)"
          >
            <ChevronRight size={22}/>
          </button>
        </>
      )}

      {/* Imagem */}
      <img
        src={atual.url}
        alt=""
        className="max-w-[92vw] max-h-[88vh] object-contain"
        onClick={(e) => e.stopPropagation()}
      />

      {/* Thumbnails */}
      {fotos.length > 1 && (
        <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-1.5 px-4 overflow-x-auto" onClick={(e) => e.stopPropagation()}>
          {fotos.map((f, i) => (
            <button
              key={f.id}
              onClick={() => i !== idx && (i > idx ? onNext() : onPrev())}
              className={`h-12 w-16 bg-bone/10 overflow-hidden shrink-0 transition ${i === idx ? 'ring-2 ring-bone' : 'opacity-50 hover:opacity-80'}`}
            >
              <img src={f.url} alt="" className="w-full h-full object-cover"/>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   TimelineCarro — ciclo de vida do veículo (derivado dos dados)
   ────────────────────────────────────────────────────────────── */
type FaseId = 'aquisicao' | 'pagamento' | 'preparacao' | 'vistoria' | 'anuncio' | 'negociacao' | 'reservado' | 'vendido' | 'transferido';

type Marco = {
  id: FaseId;
  titulo: string;
  data?: Date | string | null;
  detalhe?: string;
  estado: 'concluido' | 'atual' | 'pendente';
  acao?: { label: string; to?: string; hash?: string };
};

function TimelineCarro({ v }: { v: VeiculoFull }) {
  const qc = useQueryClient();
  const { data: negociacoes = [] } = useQuery({
    queryKey: ['negociacoes'],
    queryFn: () => api.get<any[]>('/api/negociacoes'),
  });

  const forcarStatus = useMutation({
    mutationFn: (novoStatus: string) => api.put(`/api/veiculos/${v.id}`, { status: novoStatus }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['veiculo-full', String(v.id)] }),
  });

  const negsDoVeic = negociacoes.filter((n) => n.veiculoId === v.id);
  const negsAbertas = negsDoVeic.filter((n) => ['lead','em_negociacao','proposta','aguardando_financ','aprovada'].includes(n.status));
  const despesas = v.despesas ?? [];
  const datasDespesas = despesas.map((d) => new Date(d.dataDespesa)).sort((a, b) => a.getTime() - b.getTime());
  const inicioPrep = datasDespesas[0];
  const fimPrep = datasDespesas[datasDespesas.length - 1];

  // Status do veículo determina marcos atuais
  const isVendido = v.status === 'vendido' || (v.venda?.status === 'concluida');
  const isReservado = v.status === 'reservado' || (v.venda?.status === 'pendente');
  const isAtivo = v.status === 'disponivel';
  const temNegociacao = negsAbertas.length > 0;
  const cautelar = (v.documentos ?? []).find((d) => d.tipo === 'laudo_cautelar');
  const temVistoria = !!cautelar;
  const temPreparacao = despesas.length > 0;
  const pago = !!v.pagamentoCompra;

  // Define o marco "atual" como o mais avançado já alcançado
  let faseAtual: FaseId = 'aquisicao';
  if (isVendido) faseAtual = 'vendido';
  else if (isReservado) faseAtual = 'reservado';
  else if (temNegociacao) faseAtual = 'negociacao';
  else if (isAtivo) faseAtual = 'anuncio';
  else if (temVistoria) faseAtual = 'vistoria';
  else if (temPreparacao) faseAtual = 'preparacao';
  else if (pago) faseAtual = 'pagamento';

  const marcos: Marco[] = [
    {
      id: 'aquisicao',
      titulo: 'Aquisição',
      data: v.dataEntrada,
      detalhe: v.fornecedor ? `Originado de ${v.fornecedor.nome}` : 'Veículo cadastrado no estoque',
      estado: 'concluido',
    },
    {
      id: 'pagamento',
      titulo: 'Pagamento da compra',
      data: v.pagamentoCompra?.dataCompra,
      detalhe: pago
        ? `${fmtBRL(v.pagamentoCompra!.valor)} via ${v.pagamentoCompra!.formaPagamento}${v.pagamentoCompra!.parcelas ? ` · ${v.pagamentoCompra!.parcelas}x` : ''}`
        : 'Pendente — registrar pagamento de compra',
      estado: pago ? 'concluido' : faseAtual === 'aquisicao' ? 'atual' : 'pendente',
      acao: !pago ? { label: 'Registrar pagamento', hash: '#compra' } : undefined,
    },
    {
      id: 'preparacao',
      titulo: 'Preparação',
      data: inicioPrep,
      detalhe: temPreparacao
        ? `${despesas.length} despesa(s) · ${fmtBRL(despesas.reduce((s, d) => s + Number(d.valor), 0))}${fimPrep && inicioPrep && fimPrep.getTime() !== inicioPrep.getTime() ? ` · ${fmtData(inicioPrep)} → ${fmtData(fimPrep)}` : ''}`
        : 'Nenhuma despesa de preparação ainda',
      estado: temPreparacao ? (faseAtual === 'preparacao' ? 'atual' : 'concluido') : faseAtual === 'pagamento' ? 'atual' : 'pendente',
      acao: !temPreparacao ? { label: 'Lançar despesa', hash: '#despesas' } : undefined,
    },
    {
      id: 'vistoria',
      titulo: 'Laudo cautelar',
      data: cautelar?.createdAt ?? null,
      detalhe: temVistoria
        ? `Laudo anexado · ${cautelar!.nome}`
        : 'Pendente — anexar laudo cautelar',
      estado: temVistoria ? 'concluido' : (temPreparacao && faseAtual === 'preparacao') ? 'atual' : 'pendente',
      acao: !temVistoria ? { label: 'Anexar laudo', hash: '#vistoria' } : undefined,
    },
    {
      id: 'anuncio',
      titulo: 'Anúncio ativo',
      data: isAtivo ? v.updatedAt : null,
      detalhe: isAtivo
        ? `Visível no site público · preço ${fmtBRL(v.precoVenda)}`
        : isVendido || isReservado
        ? 'Veículo saiu do site'
        : 'Aguardando preparação para anunciar',
      estado: isAtivo ? 'atual' : (isVendido || isReservado || temNegociacao) ? 'concluido' : 'pendente',
      acao: isAtivo && (v.fotos?.length ?? 0) === 0 ? { label: 'Adicionar fotos', hash: '#fotos' } : undefined,
    },
    {
      id: 'negociacao',
      titulo: 'Em negociação',
      data: temNegociacao ? negsAbertas[0].dataAbertura : null,
      detalhe: temNegociacao
        ? `${negsAbertas.length} negociação(ões) abertas`
        : v.interessados?.length
        ? `${v.interessados.length} interessado(s) — converter em negociação`
        : 'Nenhum lead ainda',
      estado: temNegociacao ? 'atual' : (isReservado || isVendido) ? 'concluido' : 'pendente',
      acao: !temNegociacao && (v.interessados?.length ?? 0) > 0 ? { label: 'Abrir negociação', to: '/admin/negociacoes' } : undefined,
    },
    {
      id: 'reservado',
      titulo: 'Reservado',
      data: isReservado || isVendido ? v.venda?.dataVenda : null,
      detalhe: v.venda
        ? `Sinal/entrada: ${fmtBRL(v.venda.entrada ?? 0)} · cliente ${v.cliente?.nome ?? '—'}`
        : 'Aguardando proposta aprovada com sinal',
      estado: isReservado ? 'atual' : isVendido ? 'concluido' : 'pendente',
      acao: faseAtual === 'negociacao' ? { label: 'Registrar venda', hash: '#venda' } : undefined,
    },
    {
      id: 'vendido',
      titulo: 'Vendido',
      data: isVendido ? v.venda?.dataVenda : null,
      detalhe: isVendido && v.venda
        ? `${fmtBRL(v.venda.valorVenda)} · ${v.venda.formaPagamento} · margem ${fmtBRL(v.economics.margemReal ?? 0)}`
        : 'Aguardando conclusão da venda',
      estado: isVendido ? 'atual' : 'pendente',
      acao: isReservado ? { label: 'Concluir venda', hash: '#venda' } : undefined,
    },
    {
      id: 'transferido',
      titulo: 'Transferência DETRAN',
      data: null,
      detalhe: isVendido
        ? 'Transferência de propriedade pendente — registre quando o documento sair do nome'
        : 'Etapa final após a venda',
      estado: 'pendente',
      acao: isVendido ? { label: 'Anexar documento transferido', hash: '#docs' } : undefined,
    },
  ];

  // Encontra a fase atual real
  const faseAtualIdx = marcos.findIndex((m) => m.id === faseAtual);

  return (
    <div>
      {/* Forçar fase / override de status */}
      <div className="flex items-center justify-between gap-4 mb-5 pb-4 border-b border-granite-200">
        <div className="vx-eyebrow text-granite-500">Override manual</div>
        <div className="flex items-center gap-3">
          <span className="vx-eyebrow text-granite-500">Forçar status:</span>
          <select
            value={v.status}
            onChange={(e) => forcarStatus.mutate(e.target.value)}
            disabled={forcarStatus.isPending}
            className="input h-9 py-0 text-sm w-44"
            title="Sobrescreve o status do veículo (uso administrativo)"
          >
            <option value="disponivel" className="bg-bone">Disponível (ativo)</option>
            <option value="manutencao" className="bg-bone">Em preparação</option>
            <option value="reservado" className="bg-bone">Reservado</option>
            <option value="vendido" className="bg-bone">Vendido</option>
          </select>
          {forcarStatus.isPending && <Loader2 size={14} className="animate-spin text-granite-500"/>}
        </div>
      </div>

      {/* Barra de progresso horizontal */}
      <div className="mb-8">
        <div className="flex items-center gap-1 mb-3">
          {marcos.map((m, i) => {
            const cor =
              m.estado === 'atual' ? 'bg-ink'
              : m.estado === 'concluido' ? 'bg-success'
              : 'bg-granite-200';
            return (
              <div key={m.id} className="flex-1 flex items-center gap-1">
                <div className={`h-1.5 flex-1 rounded-pill ${cor}`}/>
                {i < marcos.length - 1 && <div className="w-0.5"/>}
              </div>
            );
          })}
        </div>
        <div className="flex justify-between text-[10px] uppercase tracking-wider font-mono text-granite-400">
          {marcos.map((m, i) => (
            <div key={m.id} className={`flex-1 text-center ${i === faseAtualIdx ? 'text-ink font-bold' : ''}`}>
              {m.titulo.split(' ')[0]}
            </div>
          ))}
        </div>
      </div>

      {/* Timeline vertical com marcos detalhados */}
      <ol className="relative">
        {/* Linha vertical */}
        <div className="absolute left-3 top-3 bottom-3 w-px bg-granite-200"/>
        {marcos.map((m, i) => (
          <li key={m.id} className="relative pl-10 pb-6 last:pb-0">
            {/* Bolinha */}
            <div className={`absolute left-0 top-0.5 size-7 rounded-pill grid place-items-center border-2 ${
              m.estado === 'atual'   ? 'border-ink bg-ink text-bone' :
              m.estado === 'concluido' ? 'border-success bg-success/10 text-success-deep' :
              'border-granite-300 bg-bone text-granite-300'
            }`}>
              {m.estado === 'atual' ? <span className="num-display text-[11px]">{i + 1}</span> :
               m.estado === 'concluido' ? <CheckCircle2 size={14}/> :
               <span className="num-display text-[11px]">{i + 1}</span>}
            </div>
            <div className="flex items-baseline justify-between gap-4 mb-1">
              <h4 className={`text-sm font-semibold ${m.estado === 'atual' ? 'text-ink' : m.estado === 'concluido' ? 'text-ink' : 'text-granite-500'}`}>
                {m.titulo}
                {m.estado === 'atual' && <span className="ml-2 vx-eyebrow text-ink">· atual</span>}
              </h4>
              {m.data && (
                <span className="vx-eyebrow text-granite-500 shrink-0">{fmtData(m.data)}</span>
              )}
            </div>
            <p className={`text-xs ${m.estado === 'pendente' ? 'text-granite-400 italic' : 'text-granite-600'}`}>
              {m.detalhe}
            </p>
            {m.acao && (
              <div className="mt-2">
                {m.acao.to ? (
                  <Link to={m.acao.to} className="text-xs uppercase tracking-wider font-mono text-ink hover:text-ink/70 inline-flex items-center gap-1">
                    {m.acao.label} →
                  </Link>
                ) : (
                  <a href={m.acao.hash} className="text-xs uppercase tracking-wider font-mono text-ink hover:text-ink/70 inline-flex items-center gap-1">
                    {m.acao.label} →
                  </a>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
