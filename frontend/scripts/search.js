import * as api from "./api.js";

let currentPage = 1;
let currentParams = {};
let collectedSet = new Set();

const elements = {
    nameInput: document.getElementById("search-name"),
    typeSelect: document.getElementById("search-type"),
    btnDeselect: document.getElementById("btn-deselect"),
    selectedPokemon: document.getElementById("selected-pokemon"),
    selectedSprite: document.getElementById("selected-sprite"),
    selectedName: document.getElementById("selected-name"),
    grid: document.getElementById("results-grid"),
    pagination: document.getElementById("pagination"),
    loading: document.getElementById("loading"),
    error: document.getElementById("error"),
    collectionCount: document.getElementById("collection-count"),
    modalOverlay: document.getElementById("modal-overlay"),
    modalContent: document.getElementById("modal-content"),
    toast: document.getElementById("toast"),
    pokemonGrid: document.getElementById("pokemon-grid"),
    pokemonPagination: document.getElementById("pokemon-pagination"),
    pokemonFilter: document.getElementById("pokemon-filter"),
};

async function loadFilters() {
    try {
        const types = await api.getTypes();
        types.forEach(t => {
            const opt = document.createElement("option");
            opt.value = t;
            opt.textContent = t.charAt(0).toUpperCase() + t.slice(1);
            elements.typeSelect.appendChild(opt);
        });
    } catch (e) { /* silent */ }
}

async function loadCollectedSet() {
    try {
        const coll = await api.getCollection(1, 1000);
        coll.cards.forEach(c => collectedSet.add(c.id));
        elements.collectionCount.textContent = coll.total || 0;
    } catch (e) { /* silent */ }
}

let allPokemon = [];
let pokemonPage = 1;

async function loadPokemonGrid(name = "", type = "", page = 1) {
    try {
        pokemonPage = page;
        const result = await api.getPokemon(name, type, page, 100);
        allPokemon = result.pokemon;
        renderPokemonGrid(allPokemon);
        renderPokemonPagination(result.total, result.page, result.page_size);
    } catch (e) {
        elements.pokemonGrid.innerHTML = '<div class="error-msg">Erro ao carregar Pokemon.</div>';
    }
}

function renderPokemonGrid(pokemon) {
    if (pokemon.length === 0) {
        elements.pokemonGrid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:var(--text-light);">Nenhum pokemon encontrado.</p>';
        return;
    }
    elements.pokemonGrid.innerHTML = pokemon.map(p => `
        <div class="pokemon-item" onclick="window._pickPokemon('${p.name}', '${p.sprite}')" title="${p.name}">
            <img src="${p.sprite}" alt="${p.name}" loading="lazy"
                 onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 96 96%22><rect fill=%22%23e0e0e0%22 width=%2296%22 height=%2296%22 rx=%228%22/></svg>'">
            <span class="pokemon-name">${p.name}</span>
        </div>
    `).join("");
}

function renderPokemonPagination(total, page, pageSize) {
    const totalPages = Math.ceil(total / pageSize);
    if (totalPages <= 1) return;

    let html = "";
    html += `<button ${page === 1 ? "disabled" : ""} onclick="window._pokemonPage(${page - 1})">Anterior</button>`;

    const maxButtons = 7;
    let start = Math.max(1, page - 3);
    let end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start < maxButtons - 1) start = Math.max(1, end - maxButtons + 1);

    if (start > 1) {
        html += `<button onclick="window._pokemonPage(1)">1</button>`;
        if (start > 2) html += `<span class="page-info">...</span>`;
    }

    for (let i = start; i <= end; i++) {
        html += `<button class="${i === page ? 'active' : ''}" onclick="window._pokemonPage(${i})">${i}</button>`;
    }

    if (end < totalPages) {
        if (end < totalPages - 1) html += `<span class="page-info">...</span>`;
        html += `<button onclick="window._pokemonPage(${totalPages})">${totalPages}</button>`;
    }

    html += `<button ${page === totalPages ? "disabled" : ""} onclick="window._pokemonPage(${page + 1})">Proximo</button>`;
    html += `<span class="page-info">${total} pokemon</span>`;

    elements.pokemonPagination.innerHTML = html;
}

window._pokemonPage = (page) => {
    loadPokemonGrid(elements.nameInput.value, elements.typeSelect.value, page);
};

window._pickPokemon = (name, sprite) => {
    elements.nameInput.value = name;
    elements.selectedSprite.src = sprite;
    elements.selectedName.textContent = name;
    elements.selectedPokemon.style.display = "flex";
    doSearch(1);
};

function deselectPokemon() {
    elements.selectedPokemon.style.display = "none";
    elements.selectedSprite.src = "";
    elements.selectedName.textContent = "";
    elements.nameInput.value = "";
    elements.grid.innerHTML = "";
    elements.pagination.innerHTML = "";
    elements.error.style.display = "none";
    currentParams = {};
}

function getSearchParams() {
    return {
        name: elements.nameInput.value.trim(),
        type: elements.typeSelect.value,
        set: "",
    };
}

