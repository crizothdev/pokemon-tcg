const API = "";

async function fetchJSON(url) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
}

export async function getTypes() {
    return fetchJSON(`${API}/api/types`);
}

export async function getPokemon(search = "", type = "", page = 1, pageSize = 100) {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (type) params.set("type", type);
    params.set("page", page);
    params.set("pageSize", pageSize);
    return fetchJSON(`${API}/api/pokemon?${params}`);
}

export async function getSets() {
    return fetchJSON(`${API}/api/sets`);
}

export async function searchCards({ name, type, set, page = 1, pageSize = 20 }) {
    const params = new URLSearchParams();
    if (name) params.set("name", name);
    if (type) params.set("type", type);
    if (set) params.set("set", set);
    params.set("page", page);
    params.set("pageSize", pageSize);
    return fetchJSON(`${API}/api/cards?${params}`);
}

export async function getCard(cardId) {
    return fetchJSON(`${API}/api/cards/${cardId}`);
}

export async function getCollection(page = 1, pageSize = 20) {
    return fetchJSON(`${API}/api/collection?page=${page}&pageSize=${pageSize}`);
}

export async function addToCollection(card) {
    const resp = await fetch(`${API}/api/collection/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            id: card.id,
            name: card.name,
            image_small: card.image_small,
            image_large: card.image_large,
            set_name: card.set_name,
            types: card.types,
            rarity: card.rarity,
            added_at: new Date().toISOString(),
        }),
    });
    return resp.json();
}

export async function removeFromCollection(cardId) {
    const resp = await fetch(`${API}/api/collection/${cardId}`, { method: "DELETE" });
    return resp.json();
}

export async function checkCollected(cardId) {
    const data = await fetchJSON(`${API}/api/collection/check/${cardId}`);
    return data.collected;
}
