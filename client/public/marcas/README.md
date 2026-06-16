# Logos de marcas (montadoras)

Esta pasta é onde os SVGs dos logos das montadoras devem ficar. O componente
`<BrandLogo marca="..." />` (em `src/components/BrandLogo.tsx`) tenta carregar
`/marcas/<slug>.svg` automaticamente — se o arquivo existir, mostra o logo real;
se não, cai num monograma estilizado (fundo na cor signature da marca + inicial).

## Convenção de nome

O slug é gerado a partir da marca por: lowercase + remoção de acento + espaços
e pontuação viram hífen. Exemplos:

| Marca              | Slug → arquivo                |
| ------------------ | ----------------------------- |
| `BMW`              | `bmw.svg`                     |
| `Mercedes-Benz`    | `mercedes-benz.svg`           |
| `Volkswagen`       | `volkswagen.svg`              |
| `Citroën`          | `citroen.svg`                 |
| `Land Rover`       | `land-rover.svg`              |

## Onde pegar os arquivos (legalmente)

Logos de montadoras são **trademarks** das respectivas empresas. Não baixe de
agregadores aleatórios — use fonte primária ou pacote open-source com licença
clara:

1. **Press kit / media room oficial** — cada fabricante distribui logos em
   alta resolução com termos de uso. Costumam permitir uso em contextos
   de identificação editorial / classificados. Procure por "media center",
   "press kit", "imprensa", "newsroom" no site oficial. Leia os termos.

2. **simple-icons (CC0)** — `https://simpleicons.org/` tem várias marcas
   automotivas com licença CC0 (uso livre). Boa primeira escolha.

3. **svgporn (várias licenças)** — `https://svgporn.com/` lista assets
   com licença declarada. Filtre por marcas com licença permissiva.

## Recomendações de formato

- **SVG, monocromático preferencialmente** (renderiza melhor em tamanho
  pequeno de card)
- Viewbox quadrado, ideal: `viewBox="0 0 64 64"` ou similar
- Sem padding/whitespace exagerado — o componente cuida do espaço
- Cor preta sólida (`fill="#0A0A0A"`) ou no máximo 2 cores

## Adicionando uma marca nova ao mapa

Se a marca ainda não tem entrada de cor no monograma de fallback,
edite `src/components/BrandLogo.tsx` e adicione um item em `MAPA`:

```ts
'minha-marca': { bg: '#XXXXXX', fg: '#FFFFFF', mark: 'M' },
```

Isso só afeta o fallback quando o SVG real não existir.
