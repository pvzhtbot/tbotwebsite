
import re

import requests

from django.http import HttpResponse
from django.shortcuts import get_object_or_404

from rest_framework.decorators import api_view

from ...models import (
    Decklist,
    DeckVersion,
    LegacyDecklist,
    UserDeck,
    UserProfile,
)


CONTENT_TYPE = "text/plain"


def _download_image(image_url, filename):
    if not image_url:
        return HttpResponse(
            "Deck image is missing.",
            status=404,
            content_type=CONTENT_TYPE,
        )

    try:
        response = requests.get(image_url, timeout=30)
        response.raise_for_status()
    except requests.RequestException as error:
        return HttpResponse(
            f"Unable to download deck image: {error}",
            status=502,
            content_type=CONTENT_TYPE,
        )

    content_type = response.headers.get(
        "Content-Type",
        "image/webp",
    ).split(";")[0]

    extension = {
        "image/webp": "webp",
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/gif": "gif",
    }.get(content_type, "webp")

    filename = str(filename or "decklist").strip()
    filename = re.sub(r"[^a-zA-Z0-9]+", "-", filename)
    filename = filename.strip("-").lower()

    if not filename:
        filename = "decklist"

    filename = f"{filename}.{extension}"

    return HttpResponse(
        response.content,
        content_type=content_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )


@api_view(["GET"])
def download_deck_image(request, deckid):
    deck = Decklist.objects.filter(deckid=deckid).first()

    if not deck:
        return HttpResponse(
            "Decklist not found.",
            status=404,
            content_type=CONTENT_TYPE,
        )

    return _download_image(
        deck.image,
        f"{deck.name or 'decklist'}-{deck.deckid}",
    )

@api_view(["GET"])
def download_card_image(request):
    image_url = request.query_params.get("image")
    card_name = request.query_params.get("name", "card")

    if not image_url:
        return HttpResponse(
            "Card image not found.",
            status=404,
            content_type=CONTENT_TYPE,
        )

    return _download_image(image_url, card_name)
@api_view(["GET"])
def download_legacy_deck_image(request, deckid):
    deck = LegacyDecklist.objects.filter(deckid=deckid).first()

    if not deck:
        return HttpResponse(
            "Legacy decklist not found.",
            status=404,
            content_type=CONTENT_TYPE,
        )

    return _download_image(
        deck.image,
        f"{deck.name or 'legacy-deck'}-{deck.deckid}",
    )


@api_view(["GET"])
def download_user_deck_image(request, deck_id):
    deck = get_object_or_404(UserDeck, id=deck_id)

    get_object_or_404(
        UserProfile,
        id=deck.profile_id,
        is_public=True,
    )

    return _download_image(
        deck.image,
        f"{deck.name or 'decklist'}-{deck.id}",
    )


@api_view(["GET"])
def download_deck_version_image(
    request,
    source,
    deck_id,
    version_id,
):
    version = get_object_or_404(
        DeckVersion,
        id=version_id,
        source_type=source,
        deck_id=str(deck_id),
    )

    snapshot = version.data or {}

    return _download_image(
        snapshot.get("image"),
        (
            f"{snapshot.get('name') or 'deck'}-"
            f"{deck_id}-v{version.version_number}"
        ),
    )
