import requests
from concurrent.futures import ThreadPoolExecutor, as_completed

TCGDEX_BASE = "https://api.tcgdex.net/v2/pt"

TCG_TYPES = [
    "Incolor",
    "Fogo",
    "Água",
    "Planta",
    "Elétrico",
    "Psíquico",
    "Lutador",
    "Noturno",
    "Metálico",
    "Fada",
    "Dragão",
]

SETS_CACHE = None


def _fetch(url, timeout=10):
    resp = requests.get(url, timeout=timeout)
    resp.raise_for_status()
    return resp.json()


def _fetch_detail(card_id):
    try:
        return _fetch(f"{TCGDEX_BASE}/cards/{card_id}")
    except Exception:
        return None


def get_tcg_types():
    return TCG_TYPES


def search_cards(name=None, type_filter=None, set_filter=None,
                 page=1, page_size=20):
    if not any([name, type_filter, set_filter]):
        return {"cards": [], "total": 0, "page": 1, "page_size": page_size}

    params = []
    if name:
        params.append(f"name={requests.utils.quote(name)}")
    if type_filter:
        # normalize: remove accents for API compatibility
        t = type_filter.strip()
        params.append(f"types={requests.utils.quote(t)}")
    if set_filter:
        params.append(f"set.name=like:{requests.utils.quote(set_filter)}")

    params.append(f"pagination:page={page}")
    params.append(f"pagination:itemsPerPage={page_size}")

    url = f"{TCGDEX_BASE}/cards?{'&'.join(params)}"

    try:
        briefs = _fetch(url, timeout=15)
    except requests.exceptions.Timeout:
        raise Exception("A API do TCGdex demorou para responder. Tente novamente.")
    except requests.exceptions.ConnectionError:
        raise Exception("Nao foi possivel conectar a API do TCGdex.")

    if not briefs:
        return {"cards": [], "total": 0, "page": page, "page_size": page_size}

    # fetch full details in parallel
    card_ids = [c["id"] for c in briefs]
    cards = []
    with ThreadPoolExecutor(max_workers=10) as executor:
        futures = {executor.submit(_fetch_detail, cid): cid for cid in card_ids}
        for future in as_completed(futures):
            data = future.result()
            if data:
                cards.append(_simplify_card(data))

    # sort back to original order
    id_order = {cid: i for i, cid in enumerate(card_ids)}
    cards.sort(key=lambda c: id_order.get(c["id"], 9999))

    # estimate total: if we got a full page, assume there's more
    has_more = len(briefs) >= page_size
    estimated_total = (page - 1) * page_size + len(cards) + (1 if has_more else 0)

    return {
        "cards": cards,
        "total": estimated_total,
        "page": page,
        "page_size": page_size,
    }


def get_card(card_id):
    try:
        data = _fetch(f"{TCGDEX_BASE}/cards/{card_id}", timeout=15)
        return _simplify_card(data, detailed=True)
    except requests.exceptions.Timeout:
        raise Exception("A API demorou para responder. Tente novamente.")
    except requests.exceptions.ConnectionError:
        raise Exception("Nao foi possivel conectar a API do TCGdex.")


def get_sets():
    global SETS_CACHE
    if SETS_CACHE is not None:
        return SETS_CACHE
    data = _fetch(f"{TCGDEX_BASE}/sets", timeout=15)
    sets = []
    for s in data:
        sets.append({
            "id": s.get("id", ""),
            "name": s.get("name", ""),
            "series": s.get("serie", {}).get("name", "") if s.get("serie") else "",
            "release_date": s.get("releaseDate", ""),
            "card_count": s.get("cardCount", {}).get("total", 0),
        })
    SETS_CACHE = sorted(sets, key=lambda x: x.get("release_date", ""), reverse=True)
    return SETS_CACHE


def _simplify_card(card, detailed=False):
    result = {
        "id": card.get("id", ""),
        "name": card.get("name", ""),
        "supertype": card.get("category", ""),
        "subtypes": [],
        "types": card.get("types", []),
        "set_name": card.get("set", {}).get("name", ""),
        "set_series": card.get("set", {}).get("serie", {}).get("name", ""),
        "number": str(card.get("localId", "")),
        "rarity": card.get("rarity", ""),
        "image_small": _low_res_image(card.get("image", "")),
        "image_large": _high_res_image(card.get("image", "")),
        "artist": card.get("illustrator", ""),
        "prices": card.get("pricing", {}),
    }

    if detailed:
        result.update({
            "hp": card.get("hp", ""),
            "evolves_from": card.get("evolveFrom", ""),
            "weaknesses": _map_weak_resist(card.get("weaknesses", [])),
            "resistances": _map_weak_resist(card.get("resistances", [])),
            "retreat_cost": [card.get("retreat")] if card.get("retreat") else [],
            "attacks": card.get("attacks", []),
            "abilities": card.get("abilities", []),
            "rules": [],
            "flavor_text": card.get("description", ""),
            "national_pokedex_numbers": card.get("dexId", []),
            "regulation_mark": card.get("regulationMark", ""),
            "ancient_trait": None,
            "legalities": {
                "standard": card.get("legal", {}).get("standard", False),
                "expanded": card.get("legal", {}).get("expanded", False),
            },
            "stage": card.get("stage", ""),
            "suffix": card.get("suffix", ""),
        })

    return result


def _high_res_image(url):
    if not url:
        return ""
    return f"{url}/high.png"


def _low_res_image(url):
    if not url:
        return ""
    return f"{url}/low.png"


def _map_weak_resist(items):
    return [{"type": i.get("type", ""), "value": i.get("value", "")} for i in (items or [])]
