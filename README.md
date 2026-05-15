# Luz Cinemática

Loja fictícia de pôsteres de cinema clássico, autoral e de culto, criada como projeto de portfólio em React, TypeScript e TailwindCSS.

O projeto mistura curadoria editorial própria com consumo da TMDb API. A curadoria define movimentos cinematográficos, coleções por diretor, preço, edição, tamanho e moldura. A API entra para enriquecer a experiência com pôsteres, sinopse, ficha técnica, duração, gêneros e elenco.

## Escopo

- Vitrine editorial de pôsteres.
- Busca por filme, diretor, país e coleção.
- Filtros por movimento, diretor e década.
- Detalhe do filme/pôster com ficha técnica.
- Seleção de tamanho e moldura.
- Favoritos/watchlist com localStorage.
- Carrinho com quantidade, cupom fake e checkout simulado.
- Ordenação inteligente por coleção, nota e cronologia.
- Fallback local quando a chave da API não estiver configurada.

## Stack

- React
- TypeScript
- TailwindCSS
- Vite
- TMDb API
- localStorage

## Curadoria

Movimentos e coleções usados na demo:

- Expressionismo Alemão
- Nouvelle Vague
- Neorrealismo Italiano
- Cinema Noir
- Faroeste Clássico
- Western Spaghetti
- Cinema Soviético
- Cinema Japonês Clássico
- Horror Gótico
- Ficção Científica Clássica
- Cinema Brasileiro
- Nova Hollywood
- Hitchcock, Bergman, Fellini, Tarkovsky, Kubrick, Kurosawa, Sergio Leone, Godard, Truffaut, Antonioni, Buñuel, Fritz Lang, Buster Keaton e Murnau

## Rodando localmente

```bash
npm install
npm run dev
```

Crie um arquivo `.env.local` com uma credencial local da TMDb:

```env
VITE_TMDB_TOKEN=seu_api_read_access_token
VITE_TMDB_API_KEY=sua_api_key_v3_opcional
```

O arquivo `.env.local` não deve ser versionado. O repositório inclui apenas o `.env.example` como modelo de configuração.

Em deploy na Netlify, use as variáveis `TMDB_TOKEN` e `TMDB_API_KEY` no ambiente do site. A aplicação chama uma função serverless em `/.netlify/functions/tmdb`, evitando colocar a credencial diretamente no repositório.

## Build

```bash
npm run build
```

O build fica em `dist/` e pode ser aberto pelo AppServ ou publicado depois.

## Aviso

Este é um projeto demonstrativo sem venda real. Dados e imagens podem ser carregados via TMDb API quando a credencial local está configurada. O projeto não é endossado pela TMDb.
