# Pokemon TCG - Colecionador de Cartas

Trabalho de Faculdade — Desenvolvimento Web Full Stack

---

## Slide 1 — Capa

**Pokemon TCG — Colecionador de Cartas**

- Aplicacao web para buscar, visualizar e colecionar cartas de Pokemon TCG
- Disciplina: Desenvolvimento Web
- Tecnologias: Python + Django + HTML/CSS/JS

---

## Slide 2 — Objetivo do Projeto

Criar uma aplicacao web onde o usuario possa:

- **Explorar** um grid com todos os Pokemon (sprites da PokeAPI, 1025 Pokemon, 100 por pagina)
- **Filtrar** o grid por **nome** (digita e filtra ao vivo) e **tipo** (normal, fire, water...)
- **Clicar** em um Pokemon → buscar automaticamente suas cartas TCG
- Visualizar cartas em grade com **paginacao**
- Ver **detalhes completos** da carta (ataques, HP, fraquezas, raridade — tudo em portugues)
- Marcar cartas como **obtidas** e gerencia-las em uma **colecao pessoal**
- Os dados da colecao devem **persistir** entre sessoes (SQLite via Django ORM)

---

## Slide 3 — Arquitetura Geral

```
[ Navegador ] ←→ [ Django :5001 ] ←→ [ TCGdex API (cartas) ]
                                     ←→ [ PokeAPI (pokemon)  ]
                         ↕
                    [ SQLite ]
```

- **Frontend e Backend rodam juntos no Django** (porta unica)
- Django serve os templates HTML e as APIs JSON
- **TCGdex** — dados das cartas em portugues (gratuita, rapida)
- **PokeAPI** — lista de Pokemon com sprites e tipos (gratuita, cacheada)
- Colecao do usuario salva em **SQLite** via Django ORM

---

## Slide 4 — Tecnologias Utilizadas

| Camada | Tecnologia | Justificativa |
|--------|-----------|---------------|
| Backend | Python + Django | Framework completo, ORM, templates |
| Frontend | HTML5 + CSS3 + JS (ES6 modules) | Simples, sem build step |
| API Cartas | TCGdex (api.tcgdex.net/v2/pt) | Gratuita, rapida, dados em pt-BR |
| API Pokemon | PokeAPI (pokeapi.co) | Sprites, nomes e tipos dos Pokemon |
| Banco | SQLite | Embarcado, zero configuracao |
| Templates | Django Templates (Jinja2) | Heranca, partials, static files |

---

## Slide 5 — Estrutura de Diretorios

```
pokemon-tcg/
├── Makefile                     # make dev, make install, make migrate
├── frontend/                    # HTML, CSS e JS (separado do backend)
│   ├── pages/                   # Templates Django (Jinja2)
│   │   ├── base.html            # Layout mestre com header e nav
│   │   ├── index.html           # Tela de busca + grid Pokemon
│   │   └── collection.html      # Tela da colecao
│   ├── styles/
│   │   └── style.css            # Tema Pokedex completo
│   └── scripts/                 # Modulos JavaScript ES6
│       ├── api.js               # Camada de fetch (comunicacao com backend)
│       ├── search.js            # Logica da busca + grid Pokemon + modal
│       └── collection.js        # Logica da tela de colecao
└── backend/                     # Django (so Python)
    ├── manage.py
    ├── pokemon_tcg/             # Config do projeto (settings, urls)
    ├── cards/                   # App principal
    │   ├── models.py            # CollectedCard (ORM → SQLite)
    │   ├── views.py             # 10 views (APIs JSON + paginas HTML)
    │   ├── urls.py              # Rotas do app
    │   └── services/            # APIs externas encapsuladas
    │       ├── tcg_api.py       # TCGdex (cartas em pt-BR)
    │       └── pokeapi.py       # PokeAPI (lista de Pokemon)
    └── venv/
```

---

## Slide 6 — Backend: Models (SQLite)

