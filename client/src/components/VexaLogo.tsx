interface Props {
  className?: string;
  /** Usa a versão branca do logo (pra fundos escuros, ex: Login). */
  invert?: boolean;
  /** Legado — sem efeito (mantido pra compatibilidade de chamadas antigas). */
  withCoords?: boolean;
  /** Legado — sem efeito. */
  markOnly?: boolean;
  /** Legado — sem efeito. */
  withMotors?: boolean;
}

/**
 * Logo vexa group — usa o asset oficial em client/public/brand/.
 *   - fundo claro: vexa-group-logo-black.png
 *   - fundo escuro: vexa-group-logo-white.png (passe invert)
 *
 * O export segue chamado VexaLogo pra preservar todos os imports da base.
 */
export default function VexaLogo({ className = 'h-7 w-auto', invert = false }: Props) {
  const src = invert
    ? '/brand/vexa-group-logo-white.png'
    : '/brand/vexa-group-logo-black.png';
  return (
    <img
      src={src}
      alt="vexa group"
      className={className}
      draggable={false}
    />
  );
}