async function doSearch(page = 1) {
    currentPage = page;
    currentParams = getSearchParams();

    if (!currentParams.name) return;

    elements.grid.innerHTML = "";
    elements.pagination.innerHTML = "";
    elements.error.style.display = "none";
    elements.loading.style.display = "block";

    try {
        const result = await api.searchCards({ ...currentParams, page, pageSize: 24 });
        elements.loading.style.display = "none";

        if (result.error) {
            elements.error.style.display = "block";
            elements.error.textContent = result.error;
            return;
        }

        if (result.cards.length === 0) {
            elements.grid.innerHTML = '<div class="empty-state"><div class="icon">&#x1F50D;</div><p>Nenhuma carta encontrada. Tente outros filtros.</p></div>';
            return;
        }

        renderCards(result.cards);
        renderPagination(result.total, result.page, result.page_size);
    } catch (e) {
        elements.loading.style.display = "none";
        elements.error.style.display = "block";
        elements.error.textContent = "Erro ao buscar cartas. Tente novamente.";
    }
}

function renderCards(cards) {
    elements.grid.innerHTML = cards.map(c => {
        const collected = collectedSet.has(c.id);
        const imgSrc = c.image_small || c.image_large || "";
        return `
            <div class="card-item" data-id="${c.id}" onclick="window._openDetail('${c.id}')">
                ${collected ? '<div class="collected-badge">&#10003;</div>' : ""}
                <img src="${imgSrc}" alt="${c.name}" loading="lazy"
                     onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22245%22 height=%22342%22><rect fill=%22%23ddd%22 width=%22245%22 height=%22342%22/><text x=%22122%22 y=%22171%22 text-anchor=%22middle%22 fill=%22%23999%22 font-size=%2214%22>Sem Imagem</text></svg>'">
                <div class="card-info">
                    <div class="card-name">${escapeHTML(c.name)}</div>
                    <div class="card-set">${escapeHTML(c.set_name || "")}</div>
                </div>
            </div>
        `;
    }).join("");
}

function renderPagination(total, page, pageSize) {
    const totalPages = Math.ceil(total / pageSize);
    if (totalPages <= 1) return;

    let html = "";
    html += `<button ${page === 1 ? "disabled" : ""} onclick="window._goPage(${page - 1})">Anterior</button>`;

    const maxButtons = 7;
    let start = Math.max(1, page - 3);
    let end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start < maxButtons - 1) start = Math.max(1, end - maxButtons + 1);

    if (start > 1) {
        html += `<button onclick="window._goPage(1)">1</button>`;
        if (start > 2) html += `<span class="page-info">...</span>`;
    }

    for (let i = start; i <= end; i++) {
        html += `<button class="${i === page ? 'active' : ''}" onclick="window._goPage(${i})">${i}</button>`;
    }

    if (end < totalPages) {
        if (end < totalPages - 1) html += `<span class="page-info">...</span>`;
        html += `<button onclick="window._goPage(${totalPages})">${totalPages}</button>`;
    }

    html += `<button ${page === totalPages ? "disabled" : ""} onclick="window._goPage(${page + 1})">Proximo</button>`;
    html += `<span class="page-info">${total} cartas encontradas</span>`;

    elements.pagination.innerHTML = html;
}

window._goPage = (page) => { doSearch(page); };

async function openDetail(cardId) {
    elements.modalOverlay.style.display = "flex";
    elements.modalContent.innerHTML = '<div class="loading"><div class="spinner"></div><p>Carregando...</p></div>';

    try {
        const card = await api.getCard(cardId);
        const collected = collectedSet.has(card.id);
        const imgSrc = card.image_large || card.image_small || "";

        elements.modalContent.innerHTML = `
            <button class="modal-close" onclick="window._closeModal()">&times;</button>
            <div class="modal-detail">
                <div class="detail-image">
                    <img src="${imgSrc}" alt="${card.name}" onerror="this.style.display='none'">
                </div>
                <div class="detail-info">
                    <h2>${escapeHTML(card.name)}</h2>
                    <div class="detail-meta">
                        ${escapeHTML(card.set_name)} &middot; ${escapeHTML(card.rarity || "N/A")} &middot; #${escapeHTML(card.number || "-")}
                    </div>
                    ${renderTypes(card.types)}
                    <div class="detail-field"><strong>Supertype:</strong> ${escapeHTML(card.supertype)}</div>
                    ${card.subtypes?.length ? `<div class="detail-field"><strong>Subtypes:</strong> ${card.subtypes.map(escapeHTML).join(", ")}</div>` : ""}
                    ${card.hp ? `<div class="detail-field"><strong>HP:</strong> ${card.hp}</div>` : ""}
                    ${card.evolves_from ? `<div class="detail-field"><strong>Evolui de:</strong> ${escapeHTML(card.evolves_from)}</div>` : ""}
                    ${card.artist ? `<div class="detail-field"><strong>Artista:</strong> ${escapeHTML(card.artist)}</div>` : ""}
                    ${card.attacks?.length ? renderAttacks(card.attacks) : ""}
                    ${card.abilities?.length ? renderAbilities(card.abilities) : ""}
                    ${card.flavor_text ? `<div class="detail-field" style="font-style:italic;margin-top:12px;">"${escapeHTML(card.flavor_text)}"</div>` : ""}
                    <div class="detail-actions">
                        <button class="btn-collect ${collected ? 'collected' : ''}" onclick="window._toggleCollect('${card.id}')">
                            ${collected ? 'Remover da Colecao' : 'Adicionar a Colecao'}
                        </button>
                    </div>
                </div>
            </div>
        `;
    } catch (e) {
        elements.modalContent.innerHTML = '<div class="error-msg">Erro ao carregar detalhes da carta.</div>';
    }
}