```python
class CollectedCard(models.Model):
    card_id   = models.CharField(max_length=100, unique=True)
    name      = models.CharField(max_length=255)
    image_small = models.URLField(blank=True)
    image_large = models.URLField(blank=True)
    set_name  = models.CharField(max_length=255, blank=True)
    types     = models.JSONField(default=list)
    rarity    = models.CharField(max_length=100, blank=True)
    added_at  = models.DateTimeField(auto_now_add=True)
```

- Unica tabela do projeto
- `card_id` e a chave unica (ex: "cel25-5")
- Ordenado por `added_at` decrescente (mais recente primeiro)
- Migrations gerenciadas pelo Django

---

## Slide 7 — Backend: Rotas da API

| Metodo | Rota | Funcao |
|--------|------|--------|
| GET | `/api/pokemon` | Lista Pokemon com paginacao e filtros (search, type, page) |
| GET | `/api/types` | Lista tipos de Pokemon (normal, fire, water...) |
| GET | `/api/sets` | Lista colecoes/sets de cartas |
| GET | `/api/cards` | Busca cartas TCG (name, type, page) |
| GET | `/api/cards/:id` | Detalhes de uma carta |
| GET | `/api/collection` | Lista cartas da colecao |
| POST | `/api/collection/add` | Adiciona carta a colecao |
| DELETE | `/api/collection/:id` | Remove carta da colecao |
| GET | `/api/collection/check/:id` | Verifica se carta esta na colecao |

---

## Slide 8 — Backend: Fluxo de uma Busca de Cartas

```
1. Usuario clica em "charizard" no grid de Pokemon
                ↓
2. search.js chama GET /api/cards?name=charizard&type=fire&page=1&pageSize=24
                ↓
3. views.cards_search() extrai parametros da query string
                ↓
4. tcg.search_cards(name="charizard", type_filter="fire", page=1, page_size=24)
                ↓
5. Monta URL: api.tcgdex.net/v2/pt/cards?name=charizard&types=Fogo
                  &pagination:page=1&pagination:itemsPerPage=24
                ↓
6. TCGdex retorna array de briefs:
   [{id, localId, name, image}, ...]
                ↓
7. Para cada brief, busca detalhes em PARALELO:
   ThreadPoolExecutor(max_workers=10)
   /cards/{id} → nome, ataques, fraquezas, raridade... tudo em portugues
                ↓
8. Retorna JSON com campo "cards" populado → navegador renderiza grid
```

---

## Slide 9 — Backend: Encapsulamento das APIs Externas

**Arquivo:** `cards/services/tcg_api.py`

```python
def search_cards(name, type_filter, set_filter, page, page_size):
    # 1. Monta query string com filtros
    # 2. Chama TCGdex REST (briefs)
    # 3. Busca detalhes em paralelo (ThreadPoolExecutor)
    # 4. Normaliza resposta para formato interno
    return {"cards": [...], "total": N, "page": X, "page_size": Y}
```

**Arquivo:** `cards/services/pokeapi.py`

```python
def get_all_pokemon():
    # Busca lista de 1025 Pokemon da PokeAPI (cacheada em memoria)
    # Retorna [{id, name, sprite}, ...]

def get_pokemon_by_type(type_name):
    # Busca Pokemon de um tipo especifico (ex: "fire")
    # Cacheada em memoria por tipo
```

- Toda comunicacao externa fica ISOLADA nos services
- Se a API mudar, so altera aqui
- O resto do codigo (views, templates) nao sabe qual API externa esta sendo usada

---

## Slide 10 — Frontend: Templates (Jinja2)

**base.html** — Layout mestre com heranca:

```html
<html>
  <header>Pokemon TCG | [Buscar] [Colecao]</header>
  {% block content %}{% endblock %}
  <div id="toast">...</div>
  {% block scripts %}{% endblock %}
</html>
```

**index.html** — Estende base, injeta conteudo da busca:

