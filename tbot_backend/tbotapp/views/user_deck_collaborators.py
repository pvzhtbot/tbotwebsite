from django.db import DatabaseError
from django.db.models import Q
from django.shortcuts import get_object_or_404

from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from ..models import UserDeck, UserProfile
from ..models.user_deck_collaborators import UserDeckCollaborator
from .profile import get_current_profile


def serialize_profile(profile):
    avatar = str(profile.avatar or "").strip()

    if avatar:
        avatar_hash = avatar.rsplit("/", 1)[-1].split("?", 1)[0]

        if "." in avatar_hash:
            avatar_hash = avatar_hash.rsplit(".", 1)[0]

        extension = "gif" if avatar_hash.startswith("a_") else "png"

        avatar_url = (
            f"https://cdn.discordapp.com/avatars/"
            f"{profile.discord_id}/{avatar_hash}.{extension}?size=128"
        )
    else:
        default_avatar_index = (int(profile.discord_id) >> 22) % 6

        avatar_url = (
            f"https://cdn.discordapp.com/embed/avatars/"
            f"{default_avatar_index}.png"
        )

    return {
        "id": profile.id,
        "username": profile.username or "",
        "display_name": profile.display_name or "",
        "profile_slug": profile.profile_slug or "",
        "avatar": avatar_url,
    }


def is_deck_owner(deck, profile):
    return deck.profile_id == profile.id


def can_edit_deck(deck, profile):
    if is_deck_owner(deck, profile):
        return True

    return UserDeckCollaborator.objects.filter(
        deck_id=deck.id,
        profile_id=profile.id,
    ).exists()



@api_view(["GET"])
def search_collaborator_users(request):
    profile, error = get_current_profile(request)

    if error:
        return error

    query = str(request.query_params.get("q", "")).strip()

    try:
        try:
            page = max(1, int(request.query_params.get("page", 1)))
        except (TypeError, ValueError):
            page = 1

        page_size = 50

        users = UserProfile.objects.exclude(
            id=profile.id
        )

        if query:
            users = users.filter(
                Q(username__icontains=query)
                | Q(display_name__icontains=query)
                | Q(profile_slug__icontains=query)
            )

        users = users.order_by(
            "username",
            "id",
        )

        total_count = users.count()

        start = (page - 1) * page_size
        end = start + page_size

        serialized_users = [
            serialize_profile(user)
            for user in users[start:end]
        ]

        return Response(
            {
                "success": True,
                "users": serialized_users,
                "pagination": {
                    "page": page,
                    "page_size": page_size,
                    "total_count": total_count,
                    "total_pages": (total_count + page_size - 1) // page_size,
                    "has_next": end < total_count,
                    "has_previous": page > 1,
                },
            },
            status=status.HTTP_200_OK,
        )

    except DatabaseError:
        return Response(
            {"error": "Unable to search Tbot users."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@api_view(["GET", "POST"])
def user_deck_collaborators(request, deck_id):
    profile, error = get_current_profile(request)

    if error:
        return error

    deck = get_object_or_404(UserDeck, id=deck_id)

    if request.method == "GET":
        if not can_edit_deck(deck, profile):
            return Response(
                {"error": "You do not have access to this deck."},
                status=status.HTTP_403_FORBIDDEN,
            )

        collaborator_ids = (
            UserDeckCollaborator.objects
            .filter(deck_id=deck.id)
            .values_list("profile_id", flat=True)
        )

        collaborators = UserProfile.objects.filter(
            id__in=collaborator_ids
        ).order_by("display_name", "username")

        return Response(
            {
                "success": True,
                "is_owner": is_deck_owner(deck, profile),
                "collaborators": [
                    serialize_profile(user)
                    for user in collaborators
                ],
            },
            status=status.HTTP_200_OK,
        )

    if not is_deck_owner(deck, profile):
        return Response(
            {"error": "Only the deck owner can manage editing permissions."},
            status=status.HTTP_403_FORBIDDEN,
        )

    collaborator_id = request.data.get("profile_id")

    try:
        collaborator_id = int(collaborator_id)
    except (TypeError, ValueError):
        return Response(
            {"error": "A valid profile ID is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if collaborator_id == profile.id:
        return Response(
            {"error": "You already own this deck."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    collaborator = UserProfile.objects.filter(
        id=collaborator_id
    ).first()

    if not collaborator:
        return Response(
            {"error": "Tbot user not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    try:
        _, created = UserDeckCollaborator.objects.get_or_create(
            deck_id=deck.id,
            profile_id=collaborator.id,
        )

        return Response(
            {
                "success": True,
                "created": created,
                "collaborator": serialize_profile(collaborator),
            },
            status=(
                status.HTTP_201_CREATED
                if created
                else status.HTTP_200_OK
            ),
        )

    except DatabaseError:
        return Response(
            {"error": "Unable to add this collaborator."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@api_view(["DELETE"])
def remove_user_deck_collaborator(
    request,
    deck_id,
    profile_id,
):
    profile, error = get_current_profile(request)

    if error:
        return error

    deck = get_object_or_404(UserDeck, id=deck_id)

    if not is_deck_owner(deck, profile):
        return Response(
            {"error": "Only the deck owner can manage editing permissions."},
            status=status.HTTP_403_FORBIDDEN,
        )

    deleted, _ = UserDeckCollaborator.objects.filter(
        deck_id=deck.id,
        profile_id=profile_id,
    ).delete()

    if not deleted:
        return Response(
            {"error": "Collaborator not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    return Response(
        {
            "success": True,
            "removed_profile_id": profile_id,
        },
        status=status.HTTP_200_OK,
    )