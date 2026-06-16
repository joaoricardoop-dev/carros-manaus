import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Save, Trash2, Printer, Camera, CheckCircle2, AlertTriangle, XCircle, Loader2, ChevronDown, ChevronUp,
} from 'lucide-react';
import { api, type VeiculoFull } from '@/lib/api';
import { fmtData, fmtKm, fmtPlaca } from '@/lib/format';
import VexaLogo from '@/components/VexaLogo';

type StatusItem = 'ok' | 'atencao' | 'critico' | 'na';

interface VistoriaFoto { id: number; url: string; item?: string; legenda?: string | null }
interface Vistoria {
  veiculoId: number;
  dataVistoria?: string;
  vistoriador?: string;
  vistoriadorRegistro?: string;
  localVistoria?: string;
  kmVistoria?: number;
  itens?: Record<string, { status: StatusItem; obs?: string }>;
  fotos?: VistoriaFoto[];
  parecer?: 'aprovado' | 'aprovado_com_ressalva' | 'reprovado' | '';
  observacoes?: string;
  updatedAt?: string;
}

/* ──────────────────────────────────────────────────────────────
   Checklist profissional — 150+ itens estruturais
   ────────────────────────────────────────────────────────────── */
const CATEGORIAS: { titulo: string; itens: { key: string; label: string }[] }[] = [
  {
    titulo: 'Identificação & Documentação',
    itens: [
      { key: 'chassi_capo',       label: 'Etiqueta de chassi (capô)' },
      { key: 'chassi_motor',      label: 'Numeração do motor (bloco)' },
      { key: 'chassi_coluna_d',   label: 'Etiqueta coluna B direita' },
      { key: 'chassi_coluna_e',   label: 'Etiqueta coluna B esquerda' },
      { key: 'chassi_porta',      label: 'Etiqueta da porta do motorista' },
      { key: 'vidros_etiqueta',   label: 'Etiquetas DOT/data dos vidros' },
      { key: 'crv_crlv',          label: 'CRV / CRLV em ordem' },
      { key: 'recall',            label: 'Recall pendente' },
      { key: 'multas',            label: 'Multas / pontuação' },
      { key: 'debitos_ipva',      label: 'Débitos IPVA / DPVAT' },
      { key: 'gravame',           label: 'Restrição financeira / gravame' },
      { key: 'sinistro_consulta', label: 'Histórico de sinistro (consulta nacional)' },
      { key: 'leilao',            label: 'Indicação de leilão' },
      { key: 'roubo_furto',       label: 'Histórico de roubo/furto' },
    ],
  },
  {
    titulo: 'Estrutura — Frontal',
    itens: [
      { key: 'long_dianteira_e',    label: 'Longarina dianteira esquerda' },
      { key: 'long_dianteira_d',    label: 'Longarina dianteira direita' },
      { key: 'torre_amort_de',      label: 'Torre do amortecedor dianteiro esquerdo' },
      { key: 'torre_amort_dd',      label: 'Torre do amortecedor dianteiro direito' },
      { key: 'painel_corta_fogo',   label: 'Painel corta-fogo' },
      { key: 'travessa_dianteira',  label: 'Travessa dianteira (front-end)' },
      { key: 'painel_dianteiro',    label: 'Painel dianteiro (frente)' },
      { key: 'suportes_radiador',   label: 'Suportes do radiador' },
      { key: 'capo_solda',          label: 'Capô — soldas e marcos de fábrica' },
    ],
  },
  {
    titulo: 'Estrutura — Lateral & Caixas',
    itens: [
      { key: 'coluna_a_e',          label: 'Coluna A esquerda' },
      { key: 'coluna_a_d',          label: 'Coluna A direita' },
      { key: 'coluna_b_e',          label: 'Coluna B esquerda' },
      { key: 'coluna_b_d',          label: 'Coluna B direita' },
      { key: 'coluna_c_e',          label: 'Coluna C esquerda' },
      { key: 'coluna_c_d',          label: 'Coluna C direita' },
      { key: 'soleira_e',           label: 'Soleira esquerda (entre rodas)' },
      { key: 'soleira_d',           label: 'Soleira direita (entre rodas)' },
      { key: 'caixa_roda_de',       label: 'Caixa de roda dianteira esquerda' },
      { key: 'caixa_roda_dd',       label: 'Caixa de roda dianteira direita' },
      { key: 'caixa_roda_te',       label: 'Caixa de roda traseira esquerda' },
      { key: 'caixa_roda_td',       label: 'Caixa de roda traseira direita' },
    ],
  },
  {
    titulo: 'Estrutura — Traseira',
    itens: [
      { key: 'long_traseira_e',     label: 'Longarina traseira esquerda' },
      { key: 'long_traseira_d',     label: 'Longarina traseira direita' },
      { key: 'torre_amort_te',      label: 'Torre do amortecedor traseiro esquerdo' },
      { key: 'torre_amort_td',      label: 'Torre do amortecedor traseiro direito' },
      { key: 'travessa_traseira',   label: 'Travessa traseira' },
      { key: 'painel_traseiro',     label: 'Painel traseiro' },
      { key: 'assoalho_porta_malas',label: 'Assoalho do porta-malas' },
      { key: 'estepe_calha',        label: 'Calha do estepe' },
      { key: 'tampa_traseira_solda',label: 'Tampa traseira — soldas e marcos' },
    ],
  },
  {
    titulo: 'Assoalho & Inferior',
    itens: [
      { key: 'assoalho_dianteiro',  label: 'Assoalho dianteiro (motorista/passageiro)' },
      { key: 'assoalho_traseiro',   label: 'Assoalho traseiro' },
      { key: 'tunel_central',       label: 'Túnel central' },
      { key: 'fixacao_bancos',      label: 'Pontos de fixação dos bancos' },
      { key: 'protecao_inferior',   label: 'Proteção inferior / cárter' },
      { key: 'subframe_dianteiro',  label: 'Subframe / berço dianteiro' },
      { key: 'subframe_traseiro',   label: 'Subframe traseiro' },
    ],
  },
  {
    titulo: 'Lataria — Painéis Externos',
    itens: [
      { key: 'capo',                label: 'Capô (alinhamento, ondulação, pintura)' },
      { key: 'parachoque_dianteiro',label: 'Parachoque dianteiro' },
      { key: 'parachoque_traseiro', label: 'Parachoque traseiro' },
      { key: 'paralama_de',         label: 'Paralama dianteiro esquerdo' },
      { key: 'paralama_dd',         label: 'Paralama dianteiro direito' },
      { key: 'paralama_te',         label: 'Paralama traseiro esquerdo' },
      { key: 'paralama_td',         label: 'Paralama traseiro direito' },
      { key: 'porta_de',            label: 'Porta dianteira esquerda' },
      { key: 'porta_dd',            label: 'Porta dianteira direita' },
      { key: 'porta_te',            label: 'Porta traseira esquerda' },
      { key: 'porta_td',            label: 'Porta traseira direita' },
      { key: 'teto',                label: 'Teto (ondulações, pintura)' },
      { key: 'tampa_traseira',      label: 'Tampa traseira / porta-malas' },
      { key: 'spoiler_saia',        label: 'Spoiler / saia lateral' },
      { key: 'friso_borracha',      label: 'Frisos e borrachas de vedação' },
    ],
  },
  {
    titulo: 'Vidros & Retrovisores',
    itens: [
      { key: 'parabrisas',          label: 'Para-brisas (trincas, batidas)' },
      { key: 'vidro_traseiro',      label: 'Vidro traseiro' },
      { key: 'vidro_porta_de',      label: 'Vidro porta dianteira esquerda' },
      { key: 'vidro_porta_dd',      label: 'Vidro porta dianteira direita' },
      { key: 'vidro_porta_te',      label: 'Vidro porta traseira esquerda' },
      { key: 'vidro_porta_td',      label: 'Vidro porta traseira direita' },
      { key: 'vidro_fixo_e',        label: 'Vidro fixo lateral esquerdo' },
      { key: 'vidro_fixo_d',        label: 'Vidro fixo lateral direito' },
      { key: 'retro_ext_e',         label: 'Retrovisor externo esquerdo' },
      { key: 'retro_ext_d',         label: 'Retrovisor externo direito' },
      { key: 'retro_interno',       label: 'Retrovisor interno' },
    ],
  },
  {
    titulo: 'Iluminação',
    itens: [
      { key: 'farol_baixo_e',       label: 'Farol baixo esquerdo' },
      { key: 'farol_baixo_d',       label: 'Farol baixo direito' },
      { key: 'farol_alto_e',        label: 'Farol alto esquerdo' },
      { key: 'farol_alto_d',        label: 'Farol alto direito' },
      { key: 'farol_milha_e',       label: 'Farol de milha / neblina esquerdo' },
      { key: 'farol_milha_d',       label: 'Farol de milha / neblina direito' },
      { key: 'lanterna_traseira_e', label: 'Lanterna traseira esquerda' },
      { key: 'lanterna_traseira_d', label: 'Lanterna traseira direita' },
      { key: 'luz_freio',           label: 'Luzes de freio (3ª luz inclusive)' },
      { key: 'luz_re',              label: 'Luz de ré' },
      { key: 'luz_placa',           label: 'Luz da placa' },
      { key: 'pisca_de',            label: 'Pisca dianteiro esquerdo' },
      { key: 'pisca_dd',            label: 'Pisca dianteiro direito' },
      { key: 'pisca_te',            label: 'Pisca traseiro esquerdo' },
      { key: 'pisca_td',            label: 'Pisca traseiro direito' },
      { key: 'pisca_lateral_e',     label: 'Pisca lateral esquerdo' },
      { key: 'pisca_lateral_d',     label: 'Pisca lateral direito' },
    ],
  },
  {
    titulo: 'Mecânica — Motor',
    itens: [
      { key: 'motor_bloco',         label: 'Bloco do motor (vazamento, óleo)' },
      { key: 'tampa_valvulas',      label: 'Tampa de válvulas (vazamento)' },
      { key: 'coletor_admissao',    label: 'Coletor de admissão' },
      { key: 'coletor_escape',      label: 'Coletor de escape' },
      { key: 'correia_acessorios',  label: 'Correia de acessórios' },
      { key: 'correia_dentada',     label: 'Correia dentada / corrente' },
      { key: 'mangueiras',          label: 'Mangueiras (água, óleo, vácuo)' },
      { key: 'radiador',            label: 'Radiador' },
      { key: 'reservatorio_agua',   label: 'Reservatório de água' },
      { key: 'reservatorio_oleo',   label: 'Nível de óleo do motor' },
      { key: 'velas_bobinas',       label: 'Velas e bobinas' },
      { key: 'filtro_ar',           label: 'Filtro de ar' },
      { key: 'filtro_oleo',         label: 'Filtro de óleo' },
      { key: 'filtro_combustivel',  label: 'Filtro de combustível' },
      { key: 'bateria',             label: 'Bateria e terminais' },
      { key: 'alternador',          label: 'Alternador' },
      { key: 'motor_partida',       label: 'Motor de partida' },
      { key: 'coxim_motor',         label: 'Coxim do motor' },
      { key: 'coxim_cambio',        label: 'Coxim do câmbio' },
    ],
  },
  {
    titulo: 'Mecânica — Câmbio & Transmissão',
    itens: [
      { key: 'cambio_funcionamento',label: 'Câmbio — funcionamento das marchas' },
      { key: 'cambio_vazamento',    label: 'Câmbio — vazamentos' },
      { key: 'embreagem',           label: 'Embreagem (folga, pedal)' },
      { key: 'cardan',              label: 'Cardan / semi-eixos' },
      { key: 'diferencial',         label: 'Diferencial' },
      { key: 'caixa_transferencia', label: 'Caixa de transferência (4x4)' },
    ],
  },
  {
    titulo: 'Suspensão & Direção',
    itens: [
      { key: 'amortecedor_de',      label: 'Amortecedor dianteiro esquerdo' },
      { key: 'amortecedor_dd',      label: 'Amortecedor dianteiro direito' },
      { key: 'amortecedor_te',      label: 'Amortecedor traseiro esquerdo' },
      { key: 'amortecedor_td',      label: 'Amortecedor traseiro direito' },
      { key: 'mola_de',             label: 'Mola dianteira esquerda' },
      { key: 'mola_dd',             label: 'Mola dianteira direita' },
      { key: 'mola_te',             label: 'Mola traseira esquerda' },
      { key: 'mola_td',             label: 'Mola traseira direita' },
      { key: 'bandeja_de',          label: 'Bandeja dianteira esquerda' },
      { key: 'bandeja_dd',          label: 'Bandeja dianteira direita' },
      { key: 'pivo_e',              label: 'Pivô de suspensão esquerdo' },
      { key: 'pivo_d',              label: 'Pivô de suspensão direito' },
      { key: 'bieleta_de',          label: 'Bieleta estabilizadora dianteira esquerda' },
      { key: 'bieleta_dd',          label: 'Bieleta estabilizadora dianteira direita' },
      { key: 'bieleta_te',          label: 'Bieleta estabilizadora traseira esquerda' },
      { key: 'bieleta_td',          label: 'Bieleta estabilizadora traseira direita' },
      { key: 'buchas_bandeja',      label: 'Buchas de bandeja' },
      { key: 'terminal_direcao_e',  label: 'Terminal de direção esquerdo' },
      { key: 'terminal_direcao_d',  label: 'Terminal de direção direito' },
      { key: 'caixa_direcao',       label: 'Caixa de direção (vazamento, folga)' },
      { key: 'coluna_direcao',      label: 'Coluna de direção' },
    ],
  },
  {
    titulo: 'Freios',
    itens: [
      { key: 'pinca_de',            label: 'Pinça de freio dianteira esquerda' },
      { key: 'pinca_dd',            label: 'Pinça de freio dianteira direita' },
      { key: 'pinca_te',            label: 'Pinça de freio traseira esquerda' },
      { key: 'pinca_td',            label: 'Pinça de freio traseira direita' },
      { key: 'disco_de',            label: 'Disco/tambor dianteiro esquerdo' },
      { key: 'disco_dd',            label: 'Disco/tambor dianteiro direito' },
      { key: 'disco_te',            label: 'Disco/tambor traseiro esquerdo' },
      { key: 'disco_td',            label: 'Disco/tambor traseiro direito' },
      { key: 'pastilhas_dianteiras',label: 'Pastilhas dianteiras (espessura)' },
      { key: 'pastilhas_traseiras', label: 'Pastilhas traseiras (espessura)' },
      { key: 'mangueiras_freio',    label: 'Mangueiras / tubulação de freio' },
      { key: 'cilindro_mestre',     label: 'Cilindro mestre' },
      { key: 'servo_freio',         label: 'Servo freio (hidrovácuo)' },
      { key: 'freio_estacionamento',label: 'Freio de estacionamento' },
      { key: 'abs',                 label: 'ABS (luz, funcionamento)' },
    ],
  },
  {
    titulo: 'Escapamento & Combustível',
    itens: [
      { key: 'escapamento_dianteiro',label: 'Coletor / cano dianteiro' },
      { key: 'catalisador',         label: 'Catalisador' },
      { key: 'silencioso_traseiro', label: 'Silencioso traseiro' },
      { key: 'tanque',              label: 'Tanque de combustível' },
      { key: 'linha_combustivel',   label: 'Linha de combustível' },
      { key: 'bomba_combustivel',   label: 'Bomba de combustível (ruído)' },
    ],
  },
  {
    titulo: 'Pneus & Rodas',
    itens: [
      { key: 'pneu_de',             label: 'Pneu DE (marca, medida, sulco, ano)' },
      { key: 'pneu_dd',             label: 'Pneu DD (marca, medida, sulco, ano)' },
      { key: 'pneu_te',             label: 'Pneu TE (marca, medida, sulco, ano)' },
      { key: 'pneu_td',             label: 'Pneu TD (marca, medida, sulco, ano)' },
      { key: 'estepe',              label: 'Estepe (estado, calibragem)' },
      { key: 'roda_de',             label: 'Roda DE (riscos, batidas)' },
      { key: 'roda_dd',             label: 'Roda DD (riscos, batidas)' },
      { key: 'roda_te',             label: 'Roda TE (riscos, batidas)' },
      { key: 'roda_td',             label: 'Roda TD (riscos, batidas)' },
      { key: 'alinhamento',         label: 'Alinhamento (puxar pro lado)' },
      { key: 'balanceamento',       label: 'Balanceamento (vibração)' },
      { key: 'macaco_chave',        label: 'Macaco, chave de roda e triângulo' },
    ],
  },
  {
    titulo: 'Interior — Bancos & Acabamento',
    itens: [
      { key: 'banco_motorista',     label: 'Banco motorista (couro, costura, regulagens)' },
      { key: 'banco_passageiro',    label: 'Banco passageiro' },
      { key: 'banco_traseiro',      label: 'Banco traseiro (rebatimento)' },
      { key: 'volante',             label: 'Volante (forração, comandos)' },
      { key: 'painel_dashboard',    label: 'Painel / dashboard (rachaduras)' },
      { key: 'console_central',     label: 'Console central' },
      { key: 'forracao_teto',       label: 'Forração do teto' },
      { key: 'carpete_tapetes',     label: 'Carpete e tapetes' },
      { key: 'acabamento_portas',   label: 'Acabamento das portas (4)' },
      { key: 'macanetas_internas',  label: 'Maçanetas internas (4)' },
      { key: 'soleiras_internas',   label: 'Soleiras internas' },
    ],
  },
  {
    titulo: 'Interior — Eletrônica & Conforto',
    itens: [
      { key: 'painel_instrumentos', label: 'Painel de instrumentos (luzes)' },
      { key: 'multimidia',          label: 'Multimídia (touch, som, BT)' },
      { key: 'ar_frio',             label: 'Ar-condicionado — frio' },
      { key: 'ar_ventilacao',       label: 'Ar-condicionado — ventilação' },
      { key: 'aquecedor',           label: 'Aquecedor' },
      { key: 'desembacador',        label: 'Desembaçador (dianteiro/traseiro)' },
      { key: 'vidros_eletricos',    label: 'Vidros elétricos (4)' },
      { key: 'travas_eletricas',    label: 'Travas elétricas (4 + porta-malas)' },
      { key: 'retro_eletrico',      label: 'Retrovisores elétricos' },
      { key: 'banco_eletrico',      label: 'Banco com regulagem elétrica' },
      { key: 'teto_solar',          label: 'Teto solar (se houver)' },
      { key: 'sensor_estac_de',     label: 'Sensor de estacionamento dianteiro' },
      { key: 'sensor_estac_tr',     label: 'Sensor de estacionamento traseiro' },
      { key: 'camera_re',           label: 'Câmera de ré' },
      { key: 'iluminacao_interna',  label: 'Iluminação interna' },
      { key: 'acendedor_usb',       label: 'Acendedor / USB / tomada 12V' },
    ],
  },
  {
    titulo: 'Segurança',
    itens: [
      { key: 'cinto_motorista',     label: 'Cinto motorista' },
      { key: 'cinto_passageiro',    label: 'Cinto passageiro' },
      { key: 'cinto_traseiros',     label: 'Cintos traseiros (3)' },
      { key: 'airbag_motorista',    label: 'Airbag motorista (luz)' },
      { key: 'airbag_passageiro',   label: 'Airbag passageiro' },
      { key: 'airbag_laterais',     label: 'Airbags laterais / cortina' },
      { key: 'cadeirinha_isofix',   label: 'Pontos ISOFIX' },
      { key: 'travas_seguranca',    label: 'Travas de segurança porta traseira' },
    ],
  },
  {
    titulo: 'Test-drive (funcional)',
    itens: [
      { key: 'partida_frio',        label: 'Partida a frio' },
      { key: 'ruido_motor',         label: 'Ruídos do motor em marcha lenta' },
      { key: 'ruido_suspensao',     label: 'Ruídos de suspensão (asfalto / lombada)' },
      { key: 'ruido_freio',         label: 'Ruídos de freio (chiado, vibração)' },
      { key: 'direcao_folga',       label: 'Folga na direção' },
      { key: 'embreagem_pegada',    label: 'Pegada da embreagem' },
      { key: 'marcha_engata',       label: 'Marchas engatam macio' },
      { key: 'ar_quente',           label: 'Ar-condicionado mantém frio em movimento' },
      { key: 'painel_luzes',        label: 'Painel sem luzes acesas indevidas' },
    ],
  },
];

