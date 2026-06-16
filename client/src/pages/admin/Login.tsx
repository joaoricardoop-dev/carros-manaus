import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import VexaLogo from '@/components/VexaLogo';

export default function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [erro, setErro] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/admin" replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErro('');
    try {
      await login(email, password);
      navigate('/admin');
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao entrar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-bone text-ink">
      {/* Coluna esquerda — manifesto sobre ink (escuro) */}
      <aside className="hidden lg:flex flex-col justify-between p-14 w-1/2 bg-ink text-bone relative overflow-hidden">
        <div className="absolute -bottom-40 -right-32 w-[680px] h-[680px] rounded-full bg-bone/[0.04]"/>
        <div className="relative">
          <VexaLogo className="h-6 w-auto" invert/>
          <div className="vx-eyebrow text-granite-400 mt-4">Painel · Carros Manaus</div>
        </div>
        <div className="relative reveal reveal-2">
          <h2 className="vx-display text-bone tracking-tight" style={{ fontSize: 84, lineHeight: 0.95 }}>
            Cada carro,<br/>
            <span className="italic font-display">um dossiê.</span>
          </h2>
          <p className="text-base text-granite-300 mt-8 max-w-md leading-relaxed">
            Sistema interno car-centered. O veículo não é uma linha numa tabela — é o protagonista.
          </p>
        </div>
        <div className="relative grid grid-cols-3 gap-6 max-w-md">
          <Stat n="06" l="estoque ativo"/>
          <Stat n="32d" l="tempo médio"/>
          <Stat n="14%" l="margem"/>
        </div>
      </aside>

      {/* Coluna direita — formulário */}
      <main className="flex-1 flex items-center justify-center p-8 lg:p-14 relative bg-bone">
        <div className="w-full max-w-sm reveal reveal-1">
          <div className="lg:hidden mb-8">
            <VexaLogo className="h-6 w-auto"/>
          </div>
          <div className="vx-eyebrow mb-3">Acesso restrito</div>
          <h1 className="vx-h1 text-ink mb-10" style={{ fontSize: 56 }}>Entrar.</h1>

          <form onSubmit={submit} className="space-y-6">
            <div>
              <label className="label">e-mail</label>
              <input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} className="input" placeholder="seu@email.com"/>
            </div>
            <div>
              <label className="label">senha</label>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input" placeholder="••••••••"/>
            </div>
            {erro && <div className="text-sm text-danger-deep border-l-2 border-danger pl-3">{erro}</div>}
            <button type="submit" disabled={loading} className="btn-ink w-full h-12 group">
              {loading ? 'Entrando…' : 'Acessar painel'}
              <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform"/>
            </button>
          </form>

          <div className="mt-12 pt-6 border-t border-granite-200 vx-eyebrow text-granite-500">
            Portal interno · uso restrito
          </div>
        </div>
      </main>
    </div>
  );
}

function Stat({ n, l }: { n: string; l: string }) {
  return (
    <div>
      <div className="vx-numeric text-3xl text-bone">{n}</div>
      <div className="vx-eyebrow text-granite-500 mt-1">{l}</div>
    </div>
  );
}