```html
{% extends "base.html" %}
{% block content %}
  <input id="search-name" placeholder="Digite o nome do Pokemon...">
  <select id="search-type">...</select>
  <div id="selected-pokemon">  <!-- badge do pokemon selecionado -->
    <img id="selected-sprite">
    <span id="selected-name"></span>
    <button id="btn-deselect">&times;</button>
  </div>
  <div id="results-grid" class="card-grid"></div>
  <div id="pokemon-grid" class="pokemon-grid"></div>  <!-- grid de 1025 pokemon -->
{% endblock %}
```

---

## Slide 11 — Frontend: JavaScript (Modulos ES6)

**api.js** — Camada de comunicacao com o backend:

```javascript
export async function getPokemon(search, type, page, pageSize) { ... }
export async function getTypes() { ... }
export async function searchCards({name, type, page, pageSize}) { ... }
export async function getCard(cardId) { ... }
export async function addToCollection(card) { ... }
export async function removeFromCollection(cardId) { ... }
```

**search.js** — Logica da interface:

```javascript
// Input de nome filtra grid ao vivo (debounce 200ms)
nameInput.addEventListener("input", () => loadPokemonGrid(...));
// Dropdown de tipo filtra grid
typeSelect.addEventListener("change", () => loadPokemonGrid(...));
// Clicar Pokemon → badge + busca automatica
window._pickPokemon = (name, sprite) => { ... doSearch(1); };
// X no badge → limpa selecao e restaura grid
btnDeselect.addEventListener("click", () => deselectPokemon());
// Paginacao do grid de Pokemon
window._pokemonPage = (page) => loadPokemonGrid(..., page);
// Modal de detalhe + botao coletar
window._openDetail = (cardId) => openDetail(cardId);
window._toggleCollect = (cardId) => toggleCollect(cardId);
```

---

## Slide 12 — Fluxo Completo (Explorar → Clicar → Coletar)

```
[1] Home carrega grid com 100 Pokemon (pagina 1 de 11)
         ↓
[2] Usuario digita "char" no campo nome → grid filtra ao vivo
    Usuario seleciona "fire" no dropdown → grid mostra so tipo fogo
         ↓
[3] Usuario clica em "charizard" no grid
         ↓
[4] Badge roxo aparece com sprite + nome: [charizard ✕]
    Cartas TCG de charizard sao buscadas automaticamente
         ↓
[5] JS renderiza grid de cartas:  imagens, nomes, sets
         ↓
[6] Usuario clica em uma carta → modal abre com detalhes em pt-BR
    (ataques, HP, raridade, fraquezas...)
         ↓
[7] Usuario clica "Adicionar a Colecao"
         ↓
[8] JS chama POST /api/collection/add → Django salva no SQLite
         ↓
[9] Badge verde aparece na carta, toast confirma, contador atualiza
         ↓
[10] Usuario clica X no badge roxo → selecao limpa, grid Pokemon restaurado
```

---

## Slide 13 — Tela de Colecao

- Acessivel em `/collection`
- Lista apenas cartas marcadas como obtidas
- Paginacao identica a da busca
- Cada carta tem botao X vermelho para remover
- Dados persistem no SQLite (sobrevivem a restart do servidor)

```
[ Minha Colecao — 12 cartas ]
┌──────────┐ ┌──────────┐ ┌──────────┐
│ [img]    │ │ [img]    │ │ [img]    │
│ Pikachu  │ │ Charizard│ │ Mewtwo   │
│ Celebra..│ │ Espada.. │ │ 151      │
│       [X]│ │       [X]│ │       [X]│
└──────────┘ └──────────┘ └──────────┘
```

---

## Slide 14 — APIs Externas: TCGdex + PokeAPI

| Criterio | Pokemon TCG API (antiga) | TCGdex (cartas) | PokeAPI (pokemon) |
|----------|--------------------------|-----------------|-------------------|
| Funcao | Buscar cartas | Buscar cartas | Listar pokemon |
| Tempo | 30-60 segundos | **1.5 segundos** | **0.1 segundos** |
| Idioma | Ingles | **Portugues (pt-BR)** | Ingles (so nomes) |
| Dados | Nomes, tipos em ingles | Tudo em pt-BR | Sprites, tipos |
| Cache | Precisava | **Nao precisa** | Cache em memoria |
| Custo | Gratuito | Gratuito | Gratuito |

