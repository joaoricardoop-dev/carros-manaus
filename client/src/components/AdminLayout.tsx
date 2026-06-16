import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Car, Users, ShieldCheck, LogOut,
  ShoppingBag, Target, TrendingUp, Building2, Wallet, FolderOpen, FileSignature,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import VexaLogo from './VexaLogo';

const navItem = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 px-4 h-10 text-[13px] tracking-tight transition-colors duration-200 ease-editorial border-l-2 ${
    isActive
      ? 'bg-snow text-ink border-ink'
      : 'border-transparent text-granite-600 hover:text-ink hover:bg-granite-100'
  }`;

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <div className="px-4 pt-5 pb-1.5 text-[10px] uppercase tracking-[0.22em] text-granite-400 font-mono">{children}</div>;
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === 'admin';
  const loc = useLocation();

  return (
    <div className="min-h-screen flex bg-bone">
      <aside className="w-60 border-r border-granite-200 flex flex-col sticky top-0 h-screen overflow-y-auto">
        <div className="p-5 border-b border-granite-200">
          <Link to="/admin" className="block">
            <VexaLogo className="h-5 w-auto"/>
          </Link>
        </div>

        <nav className="flex-1 py-2">
          {/* VISÃO GERAL */}
          {isAdmin && (
            <>
              <GroupLabel>Visão geral</GroupLabel>
              <NavLink to="/admin/bi" className={navItem}><TrendingUp size={14}/> BI · DRE</NavLink>
            </>
          )}

          {/* OPERAÇÃO */}
          <GroupLabel>Operação</GroupLabel>
          <NavLink to="/admin" end className={navItem}><Car size={14}/> Estoque</NavLink>

          {/* COMERCIAL */}
          <GroupLabel>Comercial</GroupLabel>
          <NavLink to="/admin/vendas" className={navItem}><ShoppingBag size={14}/> Vendas</NavLink>
          {isAdmin && <NavLink to="/admin/metas" className={navItem}><Target size={14}/> Metas</NavLink>}

          {/* CADASTROS */}
          <GroupLabel>Cadastros</GroupLabel>
          <NavLink to="/admin/clientes" className={navItem}><Users size={14}/> Clientes</NavLink>
          <NavLink to="/admin/fornecedores" className={navItem}><Building2 size={14}/> Fornecedores</NavLink>
          <NavLink to="/admin/documentos" className={navItem}><FolderOpen size={14}/> Documentos</NavLink>
          {isAdmin && <NavLink to="/admin/contratos-templates" className={navItem}><FileSignature size={14}/> Contratos</NavLink>}
          {isAdmin && <NavLink to="/admin/usuarios" className={navItem}><ShieldCheck size={14}/> Usuários</NavLink>}

          {/* FINANCEIRO */}
          {isAdmin && (
            <>
              <GroupLabel>Financeiro</GroupLabel>
              <NavLink to="/admin/fluxo-caixa" className={navItem}><Wallet size={14}/> Fluxo de caixa</NavLink>
            </>
          )}
        </nav>

        <div className="border-t border-granite-200 mt-2">
          <div className="p-4">
            <div className="text-xs text-granite-600 leading-tight truncate">{user?.name}</div>
            <div className="text-[10px] text-granite-400 mt-0.5 truncate">{user?.email}</div>
            <div className="label-data mt-2 text-granite-500">{user?.role}</div>
          </div>
          <button onClick={() => logout('/admin/login')} className="flex items-center gap-3 px-4 h-11 w-full text-xs uppercase tracking-[0.18em] text-granite-500 hover:text-racing hover:bg-racing/5 transition border-t border-granite-200">
            <LogOut size={13}/> Sair
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <Outlet key={loc.pathname}/>
      </main>
    </div>
  );
}
