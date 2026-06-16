const BASE = 'https://parallelum.com.br/fipe/api/v1';

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`FIPE ${res.status} em ${url}`);
  return res.json() as Promise<T>;
}

export async function listarMarcas(tipo: 'carros' | 'motos' | 'caminhoes' = 'carros') {
  return fetchJson<Array<{ codigo: string; nome: string }>>(`${BASE}/${tipo}/marcas`);
}

export async function listarModelos(marca: string, tipo = 'carros') {
  const data = await fetchJson<{ modelos: Array<{ codigo: number; nome: string }> }>(
    `${BASE}/${tipo}/marcas/${marca}/modelos`,
  );
  return data.modelos;
}

export async function listarAnos(marca: string, modelo: string, tipo = 'carros') {
  return fetchJson<Array<{ codigo: string; nome: string }>>(
    `${BASE}/${tipo}/marcas/${marca}/modelos/${modelo}/anos`,
  );
}

export async function consultarPreco(marca: string, modelo: string, ano: string, tipo = 'carros') {
  return fetchJson<{
    Valor: string;
    Marca: string;
    Modelo: string;
    AnoModelo: number;
    Combustivel: string;
    CodigoFipe: string;
    MesReferencia: string;
  }>(`${BASE}/${tipo}/marcas/${marca}/modelos/${modelo}/anos/${ano}`);
}
