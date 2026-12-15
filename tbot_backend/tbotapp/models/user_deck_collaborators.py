from django.db import models


class UserDeckCollaborator(models.Model):
    id = models.BigAutoField(primary_key=True)
    deck_id = models.BigIntegerField()
    profile_id = models.BigIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "user_deck_collaborators"
        constraints = [
            models.UniqueConstraint(
                fields=["deck_id", "profile_id"],
                name="unique_user_deck_collaborator",
            ),
        ]
        indexes = [
            models.Index(
                fields=["profile_id"],
                name="udc_profile_idx",
            ),
            models.Index(
                fields=["deck_id"],
                name="udc_deck_idx",
            ),
        ]