const STATUS_OPTIONS: { value: StatusItem; label: string; cls: string; Icon: React.ElementType }[] = [
  { value: 'ok',      label: 'OK',      cls: 'border-success text-success-deep bg-success/10 font-bold', Icon: CheckCircle2 },
  { value: 'atencao', label: 'Atenção', cls: 'border-warning text-warning-deep bg-warning/10 font-bold', Icon: AlertTriangle },
  { value: 'critico', label: 'Crítico', cls: 'border-danger text-danger-deep bg-danger/10 font-bold',    Icon: XCircle },
  { value: 'na',      label: 'N/A',     cls: 'border-ink text-bone bg-ink font-bold',                    Icon: () => <span className="text-xs">∅</span> },
];

const PARECERES = [
  { value: 'aprovado',               label: 'Aprovado',                cls: 'border-success text-success-deep bg-success/5' },
  { value: 'aprovado_com_ressalva',  label: 'Aprovado com ressalva',   cls: 'border-warning text-warning-deep bg-warning/5' },
  { value: 'reprovado',              label: 'Reprovado',               cls: 'border-danger text-danger-deep bg-danger/5' },
];

export default function VistoriaVexa() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [salvouFlash, setSalvouFlash] = useState(false);
  const [colapsada, setColapsada] = useState<Record<string, boolean>>({});

  const { data: veiculo } = useQuery({
    queryKey: ['veiculo-full', id],
    queryFn: () => api.get<VeiculoFull>(`/api/veiculos/${id}/full`),
    enabled: !!id,
  });

  const { data: vistoria } = useQuery({
    queryKey: ['vistoria', id],
    queryFn: () => api.get<Vistoria | null>(`/api/veiculos/${id}/vistoria`),
    enabled: !!id,
  });

  const [form, setForm] = useState<Vistoria>({ veiculoId: Number(id) });

  useEffect(() => {
    if (vistoria) setForm(vistoria);
    else if (veiculo) setForm({ veiculoId: Number(id), kmVistoria: veiculo.km, dataVistoria: new Date().toISOString().slice(0, 10) });
  }, [vistoria, veiculo, id]);

  const save = useMutation({
    mutationFn: (data: Vistoria) => api.put(`/api/veiculos/${id}/vistoria`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['vistoria', id] });
      setSalvouFlash(true);
      setTimeout(() => setSalvouFlash(false), 2000);
    },
  });

  const setItem = (key: string, patch: Partial<{ status: StatusItem; obs: string }>) => {
    setForm((prev) => ({
      ...prev,
      itens: {
        ...prev.itens,
        [key]: { ...prev.itens?.[key], status: patch.status ?? prev.itens?.[key]?.status ?? 'na', ...patch } as any,
      },
    }));
  };

  if (!veiculo) return <div className="p-32 text-center text-granite-500">Carregando…</div>;

  const fotos = vistoria?.fotos ?? [];

  // Resumos
  const totalItens = CATEGORIAS.reduce((s, c) => s + c.itens.length, 0);
  const okCount = Object.values(form.itens ?? {}).filter((i) => i?.status === 'ok').length;
  const atencaoCount = Object.values(form.itens ?? {}).filter((i) => i?.status === 'atencao').length;
  const criticoCount = Object.values(form.itens ?? {}).filter((i) => i?.status === 'critico').length;
  const preenchidos = okCount + atencaoCount + criticoCount;

  return (
    <div className="pb-24">
      {/* Toolbar */}
      <div className="sticky top-0 z-30 bg-bone/90 vx-glass border-b border-granite-200">
        <div className="px-8 lg:px-12 py-4 flex items-center justify-between">
          <button onClick={() => navigate(`/admin/v/${id}`)} className="btn-link">
            <ArrowLeft size={14}/> Voltar ao veículo
          </button>
          <div className="flex items-center gap-2">
            <button onClick={() => window.print()} className="btn-ghost h-9">
              <Printer size={14}/> Imprimir laudo
            </button>
            <button
              onClick={() => save.mutate(form)}
              disabled={save.isPending}
              className={`btn-ink h-9 px-5 ${salvouFlash ? 'bg-success' : ''}`}
            >
              {save.isPending ? <Loader2 size={14} className="animate-spin"/> : salvouFlash ? <CheckCircle2 size={14}/> : <Save size={14}/>}
              {save.isPending ? 'Salvando…' : salvouFlash ? 'Salvo' : 'Salvar vistoria'}
            </button>
          </div>
        </div>
      </div>

      {/* Cabeçalho */}
      <header className="px-8 lg:px-12 pt-8 pb-6 border-b border-granite-200">
        <div className="flex items-end justify-between gap-6 flex-wrap">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <VexaLogo className="h-4 w-auto"/>
              <span className="vx-eyebrow text-granite-500">vistoria · laudo de inspeção profunda</span>
            </div>
            <h1 className="vx-h1">
              {veiculo.marca} <span className="italic font-display">{veiculo.modelo}</span>
            </h1>
            <div className="vx-eyebrow mt-2 text-granite-600">
              {veiculo.placa ? fmtPlaca(veiculo.placa) : '—'} · {veiculo.anoFabricacao}/{veiculo.anoModelo} · {veiculo.cor} · {fmtKm(veiculo.km)}
            </div>
          </div>
          <div className="flex gap-2">
            <Pill cor="success" label="OK" qtd={okCount}/>
            <Pill cor="warning" label="Atenção" qtd={atencaoCount}/>
            <Pill cor="danger" label="Crítico" qtd={criticoCount}/>
            <Pill cor="granite" label="Preenchidos" qtd={`${preenchidos}/${totalItens}`}/>
          </div>
        </div>
      </header>

      <div className="px-8 lg:px-12 py-8 max-w-6xl mx-auto space-y-8">
        {/* Dados gerais */}
        <Bloco titulo="Dados da vistoria">
          <div className="grid lg:grid-cols-4 gap-4">
            <Field label="Data da vistoria">
              <input type="date" value={form.dataVistoria?.slice(0, 10) ?? ''} onChange={(e) => setForm({ ...form, dataVistoria: e.target.value })} className="input"/>
            </Field>
            <Field label="KM no momento">
              <input type="number" value={form.kmVistoria ?? ''} onChange={(e) => setForm({ ...form, kmVistoria: Number(e.target.value) })} className="input"/>
            </Field>
            <Field label="Vistoriador">
              <input value={form.vistoriador ?? ''} onChange={(e) => setForm({ ...form, vistoriador: e.target.value })} className="input" placeholder="Nome completo"/>
            </Field>
            <Field label="Registro / matrícula">
              <input value={form.vistoriadorRegistro ?? ''} onChange={(e) => setForm({ ...form, vistoriadorRegistro: e.target.value })} className="input" placeholder="ex: CRT-AM 12345"/>
            </Field>
            <Field label="Local da vistoria" span={4}>
              <input value={form.localVistoria ?? ''} onChange={(e) => setForm({ ...form, localVistoria: e.target.value })} className="input" placeholder="ex: Pátio Carros Manaus — Adrianópolis, Manaus/AM"/>
            </Field>
          </div>
        </Bloco>

        {/* Checklist por categoria */}
        {CATEGORIAS.map((cat) => {
          const collapsed = colapsada[cat.titulo];
          const catItensPreenchidos = cat.itens.filter((it) => {
            const s = form.itens?.[it.key]?.status;
            return s && s !== 'na';
          }).length;
          const catItensCritico = cat.itens.filter((it) => form.itens?.[it.key]?.status === 'critico').length;
          const catItensAtencao = cat.itens.filter((it) => form.itens?.[it.key]?.status === 'atencao').length;

          return (
            <section key={cat.titulo} className="border border-granite-200 rounded-md overflow-hidden bg-bone">
              <button
                onClick={() => setColapsada((c) => ({ ...c, [cat.titulo]: !c[cat.titulo] }))}
                className="w-full flex items-center justify-between gap-4 px-5 py-4 hover:bg-granite-50 transition"
              >
                <div className="text-left">
                  <h3 className="vx-h3">{cat.titulo}</h3>
                  <div className="vx-eyebrow text-granite-500 mt-0.5">{catItensPreenchidos}/{cat.itens.length} avaliados</div>
                </div>
                <div className="flex items-center gap-2">
                  {catItensCritico > 0 && <span className="pill border-danger/40 text-danger-deep bg-danger/5">{catItensCritico} crítico{catItensCritico > 1 ? 's' : ''}</span>}
                  {catItensAtencao > 0 && <span className="pill border-warning/40 text-warning-deep bg-warning/5">{catItensAtencao} atenção</span>}
                  {collapsed ? <ChevronDown size={18} className="text-granite-500"/> : <ChevronUp size={18} className="text-granite-500"/>}
                </div>
              </button>
              {!collapsed && (
                <ul className="border-t border-granite-200 divide-y divide-granite-200">
                  {cat.itens.map((it) => (
                    <ItemRow
                      key={it.key}
                      veiculoId={Number(id)}
                      item={it}
                      cur={form.itens?.[it.key]}
                      fotos={fotos.filter((f) => f.item === it.key)}
                      onStatus={(status) => setItem(it.key, { status })}
                      onObs={(obs) => setItem(it.key, { obs })}
                      onFotoUploaded={() => qc.invalidateQueries({ queryKey: ['vistoria', id] })}
                      onFotoDelete={(fotoId) => qc.invalidateQueries({ queryKey: ['vistoria', id] }).then(() => fotoId)}
                    />
                  ))}
                </ul>
              )}
            </section>
          );
        })}

        {/* Observações */}
        <Bloco titulo="Observações gerais">
          <textarea
            rows={5}
            value={form.observacoes ?? ''}
            onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
            placeholder="Anotações livres sobre o estado do veículo, reparos sugeridos, histórico relatado…"
            className="input-boxed w-full"
          />
        </Bloco>

        {/* Parecer */}
        <Bloco titulo="Parecer final">
          <div className="grid grid-cols-3 gap-3">
            {PARECERES.map((p) => {
              const ativo = form.parecer === p.value;
              return (
                <button
                  key={p.value}
                  onClick={() => setForm({ ...form, parecer: p.value as any })}
                  className={`border-2 rounded-md p-4 text-left transition ${ativo ? p.cls : 'border-granite-200 hover:border-granite-300 bg-bone'}`}
                >
                  <div className="text-base font-semibold">{p.label}</div>
                </button>
              );
            })}
          </div>
        </Bloco>

        {/* Ações */}
        <div className="flex items-center justify-between pt-6 border-t border-granite-200">
          <Link to={`/admin/v/${id}`} className="btn-ghost">← Voltar ao veículo</Link>
          <button onClick={() => save.mutate(form)} disabled={save.isPending} className="btn-ink h-12 px-8">
            {save.isPending ? 'Salvando…' : <><Save size={16}/> Salvar vistoria</>}
          </button>
        </div>

        {vistoria?.updatedAt && (
          <div className="text-xs text-granite-400 text-center italic">
            Última atualização: {fmtData(vistoria.updatedAt)}
          </div>
        )}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   ItemRow — uma linha do checklist com status + foto por item
   ────────────────────────────────────────────────────────────── */
function ItemRow({
  veiculoId, item, cur, fotos, onStatus, onObs, onFotoUploaded, onFotoDelete,
}: {
  veiculoId: number;
  item: { key: string; label: string };
  cur?: { status?: StatusItem; obs?: string };
  fotos: VistoriaFoto[];
  onStatus: (s: StatusItem) => void;
  onObs: (s: string) => void;
  onFotoUploaded: () => void;
  onFotoDelete: (fotoId: number) => any;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();

  const upload = useMutation({
    mutationFn: (files: FileList) => {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('arquivos', f));
      fd.append('item', item.key);
      return api.upload(`/api/veiculos/${veiculoId}/vistoria/fotos`, fd);
    },
    onSuccess: () => { onFotoUploaded(); if (ref.current) ref.current.value = ''; },
  });

  const del = useMutation({
    mutationFn: (fotoId: number) => api.del(`/api/veiculos/${veiculoId}/vistoria/fotos/${fotoId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vistoria', String(veiculoId)] }),
  });

  return (
    <li className={`p-3 ${cur?.status === 'critico' ? 'bg-danger/5' : cur?.status === 'atencao' ? 'bg-warning/5' : ''}`}>
      <div className="flex items-start gap-4">
        <div className="flex-1 min-w-0">
          <div className="text-sm text-ink">{item.label}</div>
          {cur?.status && cur.status !== 'na' && (
            <input
              value={cur.obs ?? ''}
              onChange={(e) => onObs(e.target.value)}
              placeholder="Observação técnica (opcional)…"
              className="input text-xs mt-1.5 py-1"
            />
          )}
          {fotos.length > 0 && (
            <div className="flex gap-1.5 mt-2 flex-wrap">
              {fotos.map((f) => (
                <div key={f.id} className="relative w-14 h-14 bg-snow overflow-hidden border border-granite-200 group">
                  <a href={f.url} target="_blank" rel="noreferrer">
                    <img src={f.url} alt="" className="w-full h-full object-cover"/>
                  </a>
                  <button
                    onClick={() => confirm('Excluir foto?') && del.mutate(f.id)}
                    className="absolute top-0 right-0 size-5 bg-bone/90 grid place-items-center opacity-0 group-hover:opacity-100 transition hover:bg-danger hover:text-bone"
                    title="Excluir"
                  >
                    <Trash2 size={10}/>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-1.5 shrink-0">
          <div className="flex gap-1">
            {STATUS_OPTIONS.map((opt) => {
              const ativo = cur?.status === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => onStatus(opt.value)}
                  className={`pill ${ativo ? opt.cls : 'border-granite-300 text-granite-400 bg-bone hover:border-granite-400'}`}
                  title={opt.label}
                >
                  <opt.Icon size={11}/>
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>
          <input
            ref={ref}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e) => e.target.files?.length && upload.mutate(e.target.files)}
          />
          <button
            onClick={() => ref.current?.click()}
            disabled={upload.isPending}
            className="text-[11px] uppercase tracking-wider text-granite-500 hover:text-ink inline-flex items-center gap-1.5 justify-end"
          >
            {upload.isPending ? <Loader2 size={11} className="animate-spin"/> : <Camera size={11}/>}
            {upload.isPending ? 'enviando…' : fotos.length > 0 ? `+ foto (${fotos.length})` : '+ foto'}
          </button>
        </div>
      </div>
    </li>
  );
}

function Bloco({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="pb-2 border-b border-granite-200">
        <div className="vx-eyebrow">{titulo}</div>
        {subtitulo && <div className="text-xs text-granite-500 mt-1 normal-case tracking-normal">{subtitulo}</div>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children, span }: { label: string; children: React.ReactNode; span?: number }) {
  const cls: Record<number, string> = { 1: '', 2: 'lg:col-span-2', 3: 'lg:col-span-3', 4: 'lg:col-span-4' };
  return (
    <div className={span ? cls[span] : ''}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

function Pill({ cor, label, qtd }: { cor: 'success' | 'warning' | 'danger' | 'granite'; label: string; qtd: number | string }) {
  const map: Record<typeof cor, string> = {
    success: 'border-success/40 text-success-deep bg-success/5',
    warning: 'border-warning/40 text-warning-deep bg-warning/5',
    danger: 'border-danger/40 text-danger-deep bg-danger/5',
    granite: 'border-granite-300 text-granite-600 bg-granite-50',
  };
  return (
    <div className={`border ${map[cor]} rounded-md px-3 py-1.5 text-center min-w-[72px]`}>
      <div className="vx-eyebrow leading-none">{label}</div>
      <div className="num-display text-base leading-none mt-1">{qtd}</div>
    </div>
  );
}