Exemplo TCGdex em portugues:
- Tipo: "Eletrico" (nao "Lightning")
- Ataque: "Choque do Trovao" (nao "Thunder Shock")
- Efeito: "Jogue 1 moeda. Se sair coroa, este Pokemon tambem causara 10 pontos de dano a si mesmo."

---

## Slide 15 — Diferenciais Tecnicos do Projeto

1. **Duas APIs externas** — TCGdex para cartas + PokeAPI para grid de Pokemon (ambas encapsuladas)
2. **ThreadPoolExecutor** — Detalhes das cartas buscados em paralelo (10 threads)
3. **Modulos ES6** — JS organizado em `import/export`, sem bundler
4. **Django ORM** — Persistencia da colecao com SQLite sem escrever SQL
5. **Template Inheritance** — base.html → index.html / collection.html
6. **CSS Variables** — Tema customizavel com `:root { --primary: #dc0a2d }`
7. **Responsivo** — Grid adaptavel (auto-fill, minmax), modal mobile-friendly
8. **Frontend/Backend separados** — `frontend/` (HTML/CSS/JS) e `backend/` (Python) na raiz

---

## Slide 16 — Evolucao do Projeto

- **v1** — Flask + HTML estatico + Pokemon TCG API oficial → lento (60s por busca)
- **v2** — Django + cache SQLite → melhora buscas repetidas
- **v3** — Substitui API oficial por TCGdex → 1.5s + dados em portugues
- **v4** — Grid de Pokemon com PokeAPI + filtros ao vivo + badge de selecao + paginacao

---

## Slide 17 — Como Rodar

```bash
git clone ...
cd pokemon-tcg

# Instalar dependencias (uma vez)
make install

# Rodar migracoes (uma vez)
make migrate

# Iniciar servidor
make dev

# Abrir no navegador
# http://localhost:5001
```

Unico requisito: Python 3.10+

---

## Slide 18 — Demonstracao

*(Abrir navegador e mostrar)*

1. `http://localhost:5001` — Grid com 100 Pokemon + campo de filtro
2. Digitar "char" no campo nome → grid filtra ao vivo
3. Selecionar "fire" no dropdown → mostra so Pokemon de fogo
4. Clicar em "charizard" → badge roxo aparece + cartas carregam automaticamente
5. Clicar em uma carta → modal com detalhes em portugues
6. Adicionar a colecao → badge verde + toast confirmando
7. `http://localhost:5001/collection` — Colecao com as cartas salvas
8. Clicar X no badge roxo → selecao limpa, grid Pokemon restaurado
9. Reiniciar servidor → colecao persiste (SQLite)

---

## Slide 19 — Conclusao

- Aplicacao full stack funcional usando **Python + Django**
- Frontend (HTML/CSS/JS) e backend (Python) em pastas separadas na raiz
- **Duas APIs externas** encapsuladas: TCGdex (cartas em pt-BR) e PokeAPI (lista Pokemon)
- Grid de 1025 Pokemon com filtros ao vivo por nome e tipo, paginado (100/pagina)
- Busca de cartas automatica ao clicar no Pokemon, sem botao "Buscar"
- Detalhes das cartas em **portugues** (nomes, ataques, efeitos, raridade)
- Persistencia com **Django ORM + SQLite**
- Codigo organizado em modulos (services, views, pages, scripts, styles)

---

## Slide 20 — Obrigado!

**Perguntas?**

---

# Anexo A — Como o Django funciona

## O que e o Django

Django e um **framework web** para Python. Ele fornece tudo que um servidor web precisa pronto: roteamento de URLs, banco de dados via ORM, templates HTML, autenticacao, painel admin, etc.

Em vez de voce escrever um servidor HTTP do zero (lidando com sockets, parsing de headers HTTP, etc.), o Django ja faz isso. Voce so define **o que** cada rota deve fazer.

## O Django como "cola" entre HTTP e Python

