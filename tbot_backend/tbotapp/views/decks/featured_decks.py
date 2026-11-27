import secrets

from datetime import timedelta

from django.conf import settings
from django.db import connection, transaction
from django.utils import timezone

from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from tbotapp.models import (
    Decklist,
    DeckOfWeekSelection,
    UserDeck,
    UserProfile,
    WebCards,
)

from tbotapp.serializers import (
    PublicDeckSerializer,
    UserDeckSerializer,
)


def get_week_start():
    today = timezone.localdate()
    return today - timedelta(days=today.weekday())


def get_deck_of_week():
    week_start = get_week_start()

    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT pg_advisory_xact_lock(%s)",
                [83746291],
            )

        selection = (
            DeckOfWeekSelection.objects
            .filter(week_start=week_start)
            .select_related("deck")
            .first()
        )

        if selection:
            return selection.deck

        previous_selection = (
            DeckOfWeekSelection.objects
            .filter(week_start__lt=week_start)
            .order_by("-week_start")
            .first()
        )

        previous_deck_id = (
            previous_selection.deck_id
            if previous_selection
            else None
        )

        eligible_decks = list(
            Decklist.objects
            .exclude(deckid=previous_deck_id)
            .values_list("deckid", flat=True)
        )

        if not eligible_decks:
            eligible_decks = list(
                Decklist.objects.values_list("deckid", flat=True)
            )

        if not eligible_decks:
            return None

        selected_id = secrets.choice(eligible_decks)

        deck = Decklist.objects.filter(
            deckid=selected_id
        ).first()

        if not deck:
            return None

        DeckOfWeekSelection.objects.create(
            week_start=week_start,
            deck=deck,
        )

        return deck


def get_featured_public_deck():
    deck_id = getattr(
        settings,
        "FEATURED_PUBLIC_DECK_ID",
        "",
    )

    if not deck_id:
        return None

    try:
        deck_id = int(deck_id)
    except (TypeError, ValueError):
        return None

    deck = UserDeck.objects.filter(
        id=deck_id,
    ).first()

    if not deck:
        return None

    profile = UserProfile.objects.filter(
        id=deck.profile_id,
        is_public=True,
    ).first()

    if not profile:
        return None

    return deck, profile

def get_event_card_of_week():
    today = timezone.localdate()

    return (
        WebCards.objects
        .filter(card_date__lte=today)
        .exclude(card_date__isnull=True)
        .order_by("-card_date", "-cardid")
        .first()
    )
@api_view(["GET"])
def homepage_featured_decks(request):
    try:
        deck_of_week = get_deck_of_week()
        featured_public = get_featured_public_deck()
        event_card = get_event_card_of_week()

        deck_of_week_data = None
        featured_public_data = None
        event_card_data = None

        if deck_of_week:
            deck_of_week_data = dict(
                PublicDeckSerializer(deck_of_week).data
            )

            deck_of_week_data["source_type"] = "decklist"

        if featured_public:
            deck, profile = featured_public

            featured_public_data = dict(
                UserDeckSerializer(deck).data
            )

            featured_public_data.update({
                "source_type": "user_deck",
                "profile_slug": profile.profile_slug,
                "display_name": profile.display_name,
                "avatar": profile.avatar,
                "profile_is_public": True,
            })

        if event_card:
            event_card_data = {
                "cardid": event_card.cardid,
                "card_name": event_card.card_name,
                "card_type": event_card.card_type,
                "side": event_card.side,
                "title": event_card.title,
                "stats": event_card.stats,
                "description": event_card.description,
                "ability": event_card.ability,
                "thumbnail": event_card.thumbnail,
                "traits": event_card.traits,
                "set_rarity": event_card.set_rarity,
                "flavor_text": event_card.flavor_text,
                "card_date": event_card.card_date.isoformat(),
            }

        return Response(
            {
                "success": True,
                "deck_of_week": deck_of_week_data,
                "featured_public_deck": featured_public_data,
                "event_card": event_card_data,
            },
            status=status.HTTP_200_OK,
        )

    except Exception:
        import logging

        logging.getLogger(__name__).exception(
            "Unable to load homepage featured decks"
        )

        return Response(
            {"error": "Unable to load featured decks."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )