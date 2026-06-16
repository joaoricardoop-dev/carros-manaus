import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Search, Loader2, Sparkles } from 'lucide-react';
import { api, type PlacaLookup, type Veiculo } from '@/lib/api';

const COMBUSTIVEIS = ['flex', 'gasolina', 'etanol', 'diesel', 'eletrico', 'hibrido', 'gnv'];
const CAMBIOS = ['manual', 'automatico', 'cvt', 'automatizado'];

export default function VeiculoNovo() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { id } = useParams();
  const isEdit = !!id;

  const [placa, setPlaca] = useState('');
  const [lookup, setLookup] = useState<PlacaLookup | null>(null);
  const [erroPlaca, setErroPlaca] = useState('');
  const [opcionalNovo, setOpcionalNovo] = useState('');
  const [opcionais, setOpcionais] = useState<string[]>([]);
  const [erro, setErro] = useState('');

  // Carregar veículo existente quando em modo edit
  const { data: veiculoAtual } = useQuery({
    queryKey: ['veiculo', id],
    queryFn: () => api.get<Veiculo>(`/api/veiculos/${id}`),
    enabled: isEdit,
  });

  // Hidrata placa e opcionais quando carrega
  useEffect(() => {
    if (veiculoAtual) {
      setPlaca(veiculoAtual.placa ?? '');
      setOpcionais(veiculoAtual.opcionais ?? []);
    }
  }, [veiculoAtual]);

  const buscarPlaca = useMutation({
    mutationFn: () => api.get<PlacaLookup>(`/api/placa/${placa.replace(/\W/g, '').toUpperCase()}`),
    onSuccess: (d) => {
      setLookup(d);
      setErroPlaca('');
    },
    onError: (err) => setErroPlaca(err instanceof Error ? err.message : 'Erro ao consultar placa'),
  });

  const salvar = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      isEdit
        ? api.put<Veiculo>(`/api/veiculos/${id}`, { ...data, opcionais })
        : api.post<Veiculo>('/api/veiculos', { ...data, opcionais }),
    onSuccess: (v) => {
      qc.invalidateQueries({ queryKey: ['veiculos'] });
      qc.invalidateQueries({ queryKey: ['veiculo', id] });
      qc.invalidateQueries({ queryKey: ['veiculo-full', id] });
      navigate(`/admin/v/${v.id}`);
    },
    onError: (err) => setErro(err instanceof Error ? err.message : 'Erro ao salvar'),
  });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = Object.fromEntries(fd.entries());
    salvar.mutate({
      ...data,
      destaque: fd.get('destaque') === 'on',
      anoFabricacao: Number(data.anoFabricacao),
      anoModelo: Number(data.anoModelo),
      km: Number(data.km),
      portas: Number(data.portas ?? 4),
      placa: placa.replace(/\W/g, '').toUpperCase(),
    });
  };

  // Função para resolver valor inicial (prioridade: lookup recente → veículo atual → vazio)
  const v0 = (campo: keyof Veiculo, fallback: any = '') => (lookup as any)?.[campo] ?? (veiculoAtual as any)?.[campo] ?? fallback;

  return (
    <div className="pb-24">
      <div className="sticky top-0 z-30 bg-bone/90 vx-glass backdrop-blur border-b border-granite-200">
        <div className="px-8 lg:px-12 py-4">
          <Link to="/admin" className="btn-link"><ArrowLeft size={14}/> Estoque</Link>
        </div>
      </div>

      <header className="px-8 lg:px-12 pt-10 pb-8 border-b border-granite-200 reveal reveal-1">
        <div className="vx-eyebrow mb-3">{isEdit ? 'Editar veículo' : 'Cadastro de veículo'}</div>
        <h1 className="vx-h1">
          {isEdit && veiculoAtual ? (
            <>{veiculoAtual.marca} <span className="italic font-display">{veiculoAtual.modelo}</span></>
          ) : (
            <>Novo<span className="italic font-display"> dossiê</span><span className="text-granite-400">.</span></>
          )}
        </h1>
      </header>

      {/* PLACA LOOKUP — só no modo cadastro novo */}
      {!isEdit && (
      <section className="section-paper px-8 lg:px-12 py-12 reveal reveal-2">
        <div className="grid lg:grid-cols-2 gap-12 items-start">
          <div>
            <div className="label-data text-granite-400 mb-3">Etapa 01 · Placa</div>
            <h2 className="display text-5xl leading-none tracking-ultratight mb-3">
              Comece pela placa<span className="italic">.</span>
            </h2>
            <p className="text-granite-200 max-w-md">
              Informe a placa e puxamos automaticamente marca, modelo, ano, cor e dados do RENAVAM.
              Você confere e ajusta o que quiser antes de cadastrar.
            </p>
          </div>
          <div>
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label className="label text-granite-200">Placa</label>
                <input
                  value={placa}
                  onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                  placeholder="ABC-1A23"
                  maxLength={8}
                  className="w-full bg-transparent border-b-2 border-ink-900/30 focus:border-ink-900 px-0 py-3 text-3xl font-mono tracking-[0.2em] text-ink placeholder-ink-900/30 focus:outline-none transition-colors"
                />
              </div>
              <button
                type="button"
                onClick={() => buscarPlaca.mutate()}
                disabled={!placa || buscarPlaca.isPending}
                className="btn h-12 px-6 bg-bone text-paper hover:bg-granite-200 transition disabled:opacity-40"
              >
                {buscarPlaca.isPending ? <Loader2 size={16} className="animate-spin"/> : <Search size={16}/>}
                Buscar
              </button>
            </div>
            {erroPlaca && <div className="text-sm text-racing mt-3">{erroPlaca}</div>}
            {lookup && (
              <div className="mt-6 border border-ink-900/20 p-4 bg-paper-warm">
                <div className="flex items-center gap-2 mb-2 label-data text-granite-200">
                  <Sparkles size={12}/> Dados encontrados {lookup._mock && '(mock)'}
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><span className="label-data text-granite-400 block">Marca</span> <span className="font-medium">{lookup.marca}</span></div>
                  <div><span className="label-data text-granite-400 block">Modelo</span> <span className="font-medium">{lookup.modelo}</span></div>
                  <div><span className="label-data text-granite-400 block">Ano</span> <span className="font-medium">{lookup.anoFabricacao}/{lookup.anoModelo}</span></div>
                  <div><span className="label-data text-granite-400 block">Cor</span> <span className="font-medium">{lookup.cor}</span></div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      )}

      {/* FORMULÁRIO */}
      <form key={veiculoAtual?.id ?? 'novo'} onSubmit={submit} className="px-8 lg:px-12 py-10 reveal reveal-3">
        <div className="vx-eyebrow text-granite-500 mb-2">{isEdit ? 'Detalhes do veículo' : 'Etapa 02 · Detalhes'}</div>
        <h2 className="vx-h2 mb-8">
          {isEdit ? 'Atualize os dados.' : <>Confira e refine<span className="italic font-display">.</span></>}
        </h2>

        <div className="grid lg:grid-cols-3 gap-x-8 gap-y-6 max-w-6xl">
          <Field name="marca" label="Marca" defaultValue={v0('marca')} required/>
          <Field name="modelo" label="Modelo" defaultValue={v0('modelo')} required/>
          <Field name="versao" label="Versão" defaultValue={v0('versao')}/>
          <Field name="anoFabricacao" type="number" label="Ano fabricação" defaultValue={v0('anoFabricacao')} required/>
          <Field name="anoModelo" type="number" label="Ano modelo" defaultValue={v0('anoModelo')} required/>
          <Field name="cor" label="Cor" defaultValue={v0('cor')} required/>
          <Field name="chassi" label="Chassi" mono defaultValue={v0('chassi')}/>
          <Field name="renavam" label="Renavam" mono defaultValue={v0('renavam')}/>
          <Field name="km" type="number" label="Quilometragem" defaultValue={v0('km', '0')} required/>
          <SelectField name="combustivel" label="Combustível" defaultValue={v0('combustivel', 'flex')} options={COMBUSTIVEIS}/>
          <SelectField name="cambio" label="Câmbio" defaultValue={v0('cambio', 'automatico')} options={CAMBIOS}/>
          <Field name="portas" type="number" label="Portas" defaultValue={v0('portas', '4')}/>
        </div>

        <div className="border-t border-granite-200 mt-10 pt-8 grid lg:grid-cols-3 gap-x-8 gap-y-6 max-w-6xl">
          <Field name="precoCompra" type="number" step="0.01" label="Preço de compra (R$)" defaultValue={v0('precoCompra')} required/>
          <Field name="precoVenda" type="number" step="0.01" label="Preço de venda (R$)" defaultValue={v0('precoVenda')} required highlight/>
          <Field name="precoFipe" type="number" step="0.01" label="Preço FIPE (R$)" defaultValue={v0('precoFipe')}/>
          <SelectField name="status" label="Status" defaultValue={v0('status', 'disponivel')} options={['disponivel', 'reservado', 'vendido', 'manutencao']}/>
          <Field name="dataEntrada" type="date" label="Data de entrada no estoque" defaultValue={veiculoAtual?.dataEntrada?.slice(0, 10) ?? new Date().toISOString().slice(0, 10)}/>
          <div className="flex items-end">
            <label className="flex items-center gap-3 text-sm cursor-pointer">
              <input name="destaque" type="checkbox" defaultChecked={!!veiculoAtual?.destaque} className="size-4 accent-ink"/>
              <span className="vx-eyebrow text-granite-600">Destacar no site</span>
            </label>
          </div>
        </div>

        <div className="border-t border-granite-200 mt-10 pt-8 max-w-4xl">
          <div className="field">
            <label className="label">Descrição</label>
            <textarea name="descricao" rows={5} defaultValue={veiculoAtual?.descricao ?? ''} className="input-boxed" placeholder="Descrição completa do veículo, histórico de manutenção, observações…"/>
          </div>

          <div className="field mt-8">
            <label className="label">Opcionais e equipamentos</label>
            <div className="flex gap-2">
              <input
                value={opcionalNovo}
                onChange={(e) => setOpcionalNovo(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && opcionalNovo.trim()) {
                    e.preventDefault();
                    setOpcionais([...opcionais, opcionalNovo.trim()]);
                    setOpcionalNovo('');
                  }
                }}
                placeholder="Ex: Ar-condicionado digital, Rodas 17″…"
                className="input border bg-granite-100 px-4 py-2.5"
              />
              <button
                type="button"
                onClick={() => {
                  if (opcionalNovo.trim()) {
                    setOpcionais([...opcionais, opcionalNovo.trim()]);
                    setOpcionalNovo('');
                  }
                }}
                className="btn-ghost h-10"
              >
                Adicionar
              </button>
            </div>
            {opcionais.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {opcionais.map((o, i) => (
                  <span key={i} className="pill border-granite-300 text-granite-700 bg-snow">
                    {o}
                    <button type="button" onClick={() => setOpcionais(opcionais.filter((_, j) => j !== i))} className="ml-2 text-granite-500 hover:text-racing">×</button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {erro && <div className="text-sm text-racing border-l-2 border-racing pl-3 mt-8">{erro}</div>}

        <div className="border-t border-granite-200 mt-12 pt-6 flex items-center justify-between max-w-6xl">
          <Link to={isEdit ? `/admin/v/${id}` : '/admin'} className="btn-link">Cancelar</Link>
          <button type="submit" disabled={salvar.isPending} className="btn-ink h-12 px-8">
            {salvar.isPending ? (isEdit ? 'Salvando…' : 'Cadastrando…') : isEdit ? 'Salvar alterações →' : 'Cadastrar veículo →'}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ name, label, type = 'text', defaultValue = '', required, highlight, mono, step }: any) {
  return (
    <div className="field">
      <label className="label">{label}{required && <span className="text-ink ml-1">*</span>}</label>
      <input
        name={name}
        type={type}
        step={step}
        defaultValue={defaultValue}
        required={required}
        className={`input ${highlight ? 'text-ink font-medium text-lg' : ''} ${mono ? 'font-mono tracking-wider' : ''}`}
      />
    </div>
  );
}

function SelectField({ name, label, defaultValue, options }: { name: string; label: string; defaultValue: string; options: string[] }) {
  return (
    <div className="field">
      <label className="label">{label}</label>
      <select name={name} defaultValue={defaultValue} className="input">
        {options.map((o) => <option key={o} value={o} className="capitalize bg-snow">{o}</option>)}
      </select>
    </div>
  );
}
