
import json
import logging
from datetime import datetime
from django.conf import settings
from django.db import DatabaseError, transaction
from django.db.models import DateTimeField, Max
from ...models.profiles import UserProfile
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import JSONParser, FormParser, MultiPartParser
from rest_framework.response import Response

from ...models import Decklist, LegacyDecklist, UserDeck, DeckVersion
from ...utils.deck_versions import (
    TRACKED_FIELDS,
    _jsonable,
    capture_deck_snapshot,
    record_deck_version,
    serialize_version,
    shift_versions_for_insert,
    move_version_number,
)

from ..helpers import (
    owner_required,
)
from .user_decks import get_current_profile

logger = logging.getLogger(__name__)

DECK_MODELS = {
    "deck": Decklist,
    "legacy": LegacyDecklist,
    "user_deck": UserDeck,
}


def get_deck_queryset(source):
    model = DECK_MODELS.get(source)
    return model.objects.all() if model is not None else None


def get_deck(source, deck_id, *, for_update=False):
    queryset = get_deck_queryset(source)

    if queryset is None:
        return None

    if for_update:
        queryset = queryset.select_for_update()

    id_field = "id" if source == "user_deck" else "deckid"
    return queryset.filter(**{id_field: deck_id}).first()


def get_next_version_number(source, deck_id):
    latest = (
        DeckVersion.objects.filter(
            source_type=source,
            deck_id=str(deck_id),
        ).aggregate(latest=Max("version_number"))["latest"]
        or 0
    )
    return latest + 1


def parse_version_data(request):
    raw_data = request.data.get("data")

    if isinstance(raw_data, str):
        try:
            raw_data = json.loads(raw_data)
        except (TypeError, ValueError):
            return None

    if raw_data is None:
        raw_data = {
            field: request.data.get(field)
            for field in TRACKED_FIELDS
            if field in request.data
        }

    if not isinstance(raw_data, dict):
        return None

    if not isinstance(raw_data.get("cards"), str):
        return None

    return {
        field: raw_data[field]
        for field in TRACKED_FIELDS
        if field in raw_data
    }


def get_model_snapshot(deck, source):
    snapshot = capture_deck_snapshot(deck, source)
    return {
        field: snapshot[field]
        for field in TRACKED_FIELDS
        if field in snapshot and hasattr(deck, field)
    }


def get_changed_fields(previous, current):
    return [
        field
        for field in TRACKED_FIELDS
        if field in previous
        and field in current
        and previous[field] != current[field]
    ]


def normalize_restore_value(deck, field, value):
    model_field = deck._meta.get_field(field)

    if isinstance(model_field, DateTimeField):
        if value in ("", None):
            return None

        if isinstance(value, str):
            return datetime.fromisoformat(value.replace("Z", "+00:00"))

    if value is None and not model_field.null:
        return ""

    return value