```
[ Navegador ] --HTTP GET /api/cards?name=pikachu--> [ Django ]
                                                         |
                                                    olha em urls.py
                                                         |
                                                    acha a view certa
                                                         |
                                                    executa funcao Python
                                                         |
                                                    retorna JSON ou HTML
                                                         |
[ Navegador ] <---------- HTTP 200 + JSON ----------- [ Django ]
```

Sem Django voce teria que implementar isso manualmente com `http.server` ou `socket`. O Django abstrai toda essa complexidade.

## Por que backend e frontend rodam na mesma porta 5001

Django e um servidor **HTTP completo**. Ele sabe lidar com diferentes tipos de resposta na mesma porta:

| URL | Tipo de resposta | Como o Django decide |
|-----|-----------------|---------------------|
| `/` | **HTML** (pagina) | `render(request, "index.html")` |
| `/collection` | **HTML** (pagina) | `render(request, "collection.html")` |
| `/api/cards` | **JSON** (dados) | `JsonResponse({...})` |
| `/static/styles/style.css` | **Arquivo CSS** | Servido automaticamente pelo `staticfiles` |

Tudo na **mesma porta** (5001). O navegador acessa `localhost:5001` e o Django decide o que devolver baseado no path da URL. O navegador interpreta o tipo de conteudo pelo header `Content-Type` que o Django insere automaticamente:

- `Content-Type: text/html` → o navegador renderiza como pagina
- `Content-Type: application/json` → o JavaScript le como dados

## Como o Django decide o que fazer (fluxo interno)

```
1. Request HTTP chega (ex: GET /api/cards?name=pikachu)

2. settings.py → ROOT_URLCONF = 'pokemon_tcg.urls'
   └─ urls.py do projeto:
        urlpatterns = [
            path("", include("cards.urls")),  ← delega pro app
        ]

3. cards/urls.py:
        path("api/cards", views.cards_search)
   └─ Encontrou! Chama a funcao cards_search(request)

4. views.py → cards_search(request):
        name = request.GET.get("name")     ← pega parametros da query string
        result = tcg.search_cards(name=...) ← chama service
        return JsonResponse(result)         ← devolve JSON

5. Django transforma JsonResponse em HTTP Response:
        HTTP/1.1 200 OK
        Content-Type: application/json
        {"cards": [...], "total": 108}
```

## Os 4 componentes principais do Django

| Componente | Onde fica | O que faz |
|-----------|-----------|-----------|
| **URLconf** | `urls.py` | Mapeia URL → funcao Python |
| **View** | `views.py` | Funcao que recebe request HTTP e retorna response HTTP |
| **Model** | `models.py` | Define tabelas do banco como classes Python (ORM) |
| **Template** | `templates/*.html` | HTML com Jinja2 (`{{ variavel }}`, `{% for %}`, `{% block %}`) |

## Exemplo concreto do nosso projeto

**Rota que retorna HTML:**
```python
# cards/views.py
def index(request):
    return render(request, "index.html")
    # render() processa o template Jinja2 e devolve HTTP com Content-Type: text/html
```

**Rota que retorna JSON:**
```python
# cards/views.py
def cards_search(request):
    name = request.GET.get("name")
    result = tcg.search_cards(name=name, page=1, page_size=20)
    return JsonResponse(result)
    # JsonResponse() serializa o dict e devolve HTTP com Content-Type: application/json
```

Mesmo servidor, mesma porta. O navegador nao ve diferenca entre as duas — so interpreta o `Content-Type` que o Django coloca no header da resposta.

## Resumo

- **Django** = servidor HTTP completo em Python
- `urls.py` → decide qual view chamar baseado na URL
- `views.py` → contem a logica de negocio e escolhe o tipo de resposta
- `render()` → processa template Jinja2 e devolve HTML (frontend)
- `JsonResponse()` → serializa objeto Python e devolve JSON (backend/API)
- `models.py` → define tabelas do banco como classes (ORM, sem SQL)
- Tudo na porta 5001 → sem CORS, sem dois servidores separados

---

# Anexo B — Estrutura de Pastas e Arquivos

