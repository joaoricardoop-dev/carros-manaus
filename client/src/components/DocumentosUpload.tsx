import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Paperclip, Trash2, Download, FileText, FileImage, File as FileIcon, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { fmtData } from '@/lib/format';

interface Doc {
  id: number;
  tipo: string;
  nome: string;
  url: string;
  mimeType?: string | null;
  tamanhoBytes?: number | null;
  observacoes?: string | null;
  createdAt: string;
}

interface Props {
  /** ID do recurso pai (veículo ou cliente). */
  ownerId: number;
  /** "veiculos" ou "clientes" — usado para montar URL `/api/{kind}/:id/documentos`. */
  kind: 'veiculos' | 'clientes';
  /** Tipos sugeridos no select. */
  tipos: string[];
  /** Título da seção. */
  titulo?: string;
  /**
   * Se informado, a LISTA exibida mostra só documentos desses tipos.
   * O upload e a deleção continuam atingindo o mesmo store compartilhado —
   * então um doc subido aqui aparece também nas outras seções do mesmo veículo
   * (que compartilham a queryKey) e vice-versa.
   */
  filtroTipos?: string[];
  /** Texto custom do estado vazio. */
  vazioTexto?: string;
}

const ICONS: Record<string, React.ElementType> = {
  pdf: FileText,
  image: FileImage,
  default: FileIcon,
};

function pickIcon(doc: Doc) {
  if (doc.mimeType?.startsWith('image/')) return ICONS.image;
  if (doc.mimeType?.includes('pdf')) return ICONS.pdf;
  if (doc.nome.match(/\.(jpe?g|png|webp|gif|heic)$/i)) return ICONS.image;
  if (doc.nome.match(/\.pdf$/i)) return ICONS.pdf;
  return ICONS.default;
}

function fmtBytes(n: number | null | undefined) {
  if (!n) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentosUpload({ ownerId, kind, tipos, titulo = 'Documentos', filtroTipos, vazioTexto }: Props) {
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [tipoSel, setTipoSel] = useState(tipos[0] ?? 'outro');
  const [observacoes, setObservacoes] = useState('');

  const baseUrl = `/api/${kind}/${ownerId}/documentos`;
  // queryKey compartilhada por TODAS as instâncias do mesmo veículo/cliente —
  // garante que um upload aqui invalide e atualize as outras seções também.
  const queryKey = [kind, ownerId, 'documentos'];

  const { data: todosDocs = [] } = useQuery({
    queryKey,
    queryFn: () => api.get<Doc[]>(baseUrl),
  });

  // A lista exibida pode ser um recorte por tipo, mas o store é o mesmo
  const docs = filtroTipos && filtroTipos.length
    ? todosDocs.filter((d) => filtroTipos.includes(d.tipo))
    : todosDocs;

  const upload = useMutation({
    mutationFn: (files: FileList) => {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('arquivos', f));
      fd.append('tipo', tipoSel);
      if (observacoes) fd.append('observacoes', observacoes);
      return api.upload(baseUrl, fd);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey });
      setObservacoes('');
      if (inputRef.current) inputRef.current.value = '';
    },
  });

  const del = useMutation({
    mutationFn: (id: number) => api.del(`${baseUrl}/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey }),
  });

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4 pb-2 border-b border-granite-200">
        <div className="vx-eyebrow">{titulo} · {docs.length}</div>
      </div>

      {/* Upload bar */}
      <div className="grid lg:grid-cols-[180px_1fr_auto] gap-3 items-end">
        <div>
          <label className="label">Tipo</label>
          <select value={tipoSel} onChange={(e) => setTipoSel(e.target.value)} className="input">
            {tipos.map((t) => <option key={t} value={t} className="bg-bone capitalize">{t.replace(/_/g, ' ')}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Observação (opcional)</label>
          <input value={observacoes} onChange={(e) => setObservacoes(e.target.value)} placeholder="ex: frente e verso, validade até …" className="input"/>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/*,application/pdf"
            onChange={(e) => e.target.files?.length && upload.mutate(e.target.files)}
            className="hidden"
            id={`up-${kind}-${ownerId}`}
          />
          <label htmlFor={`up-${kind}-${ownerId}`} className="btn-ink cursor-pointer">
            {upload.isPending ? <Loader2 size={14} className="animate-spin"/> : <Paperclip size={14}/>}
            {upload.isPending ? 'Enviando…' : 'Anexar arquivos'}
          </label>
        </div>
      </div>

      {/* Lista */}
      {docs.length === 0 ? (
        <div className="text-sm text-granite-500 italic py-6 border border-dashed border-granite-200 rounded-md text-center">
          {vazioTexto ?? 'Nenhum documento anexado. Use o botão acima para subir CNH, comprovantes, contratos, fotos…'}
        </div>
      ) : (
        <ul className="border border-granite-200 rounded-md divide-y divide-granite-200">
          {docs.map((d) => {
            const Icon = pickIcon(d);
            return (
              <li key={d.id} className="flex items-center gap-4 px-4 py-3 hover:bg-granite-50">
                <Icon size={20} className="text-granite-500 shrink-0"/>
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-ink truncate">{d.nome}</div>
                  <div className="text-xs text-granite-500 mt-0.5 flex items-center gap-2">
                    <span className="vx-eyebrow">{d.tipo.replace(/_/g, ' ')}</span>
                    {d.tamanhoBytes && <><span>·</span><span>{fmtBytes(d.tamanhoBytes)}</span></>}
                    <span>·</span><span>{fmtData(d.createdAt)}</span>
                  </div>
                  {d.observacoes && <div className="text-xs text-granite-500 mt-0.5 italic">{d.observacoes}</div>}
                </div>
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="btn-icon" title="Abrir">
                  <Download size={13}/>
                </a>
                <button onClick={() => confirm(`Excluir ${d.nome}?`) && del.mutate(d.id)} className="btn-icon hover:text-danger hover:border-danger" title="Excluir">
                  <Trash2 size={13}/>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
