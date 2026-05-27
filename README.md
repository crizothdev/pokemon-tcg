# Pokemon TCG Collection System

Aplicacao web full stack para buscar, visualizar e colecionar cartas Pokemon TCG.

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Backend | Python 3.13 + Django 6.0 |
| Frontend | HTML5 + CSS3 + JavaScript (ES6 modules) |
| Banco | SQLite (Django ORM) |
| API Cartas | [TCGdex](https://tcgdex.dev) (`api.tcgdex.net/v2/pt`) |
| API Pokemon | [PokeAPI](https://pokeapi.co) (`pokeapi.co/api/v2`) |
| CI | GitHub Actions |

## Estrutura

```
pokemon-tcg/
├── Makefile                     # make dev, make install, make migrate
├── frontend/                    # HTML, CSS e JS
│   ├── pages/                   # Templates Django (Jinja2)
│   │   ├── base.html            # Layout mestre
│   │   ├── index.html           # Busca + grid Pokemon
│   │   └── collection.html      # Minha colecao
│   ├── styles/
│   │   └── style.css            # Tema Pokedex
│   └── scripts/
│       ├── api.js               # Comunicacao com backend
│       ├── search.js            # Logica da busca
│       └── collection.js        # Logica da colecao
└── backend/                     # Django
    ├── manage.py
    ├── pokemon_tcg/             # Config (settings, urls)
    └── cards/                   # App principal
        ├── models.py            # CollectedCard (ORM)
        ├── views.py             # Controladores (10 views)
        ├── urls.py              # Rotas
        └── services/
            ├── tcg_api.py       # TCGdex (cartas em pt-BR)
            └── pokeapi.py       # PokeAPI (lista pokemon)
```

## Funcionalidades

- **Grid com 1025 Pokemon** — sprites da PokeAPI, paginado (100 por pagina)
- **Filtros ao vivo** — digite o nome ou selecione o tipo, o grid atualiza instantaneamente
- **Busca de cartas** — clique em um Pokemon e as cartas TCG sao buscadas automaticamente
- **Detalhes em portugues** — ataques, HP, fraquezas, raridade via TCGdex
- **Colecao pessoal** — adicione cartas a colecao, persistente no SQLite
- **Badge de Pokemon selecionado** — sprite + nome no topo, botao X para limpar

## Como rodar

### Requisitos

- Python 3.10+

### Instalacao

```bash
git clone <repo-url>
cd pokemon-tcg

# Instalar dependencias
make install

# Rodar migracoes
make migrate
```

### Executar

```bash
make dev
```

Acessar `http://localhost:5001`

## Rotas da API

| Metodo | Rota | Descricao |
|--------|------|-----------|
| GET | `/api/pokemon` | Lista Pokemon (search, type, page) |
| GET | `/api/types` | Tipos de Pokemon |
| GET | `/api/sets` | Colecoes de cartas |
| GET | `/api/cards` | Busca cartas TCG (name, type, page) |
| GET | `/api/cards/:id` | Detalhes de uma carta |
| GET | `/api/collection` | Colecao do usuario |
| POST | `/api/collection/add` | Adicionar a colecao |
| DELETE | `/api/collection/:id` | Remover da colecao |
| GET | `/api/collection/check/:id` | Verificar se esta na colecao |

## Comandos Make

| Comando | Descricao |
|---------|-----------|
| `make dev` | Sobe o servidor (porta 5001) |
| `make install` | Cria venv e instala dependencias |
| `make migrate` | Cria/atualiza banco SQLite |
| `make stop` | Mata processo na porta 5001 |
