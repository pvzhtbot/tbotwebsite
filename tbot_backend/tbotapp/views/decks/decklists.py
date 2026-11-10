import logging

from django.db import DatabaseError

from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from urllib.parse import unquote

from ...models import Decklist, LegacyDecklist, WebDeckbuilder
from ...serializers import (
    PublicDeckSerializer,
    PublicLegacyDeckSerializer,
)
from ..helpers import include_error_detail


logger = logging.getLogger(__name__)

def _normalize_deckbuilder_name(value):
    text = str(value or "")

    for _ in range(5):
        decoded = unquote(text)

        if decoded == text:
            break

        text = decoded

    return " ".join(text.split()).casefold()


def _split_creator_names(value):
    if not value:
        return []

    text = str(value).strip()

    if not text:
        return []

    text = text.replace("&", ",")
    text = text.replace(";", ",")
    text = text.replace("|", ",")
    text = text.replace(" and ", ",")
    text = text.replace(" AND ", ",")

    names = []

    for name in text.split(","):
        normalized = _normalize_deckbuilder_name(name)

        if normalized and normalized not in names:
            names.append(normalized)

    return names
@api_view(["GET"])
def decklists(request):
    try:
        decks = list(
            Decklist.objects
            .all()
            .order_by(
                "side",
                "hero",
                "name",
            )
        )

        serializer = PublicDeckSerializer(
            decks,
            many=True,
        )

        results = [
            dict(deck_data)
            for deck_data in serializer.data
        ]

        deckbuilder_names = {}

        for deckbuilder in WebDeckbuilder.objects.only(
            "deckbuilder_name"
        ):
            normalized_name = _normalize_deckbuilder_name(
                deckbuilder.deckbuilder_name
            )

            if normalized_name:
                deckbuilder_names.setdefault(
                    normalized_name,
                    deckbuilder.deckbuilder_name,
                )

        for deck, deck_data in zip(decks, results):
            creator_names = _split_creator_names(
                deck.creator
            )

            matches = {
                deckbuilder_names[name]
                for name in creator_names
                if name in deckbuilder_names
            }

            deck_data["deckbuilder_name"] = (
                next(iter(matches))
                if len(matches) == 1
                else ""
            )

        return Response(
            results,
            status=status.HTTP_200_OK,
        )

    except DatabaseError as exc:
        logger.exception(
            "Decklist query failed"
        )

        payload = {
            "error": (
                "Database query failed for decklists."
            ),
            "error_type": exc.__class__.__name__,
        }

        if include_error_detail():
            payload["detail"] = str(exc)

        return Response(
            payload,
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@api_view(["GET"])
def legacy_decklists(request):
    try:
        decks = (
            LegacyDecklist.objects
            .all()
            .order_by(
                "side",
                "hero",
                "name",
            )
        )

        serializer = PublicLegacyDeckSerializer(
            decks,
            many=True,
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )

    except DatabaseError as exc:
        logger.exception(
            "Legacy decklist query failed"
        )

        payload = {
            "error": (
                "Database query failed for "
                "legacy decklists."
            ),
            "error_type": exc.__class__.__name__,
        }

        if include_error_detail():
            payload["detail"] = str(exc)

        return Response(
            payload,
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

@api_view(["GET"])
def decklist_count(request):
    try:
        total = Decklist.objects.count()

        return Response(
            {
                "count": total,
            },
            status=status.HTTP_200_OK,
        )

    except DatabaseError as exc:
        logger.exception(
            "Decklist count query failed"
        )

        payload = {
            "error": (
                "Database query failed for "
                "decklist count."
            ),
            "error_type": exc.__class__.__name__,
        }

        if include_error_detail():
            payload["detail"] = str(exc)

        return Response(
            payload,
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

@api_view(["GET"])
def legacy_decklist_count(request):
    try:
        total = LegacyDecklist.objects.count()

        return Response(
            {
                "count": total,
            },
            status=status.HTTP_200_OK,
        )

    except DatabaseError as exc:
        logger.exception(
            "Legacy decklist count query failed"
        )

        payload = {
            "error": (
                "Database query failed for "
                "legacy decklist count."
            ),
            "error_type": exc.__class__.__name__,
        }

        if include_error_detail():
            payload["detail"] = str(exc)

        return Response(
            payload,
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )