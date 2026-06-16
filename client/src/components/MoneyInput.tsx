import { useState } from 'react';
import { fmtBRL } from '@/lib/format';

interface Props {
  /** Modo controlado: valor atual (número ou string numérica). */
  value?: number | string;
  /** Modo controlado: recebe a string numérica (ex: "1000.5"). */
  onChange?: (valor: string) => void;
  /** Modo FormData: nome do campo submetido (input hidden carrega o número cru). */
  name?: string;
  /** Modo FormData: valor inicial. */
  defaultValue?: number | string;
  className?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}

/**
 * Input de dinheiro com máscara de centavos — exibe "R$ 1.000,00" enquanto
 * o usuário digita (os dígitos contam da direita pra esquerda como centavos).
 * Funciona controlado (value/onChange) ou via FormData (name/defaultValue +
 * input hidden com o número cru pra o submit pegar).
 */
export default function MoneyInput({
  value, onChange, name, defaultValue, className = 'input',
  placeholder = 'R$ 0,00', required, disabled, autoFocus,
}: Props) {
  const controlado = value !== undefined;
  const inicial = controlado ? Number(value) : Number(defaultValue ?? 0);
  const [raw, setRaw] = useState<number>(Number.isFinite(inicial) ? inicial : 0);

  const atual = controlado ? (Number.isFinite(Number(value)) ? Number(value) : 0) : raw;
  const display = atual ? fmtBRL(atual) : '';

  const handle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitos = e.target.value.replace(/\D/g, '');
    const reais = digitos ? parseInt(digitos, 10) / 100 : 0;
    if (!controlado) setRaw(reais);
    onChange?.(reais ? String(reais) : '');
  };

  return (
    <>
      <input
        type="text"
        inputMode="numeric"
        value={display}
        onChange={handle}
        placeholder={placeholder}
        className={className}
        required={required}
        disabled={disabled}
        autoFocus={autoFocus}
      />
      {name && <input type="hidden" name={name} value={atual ? String(atual) : ''} />}
    </>
  );
}
