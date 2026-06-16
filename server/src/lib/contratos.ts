import PDFDocument from 'pdfkit';
import type { Veiculo, Cliente, Venda, User } from '../db/schema.js';

const LOJA = {
  nome: process.env.LOJA_NOME ?? 'Carros Manaus',
  grupo: process.env.LOJA_GRUPO ?? 'Carros Manaus',
  razaoSocial: process.env.LOJA_RAZAO_SOCIAL ?? 'Carros Manaus Marketplace LTDA',
  cnpj: process.env.LOJA_CNPJ ?? '00.000.000/0001-00',
  endereco: process.env.LOJA_ENDERECO ?? 'Av. Djalma Batista, 1719',
  cidade: process.env.LOJA_CIDADE ?? 'Manaus/AM',
  cep: process.env.LOJA_CEP ?? '69057-070',
  telefone: process.env.LOJA_TELEFONE ?? '(92) 99999-9999',
  email: process.env.LOJA_EMAIL ?? 'contato@carrosmanaus.com.br',
};

// ─── Papel timbrado (cabeçalho/rodapé configurável) ─────────────────────────
export interface PapelTimbrado {
  /** Path do logo (ex: /uploads/logo-x.png). Só PNG/JPG renderizam no PDF. */
  logoUrl: string | null;
  /** true = mostra o logo (imagem); false = mostra o nome em texto (wordmark). */
  mostrarLogo: boolean;
  empresa: {
    nome: string;
    razaoSocial: string;
    cnpj: string;
    endereco: string;
    cidade: string;
    cep: string;
    telefone: string;
    email: string;
  };
  /** Texto do rodapé. Suporta {{empresa.nome}}, {{empresa.razaoSocial}}, {{pagina}}, {{total}}. */
  rodapeTexto: string;
}

/** Config padrão derivada da constante LOJA. */
export function papelTimbradoPadrao(): PapelTimbrado {
  return {
    logoUrl: null,
    mostrarLogo: false,
    empresa: {
      nome: LOJA.nome,
      razaoSocial: LOJA.razaoSocial,
      cnpj: LOJA.cnpj,
      endereco: LOJA.endereco,
      cidade: LOJA.cidade,
      cep: LOJA.cep,
      telefone: LOJA.telefone,
      email: LOJA.email,
    },
    rodapeTexto: '{{empresa.nome}} · {{empresa.razaoSocial}} · pág. {{pagina}}/{{total}}',
  };
}

/** Config resolvida que vai pro renderer (logoPath absoluto já validado). */
export interface PapelTimbradoResolvido extends PapelTimbrado {
  /** Caminho ABSOLUTO do arquivo de logo (resolvido e validado pela rota). */
  logoPath?: string | null;
}

const fmtBRL = (v: number | string) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v));

const fmtData = (d: Date | string) =>
  new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });

const ext = (n: number) => {
  // Conversor numérico → extenso simplificado para valores monetários comuns
  const reais = Math.floor(n);
  const cents = Math.round((n - reais) * 100);
  if (cents > 0) return `${fmtBRL(n)} (${reais} reais e ${cents} centavos)`;
  return `${fmtBRL(n)} (${reais} reais)`;
};

interface DadosContrato {
  venda: Venda;
  veiculo: Veiculo;
  cliente: Cliente;
  vendedor?: { name: string } | null;
}

export type TipoContrato = 'compra-venda' | 'recibo-venda' | 'recibo-reserva' | 'termo-garantia' | 'termo-entrega';

export function gerarContrato(
  tipo: TipoContrato,
  dados: DadosContrato,
  papel: PapelTimbradoResolvido = papelTimbradoPadrao(),
): PDFKit.PDFDocument {
  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    bufferPages: true,
    info: { Title: tituloContrato(tipo), Author: papel.empresa.razaoSocial },
  });
  cabecalho(doc, tituloContrato(tipo), papel);

  switch (tipo) {
    case 'compra-venda':
      contratoCompraVenda(doc, dados);
      break;
    case 'recibo-venda':
      reciboVenda(doc, dados);
      break;
    case 'recibo-reserva':
      reciboReserva(doc, dados);
      break;
    case 'termo-garantia':
      termoGarantia(doc, dados);
      break;
    case 'termo-entrega':
      termoEntrega(doc, dados);
      break;
  }

  rodape(doc, papel);
  return doc;
}

function tituloContrato(tipo: TipoContrato): string {
  return {
    'compra-venda': 'CONTRATO DE COMPRA E VENDA DE VEÍCULO',
    'recibo-venda': 'RECIBO DE PAGAMENTO',
    'recibo-reserva': 'RECIBO DE SINAL / RESERVA',
    'termo-garantia': 'TERMO DE GARANTIA',
    'termo-entrega': 'TERMO DE ENTREGA E VISTORIA',
  }[tipo];
}

function cabecalho(doc: PDFKit.PDFDocument, titulo: string, cfg: PapelTimbradoResolvido) {
  const e = cfg.empresa;
  // Logo (imagem) OU wordmark (texto), conforme config
  if (cfg.mostrarLogo && cfg.logoPath) {
    try {
      doc.image(cfg.logoPath, 50, 45, { fit: [180, 60] });
    } catch {
      // Se o logo falhar (formato inválido), cai pro wordmark
      doc.fillColor('#0a0a0a').font('Helvetica-Bold').fontSize(28).text(e.nome.toLowerCase(), 50, 50, { align: 'left' });
    }
  } else {
    doc.fillColor('#0a0a0a').font('Helvetica-Bold').fontSize(28).text(e.nome.toLowerCase(), 50, 50, { align: 'left' });
  }

  // Dados da empresa (alinhados à direita pra não colidir com o logo)
  doc.fontSize(8).font('Helvetica').fillColor('#999');
  doc.text(`${e.razaoSocial} · CNPJ ${e.cnpj}`, 300, 50, { width: 245, align: 'right' });
  doc.text(`${e.endereco} · ${e.cidade} · ${e.cep}`, 300, 62, { width: 245, align: 'right' });
  doc.text(`${e.telefone} · ${e.email}`, 300, 74, { width: 245, align: 'right' });

  doc.moveTo(50, 115).lineTo(545, 115).strokeColor('#0a0a0a').lineWidth(2).stroke();

  doc.fillColor('#0a0a0a').font('Helvetica-Bold').fontSize(14).text(titulo, 50, 135, { align: 'center', width: 495 });
  doc.moveDown(2);
}

function rodape(doc: PDFKit.PDFDocument, cfg: PapelTimbradoResolvido) {
  const total = doc.bufferedPageRange().count;
  for (let i = 0; i < total; i++) {
    doc.switchToPage(i);
    const texto = cfg.rodapeTexto
      .replace(/\{\{\s*empresa\.nome\s*\}\}/g, cfg.empresa.nome)
      .replace(/\{\{\s*empresa\.razaoSocial\s*\}\}/g, cfg.empresa.razaoSocial)
      .replace(/\{\{\s*empresa\.cnpj\s*\}\}/g, cfg.empresa.cnpj)
      .replace(/\{\{\s*pagina\s*\}\}/g, String(i + 1))
      .replace(/\{\{\s*total\s*\}\}/g, String(total));
    doc.fontSize(8).fillColor('#999').font('Helvetica')
      .text(texto, 50, doc.page.height - 40, { align: 'center', width: 495 });
  }
}

