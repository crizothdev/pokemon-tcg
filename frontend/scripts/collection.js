import * as api from "./api.js";

let currentPage = 1;

const elements = {
    grid: document.getElementById("collection-grid"),
    pagination: document.getElementById("pagination"),
    loading: document.getElementById("loading"),
    toast: document.getElementById("toast"),
    stats: document.getElementById("stats"),
    collectionCount: document.getElementById("collection-count"),
};

async function loadCollection(page = 1) {
    currentPage = page;
    elements.loading.style.display = "block";
    elements.grid.innerHTML = "";
    elements.pagination.innerHTML = "";

    try {
        const result = await api.getCollection(page, 24);
        elements.loading.style.display = "none";

        elements.stats.textContent = `${result.total} carta${result.total !== 1 ? "s" : ""} na colecao`;
        elements.collectionCount.textContent = result.total;

        if (result.cards.length === 0) {
            elements.grid.innerHTML = `
                <div class="empty-state" style="grid-column:1/-1;">
                    <div class="icon">&#x1F4DA;</div>
                    <p>Sua colecao esta vazia.</p>
                    <p>Va para a <a href="/">pagina de busca</a> e adicione cartas!</p>
                </div>`;
            return;
        }

        renderCards(result.cards);
        renderPagination(result.total, result.page, result.page_size);
    } catch (e) {
        elements.loading.style.display = "none";
        elements.grid.innerHTML = '<div class="error-msg">Erro ao carregar colecao. Verifique se o backend esta rodando.</div>';
    }
}

function renderCards(cards) {
    elements.grid.innerHTML = cards.map(c => {
        const imgSrc = c.image_small || c.image_large || "";
        return `
            <div class="card-item" data-id="${c.id}">
                <img src="${imgSrc}" alt="${c.name}" loading="lazy"
                     onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22245%22 height=%22342%22><rect fill=%22%23ddd%22 width=%22245%22 height=%22342%22/><text x=%22122%22 y=%22171%22 text-anchor=%22middle%22 fill=%22%23999%22 font-size=%2214%22>Sem Imagem</text></svg>'">
                <div class="card-info">
                    <div class="card-name">${escapeHTML(c.name)}</div>
                    <div class="card-set">${escapeHTML(c.set_name || "")}</div>
                </div>
                <button class="collected-badge" style="border:none;background:#d32f2f;cursor:pointer;"
                        title="Remover da colecao" onclick="event.stopPropagation();window._removeCard('${c.id}')">&#10005;</button>
            </div>
        `;
    }).join("");
}

function renderPagination(total, page, pageSize) {
    const totalPages = Math.ceil(total / pageSize);
    if (totalPages <= 1) return;

    let html = "";
    html += `<button ${page === 1 ? "disabled" : ""} onclick="window._collPage(${page - 1})">Anterior</button>`;

    for (let i = 1; i <= totalPages; i++) {
        html += `<button class="${i === page ? 'active' : ''}" onclick="window._collPage(${i})">${i}</button>`;
    }

    html += `<button ${page === totalPages ? "disabled" : ""} onclick="window._collPage(${page + 1})">Proximo</button>`;
    html += `<span class="page-info">${total} cartas</span>`;

    elements.pagination.innerHTML = html;
}

window._collPage = (page) => { loadCollection(page); };

window._removeCard = async (cardId) => {
    if (!confirm("Remover esta carta da colecao?")) return;
    try {
        await api.removeFromCollection(cardId);
        showToast("Carta removida da colecao!");
        loadCollection(currentPage);
    } catch (e) {
        showToast("Erro ao remover carta.");
    }
};

function showToast(msg) {
    elements.toast.textContent = msg;
    elements.toast.style.display = "block";
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => {
        elements.toast.style.display = "none";
    }, 2500);
}

function escapeHTML(str) {
    if (!str) return "";
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

loadCollection();
