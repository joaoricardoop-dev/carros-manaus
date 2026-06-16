import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import { api, type Cliente } from '@/lib/api';
import DocumentosUpload from '@/components/DocumentosUpload';

export default function Clientes({ papelFiltro }: { papelFiltro?: 'cliente' | 'fornecedor' } = {}) {
  const qc = useQueryClient();
  const [busca, setBusca] = useState('');
  const [editandoId, setEditandoId] = useState<number | 'novo' | null>(null);

  const { data: clientes = [] } = useQuery({ queryKey: ['clientes'], queryFn: () => api.get<Cliente[]>('/api/clientes') });

  const del = useMutation({
    mutationFn: (id: number) => api.del(`/api/clientes/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clientes'] }),
  });

  const filtrados = clientes
    .filter((c) => !papelFiltro || c.papel === papelFiltro || c.papel === 'ambos')
    .filter((c) =>
      `${c.nome} ${c.documento ?? ''} ${c.telefone ?? ''} ${c.email ?? ''}`.toLowerCase().includes(busca.toLowerCase()),
    );

  const titulo = papelFiltro === 'fornecedor' ? 'Fornecedores' : papelFiltro === 'cliente' ? 'Clientes' : 'Pessoas';
  const subtitulo = papelFiltro === 'fornecedor'
    ? 'Oficinas, despachantes, plataformas, vendedores de veículos.'
    : papelFiltro === 'cliente'
    ? 'Compradores cadastrados com CPF, RG e CNH.'
    : 'Clientes & fornecedores';

  if (editandoId !== null) {
    const cliente = editandoId === 'novo' ? undefined : clientes.find((c) => c.id === editandoId);
    return <ClienteFormPage cliente={cliente} papelPadrao={papelFiltro} onDone={() => { setEditandoId(null); qc.invalidateQueries({ queryKey: ['clientes'] }); }} onCancel={() => setEditandoId(null)}/>;
  }

  return (
    <div>
      <header className="border-b border-granite-200 px-8 lg:px-12 pt-10 pb-6">
        <div className="flex items-end justify-between gap-6 reveal reveal-1">
          <div>
            <div className="vx-eyebrow mb-3">{subtitulo} · {filtrados.length}</div>
            <h1 className="vx-h1" style={{ fontSize: 72 }}>
              {titulo}<span className="italic font-display">.</span>
            </h1>
          </div>
          <button onClick={() => setEditandoId('novo')} className="btn-ink h-12 px-6"><Plus size={16}/> Novo cadastro</button>
        </div>
        <div className="mt-8 max-w-md reveal reveal-2 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-granite-400" size={14}/>
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, documento, telefone, email…" className="input pl-9"/>
        </div>
      </header>

      <ul>
        {filtrados.map((c, i) => (
          <li key={c.id}>
            <div className="flex items-center gap-6 py-5 px-8 lg:px-12 border-b border-granite-200 hover:bg-granite-50 transition reveal" style={{ animationDelay: `${i * 0.03}s` }}>
              <span className="font-mono text-[11px] text-granite-400 tabular-nums w-8">{String(i + 1).padStart(2, '0')}</span>
              <div className="flex-1 min-w-0">
                <div className="vx-h3 text-ink truncate">{c.nome}</div>
                <div className="flex items-center gap-3 mt-1.5 text-xs text-granite-500">
                  <span className="vx-eyebrow">{c.tipo}</span>
                  {c.documento && <><span className="text-granite-300">·</span><span className="font-mono">{c.documento}</span></>}
                  {c.cnhNumero && <><span className="text-granite-300">·</span><span className="font-mono">CNH {c.cnhCategoria ?? ''}</span></>}
                  {c.cidade && <><span className="text-granite-300">·</span><span>{c.cidade}/{c.uf}</span></>}
                </div>
              </div>
              <div className="hidden md:block text-sm text-granite-600 w-48 truncate">
                {c.telefone}
                {c.email && <div className="text-xs text-granite-400 truncate">{c.email}</div>}
              </div>
              <span className={`pill ${c.papel === 'fornecedor' ? 'border-ink/40 text-ink bg-snow' : c.papel === 'ambos' ? 'border-ink/40 text-ink bg-snow' : 'border-granite-300 text-granite-600 bg-snow'}`}>
                {c.papel}
              </span>
              <div className="flex gap-1">
                <button onClick={() => setEditandoId(c.id)} className="btn-icon"><Pencil size={13}/></button>
                <button onClick={() => confirm(`Excluir ${c.nome}?`) && del.mutate(c.id)} className="btn-icon hover:border-danger hover:text-danger"><Trash2 size={13}/></button>
              </div>
            </div>
          </li>
        ))}
        {filtrados.length === 0 && (
          <li className="py-20 text-center text-granite-400">Nenhum cadastro encontrado.</li>
        )}
      </ul>
    </div>
  );
}

function ClienteFormPage({ cliente, papelPadrao, onDone, onCancel }: { cliente?: Cliente; papelPadrao?: 'cliente' | 'fornecedor'; onDone: () => void; onCancel: () => void }) {
  const [erro, setErro] = useState('');
  const [tipoSel, setTipoSel] = useState<'pf' | 'pj'>(cliente?.tipo ?? 'pf');

  const salvar = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      cliente ? api.put(`/api/clientes/${cliente.id}`, data) : api.post('/api/clientes', data),
    onSuccess: () => onDone(),
    onError: (err) => setErro(err instanceof Error ? err.message : 'Erro'),
  });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErro('');
    const fd = new FormData(e.currentTarget);
    const obj: Record<string, unknown> = {};
    fd.forEach((v, k) => { obj[k] = v === '' ? null : v; });
    salvar.mutate(obj);
  };

  const isPF = tipoSel === 'pf';

  return (
    <div>
      <div className="sticky top-0 z-30 bg-bone/90 vx-glass border-b border-granite-200">
        <div className="px-8 lg:px-12 py-4 flex items-center justify-between">
          <button onClick={onCancel} className="btn-link">← Cancelar</button>
          <button type="submit" form="cli-form" disabled={salvar.isPending} className="btn-ink h-10 px-6">
            {salvar.isPending ? 'Salvando…' : 'Salvar →'}
          </button>
        </div>
      </div>
      <header className="px-8 lg:px-12 pt-10 pb-10 border-b border-granite-200 reveal reveal-1">
        <div className="vx-eyebrow mb-3">{cliente ? 'Editar cadastro' : 'Novo cadastro'}</div>
        <h1 className="vx-h1" style={{ fontSize: 60 }}>{cliente?.nome ?? 'Novo'}<span className="italic font-display">.</span></h1>
      </header>

      <form id="cli-form" onSubmit={submit} className="px-8 lg:px-12 py-10 max-w-5xl reveal reveal-2 space-y-10">
        {/* IDENTIFICAÇÃO */}
        <Bloco titulo="Identificação">
          <div className="grid lg:grid-cols-2 gap-x-8 gap-y-6">
            <Field span={2} label="Nome completo / Razão social"><input name="nome" required defaultValue={cliente?.nome} className="input"/></Field>
            <Field label="Tipo">
              <select name="tipo" value={tipoSel} onChange={(e) => setTipoSel(e.target.value as 'pf' | 'pj')} className="input">
                <option value="pf" className="bg-bone">Pessoa física</option>
                <option value="pj" className="bg-bone">Pessoa jurídica</option>
              </select>
            </Field>
            <Field label="Papel">
              <select name="papel" defaultValue={cliente?.papel ?? papelPadrao ?? 'cliente'} className="input">
                <option value="cliente" className="bg-bone">Cliente</option>
                <option value="fornecedor" className="bg-bone">Fornecedor</option>
                <option value="ambos" className="bg-bone">Ambos</option>
              </select>
            </Field>
            <Field label={isPF ? 'CPF' : 'CNPJ'}>
              <input name="documento" defaultValue={cliente?.documento ?? ''} className="input font-mono tracking-wider"/>
            </Field>
            {isPF ? (
              <>
                <Field label="RG"><input name="rg" defaultValue={cliente?.rg ?? ''} className="input font-mono"/></Field>
                <Field label="Órgão emissor"><input name="rgEmissor" defaultValue={cliente?.rgEmissor ?? ''} className="input" placeholder="ex: SSP/AM"/></Field>
                <Field label="Data de nascimento"><input name="dataNascimento" type="date" defaultValue={cliente?.dataNascimento?.slice(0, 10) ?? ''} className="input"/></Field>
                <Field label="Nacionalidade"><input name="nacionalidade" defaultValue={cliente?.nacionalidade ?? 'Brasileira'} className="input"/></Field>
                <Field label="Estado civil">
                  <select name="estadoCivil" defaultValue={cliente?.estadoCivil ?? ''} className="input">
                    <option value="" className="bg-bone">—</option>
                    {['Solteiro(a)','Casado(a)','Divorciado(a)','Viúvo(a)','União Estável'].map((s) => (
                      <option key={s} value={s} className="bg-bone">{s}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Profissão"><input name="profissao" defaultValue={cliente?.profissao ?? ''} className="input"/></Field>
              </>
            ) : (
              <>
                <Field label="Inscrição estadual"><input name="inscricaoEstadual" defaultValue={cliente?.inscricaoEstadual ?? ''} className="input"/></Field>
                <Field label="Inscrição municipal"><input name="inscricaoMunicipal" defaultValue={cliente?.inscricaoMunicipal ?? ''} className="input"/></Field>
              </>
            )}
          </div>
        </Bloco>

        {/* CNH — só PF */}
        {isPF && (
          <Bloco titulo="CNH" subtitulo="Habilitação do condutor — usada em contratos e na transferência DETRAN">
            <div className="grid lg:grid-cols-3 gap-x-8 gap-y-6">
              <Field label="Número da CNH"><input name="cnhNumero" defaultValue={cliente?.cnhNumero ?? ''} className="input font-mono tracking-wider"/></Field>
              <Field label="Categoria">
                <select name="cnhCategoria" defaultValue={cliente?.cnhCategoria ?? ''} className="input">
                  <option value="" className="bg-bone">—</option>
                  {['ACC','A','B','C','D','E','AB','AC','AD','AE'].map((c) => (
                    <option key={c} value={c} className="bg-bone">{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="UF de emissão"><input name="cnhUf" maxLength={2} defaultValue={cliente?.cnhUf ?? ''} className="input uppercase"/></Field>
              <Field label="Data de emissão"><input name="cnhEmissao" type="date" defaultValue={cliente?.cnhEmissao?.slice(0, 10) ?? ''} className="input"/></Field>
              <Field label="Validade"><input name="cnhValidade" type="date" defaultValue={cliente?.cnhValidade?.slice(0, 10) ?? ''} className="input"/></Field>
              <Field label="1ª habilitação"><input name="cnhPrimeiraHabilitacao" type="date" defaultValue={cliente?.cnhPrimeiraHabilitacao?.slice(0, 10) ?? ''} className="input"/></Field>
            </div>
          </Bloco>
        )}

        {/* CONTATO */}
        <Bloco titulo="Contato">
          <div className="grid lg:grid-cols-2 gap-x-8 gap-y-6">
            <Field label="Telefone / WhatsApp"><input name="telefone" defaultValue={cliente?.telefone ?? ''} className="input"/></Field>
            <Field label="E-mail"><input name="email" type="email" defaultValue={cliente?.email ?? ''} className="input"/></Field>
          </div>
        </Bloco>

        {/* ENDEREÇO */}
        <Bloco titulo="Endereço">
          <div className="grid lg:grid-cols-6 gap-x-8 gap-y-6">
            <Field span={2} label="CEP"><input name="cep" defaultValue={cliente?.cep ?? ''} className="input font-mono"/></Field>
            <Field span={4} label="Logradouro"><input name="endereco" defaultValue={cliente?.endereco ?? ''} className="input"/></Field>
            <Field span={1} label="Número"><input name="numero" defaultValue={cliente?.numero ?? ''} className="input"/></Field>
            <Field span={3} label="Complemento"><input name="complemento" defaultValue={cliente?.complemento ?? ''} className="input"/></Field>
            <Field span={2} label="Bairro"><input name="bairro" defaultValue={cliente?.bairro ?? ''} className="input"/></Field>
            <Field span={4} label="Cidade"><input name="cidade" defaultValue={cliente?.cidade ?? ''} className="input"/></Field>
            <Field span={2} label="UF"><input name="uf" maxLength={2} defaultValue={cliente?.uf ?? ''} className="input uppercase"/></Field>
          </div>
        </Bloco>

        <Bloco titulo="Observações">
          <textarea name="observacoes" rows={3} defaultValue={cliente?.observacoes ?? ''} className="input-boxed"/>
        </Bloco>

        {erro && <div className="text-sm text-danger border-l-2 border-danger pl-3">{erro}</div>}

        <div className="border-t border-granite-200 pt-8 flex items-center justify-between">
          <button type="button" onClick={onCancel} className="btn-link">Cancelar</button>
          <button type="submit" disabled={salvar.isPending} className="btn-ink h-12 px-8">
            {salvar.isPending ? 'Salvando…' : 'Salvar →'}
          </button>
        </div>
      </form>

      {/* Documentos — só em edição (precisa do ID) */}
      {cliente && (
        <div className="px-8 lg:px-12 pb-16 max-w-5xl">
          <DocumentosUpload
            ownerId={cliente.id}
            kind="clientes"
            titulo="Documentos do cliente"
            tipos={['cnh','rg','cpf','cnpj','comprovante_residencia','comprovante_renda','contrato_social','procuracao','outro']}
          />
        </div>
      )}
    </div>
  );
}

function Bloco({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-5">
      <div className="pb-2 border-b border-granite-200">
        <div className="vx-eyebrow">{titulo}</div>
        {subtitulo && <div className="text-xs text-granite-500 mt-1 normal-case tracking-normal">{subtitulo}</div>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children, span }: { label: string; children: React.ReactNode; span?: number }) {
  const spanCls: Record<number, string> = { 1: '', 2: 'lg:col-span-2', 3: 'lg:col-span-3', 4: 'lg:col-span-4', 5: 'lg:col-span-5', 6: 'lg:col-span-6' };
  const cls = span ? spanCls[span] : '';
  return (
    <div className={cls}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}