function paragrafo(doc: PDFKit.PDFDocument, texto: string) {
  doc.fontSize(10).fillColor('#0a0a0a').font('Helvetica').text(texto, { align: 'justify', lineGap: 3 });
  doc.moveDown(0.7);
}

function clausula(doc: PDFKit.PDFDocument, titulo: string, texto: string) {
  doc.fontSize(11).font('Helvetica-Bold').text(titulo);
  doc.moveDown(0.3);
  paragrafo(doc, texto);
}

function linha(doc: PDFKit.PDFDocument, label: string, valor: string) {
  doc.fontSize(10).font('Helvetica-Bold').text(`${label}: `, { continued: true })
    .font('Helvetica').text(valor);
}

function assinaturas(
  doc: PDFKit.PDFDocument,
  lojaLabel = 'VENDEDORA',
  clienteLabel = 'COMPRADOR(A)',
  empresa: { razaoSocial: string; cnpj: string; cidade: string } = LOJA,
) {
  doc.moveDown(3);
  const y = doc.y;

  if (y > 680) doc.addPage();

  doc.fontSize(10).fillColor('#0a0a0a').text(`${empresa.cidade}, ${fmtData(new Date())}.`, { align: 'right' });
  doc.moveDown(3);

  const yBase = doc.y;
  doc.moveTo(80, yBase).lineTo(260, yBase).strokeColor('#0a0a0a').lineWidth(0.5).stroke();
  doc.moveTo(335, yBase).lineTo(515, yBase).stroke();

  doc.fontSize(9).font('Helvetica').fillColor('#0a0a0a').text(empresa.razaoSocial, 80, yBase + 5, { width: 180, align: 'center' });
  doc.text(`CNPJ ${empresa.cnpj} (${lojaLabel})`, 80, yBase + 18, { width: 180, align: 'center' });

  doc.text(clienteLabel, 335, yBase + 18, { width: 180, align: 'center' });
}

// ─── 1. CONTRATO DE COMPRA E VENDA ───────────────────────────────────────────
function contratoCompraVenda(doc: PDFKit.PDFDocument, { venda, veiculo, cliente }: DadosContrato) {
  doc.fontSize(11).font('Helvetica-Bold').text('PARTES');
  doc.moveDown(0.5);

  paragrafo(
    doc,
    `VENDEDORA: ${LOJA.razaoSocial}, inscrita no CNPJ sob nº ${LOJA.cnpj}, com sede em ${LOJA.endereco}, ${LOJA.cidade}, doravante denominada VENDEDORA.`,
  );

  paragrafo(
    doc,
    `COMPRADOR(A): ${cliente.nome}, ${cliente.tipo === 'pj' ? 'inscrita no CNPJ sob' : 'portador(a) do documento'} nº ${
      cliente.documento ?? '—'
    }${cliente.endereco ? `, residente em ${cliente.endereco}` : ''}${
      cliente.cidade ? `, ${cliente.cidade}/${cliente.uf ?? ''}` : ''
    }, doravante denominado(a) COMPRADOR(A).`,
  );

  doc.fontSize(11).font('Helvetica-Bold').text('OBJETO');
  doc.moveDown(0.5);
  paragrafo(
    doc,
    `Constitui objeto deste contrato o veículo a seguir descrito, livre e desembaraçado de quaisquer ônus, gravames ou pendências:`,
  );

  doc.fontSize(10);
  linha(doc, 'Marca / Modelo', `${veiculo.marca} ${veiculo.modelo}${veiculo.versao ? ' ' + veiculo.versao : ''}`);
  linha(doc, 'Ano fabricação / modelo', `${veiculo.anoFabricacao}/${veiculo.anoModelo}`);
  linha(doc, 'Cor', veiculo.cor);
  linha(doc, 'Combustível / Câmbio', `${veiculo.combustivel} · ${veiculo.cambio}`);
  if (veiculo.placa) linha(doc, 'Placa', veiculo.placa);
  if (veiculo.chassi) linha(doc, 'Chassi', veiculo.chassi);
  if (veiculo.renavam) linha(doc, 'Renavam', veiculo.renavam);
  linha(doc, 'KM rodados', String(veiculo.km));
  doc.moveDown();

  clausula(
    doc,
    'CLÁUSULA 1ª — DO PREÇO E PAGAMENTO',
    `O preço total e ajustado entre as partes para o veículo é de ${ext(
      Number(venda.valorVenda),
    )}, pago pelo COMPRADOR(A) à VENDEDORA na seguinte forma: ${formaPagamentoTexto(venda)}.`,
  );

  clausula(
    doc,
    'CLÁUSULA 2ª — DA TRANSFERÊNCIA',
    `A VENDEDORA se compromete a entregar ao COMPRADOR(A) a documentação necessária para a transferência do veículo junto ao DETRAN no prazo legal, sendo de responsabilidade do COMPRADOR(A) os custos de transferência, IPVA, licenciamento e seguro a partir da data deste contrato.`,
  );

  clausula(
    doc,
    'CLÁUSULA 3ª — DA POSSE',
    `A posse do veículo é transferida ao COMPRADOR(A) na presente data, passando este a responder por todos os encargos e responsabilidades decorrentes do uso do bem.`,
  );

  clausula(
    doc,
    'CLÁUSULA 4ª — DA VISTORIA',
    `O COMPRADOR(A) declara ter vistoriado o veículo, conhecer suas condições mecânicas, estéticas e de funcionamento, recebendo-o no estado em que se encontra.`,
  );

  clausula(
    doc,
    'CLÁUSULA 5ª — DO FORO',
    `As partes elegem o foro da comarca de ${LOJA.cidade.split('/')[0]} para dirimir quaisquer questões oriundas deste contrato, com renúncia expressa a qualquer outro, por mais privilegiado que seja.`,
  );

  paragrafo(doc, 'E por estarem assim justas e contratadas, as partes assinam o presente em duas vias de igual teor.');

  assinaturas(doc);
}

