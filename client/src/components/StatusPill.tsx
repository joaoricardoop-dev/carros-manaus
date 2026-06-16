import type { StatusVeiculo } from '@/lib/api';

const labels: Record<string, string> = {
  disponivel: 'Disponível',
  reservado: 'Reservado',
  vendido: 'Vendido',
  manutencao: 'Manutenção',
};

export default function StatusPill({ status, big = false }: { status: StatusVeiculo; big?: boolean }) {
  const cls = `pill-${status}`;
  if (big) {
    return (
      <div className={`${cls} text-xs h-8 px-3`}>
        <span className={`size-1.5 rounded-full ${status === 'disponivel' ? 'bg-olive' : status === 'reservado' || status === 'pendente' ? 'bg-ink' : status === 'manutencao' ? 'bg-racing' : 'bg-ink-400'}`}/>
        {labels[status] ?? status}
      </div>
    );
  }
  return (
    <span className={cls}>
      <span className={`size-1 rounded-full ${status === 'disponivel' ? 'bg-olive' : status === 'reservado' ? 'bg-ink' : status === 'manutencao' ? 'bg-racing' : 'bg-ink-400'}`}/>
      {labels[status] ?? status}
    </span>
  );
}
