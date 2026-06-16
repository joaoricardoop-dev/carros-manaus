import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search, Upload, FileText, Image as ImageIcon, FileSpreadsheet, FileVideo,
  File as FileIcon, Trash2, ExternalLink, Filter, X, Calendar, Car, FolderOpen,
  Database, AlertCircle, Check,
} from 'lucide-react';
import { api, type Veiculo } from '@/lib/api';

// ─── Tipos ───────────────────────────────────────────────────────────────────
type DocEnriquecido = {
  id: number;
  veiculoId: number;
  tipo: string;
  nome: string;
  url: string;
  mimeType?: string | null;
  tamanhoBytes?: number | null;
  observacoes?: string | null;
  createdAt: string;
  veiculo: {
    id: number; marca: string; modelo: string;
    placa?: string | null; anoModelo: number; status: string;
  } | null;
};

type DocsResponse = {
  documentos: DocEnriquecido[];
  total: number;
  totalFiltrado: number;
  tamanhoTotalBytes: number;
  tipos: { tipo: string; count: number }[];
  veiculosComDocs: { veiculoId: number; marca: string; modelo: string; placa?: string | null; count: number }[];
};

const TIPOS_PADRAO = [
  'CRLV', 'CRV', 'DUT', 'Nota fiscal', 'Laudo cautelar',
  'Contrato compra', 'Contrato venda', 'Procuração', 'Vistoria DETRAN',
  'Multa', 'IPVA', 'Seguro', 'Outro',
];

