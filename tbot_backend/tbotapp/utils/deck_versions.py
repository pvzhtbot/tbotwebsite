
import logging
from datetime import date, datetime
from decimal import Decimal

from django.db import transaction
from django.db.models import Max

from ..models import DeckVersion

logger = logging.getLogger(__name__)

SOURCE_TYPES = {"deck", "legacy", "user_deck"}

TRACKED_FIELDS = (
    "name",
    "hero",
    "side",
    "category",
    "archetype",
    "description",
    "creator",
    "cost",
    "inspiration",
    "optimization",
    "suggested_date",
    "updated_date",
    "deck_doc",
    "cards",
    "aliases",
    "image",
)


def _jsonable(value):
    """Convert model values into JSON-compatible values."""
    if value is None:
        return None

    if isinstance(value, (datetime, date)):
        return value.isoformat()

    if isinstance(value, Decimal):
        return str(value)

    if isinstance(value, (bool, int, float, str)):
        return value

    return str(value)


def _get_deck_id(deck, source_type=None):
    """Return the identifier used by the selected deck source."""
    if source_type == "user_deck":
        deck_id = getattr(deck, "id", None)
    else:
        deck_id = getattr(deck, "deckid", None)

    if deck_id is None:
        deck_id = getattr(deck, "id", None)

    if deck_id is None:
        raise ValueError(
            f"Unable to determine deck ID for source type {source_type!r}."
        )

    return str(deck_id)


def capture_deck_snapshot(deck, source_type):
    """Capture the deck's complete tracked state."""
    if source_type not in SOURCE_TYPES:
        raise ValueError(f"Unsupported source type: {source_type}")

    _get_deck_id(deck, source_type)

    return {
        field: _jsonable(getattr(deck, field, None))
        for field in TRACKED_FIELDS
        if hasattr(deck, field)
    }


def get_changed_fields(previous, current):
    """Return tracked fields whose values differ."""
    return [
        field
        for field in TRACKED_FIELDS
        if field in previous
        and field in current
        and previous[field] != current[field]
    ]


def serialize_version(version):
    """Serialize a DeckVersion model instance for an API response."""
    return {
        "id": version.pk,
        "source_type": version.source_type,
        "deck_id": version.deck_id,
        "version_number": version.version_number,
        "data": version.data,
        "changed_fields": version.changed_fields,
        "created_at": (
            version.created_at.isoformat()
            if version.created_at
            else None
        ),
    }




def record_deck_version(
    snapshot,
    deck,
    source_type,
    *,
    raise_errors=False,
):
    try:
        if source_type not in SOURCE_TYPES:
            raise ValueError(
                f"Unsupported source type: {source_type}"
            )

        deck_id = _get_deck_id(deck, source_type)

        current = capture_deck_snapshot(
            deck,
            source_type,
        )

        previous_cards = snapshot.get("cards")
        current_cards = current.get("cards")

        if previous_cards == current_cards:
            logger.info(
                "Skipping deck version: source=%s deck=%s "
                "cards unchanged.",
                source_type,
                deck_id,
            )
            return None

        changed_fields = get_changed_fields(
            snapshot,
            current,
        )

        with transaction.atomic():
            latest = (
                DeckVersion.objects.filter(
                    source_type=source_type,
                    deck_id=deck_id,
                ).aggregate(
                    latest=Max("version_number")
                )["latest"]
                or 0
            )

            version = DeckVersion.objects.create(
                source_type=source_type,
                deck_id=deck_id,
                version_number=latest + 1,
                data=snapshot,
                changed_fields=changed_fields,
            )

        logger.info(
            "Recorded deck version: source=%s deck=%s "
            "version=%s changed_fields=%s",
            source_type,
            deck_id,
            version.version_number,
            changed_fields,
        )

        return version

    except Exception:
        logger.exception(
            "Unable to record deck version: source=%s deck=%s",
            source_type,
            getattr(deck, "deckid", getattr(deck, "id", None)),
        )

        if raise_errors:
            raise

        return None


def shift_versions_for_insert(source_type, deck_id, version_number):
    """Shift versions up to make room for a new version."""
    versions = DeckVersion.objects.filter(
        source_type=source_type,
        deck_id=str(deck_id),
        version_number__gte=version_number,
    ).order_by("-version_number")

    for version in versions:
        version.version_number += 1
        version.save(update_fields=["version_number"])


def move_version_number(version, new_number):
    """Move a version and shift the other versions to keep numbering contiguous."""
    old_number = version.version_number

    if new_number == old_number:
        return

    versions = DeckVersion.objects.filter(
        source_type=version.source_type,
        deck_id=version.deck_id,
    )

    highest_number = versions.aggregate(
        highest=Max("version_number")
    )["highest"] or 0

    # Temporarily move the version out of the way to avoid unique conflicts.
    version.version_number = max(highest_number, new_number) + 1
    version.save(update_fields=["version_number"])

    if new_number < old_number:
        # Move this version earlier; shift intervening versions up.
        affected_versions = versions.filter(
            version_number__gte=new_number,
            version_number__lt=old_number,
        ).order_by("-version_number")

        for item in affected_versions:
            item.version_number += 1
            item.save(update_fields=["version_number"])

    else:
        # Move this version later; shift intervening versions down.
        affected_versions = versions.filter(
            version_number__gt=old_number,
            version_number__lte=new_number,
        ).order_by("version_number")

        for item in affected_versions:
            item.version_number -= 1
            item.save(update_fields=["version_number"])

    version.version_number = new_number
    version.save(update_fields=["version_number"])