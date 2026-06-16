import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/lib/auth';

interface Props {
  roles?: ('admin' | 'vendedor')[];
}

export default function ProtectedRoute({ roles }: Props = {}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-zinc-400">
        Carregando…
      </div>
    );
  }
  if (!user) return <Navigate to="/admin/login" replace />;
  if (roles && !roles.includes(user.role as 'admin' | 'vendedor')) {
    return <Navigate to="/admin" replace />;
  }
  return <Outlet />;
}