// ─── Página ──────────────────────────────────────────────────────────────────
export default function Documentos() {
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [busca, setBusca] = useState('');
  const [veiculoFiltro, setVeiculoFiltro] = useState<number | null>(
    searchParams.get('veiculoId') ? Number(searchParams.get('veiculoId')) : null,
  );
  const [tipoFiltro, setTipoFiltro] = useState<string | null>(null);
  const [modalAberto, setModalAberto] = useState(false);

  // Mantém o filtro de veículo refletido na URL (permite deep-link da página do veículo)
  useEffect(() => {
    const atual = searchParams.get('veiculoId');
    if (veiculoFiltro != null && String(veiculoFiltro) !== atual) {
      setSearchParams({ veiculoId: String(veiculoFiltro) }, { replace: true });
    } else if (veiculoFiltro == null && atual) {
      searchParams.delete('veiculoId');
      setSearchParams(searchParams, { replace: true });
    }
  }, [veiculoFiltro]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (busca) p.set('q', busca);
    if (veiculoFiltro != null) p.set('veiculoId', String(veiculoFiltro));
    if (tipoFiltro) p.set('tipo', tipoFiltro);
    return p.toString();
  }, [busca, veiculoFiltro, tipoFiltro]);

  const { data, isLoading } = useQuery({
    queryKey: ['documentos', query],
    queryFn: () => api.get<DocsResponse>(`/api/documentos${query ? '?' + query : ''}`),
  });

  const { data: veiculos = [] } = useQuery({
    queryKey: ['veiculos-lista-docs'],
    queryFn: () => api.get<Veiculo[]>('/api/veiculos'),
  });

  const remover = useMutation({
    mutationFn: ({ veiculoId, docId }: { veiculoId: number; docId: number }) =>
      api.del(`/api/veiculos/${veiculoId}/documentos/${docId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documentos'] }),
  });

  const limpar = () => { setBusca(''); setVeiculoFiltro(null); setTipoFiltro(null); };
  const temFiltro = !!busca || veiculoFiltro != null || !!tipoFiltro;

  return (
    <div className="px-8 lg:px-12 py-8">

      {/* Cabeçalho */}
      <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
        <div>
          <div className="label-data text-granite-500 mb-1">Cadastros</div>
          <h1 className="vx-h1" style={{ fontSize: 36 }}>Documentos</h1>
          <p className="text-[13px] text-granite-600 mt-1">
            Base central de documentos dos veículos do estoque.
          </p>
        </div>
        <button
          onClick={() => setModalAberto(true)}
          className="btn-ink h-11 px-5"
        >
          <Upload size={15}/> Subir documento
        </button>
      </div>

      {/* Stats */}
      <div className="grid sm:grid-cols-3 gap-3 mb-6">
        <StatCard icon={FolderOpen} label="Documentos" valor={data ? String(data.total) : '—'} sub={data ? `${data.totalFiltrado} no filtro atual` : '—'}/>
        <StatCard icon={Database} label="Tamanho total" valor={data ? fmtTamanho(data.tamanhoTotalBytes) : '—'} sub="todos os arquivos"/>
        <StatCard icon={Car} label="Veículos com docs" valor={data ? String(data.veiculosComDocs.length) : '—'} sub={data ? `de ${veiculos.length} no estoque` : '—'}/>
      </div>

      <div className="grid lg:grid-cols-[280px_1fr] gap-5">

        {/* Sidebar de filtros */}
        <aside className="bg-bone border border-granite-200 rounded-lg p-4 self-start lg:sticky lg:top-4">
          <div className="flex items-center justify-between pb-3 border-b border-granite-200 mb-3">
            <div className="text-[13px] font-bold text-ink flex items-center gap-1.5">
              <Filter size={13}/> Filtros
            </div>
            {temFiltro && (
              <button onClick={limpar} className="text-[11px] text-granite-500 hover:text-danger inline-flex items-center gap-1">
                <X size={11}/> limpar
              </button>
            )}
          </div>

          {/* Busca */}
          <div className="relative mb-4">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-granite-400"/>
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar nome, tipo, placa…"
              className="w-full h-10 pl-9 pr-3 bg-snow border border-granite-200 rounded-md text-[12px] focus:outline-none focus:border-ink focus:bg-bone"
            />
          </div>

          {/* Veículos com docs */}
          <div className="mb-5">
            <div className="text-[10px] uppercase tracking-wider text-granite-500 font-mono font-semibold mb-2">
              Veículo
            </div>
            <button
              onClick={() => setVeiculoFiltro(null)}
              className={`w-full text-left px-2.5 h-8 rounded-md text-[12px] transition-colors flex items-center justify-between ${
                veiculoFiltro == null ? 'bg-ink text-bone' : 'hover:bg-snow text-granite-700'
              }`}
            >
              <span>Todos</span>
              <span className="font-mono text-[10px] opacity-70">{data?.total ?? 0}</span>
            </button>
            <div className="max-h-[280px] overflow-y-auto mt-1 space-y-0.5">
              {data?.veiculosComDocs.map((v) => (
                <button
                  key={v.veiculoId}
                  onClick={() => setVeiculoFiltro(v.veiculoId)}
                  className={`w-full text-left px-2.5 h-8 rounded-md text-[12px] transition-colors flex items-center justify-between ${
                    veiculoFiltro === v.veiculoId ? 'bg-ink text-bone' : 'hover:bg-snow text-granite-700'
                  }`}
                  title={`${v.marca} ${v.modelo}${v.placa ? ' · ' + v.placa : ''}`}
                >
                  <span className="truncate">{v.marca} {v.modelo}</span>
                  <span className="font-mono text-[10px] opacity-70 shrink-0">{v.count}</span>
                </button>
              ))}
              {(!data || data.veiculosComDocs.length === 0) && (
                <div className="text-[11px] text-granite-400 py-2 px-2">Nenhum veículo com docs.</div>
              )}
            </div>
          </div>

          {/* Tipos */}
          {data && data.tipos.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-granite-500 font-mono font-semibold mb-2">
                Tipo
              </div>
              <button
                onClick={() => setTipoFiltro(null)}
                className={`w-full text-left px-2.5 h-8 rounded-md text-[12px] transition-colors flex items-center justify-between ${
                  tipoFiltro == null ? 'bg-ink text-bone' : 'hover:bg-snow text-granite-700'
                }`}
              >
                <span>Todos</span>
                <span className="font-mono text-[10px] opacity-70">{data.total}</span>
              </button>
              <div className="mt-1 space-y-0.5">
                {data.tipos.map((t) => (
                  <button
                    key={t.tipo}
                    onClick={() => setTipoFiltro(t.tipo)}
                    className={`w-full text-left px-2.5 h-8 rounded-md text-[12px] transition-colors flex items-center justify-between ${
                      tipoFiltro === t.tipo ? 'bg-ink text-bone' : 'hover:bg-snow text-granite-700'
                    }`}
                  >
                    <span className="truncate capitalize">{t.tipo}</span>
                    <span className="font-mono text-[10px] opacity-70 shrink-0">{t.count}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Lista de documentos */}
        <main>
          {isLoading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="bg-bone border border-granite-200 rounded-lg h-32 animate-pulse"/>
              ))}
            </div>
          ) : !data || data.documentos.length === 0 ? (
            <EmptyState
              vazio={data?.total === 0}
              onUpload={() => setModalAberto(true)}
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.documentos.map((d) => (
                <CardDoc
                  key={d.id}
                  d={d}
                  onRemover={() => {
                    if (confirm(`Remover "${d.nome}"? Essa ação não pode ser desfeita.`)) {
                      remover.mutate({ veiculoId: d.veiculoId, docId: d.id });
                    }
                  }}
                />
              ))}
            </div>
          )}
        </main>
      </div>

      {modalAberto && (
        <ModalUpload
          veiculos={veiculos}
          veiculoIdInicial={veiculoFiltro}
          onClose={() => setModalAberto(false)}
          onSuccess={() => {
            setModalAberto(false);
            qc.invalidateQueries({ queryKey: ['documentos'] });
          }}
        />
      )}
    </div>
  );
}

// ─── StatCard ────────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, valor, sub }: { icon: React.ElementType; label: string; valor: string; sub: string }) {
  return (
    <div className="bg-bone border border-granite-200 rounded-lg p-4 flex items-center gap-4">
      <div className="w-10 h-10 rounded-md bg-snow grid place-items-center text-granite-700 shrink-0">
        <Icon size={18}/>
      </div>
      <div className="min-w-0">
        <div className="text-[20px] font-bold text-ink leading-none tracking-tight">{valor}</div>
        <div className="text-[12px] text-granite-700 font-medium mt-1">{label}</div>
        <div className="text-[10px] text-granite-500 mt-0.5 leading-snug truncate">{sub}</div>
      </div>
    </div>
  );
}

// ─── Card do documento ──────────────────────────────────────────────────────
function CardDoc({ d, onRemover }: { d: DocEnriquecido; onRemover: () => void }) {
  const { icon: Icon, cor } = iconePorMime(d.mimeType, d.nome);
  return (
    <div className="bg-bone border border-granite-200 rounded-lg p-4 hover:border-ink/40 hover:shadow-2 transition-all group">
      <div className="flex items-start gap-3 mb-3">
        <div
          className="w-11 h-11 rounded-md grid place-items-center text-bone shrink-0"
          style={{ backgroundColor: cor }}
        >
          <Icon size={20}/>
        </div>
        <div className="flex-1 min-w-0">
          <a
            href={d.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-[13px] font-semibold text-ink hover:underline truncate leading-snug"
            title={d.nome}
          >
            {d.nome}
          </a>
          <div className="text-[11px] text-granite-500 mt-0.5">
            {fmtTamanho(d.tamanhoBytes ?? 0)} · {new Date(d.createdAt).toLocaleDateString('pt-BR')}
          </div>
        </div>
        <button
          onClick={onRemover}
          className="opacity-0 group-hover:opacity-100 w-8 h-8 rounded-md hover:bg-danger/10 text-granite-400 hover:text-danger grid place-items-center transition-all shrink-0"
          aria-label="Remover"
        >
          <Trash2 size={13}/>
        </button>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap mb-3">
        <span
          className="inline-flex items-center px-2 h-5 rounded-full text-[10px] font-bold uppercase tracking-wider"
          style={{ backgroundColor: 'rgba(0, 143, 92, 0.12)', color: '#014734' }}
        >
          {d.tipo}
        </span>
        {d.observacoes && (
          <span className="text-[10px] text-granite-500 italic truncate max-w-[180px]" title={d.observacoes}>
            "{d.observacoes}"
          </span>
        )}
      </div>

      {d.veiculo && (
        <Link
          to={`/admin/v/${d.veiculo.id}`}
          className="flex items-center gap-2 pt-3 border-t border-granite-100 text-[11px] text-granite-700 hover:text-ink group/v"
        >
          <Car size={11} className="text-granite-400 group-hover/v:text-ink"/>
          <span className="font-medium truncate flex-1">{d.veiculo.marca} {d.veiculo.modelo}</span>
          {d.veiculo.placa && (
            <span className="font-mono text-[10px] tracking-wider text-granite-500">{d.veiculo.placa}</span>
          )}
          <ExternalLink size={10} className="text-granite-400 opacity-0 group-hover/v:opacity-100"/>
        </Link>
      )}
    </div>
  );
}

// ─── EmptyState ──────────────────────────────────────────────────────────────
function EmptyState({ vazio, onUpload }: { vazio: boolean; onUpload: () => void }) {
  return (
    <div className="bg-bone border border-dashed border-granite-300 rounded-lg py-16 text-center px-6">
      <div className="w-14 h-14 mx-auto rounded-full bg-snow grid place-items-center mb-4">
        <FolderOpen size={24} className="text-granite-400"/>
      </div>
      <h3 className="text-[16px] font-bold text-ink mb-1">
        {vazio ? 'Nenhum documento na base' : 'Nenhum documento com esses filtros'}
      </h3>
      <p className="text-[13px] text-granite-600 max-w-md mx-auto mb-5">
        {vazio
          ? 'Comece subindo o CRLV, laudo cautelar, nota fiscal e contratos dos seus veículos.'
          : 'Tente remover algum filtro pra ampliar a busca.'}
      </p>
      <button onClick={onUpload} className="btn-ink h-11 px-5">
        <Upload size={14}/> Subir primeiro documento
      </button>
    </div>
  );
}

// ─── Modal de upload ─────────────────────────────────────────────────────────
function ModalUpload({
  veiculos, veiculoIdInicial, onClose, onSuccess,
}: {
  veiculos: Veiculo[];
  veiculoIdInicial: number | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [veiculoId, setVeiculoId] = useState<string>(veiculoIdInicial ? String(veiculoIdInicial) : '');
  const [tipo, setTipo] = useState('CRLV');
  const [observacoes, setObservacoes] = useState('');
  const [arquivos, setArquivos] = useState<FileList | null>(null);
  const [erro, setErro] = useState('');

  const subir = useMutation({
    mutationFn: async () => {
      if (!veiculoId) throw new Error('Selecione um veículo');
      if (!arquivos || arquivos.length === 0) throw new Error('Adicione pelo menos 1 arquivo');
      const fd = new FormData();
      Array.from(arquivos).forEach((f) => fd.append('arquivos', f));
      fd.append('tipo', tipo);
      if (observacoes) fd.append('observacoes', observacoes);
      return api.upload(`/api/veiculos/${veiculoId}/documentos`, fd);
    },
    onSuccess,
    onError: (err: any) => setErro(err?.message || 'Erro ao subir'),
  });

  return (
    <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-bone rounded-xl shadow-4 max-w-[560px] w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-bone border-b border-granite-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-ink">Subir documento</h2>
          <button onClick={onClose} className="w-9 h-9 grid place-items-center rounded-md hover:bg-snow text-granite-500 hover:text-ink">
            <X size={18}/>
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Veículo */}
          <div>
            <label className="text-[12px] text-granite-600 font-medium block mb-1.5">Veículo de destino *</label>
            <select
              value={veiculoId}
              onChange={(e) => setVeiculoId(e.target.value)}
              className="w-full h-10 px-3 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
            >
              <option value="">— Selecione —</option>
              {veiculos.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.marca} {v.modelo} {v.placa ? `· ${v.placa}` : ''} {v.versao ? `(${v.versao})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Tipo */}
          <div>
            <label className="text-[12px] text-granite-600 font-medium block mb-1.5">Tipo do documento *</label>
            <div className="flex flex-wrap gap-1.5">
              {TIPOS_PADRAO.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTipo(t)}
                  className={`h-8 px-3 rounded-md text-[12px] font-medium transition-colors border ${
                    tipo === t
                      ? 'bg-ink text-bone border-ink'
                      : 'bg-bone text-granite-700 border-granite-200 hover:border-granite-400'
                  }`}
                >
                  {tipo === t && <Check size={11} strokeWidth={3} className="inline mr-1"/>}
                  {t}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              placeholder="Ou digite um tipo personalizado"
              className="w-full h-10 px-3 mt-2 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
            />
          </div>

          {/* Arquivos */}
          <div>
            <label className="text-[12px] text-granite-600 font-medium block mb-1.5">Arquivo(s) *</label>
            <label className="block p-6 border-2 border-dashed border-granite-300 rounded-md text-center cursor-pointer hover:border-ink hover:bg-snow transition-colors">
              <Upload size={24} className="mx-auto text-granite-400 mb-2"/>
              <div className="text-[13px] font-medium text-ink">
                {arquivos && arquivos.length > 0
                  ? `${arquivos.length} arquivo${arquivos.length > 1 ? 's' : ''} selecionado${arquivos.length > 1 ? 's' : ''}`
                  : 'Clique pra escolher ou arraste arquivos'}
              </div>
              <div className="text-[11px] text-granite-500 mt-1">PDF, imagens, planilhas — até 10MB cada · max 10 arquivos</div>
              <input
                type="file"
                multiple
                onChange={(e) => setArquivos(e.target.files)}
                className="hidden"
                accept="application/pdf,image/*,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.doc,.docx"
              />
            </label>
            {arquivos && arquivos.length > 0 && (
              <ul className="mt-2 space-y-1 text-[11px] text-granite-600">
                {Array.from(arquivos).map((f) => (
                  <li key={f.name} className="flex items-center gap-2 truncate">
                    <FileIcon size={11} className="text-granite-400 shrink-0"/>
                    <span className="truncate">{f.name}</span>
                    <span className="text-granite-400 shrink-0 font-mono">{fmtTamanho(f.size)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Observações */}
          <div>
            <label className="text-[12px] text-granite-600 font-medium block mb-1.5">Observações (opcional)</label>
            <input
              type="text"
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ex: documento original com o dono anterior"
              className="w-full h-10 px-3 bg-snow border border-granite-200 rounded-md text-[13px] focus:outline-none focus:border-ink focus:bg-bone"
            />
          </div>

          {erro && (
            <div className="flex items-start gap-2 p-3 rounded-md bg-danger/5 border border-danger/30 text-[13px] text-danger-deep">
              <AlertCircle size={14} className="shrink-0 mt-0.5"/>
              {erro}
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-bone border-t border-granite-200 px-6 py-4 flex justify-end gap-2">
          <button onClick={onClose} className="h-10 px-4 rounded-md border border-granite-200 hover:border-ink text-[13px] text-granite-700 hover:text-ink">
            Cancelar
          </button>
          <button
            onClick={() => subir.mutate()}
            disabled={subir.isPending}
            className="btn-ink h-10 px-5 disabled:opacity-60"
          >
            {subir.isPending ? 'Subindo…' : (<><Upload size={14}/> Subir documento</>)}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function fmtTamanho(bytes: number) {
  if (!bytes) return '—';
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function iconePorMime(mime?: string | null, nome?: string): { icon: React.ElementType; cor: string } {
  const m = (mime ?? '').toLowerCase();
  const ext = (nome?.split('.').pop() ?? '').toLowerCase();
  if (m.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'heic', 'gif'].includes(ext)) {
    return { icon: ImageIcon, cor: '#1A4A5E' }; // river
  }
  if (m.includes('pdf') || ext === 'pdf') {
    return { icon: FileText, cor: '#A6172B' };
  }
  if (m.includes('spreadsheet') || m.includes('excel') || ['xls', 'xlsx', 'csv'].includes(ext)) {
    return { icon: FileSpreadsheet, cor: '#014734' };
  }
  if (m.startsWith('video/') || ['mp4', 'mov', 'avi'].includes(ext)) {
    return { icon: FileVideo, cor: '#7A6500' };
  }
  return { icon: FileIcon, cor: '#424245' };
}
