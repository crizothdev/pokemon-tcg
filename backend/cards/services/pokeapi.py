import requests

POKEAPI_BASE = "https://pokeapi.co/api/v2"
SPRITES_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon"

_POKEMON_CACHE = None
_TYPE_CACHE = {}

POKEAPI_TYPES = [
    "normal", "fighting", "flying", "poison", "ground", "rock",
    "bug", "ghost", "steel", "fire", "water", "grass", "electric",
    "psychic", "ice", "dragon", "dark", "fairy",
]


def _extract_id(url):
    return int(url.rstrip("/").split("/")[-1])


def get_all_pokemon():
    global _POKEMON_CACHE
    if _POKEMON_CACHE is not None:
        return _POKEMON_CACHE

    try:
        resp = requests.get(f"{POKEAPI_BASE}/pokemon?limit=1300", timeout=20)
        resp.raise_for_status()
        data = resp.json()
    except Exception:
        return []

    pokemon = []
    for p in data["results"]:
        pid = _extract_id(p["url"])
        if pid > 1025:
            continue
        pokemon.append({
            "id": pid,
            "name": p["name"],
            "sprite": f"{SPRITES_BASE}/{pid}.png",
        })

    _POKEMON_CACHE = pokemon
    return _POKEMON_CACHE


def get_pokemon_by_type(type_name):
    if type_name in _TYPE_CACHE:
        return _TYPE_CACHE[type_name]

    try:
        resp = requests.get(f"{POKEAPI_BASE}/type/{type_name}", timeout=15)
        resp.raise_for_status()
        data = resp.json()
    except Exception:
        return set()

    ids = set()
    for entry in data.get("pokemon", []):
        pid = _extract_id(entry["pokemon"]["url"])
        if pid <= 1025:
            ids.add(pid)

    _TYPE_CACHE[type_name] = ids
    return ids


def get_pokeapi_types():
    return POKEAPI_TYPES