// ─── 2. RECIBO DE VENDA ──────────────────────────────────────────────────────
function reciboVenda(doc: PDFKit.PDFDocument, { venda, veiculo, cliente }: DadosContrato) {
  paragrafo(
    doc,
    `Recebemos de ${cliente.nome}${
      cliente.documento ? `, ${cliente.tipo === 'pj' ? 'CNPJ' : 'CPF'} ${cliente.documento}` : ''
    }, a quantia de ${ext(Number(venda.valorVenda))}, referente à compra do veículo abaixo identificado:`,
  );

  doc.moveDown(0.5);
  doc.fontSize(10);
  linha(doc, 'Veículo', `${veiculo.marca} ${veiculo.modelo}${veiculo.versao ? ' ' + veiculo.versao : ''}`);
  linha(doc, 'Ano', `${veiculo.anoFabricacao}/${veiculo.anoModelo}`);
  if (veiculo.placa) linha(doc, 'Placa', veiculo.placa);
  if (veiculo.chassi) linha(doc, 'Chassi', veiculo.chassi);
  linha(doc, 'Cor', veiculo.cor);
  linha(doc, 'KM', String(veiculo.km));
  doc.moveDown();

  doc.fontSize(11).font('Helvetica-Bold').text('Forma de pagamento');
  doc.moveDown(0.3);
  paragrafo(doc, formaPagamentoTexto(venda));

  paragrafo(
    doc,
    `Para clareza e para que produza os efeitos de direito, firmamos o presente recibo, dando plena, geral e irrevogável quitação à parte pagadora.`,
  );

  assinaturas(doc, 'RECEBEDOR', 'PAGADOR');
}

// ─── 3. RECIBO DE RESERVA ────────────────────────────────────────────────────
function reciboReserva(doc: PDFKit.PDFDocument, { venda, veiculo, cliente }: DadosContrato) {
  const sinal = Number(venda.entrada) || Number(venda.valorVenda) * 0.1;

  paragrafo(
    doc,
    `Recebemos de ${cliente.nome}${
      cliente.documento ? `, ${cliente.tipo === 'pj' ? 'CNPJ' : 'CPF'} ${cliente.documento}` : ''
    }, a quantia de ${ext(sinal)}, a título de SINAL para reserva do veículo:`,
  );

  doc.moveDown(0.5);
  doc.fontSize(10);
  linha(doc, 'Veículo', `${veiculo.marca} ${veiculo.modelo}${veiculo.versao ? ' ' + veiculo.versao : ''}`);
  linha(doc, 'Ano', `${veiculo.anoFabricacao}/${veiculo.anoModelo}`);
  if (veiculo.placa) linha(doc, 'Placa', veiculo.placa);
  linha(doc, 'Valor total acordado', fmtBRL(venda.valorVenda));
  linha(doc, 'Saldo a quitar', fmtBRL(Number(venda.valorVenda) - sinal));
  doc.moveDown();

  clausula(
    doc,
    'CONDIÇÕES',
    `O presente sinal será deduzido do valor total na efetivação da compra. Caso o COMPRADOR(A) desista da aquisição, o valor pago a título de sinal será retido a título de indenização. Caso a VENDEDORA desista, o valor será restituído em dobro, conforme art. 418 do Código Civil.`,
  );

  clausula(
    doc,
    'PRAZO',
    `A reserva é válida por 5 (cinco) dias corridos, contados desta data, prazo no qual o COMPRADOR(A) deverá efetivar o pagamento do saldo remanescente.`,
  );

  assinaturas(doc, 'VENDEDORA', 'RESERVANTE');
}

// ─── 4. TERMO DE GARANTIA ────────────────────────────────────────────────────
function termoGarantia(doc: PDFKit.PDFDocument, { veiculo, cliente }: DadosContrato) {
  paragrafo(
    doc,
    `A ${LOJA.razaoSocial} concede ao(à) cliente ${cliente.nome} a garantia abaixo descrita para o veículo:`,
  );

  doc.moveDown(0.5);
  doc.fontSize(10);
  linha(doc, 'Veículo', `${veiculo.marca} ${veiculo.modelo}${veiculo.versao ? ' ' + veiculo.versao : ''}`);
  linha(doc, 'Ano', `${veiculo.anoFabricacao}/${veiculo.anoModelo}`);
  if (veiculo.placa) linha(doc, 'Placa', veiculo.placa);
  if (veiculo.chassi) linha(doc, 'Chassi', veiculo.chassi);
  linha(doc, 'KM na entrega', String(veiculo.km));
  doc.moveDown();

  clausula(
    doc,
    'COBERTURA',
    `A garantia abrange exclusivamente os componentes internos do MOTOR e do CÂMBIO (caixa de marchas), pelo prazo de 90 (noventa) dias OU 3.000 (três mil) quilômetros, o que ocorrer primeiro, contados a partir da data de entrega do veículo.`,
  );

  clausula(
    doc,
    'EXCLUSÕES',
    `Não estão cobertos por esta garantia: itens de desgaste natural (correias, filtros, embreagem, pastilhas e discos de freio, pneus, baterias, lâmpadas, velas, óleos e fluidos), partes elétricas e eletrônicas externas ao motor/câmbio, ar-condicionado, suspensão, escapamento, chicotes elétricos, sensores, módulos, vidros, lataria, pintura, estofamento e quaisquer danos decorrentes de mau uso, batidas, falta de manutenção, alterações no projeto original ou utilização inadequada do combustível.`,
  );

  clausula(
    doc,
    'CONDIÇÕES',
    `Para acionamento da garantia o cliente deverá comunicar a ${LOJA.razaoSocial} imediatamente ao identificar o defeito, levando o veículo à oficina credenciada indicada pela vendedora. Reparos realizados em outros estabelecimentos sem prévia autorização cancelam automaticamente a garantia.`,
  );

  assinaturas(doc, 'GARANTIDORA', 'CLIENTE');
}

// ─── 5. TERMO DE ENTREGA ─────────────────────────────────────────────────────
function termoEntrega(doc: PDFKit.PDFDocument, { veiculo, cliente }: DadosContrato) {
  paragrafo(
    doc,
    `Pelo presente, declaro que recebi nesta data, da ${LOJA.razaoSocial}, o veículo abaixo identificado, em pleno funcionamento e em conformidade com o vistoriado:`,
  );

  doc.moveDown(0.5);
  doc.fontSize(10);
  linha(doc, 'Veículo', `${veiculo.marca} ${veiculo.modelo}${veiculo.versao ? ' ' + veiculo.versao : ''}`);
  linha(doc, 'Ano', `${veiculo.anoFabricacao}/${veiculo.anoModelo}`);
  if (veiculo.placa) linha(doc, 'Placa', veiculo.placa);
  if (veiculo.chassi) linha(doc, 'Chassi', veiculo.chassi);
  linha(doc, 'Cor', veiculo.cor);
  linha(doc, 'KM na entrega', String(veiculo.km));
  doc.moveDown();

  doc.fontSize(11).font('Helvetica-Bold').text('CHECKLIST DE ENTREGA');
  doc.moveDown(0.5);

  const itens = [
    'Documentação completa (CRLV, manual e nota fiscal de origem)',
    'Chave principal e chave reserva',
    'Estepe, macaco e chave de roda',
    'Triângulo e demais itens obrigatórios',
    'Pneus em condições de uso (vistoriados)',
    'Carga de combustível conforme acordado',
    'Vistoria estética (lataria, pintura e interior)',
    'Vistoria mecânica (motor, câmbio, freios, suspensão)',
    'Funcionamento de ar-condicionado, vidros e travas',
    'Itens de áudio/multimídia',
  ];
  doc.fontSize(10).font('Helvetica');
  for (const i of itens) {
    doc.text(`☐  ${i}`);
    doc.moveDown(0.3);
  }
  doc.moveDown();

  doc.fontSize(11).font('Helvetica-Bold').text('OBSERVAÇÕES');
  doc.moveDown(0.3);
  doc.rect(50, doc.y, 495, 70).strokeColor('#ddd').lineWidth(0.5).stroke();
  doc.moveDown(5);

  paragrafo(
    doc,
    `Declaro estar ciente de que, a partir desta data, todos os encargos relativos ao veículo (multas, IPVA, licenciamento, seguro) são de minha responsabilidade.`,
  );

  assinaturas(doc, 'ENTREGADORA', 'RECEBEDOR(A)');
}

