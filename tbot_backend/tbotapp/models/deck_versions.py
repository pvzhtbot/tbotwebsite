from django.db import models


class DeckVersion(models.Model):
    SOURCE_TYPE_CHOICES = [
        ("deck", "Main Deck"),
        ("legacy", "Legacy Deck"),
        ("user_deck", "User-Created Deck"),
    ]

    source_type = models.CharField(
        max_length=20,
        choices=SOURCE_TYPE_CHOICES,
    )
    deck_id = models.CharField(max_length=64)
    version_number = models.PositiveIntegerField()
    data = models.JSONField(default=dict)
    changed_fields = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "deck_versions"
        ordering = ["-version_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["source_type", "deck_id", "version_number"],
                name="unique_deck_version",
            ),
        ]
        indexes = [
            models.Index(
                fields=["source_type", "deck_id", "-version_number"],
                name="idx_deck_version_history",
            ),
        ]

    def __str__(self):
        return (
            f"{self.source_type} deck {self.deck_id} "
            f"version {self.version_number}"
        )