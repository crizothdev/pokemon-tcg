from django.urls import path
from . import views

urlpatterns = [
    path("", views.index, name="index"),
    path("collection", views.collection_page, name="collection"),
    path("api/pokemon", views.pokemon_list, name="pokemon"),
    path("api/types", views.types_list, name="types"),
    path("api/sets", views.sets_list, name="sets"),
    path("api/cards", views.cards_search, name="cards_search"),
    path("api/cards/<str:card_id>", views.card_detail, name="card_detail"),
    path("api/collection/add", views.add_to_collection, name="add_to_collection"),
    path("api/collection/check/<str:card_id>", views.check_collection, name="check_collection"),
    path("api/collection/<str:card_id>", views.remove_from_collection, name="remove_from_collection"),
    path("api/collection", views.get_collection, name="get_collection"),
]