// ─── Helpers ────────────────────────────────────────────────────────────────
function formaPagamentoTexto(venda: Venda): string {
  const partes: string[] = [];
  switch (venda.formaPagamento) {
    case 'dinheiro':
      partes.push(`Pagamento à vista em dinheiro de ${fmtBRL(venda.valorVenda)}`);
      break;
    case 'pix':
      partes.push(`Pagamento à vista via PIX de ${fmtBRL(venda.valorVenda)}`);
      break;
    case 'transferencia':
      partes.push(`Pagamento à vista via transferência bancária de ${fmtBRL(venda.valorVenda)}`);
      break;
    case 'cartao':
      partes.push(`Pagamento via cartão de ${fmtBRL(venda.valorVenda)}`);
      break;
    case 'financiamento':
      partes.push(
        `Financiamento bancário${venda.banco ? ` junto a ${venda.banco}` : ''}, com entrada de ${fmtBRL(
          venda.entrada ?? 0,
        )} e ${venda.parcelas ?? 0} parcelas de ${fmtBRL(venda.valorParcela ?? 0)}`,
      );
      break;
    case 'misto':
      partes.push(
        `Pagamento misto: entrada de ${fmtBRL(venda.entrada ?? 0)} e saldo de ${fmtBRL(
          Number(venda.valorVenda) - Number(venda.entrada ?? 0),
        )}${
          venda.parcelas
            ? ` em ${venda.parcelas} parcelas de ${fmtBRL(venda.valorParcela ?? 0)}${
                venda.banco ? ` (${venda.banco})` : ''
              }`
            : ''
        }`,
      );
      break;
  }
  return partes.join(' ');
}

export { LOJA };

// ═══════════════════════════════════════════════════════════════════════════
// TEMPLATES EDITÁVEIS
// ═══════════════════════════════════════════════════════════════════════════
//
// Os contratos podem ser gerados a partir de um corpo de texto editável com
// {{placeholders}}. Sintaxe:
//   ## Título da cláusula   → linha em negrito
//   linha em branco          → espaçamento
//   {{variável}}             → substituída pelos dados reais
//   qualquer outra linha     → parágrafo justificado

/** Monta o dicionário de variáveis a partir dos dados do contrato. */
export function montarVariaveis(
  dados: DadosContrato,
  papel: PapelTimbradoResolvido = papelTimbradoPadrao(),
): Record<string, string> {
  const { venda, veiculo, cliente } = dados;
  const e = papel.empresa;
  const hoje = new Date();
  return {
    'loja.nome': e.nome,
    'loja.grupo': e.nome,
    'loja.razaoSocial': e.razaoSocial,
    'loja.cnpj': e.cnpj,
    'loja.endereco': e.endereco,
    'loja.cidade': e.cidade,
    'loja.cep': e.cep,
    'loja.telefone': e.telefone,
    'loja.email': e.email,

    'veiculo.marca': veiculo.marca,
    'veiculo.modelo': veiculo.modelo,
    'veiculo.versao': veiculo.versao ?? '',
    'veiculo.marcaModelo': `${veiculo.marca} ${veiculo.modelo}${veiculo.versao ? ' ' + veiculo.versao : ''}`,
    'veiculo.placa': veiculo.placa ?? '—',
    'veiculo.chassi': veiculo.chassi ?? '—',
    'veiculo.renavam': veiculo.renavam ?? '—',
    'veiculo.anoFab': String(veiculo.anoFabricacao),
    'veiculo.anoModelo': String(veiculo.anoModelo),
    'veiculo.ano': `${veiculo.anoFabricacao}/${veiculo.anoModelo}`,
    'veiculo.cor': veiculo.cor,
    'veiculo.km': String(veiculo.km),
    'veiculo.combustivel': veiculo.combustivel,
    'veiculo.cambio': veiculo.cambio,

    'cliente.nome': cliente.nome,
    'cliente.tipoPessoa': cliente.tipo === 'pj' ? 'pessoa jurídica' : 'pessoa física',
    'cliente.documento': cliente.documento ?? '—',
    'cliente.rg': cliente.rg ?? '—',
    'cliente.endereco': cliente.endereco ?? '—',
    'cliente.cidade': cliente.cidade ? `${cliente.cidade}/${cliente.uf ?? ''}` : '—',
    'cliente.telefone': cliente.telefone ?? '—',
    'cliente.email': cliente.email ?? '—',
    'cliente.cnh': cliente.cnhNumero ?? '—',

    'venda.valor': fmtBRL(Number(venda.valorVenda)),
    'venda.valorExtenso': ext(Number(venda.valorVenda)),
    'venda.formaPagamento': formaPagamentoTexto(venda),
    'venda.entrada': fmtBRL(Number(venda.entrada ?? 0)),
    'venda.data': fmtData(venda.dataVenda ?? new Date()),

    'data.hoje': fmtData(hoje),
    'data.local': `${e.cidade}, ${fmtData(hoje)}`,
  };
}

/** Substitui {{var}} pelos valores; variável desconhecida vira [var] pra ficar visível. */
export function preencherTexto(texto: string, vars: Record<string, string>): string {
  return texto.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => (k in vars ? vars[k] : `[${k}]`));
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Renderiza o contrato como HTML (pra preview inline — funciona em qualquer
 * ambiente, diferente do PDF em iframe). Mesmo conteúdo do PDF.
 */