## Visao Geral

```
pokemon-tcg/
├── Makefile
├── frontend/                    ← Interface do usuario (HTML/CSS/JS)
│   ├── pages/                   ← Telas da aplicacao
│   ├── styles/                  ← Estilo visual
│   └── scripts/                 ← Comportamento dinamico
└── backend/                     ← Servidor (Python/Django)
    ├── pokemon_tcg/             ← Configuracao do projeto Django
    ├── cards/                   ← App principal
    │   └── services/            ← Comunicacao com APIs externas
    └── venv/                    ← Ambiente virtual Python
```

---

## `Makefile`

Arquivo na raiz do projeto. Automatiza comandos repetitivos:

| Comando | O que faz |
|---------|-----------|
| `make install` | Cria venv e instala dependencias (Django, requests) |
| `make migrate` | Cria/atualiza tabelas no banco SQLite |
| `make dev` | Sobe o servidor Django na porta 5001 |
| `make stop` | Mata o processo na porta 5001 |

---

## `frontend/` — Interface do Usuario

Pasta na raiz do projeto. Contem **apenas HTML, CSS e JavaScript**. Zero codigo Python. Django serve esses arquivos via `STATICFILES_DIRS` e `TEMPLATES['DIRS']` em `settings.py`.

### `frontend/pages/` — Telas HTML (Django Templates com Jinja2)

| Arquivo | Funcao |
|---------|--------|
| `base.html` | **Layout mestre** — contem o `<head>` com CSS, o `<header>` com logo "Pokemon TCG" e navegacao (links Buscar/Colecao + contador de cartas), e o `<div id="toast">` para notificacoes. Define os blocos `{% block content %}` e `{% block scripts %}` que as outras paginas preenchem. |
| `index.html` | **Tela de busca** — estende `base.html`. Contem: painel de filtros (input de nome + dropdown de tipo + badge do Pokemon selecionado), area de resultados de cartas (grid + paginacao + loading + erro), e a grade de Pokemon (grid de miniaturas + paginacao). Injeta o script `search.js`. |
| `collection.html` | **Tela de colecao** — estende `base.html`. Lista as cartas que o usuario marcou como obtidas, com grid + paginacao. Cada carta tem um botao X vermelho para remover da colecao. Injeta o script `collection.js`. |

### `frontend/styles/` — Estilo Visual (CSS)

| Arquivo | Funcao |
|---------|--------|
| `style.css` | **Tema completo da aplicacao** — variaveis CSS (`:root` com cores tema Pokedex: vermelho `#dc0a2d`, dourado `#e6b91e`), estilos do header, painel de busca, grid de cartas, grid de Pokemon, modal de detalhes, paginacao, badges coloridos por tipo (Fogo, Agua, Planta...), toast de notificacao, responsivo para mobile. |

### `frontend/scripts/` — Comportamento Dinamico (JS Modulos ES6)

| Arquivo | Funcao |
|---------|--------|
| `api.js` | **Camada de rede** — contem funcoes `fetch` puras que encapsulam TODAS as chamadas HTTP ao backend Django. Exporta: `getPokemon()`, `getTypes()`, `getSets()`, `searchCards()`, `getCard()`, `addToCollection()`, `removeFromCollection()`, `checkCollected()`. Nao contem nenhuma logica de interface (nao manipula DOM). Os outros scripts importam este. |
| `search.js` | **Logica da pagina de busca** — o mais complexo. Importa `api.js`. Responsavel por: carregar dropdowns de tipo, carregar e renderizar o grid de Pokemon com paginacao propria, filtrar grid por nome (input ao vivo com debounce 200ms) e tipo (dropdown), exibir badge do Pokemon selecionado, buscar cartas TCG automaticamente ao clicar, renderizar grid de cartas com paginacao, abrir modal de detalhes, gerenciar adicao/remocao da colecao (badge verde), atualizar contador do header. |
| `collection.js` | **Logica da pagina de colecao** — importa `api.js`. Carrega cartas salvas do backend com paginacao, renderiza grid, gerencia remocao (confirmacao + toast). |

