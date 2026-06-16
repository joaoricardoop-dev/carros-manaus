import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Shield, User } from 'lucide-react';
import { api, type Usuario } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtData } from '@/lib/format';

export default function Usuarios() {
  const qc = useQueryClient();
  const { user: atual } = useAuth();
  const [editandoId, setEditandoId] = useState<number | 'novo' | null>(null);

  const { data: usuarios = [] } = useQuery({
    queryKey: ['usuarios'],
    queryFn: () => api.get<Usuario[]>('/api/usuarios'),
  });

  const del = useMutation({
    mutationFn: (id: number) => api.del(`/api/usuarios/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['usuarios'] }),
  });

  if (editandoId !== null) {
    const usuario = editandoId === 'novo' ? undefined : usuarios.find((u) => u.id === editandoId);
    return <UsuarioFormPage usuario={usuario} onDone={() => { setEditandoId(null); qc.invalidateQueries({ queryKey: ['usuarios'] }); }} onCancel={() => setEditandoId(null)}/>;
  }

  return (
    <div>
      <header className="border-b border-granite-200 px-8 lg:px-12 pt-10 pb-6">
        <div className="flex items-end justify-between gap-6 reveal reveal-1">
          <div>
            <div className="label-data mb-3">Acessos · {usuarios.length}</div>
            <h1 className="vx-h1">
              Equipe<span className="italic">.</span>
            </h1>
          </div>
          <button onClick={() => setEditandoId('novo')} className="btn-amber h-12 px-6"><Plus size={16}/> Novo usuário</button>
        </div>
      </header>

      <ul>
        {usuarios.map((u, i) => (
          <li key={u.id} className="flex items-center gap-6 py-6 px-8 lg:px-12 border-b border-granite-200 hover:bg-granite-50 transition reveal" style={{ animationDelay: `${i * 0.05}s` }}>
            <span className="font-mono text-[11px] text-granite-400 tabular-nums w-8">{String(i + 1).padStart(2, '0')}</span>
            <div className={`size-12 grid place-items-center border ${u.role === 'admin' ? 'border-ink text-ink' : 'border-granite-300 text-granite-600'}`}>
              {u.role === 'admin' ? <Shield size={16}/> : <User size={16}/>}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3">
                <div className="vx-h3">{u.name}</div>
                {u.id === atual?.id && <span className="label-data text-ink">você</span>}
              </div>
              <div className="text-sm text-granite-500 mt-1">{u.email}</div>
            </div>
            <div className="hidden md:block text-right">
              <div className="label-data text-granite-400">cadastrado em</div>
              <div className="font-mono text-xs text-granite-600 mt-1">{fmtData(u.createdAt)}</div>
            </div>
            <span className={`pill ${u.role === 'admin' ? 'border-amber/60 text-ink bg-ink/5' : 'border-granite-300 text-granite-600 bg-snow'}`}>
              {u.role}
            </span>
            <div className="flex gap-1">
              <button onClick={() => setEditandoId(u.id)} className="btn-icon"><Pencil size={13}/></button>
              {u.id !== atual?.id && (
                <button onClick={() => confirm(`Excluir ${u.name}?`) && del.mutate(u.id)} className="btn-icon hover:border-racing hover:text-racing"><Trash2 size={13}/></button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function UsuarioFormPage({ usuario, onDone, onCancel }: { usuario?: Usuario; onDone: () => void; onCancel: () => void }) {
  const [erro, setErro] = useState('');
  const salvar = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      usuario ? api.put(`/api/usuarios/${usuario.id}`, data) : api.post('/api/usuarios', data),
    onSuccess: () => onDone(),
    onError: (err) => setErro(err instanceof Error ? err.message : 'Erro'),
  });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErro('');
    const fd = new FormData(e.currentTarget);
    const data: Record<string, unknown> = {
      name: fd.get('name'),
      email: fd.get('email'),
      role: fd.get('role'),
    };
    const senha = fd.get('password') as string;
    if (senha) data.password = senha;
    salvar.mutate(data);
  };

  return (
    <div>
      <div className="sticky top-0 z-30 bg-bone/90 vx-glass backdrop-blur border-b border-granite-200">
        <div className="px-8 lg:px-12 py-4">
          <button onClick={onCancel} className="btn-link">← Cancelar</button>
        </div>
      </div>
      <header className="px-8 lg:px-12 pt-10 pb-12 border-b border-granite-200 reveal reveal-1">
        <div className="label-data mb-3">{usuario ? 'Editar usuário' : 'Novo usuário'}</div>
        <h1 className="vx-h1">{usuario?.name ?? 'Novo'}<span className="italic">.</span></h1>
      </header>

      <form onSubmit={submit} className="px-8 lg:px-12 py-12 max-w-2xl reveal reveal-2 space-y-8">
        <div><label className="label">Nome</label><input name="name" required defaultValue={usuario?.name} className="input"/></div>
        <div><label className="label">E-mail</label><input name="email" type="email" required defaultValue={usuario?.email} className="input"/></div>
        <div>
          <label className="label">Função</label>
          <select name="role" defaultValue={usuario?.role ?? 'vendedor'} className="input">
            <option value="vendedor" className="bg-snow">Vendedor</option>
            <option value="admin" className="bg-snow">Administrador</option>
          </select>
          <p className="text-xs text-granite-400 mt-2">Vendedor não acessa Economics nem Usuários.</p>
        </div>
        <div>
          <label className="label">Senha {usuario ? '(deixe em branco para manter)' : ''}</label>
          <input name="password" type="password" required={!usuario} minLength={6} className="input"/>
        </div>

        {erro && <div className="text-sm text-racing border-l-2 border-racing pl-3">{erro}</div>}

        <div className="border-t border-granite-200 pt-8 flex items-center justify-between">
          <button type="button" onClick={onCancel} className="btn-link">Cancelar</button>
          <button type="submit" disabled={salvar.isPending} className="btn-amber h-12 px-8">
            {salvar.isPending ? 'Salvando…' : 'Salvar →'}
          </button>
        </div>
      </form>
    </div>
  );
}