export function renderTemplateHtml(
  tipo: TipoContrato,
  corpo: string,
  dados: DadosContrato,
  papel: PapelTimbradoResolvido = papelTimbradoPadrao(),
): string {
  const e = papel.empresa;
  const vars = montarVariaveis(dados, papel);
  const linhas = corpo.split('\n');
  let html = '';
  for (const raw of linhas) {
    const linha = escapeHtml(preencherTexto(raw, vars)).replace(/\s+$/, '');
    if (linha.trim() === '') { html += '<div style="height:8px"></div>'; continue; }
    if (linha.startsWith('## ')) {
      html += `<h3 style="font-size:13px;font-weight:700;margin:14px 0 4px">${linha.slice(3).trim()}</h3>`;
    } else if (linha.startsWith('# ')) {
      html += `<h2 style="font-size:15px;font-weight:700;text-align:center;margin:8px 0">${linha.slice(2).trim()}</h2>`;
    } else {
      html += `<p style="font-size:12px;line-height:1.6;text-align:justify;margin:4px 0">${linha}</p>`;
    }
  }

  const assina =
    tipo === 'recibo-venda' || tipo === 'recibo-reserva'
      ? `<div style="margin-top:48px;text-align:center"><div style="border-top:1px solid #0a0a0a;width:240px;margin:0 auto;padding-top:6px;font-size:11px">${escapeHtml(e.razaoSocial)} · CNPJ ${e.cnpj}</div></div>`
      : `<div style="margin-top:56px;display:flex;justify-content:space-between;gap:40px">
           <div style="flex:1;border-top:1px solid #0a0a0a;padding-top:6px;font-size:11px;text-align:center">${escapeHtml(e.razaoSocial)}<br/>CNPJ ${e.cnpj}</div>
           <div style="flex:1;border-top:1px solid #0a0a0a;padding-top:6px;font-size:11px;text-align:center">${escapeHtml(dados.cliente.nome)}<br/>${escapeHtml(dados.cliente.documento ?? '—')}</div>
         </div>`;

  // Cabeçalho: logo (imagem) ou wordmark texto
  const logoSrc = papel.mostrarLogo && papel.logoUrl ? papel.logoUrl : null;
  const marca = logoSrc
    ? `<img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(e.nome)}" style="max-height:54px;max-width:240px;object-fit:contain"/>`
    : `<div class="g">${escapeHtml(e.nome.toLowerCase())}</div>`;

  // Rodapé (com placeholders resolvidos pro preview, página 1/1)
  const rodapeTxt = escapeHtml(
    papel.rodapeTexto
      .replace(/\{\{\s*empresa\.nome\s*\}\}/g, e.nome)
      .replace(/\{\{\s*empresa\.razaoSocial\s*\}\}/g, e.razaoSocial)
      .replace(/\{\{\s*empresa\.cnpj\s*\}\}/g, e.cnpj)
      .replace(/\{\{\s*pagina\s*\}\}/g, '1')
      .replace(/\{\{\s*total\s*\}\}/g, '1'),
  );

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <style>
    body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#0a0a0a;margin:0;background:#f5f5f7}
    .pg{background:#fff;max-width:720px;margin:24px auto;padding:48px 56px;box-shadow:0 2px 12px rgba(0,0,0,0.08);position:relative}
    .hd{border-bottom:2px solid #0a0a0a;padding-bottom:12px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:flex-end;gap:24px}
    .hd .g{font-size:24px;font-weight:700;letter-spacing:-0.5px}
    .hd .s{font-size:10px;color:#666;line-height:1.5;text-align:right}
    .tt{font-size:16px;font-weight:700;text-align:center;margin:18px 0 24px}
    .ft{margin-top:40px;padding-top:10px;border-top:1px solid #e5e5e5;font-size:10px;color:#999;text-align:center}
  </style></head><body><div class="pg">
    <div class="hd">
      <div>${marca}</div>
      <div class="s">${escapeHtml(e.razaoSocial)} · CNPJ ${e.cnpj}<br/>${escapeHtml(e.endereco)} · ${escapeHtml(e.cidade)} · ${escapeHtml(e.cep)}<br/>${escapeHtml(e.telefone)} · ${escapeHtml(e.email)}</div>
    </div>
    <div class="tt">${tituloContrato(tipo)}</div>
    ${html}
    ${assina}
    <div class="ft">${rodapeTxt}</div>
  </div></body></html>`;
}

/** Renderiza o corpo do template no PDF. */
function renderCorpoTemplate(doc: PDFKit.PDFDocument, corpo: string, vars: Record<string, string>) {
  const linhas = corpo.split('\n');
  for (const raw of linhas) {
    const linha = preencherTexto(raw, vars).replace(/\s+$/, '');
    if (linha.trim() === '') { doc.moveDown(0.5); continue; }
    if (linha.startsWith('## ')) {
      doc.fontSize(11).font('Helvetica-Bold').fillColor('#0a0a0a').text(linha.slice(3).trim());
      doc.moveDown(0.3);
    } else if (linha.startsWith('# ')) {
      doc.fontSize(13).font('Helvetica-Bold').fillColor('#0a0a0a').text(linha.slice(2).trim(), { align: 'center' });
      doc.moveDown(0.5);
    } else {
      doc.fontSize(10).font('Helvetica').fillColor('#0a0a0a').text(linha, { align: 'justify', lineGap: 3 });
      doc.moveDown(0.5);
    }
  }
}

/**
 * Gera o contrato a partir de um corpo de template editável.
 * Cabeçalho/rodapé/assinaturas usam o papel timbrado configurado.
 */
export function gerarContratoDeTemplate(
  tipo: TipoContrato,
  corpo: string,
  dados: DadosContrato,
  papel: PapelTimbradoResolvido = papelTimbradoPadrao(),
): PDFKit.PDFDocument {
  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    bufferPages: true,
    info: { Title: tituloContrato(tipo), Author: papel.empresa.razaoSocial },
  });
  cabecalho(doc, tituloContrato(tipo), papel);
  renderCorpoTemplate(doc, corpo, montarVariaveis(dados, papel));
  // Recibos não levam assinatura dupla; contratos e termos sim
  const e = papel.empresa;
  if (tipo === 'compra-venda') assinaturas(doc, 'VENDEDORA', 'COMPRADOR(A)', e);
  else if (tipo === 'termo-garantia') assinaturas(doc, 'VENDEDORA', 'CLIENTE', e);
  else if (tipo === 'termo-entrega') assinaturas(doc, 'ENTREGADORA', 'RECEBEDOR(A)', e);
  rodape(doc, papel);
  return doc;
}

/** Catálogo de variáveis disponíveis — exibido no editor de templates. */
export const VARIAVEIS_CONTRATO: { grupo: string; itens: { chave: string; desc: string }[] }[] = [
  {
    grupo: 'Loja (vendedora)',
    itens: [
      { chave: 'loja.nome', desc: 'Nome fantasia' },
      { chave: 'loja.razaoSocial', desc: 'Razão social' },
      { chave: 'loja.cnpj', desc: 'CNPJ' },
      { chave: 'loja.endereco', desc: 'Endereço' },
      { chave: 'loja.cidade', desc: 'Cidade/UF' },
      { chave: 'loja.telefone', desc: 'Telefone' },
      { chave: 'loja.email', desc: 'E-mail' },
    ],
  },
  {
    grupo: 'Veículo',
    itens: [
      { chave: 'veiculo.marcaModelo', desc: 'Marca + modelo + versão' },
      { chave: 'veiculo.marca', desc: 'Marca' },
      { chave: 'veiculo.modelo', desc: 'Modelo' },
      { chave: 'veiculo.ano', desc: 'Ano fab/modelo' },
      { chave: 'veiculo.placa', desc: 'Placa' },
      { chave: 'veiculo.chassi', desc: 'Chassi' },
      { chave: 'veiculo.renavam', desc: 'Renavam' },
      { chave: 'veiculo.cor', desc: 'Cor' },
      { chave: 'veiculo.km', desc: 'Quilometragem' },
      { chave: 'veiculo.combustivel', desc: 'Combustível' },
      { chave: 'veiculo.cambio', desc: 'Câmbio' },
    ],
  },
  {
    grupo: 'Cliente (comprador)',
    itens: [
      { chave: 'cliente.nome', desc: 'Nome' },
      { chave: 'cliente.documento', desc: 'CPF/CNPJ' },
      { chave: 'cliente.rg', desc: 'RG' },
      { chave: 'cliente.cnh', desc: 'CNH' },
      { chave: 'cliente.endereco', desc: 'Endereço' },
      { chave: 'cliente.cidade', desc: 'Cidade/UF' },
      { chave: 'cliente.telefone', desc: 'Telefone' },
      { chave: 'cliente.email', desc: 'E-mail' },
    ],
  },
  {
    grupo: 'Venda',
    itens: [
      { chave: 'venda.valor', desc: 'Valor (R$)' },
      { chave: 'venda.valorExtenso', desc: 'Valor por extenso' },
      { chave: 'venda.formaPagamento', desc: 'Forma de pagamento (texto)' },
      { chave: 'venda.entrada', desc: 'Valor da entrada' },
      { chave: 'venda.data', desc: 'Data da venda' },
    ],
  },
  {
    grupo: 'Data',
    itens: [
      { chave: 'data.hoje', desc: 'Data de hoje' },
      { chave: 'data.local', desc: 'Cidade, data de hoje' },
    ],
  },
];

/** Corpo padrão dos 5 templates — base editável pelo usuário. */
export const TEMPLATES_PADRAO: Record<TipoContrato, { nome: string; corpo: string }> = {
  'compra-venda': {
    nome: 'Contrato de compra e venda',
    corpo: `## PARTES
VENDEDORA: {{loja.razaoSocial}}, inscrita no CNPJ sob nº {{loja.cnpj}}, com sede em {{loja.endereco}}, {{loja.cidade}}, doravante denominada VENDEDORA.

COMPRADOR(A): {{cliente.nome}}, {{cliente.tipoPessoa}}, portador(a) do documento nº {{cliente.documento}}, residente em {{cliente.endereco}}, {{cliente.cidade}}, doravante denominado(a) COMPRADOR(A).

## OBJETO
Constitui objeto deste contrato o veículo a seguir descrito, livre e desembaraçado de quaisquer ônus, gravames ou pendências:

Marca/Modelo: {{veiculo.marcaModelo}}
Ano fab/modelo: {{veiculo.ano}} — Cor: {{veiculo.cor}}
Placa: {{veiculo.placa}} — Chassi: {{veiculo.chassi}} — Renavam: {{veiculo.renavam}}
KM: {{veiculo.km}} — Combustível/Câmbio: {{veiculo.combustivel}} · {{veiculo.cambio}}

## CLÁUSULA 1ª — DO PREÇO E PAGAMENTO
O preço total e ajustado entre as partes para o veículo é de {{venda.valorExtenso}}, pago pelo(a) COMPRADOR(A) à VENDEDORA na seguinte forma: {{venda.formaPagamento}}.

## CLÁUSULA 2ª — DA TRANSFERÊNCIA
A VENDEDORA se compromete a entregar ao(à) COMPRADOR(A) a documentação necessária para a transferência do veículo junto ao DETRAN no prazo legal, sendo de responsabilidade do(a) COMPRADOR(A) os custos de transferência, IPVA, licenciamento e seguro a partir da data deste contrato.

## CLÁUSULA 3ª — DA POSSE
A posse do veículo é transferida ao(à) COMPRADOR(A) na presente data, passando este(a) a responder por todos os encargos e responsabilidades decorrentes do uso do bem.

## CLÁUSULA 4ª — DA VISTORIA
O(A) COMPRADOR(A) declara ter vistoriado o veículo, conhecer suas condições mecânicas, estéticas e de funcionamento, recebendo-o no estado em que se encontra.

## CLÁUSULA 5ª — DO FORO
Fica eleito o foro da comarca de {{loja.cidade}} para dirimir quaisquer questões oriundas deste contrato.

{{data.local}}.`,
  },
  'recibo-venda': {
    nome: 'Recibo de pagamento',
    corpo: `Recebemos de {{cliente.nome}}, portador(a) do documento nº {{cliente.documento}}, a importância de {{venda.valorExtenso}}, referente à aquisição do veículo {{veiculo.marcaModelo}}, placa {{veiculo.placa}}, chassi {{veiculo.chassi}}.

Forma de pagamento: {{venda.formaPagamento}}.

Para clareza e como prova de quitação, firmamos o presente recibo.

{{data.local}}.`,
  },
  'recibo-reserva': {
    nome: 'Recibo de sinal / reserva',
    corpo: `Recebemos de {{cliente.nome}}, portador(a) do documento nº {{cliente.documento}}, a importância de {{venda.entrada}}, a título de SINAL E PRINCÍPIO DE PAGAMENTO para reserva do veículo {{veiculo.marcaModelo}}, placa {{veiculo.placa}}.

O presente sinal será abatido do valor total de {{venda.valor}} na efetivação da compra.

Em caso de desistência por parte do(a) comprador(a), o sinal poderá ser retido a título de indenização, nos termos do art. 417 e seguintes do Código Civil.

{{data.local}}.`,
  },
  'termo-garantia': {
    nome: 'Termo de garantia (90 dias)',
    corpo: `## TERMO DE GARANTIA
A {{loja.razaoSocial}} concede ao(à) cliente {{cliente.nome}} garantia legal sobre o veículo {{veiculo.marcaModelo}}, placa {{veiculo.placa}}, pelo prazo de 90 (noventa) dias a contar da data de entrega, exclusivamente sobre MOTOR e CÂMBIO.

## COBERTURA
A garantia cobre defeitos de funcionamento de origem não aparente em motor e câmbio que impeçam o uso normal do veículo.

## EXCLUSÕES
Não estão cobertos: itens de desgaste natural (pneus, pastilhas, embreagem, correias, filtros, fluidos), itens elétricos e eletrônicos, ar-condicionado, suspensão, lataria e pintura, bem como danos decorrentes de mau uso, acidente, falta de manutenção ou adulteração.

## CONDIÇÕES
A garantia perde a validade caso o veículo seja reparado por terceiros sem autorização prévia da VENDEDORA, ou em caso de violação de lacres e adulteração de hodômetro.

{{data.local}}.`,
  },
  'termo-entrega': {
    nome: 'Termo de entrega e vistoria',
    corpo: `## TERMO DE ENTREGA E VISTORIA
Declaro eu, {{cliente.nome}}, portador(a) do documento nº {{cliente.documento}}, ter recebido nesta data o veículo {{veiculo.marcaModelo}}, placa {{veiculo.placa}}, com {{veiculo.km}} km, tendo vistoriado e conferido suas condições gerais.

Declaro estar ciente de que, a partir desta data, todos os encargos relativos ao veículo (multas, IPVA, licenciamento, seguro) são de minha responsabilidade.

Recebi ainda os seguintes itens: documento do veículo (CRLV), manual e chave(s).

{{data.local}}.`,
  },
};

// ═══════════════════════════════════════════════════════════════════════════
// DEMONSTRATIVO DE RESULTADO DO SÓCIO
// ═══════════════════════════════════════════════════════════════════════════

interface ResultadoSocio {
  socio: { id: number; nome: string; email?: string | null; telefone?: string | null };
  veiculos: Array<{
    marca: string; modelo: string; versao?: string | null; placa?: string | null;
    anoModelo?: number | null; status: string;
    percentual: number; valorAportado: number;
    compra: number; despesas: Array<{ descricao: string; categoria: string; valor: number }>;
    despesasTotal: number; custoTotal: number; receita: number; lucro: number; vendido: boolean;
    custoSocio: number; despesasSocio: number; compraSocio: number; receitaSocio: number; lucroSocio: number;
  }>;
  totais: {
    compraSocio: number; despesasSocio: number; custoSocio: number; receitaSocio: number;
    lucroSocio: number; lucroRealizado: number; lucroProjetado: number;
    roiPct: number; aportesGerais: number; retiradas: number;
  };
}

const statusLabel = (s: string) =>
  ({ disponivel: 'Em estoque', reservado: 'Reservado', vendido: 'Vendido', manutencao: 'Em preparação', rascunho: 'Rascunho' } as any)[s] ?? s;

export function gerarDemonstrativoSocio(r: ResultadoSocio, papel: PapelTimbradoResolvido = papelTimbradoPadrao()): PDFKit.PDFDocument {
  const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true, info: { Title: `Demonstrativo — ${r.socio.nome}`, Author: papel.empresa.razaoSocial } });
  cabecalho(doc, 'DEMONSTRATIVO DE RESULTADO DO SÓCIO', papel);

  // Identificação do sócio
  doc.fontSize(11).font('Helvetica-Bold').fillColor('#0a0a0a').text(r.socio.nome);
  doc.fontSize(9).font('Helvetica').fillColor('#666');
  const contato = [r.socio.email, r.socio.telefone].filter(Boolean).join(' · ');
  if (contato) doc.text(contato);
  doc.text(`Emitido em ${fmtData(new Date())}`);
  doc.moveDown(1.2);

  // Resumo executivo
  doc.fontSize(11).font('Helvetica-Bold').fillColor('#0a0a0a').text('RESUMO');
  doc.moveDown(0.4);
  const resumo: [string, string][] = [
    ['Capital investido (cota dos carros)', fmtBRL(r.totais.custoSocio)],
    ['Receita projetada (cota)', fmtBRL(r.totais.receitaSocio)],
    ['Resultado total (lucro da cota)', fmtBRL(r.totais.lucroSocio)],
    ['  — já realizado (vendidos)', fmtBRL(r.totais.lucroRealizado)],
    ['  — a realizar (em estoque)', fmtBRL(r.totais.lucroProjetado)],
    ['ROI sobre o custo', `${r.totais.roiPct >= 0 ? '+' : ''}${r.totais.roiPct.toFixed(1)}%`],
  ];
  if (r.totais.aportesGerais > 0) resumo.push(['Aportes no fundo geral', fmtBRL(r.totais.aportesGerais)]);
  if (r.totais.retiradas > 0) resumo.push(['Retiradas', fmtBRL(r.totais.retiradas)]);
  resumo.forEach(([l, v]) => linha(doc, l, v));
  doc.moveDown(1);

  // Demonstrativo por veículo
  doc.fontSize(11).font('Helvetica-Bold').fillColor('#0a0a0a').text('DEMONSTRATIVO POR VEÍCULO');
  doc.moveDown(0.5);

  if (r.veiculos.length === 0) {
    paragrafo(doc, 'Este sócio ainda não possui participação em nenhum veículo.');
  }

  r.veiculos.forEach((v, idx) => {
    if (doc.y > 650) doc.addPage();
    // Cabeçalho do bloco
    doc.fontSize(10.5).font('Helvetica-Bold').fillColor('#0a0a0a')
      .text(`${idx + 1}. ${v.marca} ${v.modelo}${v.versao ? ' ' + v.versao : ''}`, { continued: true })
      .font('Helvetica').fillColor('#666').fontSize(9).text(`   ${v.percentual}% de participação`);
    doc.fontSize(8.5).font('Helvetica').fillColor('#999')
      .text(`${v.placa ? v.placa + ' · ' : ''}${v.anoModelo ?? ''} · ${statusLabel(v.status)}`);
    doc.moveDown(0.4);

    // Tabela: item | valor total (100%) | cota do sócio (%)
    const rows: [string, number, number][] = [
      ['Compra do veículo', v.compra, v.compraSocio],
      ['Despesas / preparação', v.despesasTotal, v.despesasSocio],
      ['Custo total', v.custoTotal, v.custoSocio],
      [v.vendido ? 'Receita (venda)' : 'Receita projetada', v.receita, v.receitaSocio],
      [v.vendido ? 'Lucro realizado' : 'Lucro projetado', v.lucro, v.lucroSocio],
    ];
    tabelaResultado(doc, v.percentual, rows);
    doc.moveDown(1);
  });

  // Linha de fechamento dos totais
  if (r.veiculos.length > 1) {
    if (doc.y > 680) doc.addPage();
    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#0a0a0a').lineWidth(1).stroke();
    doc.moveDown(0.5);
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#0a0a0a');
    linha(doc, 'TOTAL — custo da cota', fmtBRL(r.totais.custoSocio));
    linha(doc, 'TOTAL — lucro da cota', fmtBRL(r.totais.lucroSocio));
  }

  rodape(doc, papel);
  return doc;
}

// Tabela de 3 colunas: descrição | total (100%) | cota do sócio
function tabelaResultado(doc: PDFKit.PDFDocument, pct: number, rows: [string, number, number][]) {
  const x0 = 60, x1 = 320, x2 = 430;
  // Header
  doc.fontSize(8).font('Helvetica-Bold').fillColor('#999');
  doc.text('ITEM', x0, doc.y, { continued: false });
  const yh = doc.y - 10;
  doc.text('VEÍCULO (100%)', x1, yh, { width: 100, align: 'right' });
  doc.text(`SÓCIO (${pct}%)`, x2, yh, { width: 100, align: 'right' });
  doc.moveDown(0.2);
  doc.moveTo(x0, doc.y).lineTo(530, doc.y).strokeColor('#e5e5e5').lineWidth(0.5).stroke();
  doc.moveDown(0.3);

  rows.forEach(([label, total, cota], i) => {
    const bold = i >= 2; // custo total, receita, lucro em negrito
    const y = doc.y;
    doc.fontSize(9.5).font(bold ? 'Helvetica-Bold' : 'Helvetica').fillColor('#0a0a0a');
    doc.text(label, x0, y, { width: 250 });
    doc.text(fmtBRL(total), x1, y, { width: 100, align: 'right' });
    doc.fillColor(label.toLowerCase().includes('lucro') ? (cota >= 0 ? '#014734' : '#a6172b') : '#0a0a0a');
    doc.text(fmtBRL(cota), x2, y, { width: 100, align: 'right' });
    doc.moveDown(0.3);
  });
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Versão HTML do demonstrativo (preview inline)
export function renderDemonstrativoHtml(r: ResultadoSocio, papel: PapelTimbradoResolvido = papelTimbradoPadrao()): string {
  const e = papel.empresa;
  const moeda = (n: number) => fmtBRL(n);

  const blocos = r.veiculos.map((v, idx) => {
    const rows = [
      ['Compra do veículo', v.compra, v.compraSocio, false],
      ['Despesas / preparação', v.despesasTotal, v.despesasSocio, false],
      ['Custo total', v.custoTotal, v.custoSocio, true],
      [v.vendido ? 'Receita (venda)' : 'Receita projetada', v.receita, v.receitaSocio, true],
      [v.vendido ? 'Lucro realizado' : 'Lucro projetado', v.lucro, v.lucroSocio, true],
    ] as [string, number, number, boolean][];
    const tr = rows.map(([l, total, cota, bold]) => `
      <tr style="${bold ? 'font-weight:700;' : ''}border-bottom:1px solid #f0f0f0">
        <td style="padding:5px 0">${esc(l)}</td>
        <td style="padding:5px 0;text-align:right;color:#666">${moeda(total)}</td>
        <td style="padding:5px 0;text-align:right;${l.toLowerCase().includes('lucro') ? (cota >= 0 ? 'color:#014734' : 'color:#a6172b') : ''}">${moeda(cota)}</td>
      </tr>`).join('');
    return `
      <div style="margin:18px 0;padding:14px 16px;border:1px solid #e5e5e5;border-radius:8px">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <div style="font-weight:700;font-size:13px">${idx + 1}. ${esc(v.marca)} ${esc(v.modelo)}${v.versao ? ' ' + esc(v.versao) : ''}</div>
          <div style="font-size:11px;color:#666">${v.percentual}% de participação</div>
        </div>
        <div style="font-size:10px;color:#999;margin:2px 0 8px">${v.placa ? esc(v.placa) + ' · ' : ''}${v.anoModelo ?? ''} · ${statusLabel(v.status)}</div>
        <table style="width:100%;border-collapse:collapse;font-size:11px">
          <tr style="font-size:9px;color:#999;text-transform:uppercase;letter-spacing:0.05em;border-bottom:1px solid #ddd">
            <td style="padding:4px 0">Item</td>
            <td style="padding:4px 0;text-align:right">Veículo (100%)</td>
            <td style="padding:4px 0;text-align:right">Sócio (${v.percentual}%)</td>
          </tr>
          ${tr}
        </table>
      </div>`;
  }).join('');

  const linhaResumo = (l: string, v: string, strong = false) =>
    `<tr style="${strong ? 'font-weight:700;font-size:13px;' : ''}"><td style="padding:4px 0">${l}</td><td style="padding:4px 0;text-align:right">${v}</td></tr>`;

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#0a0a0a;margin:0;background:#f5f5f7}
  .pg{background:#fff;max-width:760px;margin:24px auto;padding:44px 52px;box-shadow:0 2px 12px rgba(0,0,0,0.08)}
  .hd{border-bottom:2px solid #0a0a0a;padding-bottom:12px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:flex-end;gap:24px}
  .hd .g{font-size:22px;font-weight:700;letter-spacing:-0.5px}.hd .s{font-size:10px;color:#666;text-align:right;line-height:1.5}
  .tt{font-size:15px;font-weight:700;text-align:center;margin:14px 0 20px}
  h3{font-size:12px;text-transform:uppercase;letter-spacing:0.05em;color:#666;margin:18px 0 6px;border-bottom:1px solid #eee;padding-bottom:4px}</style></head><body><div class="pg">
    <div class="hd"><div>${papel.mostrarLogo && papel.logoUrl ? `<img src="${esc(papel.logoUrl)}" style="max-height:48px;max-width:180px;object-fit:contain"/>` : `<div class="g">${esc(e.nome.toLowerCase())}</div>`}</div>
      <div class="s">${esc(e.razaoSocial)} · CNPJ ${e.cnpj}<br/>${esc(e.endereco)} · ${esc(e.cidade)}</div></div>
    <div class="tt">DEMONSTRATIVO DE RESULTADO DO SÓCIO</div>
    <div style="font-weight:700;font-size:14px">${esc(r.socio.nome)}</div>
    <div style="font-size:11px;color:#666;margin-bottom:4px">${[r.socio.email, r.socio.telefone].filter(Boolean).map(esc).join(' · ')}</div>
    <div style="font-size:10px;color:#999">Emitido em ${fmtData(new Date())}</div>

    <h3>Resumo</h3>
    <table style="width:100%;border-collapse:collapse;font-size:12px">
      ${linhaResumo('Capital investido (cota)', moeda(r.totais.custoSocio))}
      ${linhaResumo('Receita projetada (cota)', moeda(r.totais.receitaSocio))}
      ${linhaResumo('Resultado total (lucro da cota)', moeda(r.totais.lucroSocio), true)}
      ${linhaResumo('&nbsp;&nbsp;— já realizado (vendidos)', moeda(r.totais.lucroRealizado))}
      ${linhaResumo('&nbsp;&nbsp;— a realizar (em estoque)', moeda(r.totais.lucroProjetado))}
      ${linhaResumo('ROI sobre o custo', `${r.totais.roiPct >= 0 ? '+' : ''}${r.totais.roiPct.toFixed(1)}%`)}
      ${r.totais.aportesGerais > 0 ? linhaResumo('Aportes no fundo geral', moeda(r.totais.aportesGerais)) : ''}
      ${r.totais.retiradas > 0 ? linhaResumo('Retiradas', moeda(r.totais.retiradas)) : ''}
    </table>

    <h3>Demonstrativo por veículo</h3>
    ${blocos || '<div style="font-size:12px;color:#999">Sem participação em veículos.</div>'}

    <div style="margin-top:28px;padding-top:10px;border-top:1px solid #e5e5e5;font-size:9px;color:#999;text-align:center">
      ${esc(e.nome)} · ${esc(e.razaoSocial)} · Documento gerado eletronicamente — valores sujeitos a conferência.
    </div>
  </div></body></html>`;
}