function renderTypes(types) {
    if (!types || types.length === 0) return "";
    const map = {
        "Incolor": "Colorless", "Fogo": "Fire", "Agua": "Water", "Água": "Water",
        "Planta": "Grass", "Eletrico": "Lightning", "Elétrico": "Lightning",
        "Psiquico": "Psychic", "Psíquico": "Psychic",
        "Lutador": "Fighting", "Noturno": "Darkness",
        "Metalico": "Metal", "Metálico": "Metal",
        "Fada": "Fairy", "Dragao": "Dragon", "Dragão": "Dragon",
    };
    return `<div class="detail-types">${types.map(t => {
        const cls = map[t] || t;
        return `<span class="type-badge type-${cls}">${t}</span>`;
    }).join("")}</div>`;
}

function renderAttacks(attacks) {
    return `
        <div style="margin-top:12px;"><strong>Ataques:</strong></div>
        ${attacks.map(a => `
            <div class="detail-field" style="margin-left:8px;">
                <strong>${escapeHTML(a.name)}</strong>
                ${a.damage ? `- ${a.damage} de dano` : ""}
                ${a.cost?.length ? `<br><small>Custo: ${a.cost.join(", ")}</small>` : ""}
                ${a.text ? `<br><small>${escapeHTML(a.text)}</small>` : ""}
            </div>
        `).join("")}
    `;
}

function renderAbilities(abilities) {
    return `
        <div style="margin-top:12px;"><strong>Habilidades:</strong></div>
        ${abilities.map(a => `
            <div class="detail-field" style="margin-left:8px;">
                <strong>${escapeHTML(a.name)}</strong>
                ${a.text ? `<br><small>${escapeHTML(a.text)}</small>` : ""}
            </div>
        `).join("")}
    `;
}

window._openDetail = (cardId) => { openDetail(cardId); };

window._closeModal = () => {
    elements.modalOverlay.style.display = "none";
};

window._toggleCollect = async (cardId) => {
    const wasCollected = collectedSet.has(cardId);
    try {
        if (wasCollected) {
            await api.removeFromCollection(cardId);
            collectedSet.delete(cardId);
            showToast("Carta removida da colecao!");
        } else {
            const card = await api.getCard(cardId);
            await api.addToCollection(card);
            collectedSet.add(cardId);
            showToast("Carta adicionada a colecao!");
        }
        updateCollectionBadge();
        if (collectedSet.has(cardId) !== wasCollected) openDetail(cardId);
        if (currentParams && Object.values(currentParams).some(v => v)) doSearch(currentPage);
        else refreshCardBadges();
    } catch (e) {
        showToast("Erro ao atualizar colecao.");
    }
};

function refreshCardBadges() {
    document.querySelectorAll(".card-item").forEach(el => {
        const id = el.dataset.id;
        const badge = el.querySelector(".collected-badge");
        if (collectedSet.has(id) && !badge) {
            const b = document.createElement("div");
            b.className = "collected-badge";
            b.innerHTML = "&#10003;";
            el.appendChild(b);
        } else if (!collectedSet.has(id) && badge) {
            badge.remove();
        }
    });
}

async function updateCollectionBadge() {
    try {
        const coll = await api.getCollection(1, 1);
        elements.collectionCount.textContent = coll.total || 0;
    } catch (e) { /* silent */ }
}

function showToast(msg) {
    elements.toast.textContent = msg;
    elements.toast.style.display = "block";
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => { elements.toast.style.display = "none"; }, 2500);
}

function escapeHTML(str) {
    if (!str) return "";
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

let nameFilterTimer = null;
elements.nameInput.addEventListener("input", () => {
    clearTimeout(nameFilterTimer);
    nameFilterTimer = setTimeout(() => {
        loadPokemonGrid(elements.nameInput.value, elements.typeSelect.value);
    }, 200);
});

elements.typeSelect.addEventListener("change", () => {
    loadPokemonGrid(elements.nameInput.value, elements.typeSelect.value);
});

elements.btnDeselect.addEventListener("click", () => {
    deselectPokemon();
    loadPokemonGrid("", elements.typeSelect.value);
});

elements.pokemonFilter.addEventListener("input", (e) => {
    loadPokemonGrid(e.target.value, elements.typeSelect.value);
});

elements.modalOverlay.addEventListener("click", (e) => {
    if (e.target === elements.modalOverlay) elements.modalOverlay.style.display = "none";
});

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") elements.modalOverlay.style.display = "none";
});

loadFilters();
loadCollectedSet();
loadPokemonGrid();