@api_view(["GET"])
def deck_version_list(request, source, deck_id):
    if source not in DECK_MODELS:
        return Response(
            {"error": "Unsupported deck source."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        deck = get_deck(source, deck_id)

        if deck is None:
            return Response(
                {"error": "Deck not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if source == "user_deck":
            owner_profile = UserProfile.objects.filter(
                id=deck.profile_id
            ).first()

            if owner_profile is None:
                return Response(
                    {"error": "Deck not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            discord_id = str(
                request.session.get("discord_id") or ""
            ).strip()

            is_owner = (
                discord_id
                and discord_id == str(owner_profile.discord_id)
            )

            if not is_owner and not owner_profile.is_public:
                return Response(
                    {"error": "Deck not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

        version_deck_id = (
            deck.id if source == "user_deck" else deck.deckid
        )

        versions = DeckVersion.objects.filter(
            source_type=source,
            deck_id=str(version_deck_id),
        ).order_by("-version_number")

        return Response(
            {
                "versions": [
                    serialize_version(version)
                    for version in versions
                ]
            },
            status=status.HTTP_200_OK,
        )

    except DatabaseError:
        logger.exception(
            "Unable to load versions for %s deck %s",
            source,
            deck_id,
        )
        return Response(
            {"error": "Unable to load deck versions."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )



@api_view(["POST"])
@parser_classes([JSONParser, FormParser, MultiPartParser])
def deck_version_upload(request, source, deck_id):
    if source not in DECK_MODELS:
        return Response(
            {"error": "Unsupported deck source."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    deck = None

    if source == "user_deck":
        profile, error = get_current_profile(request)

        if error:
            return error

        deck = UserDeck.objects.filter(
            id=deck_id,
            profile_id=profile.id,
        ).first()

        if deck is None:
            return Response(
                {"error": "Deck not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

    else:
        discord_id = request.session.get("discord_id")

        if not discord_id:
            return Response(
                {
                    "authenticated": False,
                    "error": "Authentication required.",
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        owner_id = str(
            getattr(settings, "DISCORD_OWNER_ID", "")
        ).strip()

        if not owner_id:
            logger.error("DISCORD_OWNER_ID is not configured.")

            return Response(
                {"error": "Owner configuration is missing."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        if str(discord_id) != owner_id:
            return Response(
                {"error": "Owner permissions required."},
                status=status.HTTP_403_FORBIDDEN,
            )

    data = parse_version_data(request)

    if data is None:
        return Response(
            {
                "error": (
                    "Version data must be an object containing "
                    "a string cards field."
                )
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        with transaction.atomic():
            deck = get_deck(source, deck_id, for_update=True)

            if deck is None:
                return Response(
                    {"error": "Deck not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if source == "user_deck" and deck.profile_id != profile.id:
                return Response(
                    {"error": "Deck not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            version_number = get_next_version_number(source, deck_id)

            image_file = request.FILES.get("image_file")

            if image_file:
                from ..helpers import save_deck_version_image

                data["image"] = save_deck_version_image(
                    uploaded_file=image_file,
                    deckid=deck_id,
                    version_number=version_number,
                    source=source,
                    deck_name=data.get("name", ""),
                    side=data.get("side", ""),
                    hero=data.get("hero", ""),
                )

            data = {
                field: data[field]
                for field in TRACKED_FIELDS
                if field in data and hasattr(deck, field)
            }

            if not isinstance(data.get("cards"), str):
                return Response(
                    {"error": "The snapshot must include card data."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            current = get_model_snapshot(deck, source)
            changed_fields = get_changed_fields(current, data)

            version = DeckVersion.objects.create(
                source_type=source,
                deck_id=str(deck_id),
                version_number=version_number,
                data=data,
                changed_fields=changed_fields,
            )

        return Response(
            {
                "success": True,
                "version": serialize_version(version),
            },
            status=status.HTTP_201_CREATED,
        )

    except ValueError as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    except Exception:
        logger.exception(
            "Unable to upload version for %s deck %s",
            source,
            deck_id,
        )

        return Response(
            {"error": "Unable to save the uploaded version."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )




@api_view(["POST"])
def deck_version_restore(request, source, deck_id, version_id):
    if source not in DECK_MODELS:
        return Response(
            {"error": "Unsupported deck source."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    profile = None

    if source == "user_deck":
        profile, error = get_current_profile(request)

        if error:
            return error

    else:
        discord_id = request.session.get("discord_id")

        if not discord_id:
            return Response(
                {
                    "authenticated": False,
                    "error": "Authentication required.",
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        owner_id = str(
            getattr(settings, "DISCORD_OWNER_ID", "")
        ).strip()

        if not owner_id:
            logger.error("DISCORD_OWNER_ID is not configured.")

            return Response(
                {"error": "Owner configuration is missing."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        if str(discord_id) != owner_id:
            return Response(
                {"error": "Owner permissions required."},
                status=status.HTTP_403_FORBIDDEN,
            )

    try:
        with transaction.atomic():
            deck = get_deck(source, deck_id, for_update=True)

            if deck is None:
                return Response(
                    {"error": "Deck not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if source == "user_deck" and deck.profile_id != profile.id:
                return Response(
                    {"error": "Deck not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            versions = DeckVersion.objects.select_for_update().filter(
                source_type=source,
                deck_id=str(deck_id),
            )

            version = versions.filter(pk=version_id).first()

            if version is None:
                return Response(
                    {"error": "Deck version not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if not isinstance(version.data, dict):
                return Response(
                    {"error": "This version contains invalid data."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            restored_original = version.data.copy()

            if not isinstance(restored_original.get("cards"), str):
                return Response(
                    {"error": "This version does not contain valid card data."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            latest_version = versions.order_by(
                "-version_number",
                "-pk",
            ).first()

            if latest_version is None:
                return Response(
                    {"error": "No deck versions were found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            current_snapshot = get_model_snapshot(deck, source)

            restored_data = {
                field: normalize_restore_value(deck, field, value)
                for field, value in restored_original.items()
                if field in TRACKED_FIELDS and hasattr(deck, field)
            }

            if "cards" not in restored_data:
                return Response(
                    {"error": "This version is missing card data."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            model_fields = {
                field.name: field
                for field in deck._meta.concrete_fields
            }

            update_values = {
                field: value
                for field, value in restored_data.items()
                if field in model_fields
                and not model_fields[field].primary_key
            }

            if not update_values:
                return Response(
                    {"error": "No valid fields to restore."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            lookup_field = "id" if source == "user_deck" else "deckid"

            updated_count = DECK_MODELS[source].objects.filter(
                **{
                    lookup_field: deck_id,
                    **(
                        {"profile_id": profile.id}
                        if source == "user_deck"
                        else {}
                    ),
                }
            ).update(**update_values)

            if updated_count != 1:
                raise ValueError("Unable to update the live deck.")

            for field, value in update_values.items():
                setattr(deck, field, value)

            if version.pk != latest_version.pk:
                version.data = current_snapshot
                latest_version.data = restored_original

                version.changed_fields = get_changed_fields(
                    restored_original,
                    current_snapshot,
                )

                latest_version.changed_fields = get_changed_fields(
                    current_snapshot,
                    restored_original,
                )

                version.save(
                    update_fields=["data", "changed_fields"]
                )

                latest_version.save(
                    update_fields=["data", "changed_fields"]
                )

            restored_snapshot = get_model_snapshot(deck, source)

        return Response(
            {
                "success": True,
                "deck": {
                    "id": str(deck_id),
                    **restored_snapshot,
                },
            },
            status=status.HTTP_200_OK,
        )

    except Exception:
        logger.exception(
            "Unable to restore version %s for %s deck %s",
            version_id,
            source,
            deck_id,
        )

        return Response(
            {"error": "Unable to restore deck version."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
 
@api_view(["PUT", "PATCH"])
@parser_classes([JSONParser, FormParser, MultiPartParser])
def deck_version_update(request, source, deck_id, version_id):
    if source not in DECK_MODELS:
        return Response(
            {"error": "Unsupported deck source."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    profile = None

    if source == "user_deck":
        profile, error = get_current_profile(request)

        if error:
            return error

    else:
        discord_id = request.session.get("discord_id")

        if not discord_id:
            return Response(
                {
                    "authenticated": False,
                    "error": "Authentication required.",
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        owner_id = str(
            getattr(settings, "DISCORD_OWNER_ID", "")
        ).strip()

        if not owner_id:
            logger.error("DISCORD_OWNER_ID is not configured.")

            return Response(
                {"error": "Owner configuration is missing."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        if str(discord_id) != owner_id:
            return Response(
                {"error": "Owner permissions required."},
                status=status.HTTP_403_FORBIDDEN,
            )

    data = parse_version_data(request)

    if data is None:
        return Response(
            {"error": "Invalid version data."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    raw_data = request.data.get("data")

    if isinstance(raw_data, str):
        try:
            raw_data = json.loads(raw_data)
        except (TypeError, ValueError):
            raw_data = {}

    new_number = request.data.get("version_number")

    if new_number in (None, "") and isinstance(raw_data, dict):
        new_number = raw_data.get("version_number")

    if new_number not in (None, ""):
        try:
            new_number = int(new_number)
        except (TypeError, ValueError):
            return Response(
                {"error": "Version number must be a positive integer."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_number < 1:
            return Response(
                {"error": "Version number must be a positive integer."},
                status=status.HTTP_400_BAD_REQUEST,
            )
    else:
        new_number = None

    try:
        with transaction.atomic():
            deck = get_deck(source, deck_id, for_update=True)

            if deck is None:
                return Response(
                    {"error": "Deck not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if source == "user_deck" and deck.profile_id != profile.id:
                return Response(
                    {"error": "Deck not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            version = DeckVersion.objects.select_for_update().filter(
                pk=version_id,
                source_type=source,
                deck_id=str(deck_id),
            ).first()

            if version is None:
                return Response(
                    {"error": "Deck version not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if not isinstance(data.get("cards"), str):
                return Response(
                    {"error": "The snapshot must include card data."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            filtered_data = {
                field: data[field]
                for field in TRACKED_FIELDS
                if field in data and hasattr(deck, field)
            }

            previous_data = (
                version.data
                if isinstance(version.data, dict)
                else {}
            )

            merged_data = {
                **previous_data,
                **filtered_data,
            }

            image_file = request.FILES.get("image_file")

            if image_file:
                from ..helpers import save_deck_version_image

                new_image_url = save_deck_version_image(
                    uploaded_file=image_file,
                    deckid=deck_id,
                    version_number=new_number or version.version_number,
                    source=source,
                    deck_name=merged_data.get("name", ""),
                    side=merged_data.get("side", ""),
                    hero=merged_data.get("hero", ""),
                )

                merged_data["image"] = new_image_url

            version.data = merged_data
            version.changed_fields = get_changed_fields(
                previous_data,
                merged_data,
            )
            version.save(update_fields=["data", "changed_fields"])

            if new_number is not None:
                move_version_number(version, new_number)

        version.refresh_from_db()

        return Response(
            {
                "success": True,
                "version": serialize_version(version),
            },
            status=status.HTTP_200_OK,
        )

    except ValueError as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    except Exception:
        logger.exception(
            "Unable to update version %s for %s deck %s",
            version_id,
            source,
            deck_id,
        )

        return Response(
            {"error": "Unable to update deck version."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@api_view(["DELETE"])
def deck_version_delete(request, source, deck_id, version_id):
    if source not in DECK_MODELS:
        return Response(
            {"error": "Unsupported deck source."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    profile = None

    if source == "user_deck":
        profile, error_response = get_current_profile(request)

        if error_response:
            return error_response
    else:
        discord_id = request.session.get("discord_id")

        if not discord_id:
            return Response(
                {
                    "authenticated": False,
                    "error": "Authentication required.",
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        owner_id = str(
            getattr(settings, "DISCORD_OWNER_ID", "")
        ).strip()

        if not owner_id:
            logger.error("DISCORD_OWNER_ID is not configured.")
            return Response(
                {"error": "Owner configuration is missing."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        if str(discord_id) != owner_id:
            return Response(
                {"error": "Owner permissions required."},
                status=status.HTTP_403_FORBIDDEN,
            )

    try:
        with transaction.atomic():
            deck = get_deck(source, deck_id, for_update=True)

            if deck is None:
                return Response(
                    {"error": "Deck not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if source == "user_deck" and deck.profile_id != profile.id:
                return Response(
                    {"error": "Deck not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            version = DeckVersion.objects.select_for_update().filter(
                pk=version_id,
                source_type=source,
                deck_id=str(
    deck.id if source == "user_deck" else deck.deckid
),
            ).first()

            if version is None:
                return Response(
                    {"error": "Deck version not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            deleted_number = version.version_number
            version.delete()

            later_versions = DeckVersion.objects.select_for_update().filter(
                source_type=source,
                deck_id=str(
    deck.id if source == "user_deck" else deck.deckid
),
                version_number__gt=deleted_number,
            ).order_by("version_number")

            for item in later_versions:
                item.version_number -= 1
                item.save(update_fields=["version_number"])

        return Response(
            {
                "success": True,
                "deleted": version_id,
            },
            status=status.HTTP_200_OK,
        )

    except Exception:
        logger.exception(
            "Unable to delete version %s for %s deck %s",
            version_id,
            source,
            deck_id,
        )

        return Response(
            {"error": "Unable to delete deck version."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

