import json
from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.core.paginator import Paginator

from .services import tcg_api as tcg
from .services import pokeapi as papi
from .models import CollectedCard


def pokemon_list(request):
    search = request.GET.get("search", "").strip().lower()
    type_filter = request.GET.get("type", "").strip().lower()
    page = int(request.GET.get("page", 1))
    page_size = int(request.GET.get("pageSize", 100))

    pokemon = papi.get_all_pokemon()

    if type_filter:
        type_ids = papi.get_pokemon_by_type(type_filter)
        pokemon = [p for p in pokemon if p["id"] in type_ids]

    if search:
        pokemon = [p for p in pokemon if search in p["name"]]

    total = len(pokemon)
    start = (page - 1) * page_size
    end = start + page_size

    return JsonResponse({
        "pokemon": pokemon[start:end],
        "total": total,
        "page": page,
        "page_size": page_size,
    })


def index(request):
    return render(request, "index.html")


def collection_page(request):
    return render(request, "collection.html")


def types_list(request):
    return JsonResponse(papi.get_pokeapi_types(), safe=False)


def sets_list(request):
    return JsonResponse(tcg.get_sets(), safe=False)


def cards_search(request):
    name = request.GET.get("name", "").strip() or None
    type_filter = request.GET.get("type", "").strip() or None
    set_filter = request.GET.get("set", "").strip() or None
    page = int(request.GET.get("page", 1))
    page_size = int(request.GET.get("pageSize", 20))

    try:
        result = tcg.search_cards(
            name=name,
            type_filter=type_filter,
            set_filter=set_filter,
            page=page,
            page_size=page_size,
        )
        return JsonResponse(result)
    except Exception as e:
        return JsonResponse({"error": str(e), "cards": [], "total": 0}, status=500)


def card_detail(request, card_id):
    try:
        card = tcg.get_card(card_id)
        return JsonResponse(card)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)


def get_collection(request):
    page = int(request.GET.get("page", 1))
    page_size = int(request.GET.get("pageSize", 20))

    qs = CollectedCard.objects.all()
    paginator = Paginator(qs, page_size)
    page_obj = paginator.get_page(page)

    cards = [
        {
            "id": c.card_id,
            "name": c.name,
            "image_small": c.image_small,
            "image_large": c.image_large,
            "set_name": c.set_name,
            "types": c.types,
            "rarity": c.rarity,
            "added_at": c.added_at.isoformat() if c.added_at else "",
        }
        for c in page_obj
    ]

    return JsonResponse({
        "cards": cards,
        "total": paginator.count,
        "page": page_obj.number,
        "page_size": page_size,
    })


@csrf_exempt
def add_to_collection(request):
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)

    try:
        data = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    card_id = data.get("id")
    if not card_id:
        return JsonResponse({"error": "Card ID is required"}, status=400)

    if CollectedCard.objects.filter(card_id=card_id).exists():
        return JsonResponse({"message": "Card already in collection"})

    CollectedCard.objects.create(
        card_id=card_id,
        name=data.get("name", ""),
        image_small=data.get("image_small", ""),
        image_large=data.get("image_large", ""),
        set_name=data.get("set_name", ""),
        types=data.get("types", []),
        rarity=data.get("rarity", ""),
    )
    return JsonResponse({"message": "Card added to collection"}, status=201)


@csrf_exempt
def remove_from_collection(request, card_id):
    if request.method != "DELETE":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    CollectedCard.objects.filter(card_id=card_id).delete()
    return JsonResponse({"message": "Card removed from collection"})


def check_collection(request, card_id):
    collected = CollectedCard.objects.filter(card_id=card_id).exists()
    return JsonResponse({"collected": collected})
