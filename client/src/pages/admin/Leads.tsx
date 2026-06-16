import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2, MessageCircle, Phone, Mail } from 'lucide-react';
import { api, type Interessado } from '@/lib/api';
import { fmtData } from '@/lib/format';

const STATUS_LIST: Interessado['status'][] = ['novo', 'contato', 'negociacao', 'perdido', 'ganho'];

const STATUS_LABEL: Record<Interessado['status'], string> = {
  novo: 'Novo', contato: 'Em contato', negociacao: 'Negociação', perdido: 'Perdido', ganho: 'Ganho',
};

const STATUS_PILL: Record<Interessado['status'], string> = {
  novo: 'pill border-amber/60 text-ink bg-ink/5',
  contato: 'pill border-amber/60 text-ink bg-ink/5',
  negociacao: 'pill border-olive/60 text-olive bg-olive/5',
  perdido: 'pill border-racing/60 text-racing bg-racing/5',
  ganho: 'pill border-olive/60 text-olive bg-olive/5',
};

interface LeadFull extends Interessado {
  veiculo?: { id: number; marca: string; modelo: string; placa?: string | null } | null;
}

export default function LeadsPage() {
  const qc = useQueryClient();
  const [filtroStatus, setFiltroStatus] = useState<Interessado['status'] | 'todos'>('todos');

  const { data: leads = [] } = useQuery({ queryKey: ['leads'], queryFn: () => api.get<LeadFull[]>('/api/leads') });

  const mudaStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: Interessado['status'] }) => api.put(`/api/leads/${id}`, { status, ultimaInteracao: new Date() }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leads'] }),
  });

  const del = useMutation({
    mutationFn: (id: number) => api.del(`/api/leads/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leads'] }),
  });

  const filtrados = filtroStatus === 'todos' ? leads : leads.filter((l) => l.status === filtroStatus);
  const counts: Record<string, number> = {};
  leads.forEach((l) => { counts[l.status] = (counts[l.status] || 0) + 1; });

  return (
    <div className="pb-24">
      <header className="border-b border-granite-200 px-8 lg:px-12 pt-10 pb-6">
        <div className="reveal reveal-1">
          <div className="label-data mb-3">Leads · {leads.length}</div>
          <h1 className="vx-h1">
            Leads<span className="italic">.</span>
          </h1>
          <p className="text-lg text-granite-600 mt-5 max-w-2xl">
            Pessoas que demonstraram interesse via site, telefone, WhatsApp ou presencial. Mova pelo funil até virar venda.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap gap-2 reveal reveal-2">
          <button onClick={() => setFiltroStatus('todos')} className={`pill ${filtroStatus === 'todos' ? 'border-ink text-ink bg-ink/5' : 'border-granite-300 text-granite-600 bg-snow'}`}>
            Todos · {leads.length}
          </button>
          {STATUS_LIST.map((s) => (
            <button key={s} onClick={() => setFiltroStatus(s)} className={`pill ${filtroStatus === s ? 'border-ink text-ink bg-ink/5' : 'border-granite-300 text-granite-600 bg-snow'}`}>
              {STATUS_LABEL[s]} · {counts[s] ?? 0}
            </button>
          ))}
        </div>
      </header>

      <ul>
        {filtrados.map((l, i) => (
          <li key={l.id}>
            <div className="grid grid-cols-12 gap-4 items-center py-5 px-8 lg:px-12 border-b border-granite-200 hover:bg-granite-50 transition reveal" style={{ animationDelay: `${i * 0.02}s` }}>
              <span className="col-span-1 font-mono text-[11px] text-granite-400 tabular-nums">{String(i + 1).padStart(3, '0')}</span>
              <div className="col-span-3 min-w-0">
                <div className="display text-xl tracking-tightest leading-none truncate">{l.nome}</div>
                <div className="text-xs text-granite-400 mt-1.5 flex items-center gap-2">
                  <Phone size={11}/> {l.telefone}
                </div>
                {l.email && (
                  <div className="text-xs text-granite-400 mt-1 flex items-center gap-2 truncate">
                    <Mail size={11}/> {l.email}
                  </div>
                )}
              </div>
              <div className="col-span-3 min-w-0">
                <div className="label-data">Veículo de interesse</div>
                <div className="text-sm text-granite-600 truncate">{l.veiculo ? `${l.veiculo.marca} ${l.veiculo.modelo}` : '—'}</div>
              </div>
              <div className="col-span-2">
                <div className="label-data">Origem</div>
                <div className="text-sm text-granite-600 capitalize">{l.origem}</div>
              </div>
              <div className="col-span-2 text-right">
                <select value={l.status} onChange={(e) => mudaStatus.mutate({ id: l.id, status: e.target.value as Interessado['status'] })}
                  className={`text-xs uppercase font-mono tracking-wider px-3 py-1.5 ${STATUS_PILL[l.status]}`}>
                  {STATUS_LIST.map((s) => <option key={s} value={s} className="bg-snow">{STATUS_LABEL[s]}</option>)}
                </select>
                <div className="text-[10px] text-granite-400 mt-1.5">{fmtData(l.ultimaInteracao)}</div>
              </div>
              <div className="col-span-1 flex justify-end gap-1">
                {l.telefone && (
                  <a href={`https://wa.me/55${l.telefone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="btn-icon hover:border-olive hover:text-olive">
                    <MessageCircle size={13}/>
                  </a>
                )}
                <button onClick={() => confirm('Excluir lead?') && del.mutate(l.id)} className="btn-icon hover:border-racing hover:text-racing"><Trash2 size={13}/></button>
              </div>
              {l.mensagem && (
                <div className="col-span-12 text-xs text-granite-500 italic pl-9 pt-1 border-l-2 border-granite-200">"{l.mensagem}"</div>
              )}
            </div>
          </li>
        ))}
        {filtrados.length === 0 && (
          <li className="py-20 text-center text-granite-400">Nenhum lead {filtroStatus !== 'todos' ? STATUS_LABEL[filtroStatus] : ''}.</li>
        )}
      </ul>
    </div>
  );
}