---

## `backend/` — Servidor Python/Django

Pasta na raiz do projeto. Contem **apenas codigo Python**. Zero HTML/CSS.

### `backend/pokemon_tcg/` — Configuracao do Projeto Django

| Arquivo | Funcao |
|---------|--------|
| `settings.py` | **Configuracao central** — define: apps instalados (`cards`), banco de dados (SQLite), onde estao os templates (`frontend/pages/`), onde estao os arquivos estaticos (`frontend/`), middlewares, timezone, etc. |
| `urls.py` | **Roteador raiz** — inclui as URLs do app `cards` (via `include("cards.urls")`) e a rota do admin Django (`/admin`). |
| `wsgi.py` / `asgi.py` | **Interfaces de servidor** — pontos de entrada para servidores de producao (nao usados em dev). |
| `manage.py` | **CLI do Django** — comando principal. `runserver` sobe o servidor dev, `migrate` aplica migrations, `makemigrations` cria migrations a partir dos models. |

### `backend/cards/` — App Principal

| Arquivo | Funcao |
|---------|--------|
| `models.py` | **Definicao do banco** — classe `CollectedCard` que o Django ORM mapeia para uma tabela no SQLite. Campos: card_id (chave unica), nome, imagens, set, tipos (JSON), raridade, data de adicao. |
| `views.py` | **Controladores** — 10 funcoes Python que recebem um `request` HTTP e retornam um `response`. As que retornam HTML usam `render(request, "template.html")`. As que retornam dados usam `JsonResponse(dict)`. Exemplos: `index()` → pagina de busca, `pokemon_list()` → JSON com Pokemon paginados, `cards_search()` → JSON com cartas. |
| `urls.py` | **Rotas do app** — mapeia caminhos URL para funcoes em `views.py`. Ex: `path("api/cards", views.cards_search)` faz com que `GET /api/cards` chame a funcao `cards_search`. |

### `backend/cards/services/` — APIs Externas Encapsuladas

Cada service e um modulo Python independente que encapsula toda a comunicacao com uma API externa. Os services sao importados apenas por `views.py`. O resto do projeto nao sabe que APIs estao sendo usadas.

| Arquivo | API usada | Funcao |
|---------|-----------|--------|
| `tcg_api.py` | **TCGdex** (`api.tcgdex.net/v2/pt`) | `search_cards()` — busca cartas por nome/tipo com paginacao. `get_card()` — busca detalhes de uma carta. `get_sets()` — lista colecoes de cartas. Usa `ThreadPoolExecutor` para buscar detalhes de varias cartas em paralelo. |
| `pokeapi.py` | **PokeAPI** (`pokeapi.co/api/v2`) | `get_all_pokemon()` — busca lista dos 1025 Pokemon (nomes, sprites). `get_pokemon_by_type()` — busca Pokemon de um tipo especifico. Ambos usam cache em memoria (variavel global no modulo) para evitar chamadas repetidas. |

### `backend/venv/` — Ambiente Virtual

Pasta gerada por `python3 -m venv`. Contem o Python e todas as bibliotecas instaladas (Django, requests). Isola as dependencias do projeto do Python do sistema.

---

## Fluxo entre Pastas

```
1. Usuario acessa http://localhost:5001/
        ↓
2. Django (backend/pokemon_tcg/urls.py) roteia para cards/urls.py
        ↓
3. cards/views.py → index() → render(request, "index.html")
        ↓
4. Django busca o template em frontend/pages/index.html
        ↓
5. Template contem <script src="scripts/search.js">
        ↓
6. Django serve o JS de frontend/scripts/search.js
        ↓
7. search.js importa api.js → chama fetch("/api/pokemon")
        ↓
8. Django roteia para cards/views.py → pokemon_list()
        ↓
9. pokemon_list() chama cards/services/pokeapi.py → get_all_pokemon()
        ↓
10. pokeapi.py chama pokeapi.co/api/v2 → retorna dados → cacheia
        ↓
11. View retorna JsonResponse → navegador renderiza grid
```
