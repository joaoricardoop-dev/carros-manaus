import { useEffect, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileText, Save, Eye, RotateCcw, Check, Plus, AlertCircle, ChevronRight, Info,
  X, Loader2, Download, FileSignature, Stamp, Upload, Trash2, Image as ImageIcon,
} from 'lucide-react';
import { api } from '@/lib/api';
import { fmtData } from '@/lib/format';

// ─── Tipos ───────────────────────────────────────────────────────────────────
type Template = {
  id: number;
  tipo: string;
  nome: string;
  corpo: string;
  atualizadoEm: string;
};
type VarGrupo = {
  grupo: string;
  itens: { chave: string; desc: string }[];
};
type TemplatesResp = {
  templates: Template[];
  variaveis: VarGrupo[];
};

type Aba = 'modelos' | 'papel';

export default function ContratosTemplates() {
  const qc = useQueryClient();
  const [aba, setAba] = useState<Aba>('modelos');
  const [selId, setSelId] = useState<number | null>(null);
  const [corpo, setCorpo] = useState('');
  const [nome, setNome] = useState('');
  const [dirty, setDirty] = useState(false);
  const [flash, setFlash] = useState<{ tipo: 'ok' | 'erro'; msg: string } | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['contrato-templates'],
    queryFn: () => api.get<TemplatesResp>('/api/contrato-templates'),
  });

  const templates = data?.templates ?? [];
  const variaveis = data?.variaveis ?? [];
  const sel = templates.find((t) => t.id === selId) ?? null;

  // Seleciona o primeiro ao carregar
  useEffect(() => {
    if (selId == null && templates.length) selecionar(templates[0]);
  }, [templates.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 3000);
    return () => clearTimeout(t);
  }, [flash]);

  function selecionar(t: Template) {
    if (dirty && !confirm('Você tem alterações não salvas. Trocar de template e descartar?')) return;
    setSelId(t.id);
    setCorpo(t.corpo);
    setNome(t.nome);
    setDirty(false);
  }

  const salvar = useMutation({
    mutationFn: () => api.put<Template>(`/api/contrato-templates/${selId}`, { nome, corpo }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contrato-templates'] });
      setDirty(false);
      setFlash({ tipo: 'ok', msg: 'Template salvo.' });
    },
    onError: (e: any) => setFlash({ tipo: 'erro', msg: e?.message || 'Erro ao salvar' }),
  });

  const resetar = useMutation({
    mutationFn: () => api.post<Template>(`/api/contrato-templates/${selId}/reset`, {}),
    onSuccess: (t) => {
      qc.invalidateQueries({ queryKey: ['contrato-templates'] });
      setCorpo(t.corpo);
      setNome(t.nome);
      setDirty(false);
      setFlash({ tipo: 'ok', msg: 'Template restaurado ao padrão.' });
    },
    onError: (e: any) => setFlash({ tipo: 'erro', msg: e?.message || 'Erro ao restaurar' }),
  });

  const preview = async () => {
    if (selId == null) return;
    setPreviewLoading(true);
    try {
      const { html } = await api.post<{ html: string }>(`/api/contrato-templates/${selId}/preview-html`, { corpo });
      setPreviewHtml(html);
    } catch (e: any) {
      setFlash({ tipo: 'erro', msg: e?.message || 'Erro no preview' });
    } finally {
      setPreviewLoading(false);
    }
  };

  const fecharPreview = () => setPreviewHtml(null);

  // Baixa o PDF (gera via POST e força download)
  const baixarPdf = async () => {
    if (selId == null) return;
    try {
      const url = await api.pdfUrlPost(`/api/contrato-templates/${selId}/preview`, { corpo });
      const a = document.createElement('a');
      a.href = url;
      a.download = `preview-${sel?.tipo ?? 'contrato'}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (e: any) {
      setFlash({ tipo: 'erro', msg: e?.message || 'Erro ao baixar PDF' });
    }
  };

  // Insere {{variável}} na posição do cursor
  function inserirVar(chave: string) {
    const ta = textareaRef.current;
    const token = `{{${chave}}}`;
    if (!ta) { setCorpo((c) => c + token); setDirty(true); return; }
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const novo = corpo.slice(0, start) + token + corpo.slice(end);
    setCorpo(novo);
    setDirty(true);
    // Reposiciona o cursor após o token inserido
    requestAnimationFrame(() => {
      ta.focus();
      const pos = start + token.length;
      ta.setSelectionRange(pos, pos);
    });
  }

  return (
    <div className="px-8 lg:px-12 py-8">
      {/* Cabeçalho */}
      <div className="mb-5">
        <div className="label-data text-granite-500 mb-1">Cadastros</div>
        <h1 className="vx-h1" style={{ fontSize: 36 }}>Contratos</h1>
        <p className="text-[13px] text-granite-600 mt-1">
          Edite o texto dos contratos e o papel timbrado (logo, cabeçalho e rodapé).
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-granite-200">
        <button
          onClick={() => setAba('modelos')}
          className={`px-4 h-10 text-[13px] font-medium inline-flex items-center gap-2 border-b-2 -mb-px transition-colors ${
            aba === 'modelos' ? 'border-ink text-ink' : 'border-transparent text-granite-500 hover:text-ink'
          }`}
        >
          <FileSignature size={14}/> Modelos
        </button>
        <button
          onClick={() => setAba('papel')}
          className={`px-4 h-10 text-[13px] font-medium inline-flex items-center gap-2 border-b-2 -mb-px transition-colors ${
            aba === 'papel' ? 'border-ink text-ink' : 'border-transparent text-granite-500 hover:text-ink'
          }`}
        >
          <Stamp size={14}/> Papel timbrado
        </button>
      </div>

      {flash && (
        <div
          className={`mb-4 flex items-center gap-2 p-3 rounded-md text-[13px] font-medium ${flash.tipo === 'erro' ? 'bg-danger/5 border border-danger/30' : ''}`}
          style={flash.tipo === 'ok' ? { backgroundColor: 'rgba(0,143,92,0.1)', color: 'var(--cm-green-deep)' } : { color: 'var(--vx-danger)' }}
        >
          {flash.tipo === 'ok' ? <Check size={15} strokeWidth={3}/> : <AlertCircle size={15}/>}
          {flash.msg}
        </div>
      )}

      {aba === 'papel' && <PapelTimbradoPanel onFlash={setFlash}/>}

      {aba === 'modelos' && (isLoading ? (
        <div className="h-96 bg-bone border border-granite-200 rounded-lg animate-pulse"/>
      ) : (
        <div className="grid lg:grid-cols-[220px_1fr_240px] gap-4">

          {/* Lista de templates */}
          <aside className="bg-bone border border-granite-200 rounded-lg p-2 self-start">
            <div className="px-2 py-2 text-[10px] uppercase tracking-wider text-granite-500 font-mono font-semibold">
              Modelos ({templates.length})
            </div>
            <div className="space-y-0.5">
              {templates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => selecionar(t)}
                  className={`w-full text-left px-2.5 py-2 rounded-md transition-colors flex items-center gap-2 ${
                    selId === t.id ? 'bg-ink text-bone' : 'hover:bg-snow text-granite-700'
                  }`}
                >
                  <FileText size={14} className="shrink-0 opacity-70"/>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-medium truncate">{t.nome}</div>
                    <div className={`text-[10px] truncate ${selId === t.id ? 'text-bone/60' : 'text-granite-400'}`}>
                      {fmtData(t.atualizadoEm)}
                    </div>
                  </div>
                  {selId === t.id && <ChevronRight size={12}/>}
                </button>
              ))}
            </div>
          </aside>

          {/* Editor */}
          <main className="bg-bone border border-granite-200 rounded-lg overflow-hidden flex flex-col min-h-[600px]">
            {/* Toolbar */}
            <div className="border-b border-granite-200 p-4 flex items-center justify-between gap-3 flex-wrap">
              <input
                value={nome}
                onChange={(e) => { setNome(e.target.value); setDirty(true); }}
                className="text-[15px] font-bold text-ink bg-transparent focus:outline-none focus:bg-snow rounded px-2 py-1 -ml-2 min-w-[200px] flex-1"
                placeholder="Nome do template"
              />
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { if (confirm('Restaurar este template ao texto padrão de fábrica?')) resetar.mutate(); }}
                  disabled={resetar.isPending}
                  className="h-9 px-3 rounded-md border border-granite-200 hover:border-ink text-[12px] text-granite-700 hover:text-ink inline-flex items-center gap-1.5 transition-colors"
                  title="Restaurar ao padrão"
                >
                  <RotateCcw size={13}/> Padrão
                </button>
                <button
                  onClick={preview}
                  disabled={previewLoading}
                  className="h-9 px-3 rounded-md border border-granite-300 hover:border-ink text-[12px] font-medium text-ink inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  {previewLoading ? <Loader2 size={13} className="animate-spin"/> : <Eye size={13}/>}
                  {previewLoading ? 'Gerando…' : 'Pré-visualizar PDF'}
                </button>
                <button
                  onClick={() => salvar.mutate()}
                  disabled={!dirty || salvar.isPending}
                  className="btn-ink h-9 px-4 text-[12px] disabled:opacity-50"
                >
                  <Save size={13}/> {salvar.isPending ? 'Salvando…' : dirty ? 'Salvar' : 'Salvo'}
                </button>
              </div>
            </div>

            {/* Textarea */}
            <textarea
              ref={textareaRef}
              value={corpo}
              onChange={(e) => { setCorpo(e.target.value); setDirty(true); }}
              spellCheck={false}
              className="flex-1 w-full p-5 text-[13px] leading-relaxed text-ink bg-bone focus:outline-none resize-none font-mono"
              style={{ fontFamily: 'ui-monospace, "SF Mono", Menlo, monospace', tabSize: 2 }}
              placeholder="Digite o corpo do contrato…"
            />

            {/* Rodapé com dica de sintaxe */}
            <div className="border-t border-granite-200 px-5 py-3 bg-snow/50 flex items-start gap-2">
              <Info size={13} className="text-granite-400 shrink-0 mt-0.5"/>
              <div className="text-[11px] text-granite-600 leading-relaxed">
                <code className="bg-granite-100 px-1 rounded">## Título</code> vira cláusula em negrito ·
                <code className="bg-granite-100 px-1 rounded ml-1">{'{{variável}}'}</code> é substituída pelos dados ·
                linha em branco vira espaçamento. Cabeçalho, rodapé e assinaturas são automáticos.
              </div>
            </div>
          </main>

          {/* Paleta de variáveis */}
          <aside className="bg-bone border border-granite-200 rounded-lg p-3 self-start lg:sticky lg:top-4 max-h-[calc(100vh-40px)] overflow-y-auto">
            <div className="px-1 py-1 mb-2 text-[10px] uppercase tracking-wider text-granite-500 font-mono font-semibold">
              Variáveis · clique pra inserir
            </div>
            <div className="space-y-4">
              {variaveis.map((g) => (
                <div key={g.grupo}>
                  <div className="text-[11px] font-bold text-ink mb-1.5">{g.grupo}</div>
                  <div className="space-y-0.5">
                    {g.itens.map((v) => (
                      <button
                        key={v.chave}
                        onClick={() => inserirVar(v.chave)}
                        className="w-full text-left px-2 py-1.5 rounded-md hover:bg-snow transition-colors group"
                        title={`Inserir {{${v.chave}}}`}
                      >
                        <div className="flex items-center gap-1.5">
                          <Plus size={10} className="text-granite-300 group-hover:text-ink shrink-0"/>
                          <code className="text-[11px] text-ink truncate" style={{ fontFamily: 'ui-monospace, monospace' }}>
                            {v.chave}
                          </code>
                        </div>
                        <div className="text-[10px] text-granite-500 pl-4 truncate">{v.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      ))}

      {/* Modal de preview (HTML inline — renderiza em qualquer ambiente) */}
      {previewHtml && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={fecharPreview}>
          <div className="bg-bone rounded-xl shadow-4 w-full max-w-[860px] h-[90vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-granite-200 px-5 py-3 flex items-center justify-between">
              <div className="text-[15px] font-bold text-ink flex items-center gap-2">
                <Eye size={15}/> Pré-visualização — {sel?.nome}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={baixarPdf}
                  className="h-9 px-3 rounded-md border border-granite-200 hover:border-ink text-[12px] text-granite-700 hover:text-ink inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download size={13}/> Baixar PDF
                </button>
                <button onClick={fecharPreview} className="w-9 h-9 grid place-items-center rounded-md hover:bg-snow text-granite-500 hover:text-ink">
                  <X size={18}/>
                </button>
              </div>
            </div>
            <iframe
              srcDoc={previewHtml}
              title="Pré-visualização do contrato"
              className="flex-1 w-full bg-granite-100"
              sandbox=""
            />
            <div className="border-t border-granite-200 px-5 py-2 bg-snow/50 text-[11px] text-granite-500">
              Preview com dados reais da 1ª venda (ou exemplo se não houver venda registrada). As alterações ainda não salvas estão refletidas. O PDF tem a mesma estrutura.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// PAINEL: PAPEL TIMBRADO
// ═══════════════════════════════════════════════════════════════════════════
type PapelTimbrado = {
  logoUrl: string | null;
  mostrarLogo: boolean;
  empresa: {
    nome: string; razaoSocial: string; cnpj: string;
    endereco: string; cidade: string; cep: string; telefone: string; email: string;
  };
  rodapeTexto: string;
};

function PapelTimbradoPanel({ onFlash }: { onFlash: (f: { tipo: 'ok' | 'erro'; msg: string }) => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<PapelTimbrado | null>(null);
  const [dirty, setDirty] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const { data } = useQuery({
    queryKey: ['papel-timbrado'],
    queryFn: () => api.get<PapelTimbrado>('/api/papel-timbrado'),
  });
  useEffect(() => { if (data && !form) setForm(data); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const salvar = useMutation({
    mutationFn: () => api.put<PapelTimbrado>('/api/papel-timbrado', form),
    onSuccess: (d) => {
      qc.setQueryData(['papel-timbrado'], d);
      setForm(d);
      setDirty(false);
      onFlash({ tipo: 'ok', msg: 'Papel timbrado salvo.' });
    },
    onError: (e: any) => onFlash({ tipo: 'erro', msg: e?.message || 'Erro ao salvar' }),
  });

  const resetar = useMutation({
    mutationFn: () => api.post<PapelTimbrado>('/api/papel-timbrado/reset', {}),
    onSuccess: (d) => { qc.setQueryData(['papel-timbrado'], d); setForm(d); setDirty(false); onFlash({ tipo: 'ok', msg: 'Restaurado ao padrão.' }); },
  });

  const subirLogo = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append('logo', file);
      return api.upload<PapelTimbrado>('/api/papel-timbrado/logo', fd);
    },
    onSuccess: (d) => { qc.setQueryData(['papel-timbrado'], d); setForm(d); setDirty(false); onFlash({ tipo: 'ok', msg: 'Logo enviado.' }); },
    onError: (e: any) => onFlash({ tipo: 'erro', msg: e?.message || 'Erro ao subir logo' }),
  });

  const removerLogo = useMutation({
    mutationFn: () => api.del<PapelTimbrado>('/api/papel-timbrado/logo'),
    onSuccess: (d) => { qc.setQueryData(['papel-timbrado'], d); setForm(d); setDirty(false); },
  });

  if (!form) return <div className="h-96 bg-bone border border-granite-200 rounded-lg animate-pulse"/>;

  const upd = (patch: Partial<PapelTimbrado>) => { setForm({ ...form, ...patch }); setDirty(true); };
  const updEmp = (patch: Partial<PapelTimbrado['empresa']>) => { setForm({ ...form, empresa: { ...form.empresa, ...patch } }); setDirty(true); };

  const preview = async () => {
    setPreviewLoading(true);
    try {
      // Usa o template "compra-venda" (id 1) com o papel em edição
      const { html } = await api.post<{ html: string }>('/api/contrato-templates/1/preview-html', { papel: form });
      setPreviewHtml(html);
    } catch (e: any) {
      onFlash({ tipo: 'erro', msg: e?.message || 'Erro no preview' });
    } finally {
      setPreviewLoading(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-5 max-w-[1100px]">

      {/* Coluna esquerda: form */}
      <div className="space-y-5">

        {/* Logo */}
        <section className="bg-bone border border-granite-200 rounded-lg p-5">
          <h2 className="text-[15px] font-bold text-ink mb-1 flex items-center gap-2"><ImageIcon size={15}/> Logo</h2>
          <p className="text-[12px] text-granite-500 mb-4">PNG ou JPG. Aparece no canto superior esquerdo do contrato.</p>

          <div className="flex items-center gap-4">
            <div className="w-32 h-20 rounded-md border border-granite-200 bg-snow grid place-items-center overflow-hidden shrink-0">
              {form.logoUrl ? (
                <img src={form.logoUrl} alt="logo" className="max-w-full max-h-full object-contain"/>
              ) : (
                <span className="text-[10px] text-granite-400 uppercase tracking-wider">sem logo</span>
              )}
            </div>
            <div className="flex-1">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && subirLogo.mutate(e.target.files[0])}
              />
              <button
                onClick={() => logoInputRef.current?.click()}
                disabled={subirLogo.isPending}
                className="btn-ink h-9 px-4 text-[12px]"
              >
                {subirLogo.isPending ? <Loader2 size={13} className="animate-spin"/> : <Upload size={13}/>}
                {form.logoUrl ? 'Trocar logo' : 'Subir logo'}
              </button>
              {form.logoUrl && (
                <button onClick={() => removerLogo.mutate()} className="ml-2 h-9 px-3 text-[12px] text-granite-600 hover:text-danger inline-flex items-center gap-1.5">
                  <Trash2 size={12}/> Remover
                </button>
              )}
            </div>
          </div>

          {form.logoUrl && (
            <label className="flex items-center gap-2 mt-4 text-[13px] text-granite-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.mostrarLogo}
                onChange={(e) => upd({ mostrarLogo: e.target.checked })}
                className="w-4 h-4 accent-ink"
              />
              Usar o logo no cabeçalho (desmarcado = mostra o nome em texto)
            </label>
          )}
        </section>

        {/* Cabeçalho — dados da empresa */}
        <section className="bg-bone border border-granite-200 rounded-lg p-5">
          <h2 className="text-[15px] font-bold text-ink mb-4">Dados do cabeçalho</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <Campo label="Nome (wordmark)" span={2}><input value={form.empresa.nome} onChange={(e) => updEmp({ nome: e.target.value })} className="inp"/></Campo>
            <Campo label="Razão social" span={2}><input value={form.empresa.razaoSocial} onChange={(e) => updEmp({ razaoSocial: e.target.value })} className="inp"/></Campo>
            <Campo label="CNPJ"><input value={form.empresa.cnpj} onChange={(e) => updEmp({ cnpj: e.target.value })} className="inp"/></Campo>
            <Campo label="Telefone"><input value={form.empresa.telefone} onChange={(e) => updEmp({ telefone: e.target.value })} className="inp"/></Campo>
            <Campo label="Endereço" span={2}><input value={form.empresa.endereco} onChange={(e) => updEmp({ endereco: e.target.value })} className="inp"/></Campo>
            <Campo label="Cidade/UF"><input value={form.empresa.cidade} onChange={(e) => updEmp({ cidade: e.target.value })} className="inp"/></Campo>
            <Campo label="CEP"><input value={form.empresa.cep} onChange={(e) => updEmp({ cep: e.target.value })} className="inp"/></Campo>
            <Campo label="E-mail" span={2}><input value={form.empresa.email} onChange={(e) => updEmp({ email: e.target.value })} className="inp"/></Campo>
          </div>
        </section>

        {/* Rodapé */}
        <section className="bg-bone border border-granite-200 rounded-lg p-5">
          <h2 className="text-[15px] font-bold text-ink mb-1">Rodapé</h2>
          <p className="text-[12px] text-granite-500 mb-3">
            Variáveis: <code className="bg-snow px-1 rounded">{'{{empresa.nome}}'}</code> <code className="bg-snow px-1 rounded">{'{{empresa.razaoSocial}}'}</code> <code className="bg-snow px-1 rounded">{'{{pagina}}'}</code> <code className="bg-snow px-1 rounded">{'{{total}}'}</code>
          </p>
          <input value={form.rodapeTexto} onChange={(e) => upd({ rodapeTexto: e.target.value })} className="inp"/>
        </section>

        {/* Ações */}
        <div className="flex items-center gap-2">
          <button onClick={() => salvar.mutate()} disabled={!dirty || salvar.isPending} className="btn-ink h-10 px-5 disabled:opacity-50">
            <Save size={14}/> {salvar.isPending ? 'Salvando…' : dirty ? 'Salvar' : 'Salvo'}
          </button>
          <button onClick={preview} disabled={previewLoading} className="h-10 px-4 rounded-md border border-granite-300 hover:border-ink text-[13px] font-medium text-ink inline-flex items-center gap-1.5 disabled:opacity-60">
            {previewLoading ? <Loader2 size={13} className="animate-spin"/> : <Eye size={14}/>} Pré-visualizar
          </button>
          <button onClick={() => { if (confirm('Restaurar o papel timbrado ao padrão?')) resetar.mutate(); }} className="h-10 px-3 rounded-md text-[12px] text-granite-600 hover:text-ink inline-flex items-center gap-1.5 ml-auto">
            <RotateCcw size={13}/> Padrão
          </button>
        </div>
      </div>

      {/* Coluna direita: mini-preview do cabeçalho ao vivo */}
      <div className="lg:sticky lg:top-4 self-start">
        <div className="text-[11px] uppercase tracking-wider text-granite-500 font-mono font-semibold mb-2">Prévia do cabeçalho</div>
        <div className="bg-bone border border-granite-200 rounded-lg p-6 shadow-1">
          <div className="border-b-2 border-ink pb-3 mb-4 flex items-end justify-between gap-4">
            <div>
              {form.mostrarLogo && form.logoUrl
                ? <img src={form.logoUrl} alt="" className="max-h-12 max-w-[180px] object-contain"/>
                : <div className="text-[22px] font-bold text-ink lowercase tracking-tight">{form.empresa.nome}</div>}
            </div>
            <div className="text-[9px] text-granite-500 text-right leading-relaxed">
              {form.empresa.razaoSocial} · CNPJ {form.empresa.cnpj}<br/>
              {form.empresa.endereco} · {form.empresa.cidade} · {form.empresa.cep}<br/>
              {form.empresa.telefone} · {form.empresa.email}
            </div>
          </div>
          <div className="text-center text-[13px] font-bold text-ink mb-4">CONTRATO DE COMPRA E VENDA DE VEÍCULO</div>
          <div className="space-y-1.5">
            {[100, 92, 96, 70].map((w, i) => <div key={i} className="h-2 bg-granite-100 rounded" style={{ width: `${w}%` }}/>)}
          </div>
          <div className="mt-10 pt-2 border-t border-granite-200 text-center text-[9px] text-granite-400">
            {form.rodapeTexto.replace('{{empresa.nome}}', form.empresa.nome).replace('{{empresa.razaoSocial}}', form.empresa.razaoSocial).replace('{{pagina}}', '1').replace('{{total}}', '1')}
          </div>
        </div>
        <p className="text-[11px] text-granite-500 mt-2 flex items-start gap-1.5">
          <Info size={12} className="shrink-0 mt-0.5"/>
          Prévia aproximada. Use "Pré-visualizar" pra ver o contrato completo renderizado.
        </p>
      </div>

      {/* Modal de preview completo */}
      {previewHtml && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setPreviewHtml(null)}>
          <div className="bg-bone rounded-xl shadow-4 w-full max-w-[860px] h-[90vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-granite-200 px-5 py-3 flex items-center justify-between">
              <div className="text-[15px] font-bold text-ink flex items-center gap-2"><Eye size={15}/> Prévia com o papel timbrado</div>
              <button onClick={() => setPreviewHtml(null)} className="w-9 h-9 grid place-items-center rounded-md hover:bg-snow text-granite-500 hover:text-ink"><X size={18}/></button>
            </div>
            <iframe srcDoc={previewHtml} title="Prévia" className="flex-1 w-full bg-granite-100" sandbox=""/>
          </div>
        </div>
      )}

      <style>{`.inp{width:100%;height:38px;padding:0 12px;background:var(--vx-snow);border:1px solid var(--vx-granite-200);border-radius:8px;font-size:13px;color:var(--vx-ink)}.inp:focus{outline:none;border-color:var(--vx-ink);background:var(--vx-bone)}`}</style>
    </div>
  );
}

function Campo({ label, children, span }: { label: string; children: React.ReactNode; span?: number }) {
  return (
    <div className={span === 2 ? 'sm:col-span-2' : ''}>
      <label className="text-[12px] text-granite-600 font-medium block mb-1.5">{label}</label>
      {children}
    </div>
  );
}
