export const fmtBRL = (v: number | string | null | undefined) => {
  const n = typeof v === 'string' ? Number(v) : (v ?? 0);
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(n);
};

/**
 * Padronizado: todo valor monetário usa o formato completo R$ ##.###,##
 * (separador de milhar + 2 casas decimais). Os nomes "compacto" e "inteiro"
 * são mantidos por compatibilidade com os call sites existentes, mas ambos
 * delegam ao fmtBRL completo.
 */
export const fmtBRLcompacto = (v: number | string | null | undefined) => fmtBRL(v);
export const fmtBRLinteiro = (v: number | string | null | undefined) => fmtBRL(v);

export const fmtBRLnum = (v: number | string | null | undefined) => {
  const n = typeof v === 'string' ? Number(v) : (v ?? 0);
  return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
};

export const fmtKm = (km: number | null | undefined) =>
  new Intl.NumberFormat('pt-BR').format(km ?? 0) + ' km';

export const fmtData = (d: string | Date | null | undefined) => {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toLocaleDateString('pt-BR');
};

export const fmtDataLonga = (d: string | Date | null | undefined) => {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
};

export const fmtDataHora = (d: string | Date | null | undefined) => {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toLocaleString('pt-BR');
};

export const fmtPlaca = (p: string | null | undefined) => {
  if (!p) return '—';
  const limpa = p.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (limpa.length === 7) return `${limpa.slice(0, 3)}-${limpa.slice(3)}`;
  return limpa;
};

export const fmtPct = (v: number | null | undefined, casas = 1) => {
  const n = v ?? 0;
  return `${n >= 0 ? '+' : ''}${n.toFixed(casas)}%`;
};
