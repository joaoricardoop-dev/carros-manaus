import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import type { Veiculo } from '@/lib/api';
import { fmtBRL, fmtKm, fmtPlaca } from '@/lib/format';

export default function VeiculoCard({ v }: { v: Veiculo }) {
  const capa = v.fotos?.[0]?.url;
  return (
    <Link
      to={`/veiculo/${v.id}`}
      className="group block relative bg-bone hover:bg-snow transition-colors duration-300 ease-editorial"
    >
      <div className="aspect-[4/5] bg-snow overflow-hidden relative">
        {capa ? (
          <img src={capa} alt={`${v.marca} ${v.modelo}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-editorial"/>
        ) : (
          <div className="w-full h-full grid place-items-center text-granite-400 text-xs uppercase tracking-wider">sem foto</div>
        )}
        {v.destaque && (
          <span className="absolute top-3 left-3 px-2 h-6 bg-ink text-ink text-[10px] font-mono uppercase tracking-[0.22em] inline-flex items-center">★ Destaque</span>
        )}
        {v.placa && (
          <span className="absolute bottom-3 left-3 px-2.5 h-7 bg-bone/80 backdrop-blur text-ink text-xs font-mono tracking-[0.22em] inline-flex items-center">
            {fmtPlaca(v.placa)}
          </span>
        )}
        <ArrowUpRight size={18} className="absolute top-3 right-3 text-ink opacity-0 group-hover:opacity-100 transition"/>
      </div>
      <div className="p-5">
        <div className="label-data mb-2">{v.marca} · {v.anoFabricacao}/{v.anoModelo}</div>
        <h3 className="display text-3xl leading-none tracking-tightest">
          {v.modelo}
        </h3>
        {v.versao && <p className="display-italic text-base text-granite-500 mt-1">{v.versao}</p>}
        <div className="flex items-center gap-3 mt-4 text-xs text-granite-500 font-mono uppercase tracking-wider">
          <span>{fmtKm(v.km)}</span>
          <span className="text-granite-300">·</span>
          <span>{v.combustivel}</span>
          <span className="text-granite-300">·</span>
          <span>{v.cambio}</span>
        </div>
        <div className="mt-5 pt-5 border-t border-granite-200 flex items-end justify-between">
          <div>
            <div className="label-data mb-1">à vista</div>
            <div className="num-display text-3xl text-ink leading-none">{fmtBRL(v.precoVenda)}</div>
          </div>
          <span className="label-data text-granite-400 group-hover:text-ink transition">ver dossiê →</span>
        </div>
      </div>
    </Link>
  );
}
