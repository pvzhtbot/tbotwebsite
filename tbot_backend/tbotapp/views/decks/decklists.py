
import json
import logging
import re
from math import gcd
from functools import reduce
from urllib.parse import unquote

from django.db import DatabaseError

from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from ...models import (
    Decklist,
    LegacyDecklist,
    WebDeckbuilder,
    UserDeck,
    UserProfile,
)
from ...serializers import (
    PublicDeckSerializer,
    PublicLegacyDeckSerializer,
    UserDeckSerializer,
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


def _normalize_card_name(value):
    text = str(value or "").strip().casefold()

    text = re.sub(r"[’‘`´]", "'", text)
    text = re.sub(r"[‐-‒–—―]", "-", text)
    text = re.sub(r"\s+", " ", text)

    return text.strip()


def _parse_card_requirement(value):
    text = str(value or "").strip()

    if not text:
        return None, 0

    if "|" in text:
        card_name, quantity = text.rsplit("|", 1)
        quantity = quantity.strip()

        if quantity.isdigit():
            return card_name.strip(), max(1, int(quantity))

    marker = text.lower().rfind(" x(")

    if marker > 0 and text.endswith(")"):
        quantity = text[marker + 3:-1].strip()

        if quantity.isdigit():
            return text[:marker].strip(), max(1, int(quantity))

    return text, 1


def _get_deck_card_entries(value):
    if isinstance(value, str):
        text = value.strip()

        if text.startswith("["):
            try:
                parsed = json.loads(text)
                if isinstance(parsed, list):
                    return parsed
            except (json.JSONDecodeError, TypeError):
                pass

        return [
            item.strip()
            for item in re.split(r"\r?\n|,", value)
            if item.strip()
        ]

    if isinstance(value, dict):
        return [value]

    return value if isinstance(value, list) else []


def _get_nested_card(entry):
    for key in ("card", "card_data", "cardData", "web_card", "webCard"):
        nested_card = entry.get(key)

        if isinstance(nested_card, dict):
            return nested_card

    return {}


def _get_card_name(entry, nested_card):
    card = entry.get("card")

    return (
        entry.get("card_name")
        or entry.get("cardName")
        or entry.get("name")
        or (card if isinstance(card, str) else None)
        or nested_card.get("card_name")
        or nested_card.get("cardName")
        or nested_card.get("name")
        or nested_card.get("title")
        or ""
    )


def _get_card_quantity(entry, nested_card):
    quantity = (
        entry.get("quantity")
        or entry.get("count")
        or entry.get("amount")
        or entry.get("copies")
        or nested_card.get("quantity")
        or nested_card.get("count")
        or 1
    )

    try:
        return max(1, int(quantity))
    except (TypeError, ValueError):
        return 1


def _parse_deck_card_entry(entry):
    if isinstance(entry, str):
        return _parse_card_requirement(entry)

    if not isinstance(entry, dict):
        return None, 0

    nested_card = _get_nested_card(entry)

    return (
        _get_card_name(entry, nested_card),
        _get_card_quantity(entry, nested_card),
    )


def _parse_deck_cards(value):
    requirements = {}

    for entry in _get_deck_card_entries(value):
        card_name, quantity = _parse_deck_card_entry(entry)
        normalized_name = _normalize_card_name(card_name)

        if normalized_name:
            requirements[normalized_name] = (
                requirements.get(normalized_name, 0) + quantity
            )

    return requirements


def _get_deck_composition_signature(deck):
    side = _normalize_deckbuilder_name(
        deck.get("side")
    )

    hero = _normalize_deckbuilder_name(
        deck.get("hero")
    )

    cards = _parse_deck_cards(
        deck.get("cards")
        or deck.get("deck_cards")
        or deck.get("decklist")
        or deck.get("card_list")
        or ""
    )

    if not side or not hero or not cards:
        return None

    divisor = reduce(
        gcd,
        cards.values(),
    )

    if divisor <= 0:
        return None

    normalized_cards = tuple(
        sorted(
            (
                card_name,
                quantity // divisor,
            )
            for card_name, quantity in cards.items()
        )
    )

    return (
        side,
        hero,
        normalized_cards,
    )


def _get_deckbuilder_names():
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

    return deckbuilder_names


def _attach_deckbuilder_names(decks, results):
    deckbuilder_names = _get_deckbuilder_names()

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


def _serialize_main_decks():
    decks = list(
        Decklist.objects
        .all()
        .order_by("side", "hero", "name")
    )

    serialized = [
        dict(deck_data)
        for deck_data in PublicDeckSerializer(
            decks,
            many=True,
        ).data
    ]

    _attach_deckbuilder_names(
        decks,
        serialized,
    )

    results = []

    for deck, data in zip(decks, serialized):
        data["id"] = deck.deckid
        data["deckid"] = deck.deckid
        data["source_deck_id"] = deck.deckid
        data["source_type"] = "decklist"

        results.append(data)

    return results


def _serialize_legacy_decks():
    decks = list(
        LegacyDecklist.objects
        .all()
        .order_by("side", "hero", "name")
    )

    serialized = PublicLegacyDeckSerializer(
        decks,
        many=True,
    ).data

    results = []

    for deck, deck_data in zip(decks, serialized):
        data = dict(deck_data)

        data["id"] = deck.deckid
        data["deckid"] = deck.deckid
        data["source_deck_id"] = deck.deckid
        data["source_type"] = "legacy"

        results.append(data)

    return results


def _serialize_public_user_decks():
    profiles = list(
        UserProfile.objects
        .filter(is_public=True)
        .only(
            "id",
            "profile_slug",
            "display_name",
            "avatar",
        )
    )

    profiles_by_id = {
        profile.id: profile
        for profile in profiles
    }

    if not profiles_by_id:
        return []

    decks = list(
        UserDeck.objects
        .filter(
            profile_id__in=profiles_by_id.keys()
        )
        .order_by("-id")
    )

    serialized = UserDeckSerializer(
        decks,
        many=True,
    ).data

    results = []

    for deck, deck_data in zip(decks, serialized):
        profile = profiles_by_id.get(
            deck.profile_id
        )

        if not profile:
            continue

        data = dict(deck_data)

        data["id"] = deck.id
        data["deckid"] = deck.id
        data["source_deck_id"] = deck.id
        data["source_type"] = "user_deck"

        data["profile"] = {
            "profile_slug": profile.profile_slug,
            "display_name": profile.display_name,
            "avatar": profile.avatar,
        }

        results.append(data)

    return results


def _deduplicate_decks(main_decks, legacy_decks, public_decks):
    seen_signatures = {}
    results = []

    source_counts = {
        "main": len(main_decks),
        "legacy": len(legacy_decks),
        "public": len(public_decks),
    }

    unique_source_counts = {
        "main": 0,
        "legacy": 0,
        "public": 0,
    }

    sources = (
        ("main", main_decks),
        ("legacy", legacy_decks),
        ("public", public_decks),
    )

    for source_name, decks in sources:
        for deck in decks:
            signature = _get_deck_composition_signature(
                deck
            )

            if signature is not None:
                existing_index = seen_signatures.get(
                    signature
                )

                if existing_index is not None:
                    existing = results[existing_index]

                    existing["duplicate_count"] = (
                        existing.get("duplicate_count", 1) + 1
                    )

                    existing.setdefault(
                        "duplicate_sources",
                        [],
                    ).append({
                        "source_type": deck["source_type"],
                        "deckid": deck["deckid"],
                    })

                    continue

                seen_signatures[signature] = len(results)

            results.append(deck)

            unique_source_counts[source_name] += 1

    return {
        "decks": results,
        "source_counts": source_counts,
        "unique_source_counts": unique_source_counts,
        "total": len(results),
        "duplicates_removed": (
            sum(source_counts.values()) - len(results)
        ),
    }


@api_view(["GET"])
def all_decks(request):
    try:
        main_decks = _serialize_main_decks()
        legacy_decks = _serialize_legacy_decks()
        public_decks = _serialize_public_user_decks()

        combined = _deduplicate_decks(
            main_decks,
            legacy_decks,
            public_decks,
        )

        return Response(
            {
                "success": True,
                **combined,
            },
            status=status.HTTP_200_OK,
        )

    except DatabaseError as exc:
        logger.exception(
            "Combined deck query failed"
        )

        payload = {
            "error": (
                "Database query failed while "
                "loading all decks."
            ),
            "error_type": exc.__class__.__name__,
        }

        if include_error_detail():
            payload["detail"] = str(exc)

        return Response(
            payload,
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    except Exception as exc:
        logger.exception(
            "Unexpected combined deck loading failure"
        )

        payload = {
            "error": "Unable to load all decks.",
            "error_type": exc.__class__.__name__,
        }

        if include_error_detail():
            payload["detail"] = str(exc)

        return Response(
            payload,
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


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

        _attach_deckbuilder_names(
            decks,
            results,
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

@api_view(["GET"])
def all_deck_count(request):
    try:
        main_decks = _serialize_main_decks()
        legacy_decks = _serialize_legacy_decks()
        public_decks = _serialize_public_user_decks()

        combined = _deduplicate_decks(
            main_decks,
            legacy_decks,
            public_decks,
        )

        return Response(
            {
                "success": True,
                "count": combined["total"],
                "total": combined["total"],
            },
            status=status.HTTP_200_OK,
        )

    except DatabaseError as exc:
        logger.exception(
            "Combined deck count query failed"
        )

        payload = {
            "error": "Database query failed while counting all decks.",
            "error_type": exc.__class__.__name__,
        }

        if include_error_detail():
            payload["detail"] = str(exc)

        return Response(
            payload,
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    except Exception as exc:
        logger.exception(
            "Unexpected combined deck count failure"
        )

        payload = {
            "error": "Unable to count all decks.",
            "error_type": exc.__class__.__name__,
        }

        if include_error_detail():
            payload["detail"] = str(exc)

        return Response(
            payload,
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
