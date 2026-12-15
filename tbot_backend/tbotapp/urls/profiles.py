from django.urls import path

from ..views.profile import (
    profile_detail,
    profile_me,
    profile_update,
    public_profile_count,
    public_profile_decks,
    public_profiles,
)
from ..views.user_deck_collaborators import (
    search_collaborator_users,
    user_deck_collaborators,
    remove_user_deck_collaborator,
)

urlpatterns = [
    path(
        "profile/me/",
        profile_me,
        name="profile_me",
    ),
    path(
        "profiles/count/",
        public_profile_count,
        name="public-profile-count",
    ),
    path(
        "profile/update/",
        profile_update,
        name="profile_update",
    ),
    path(
        "profiles/",
        public_profiles,
        name="public_profiles",
    ),
    path(
        "account/<str:profile_slug>/",
        profile_detail,
        name="profile_by_slug",
    ),
    path(
        "account/<str:profile_slug>/decks/",
        public_profile_decks,
        name="public_profile_decks",
    ),
    path(
    "user-decks/users/search/",
    search_collaborator_users,
    name="search_collaborator_users",
),
    path(
    "user-decks/<int:deck_id>/collaborators/",
    user_deck_collaborators,
    name="user_deck_collaborators",
),
    path(
    "user-decks/<int:deck_id>/collaborators/<int:profile_id>/",
    remove_user_deck_collaborator,
    name="remove_user_deck_collaborator",
),
]