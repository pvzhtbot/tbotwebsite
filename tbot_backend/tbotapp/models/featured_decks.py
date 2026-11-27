from django.db import models
from django.db.models.functions import Now

from .decklists import Decklist


class DeckOfWeekSelection(models.Model):
    id = models.BigAutoField(primary_key=True)

    week_start = models.DateField(unique=True)

    deck = models.ForeignKey(
        Decklist,
        on_delete=models.PROTECT,
        db_constraint=False,
        related_name="+",
        db_column="deck_id",
    )
    selected_at = models.DateTimeField(
        db_default=Now()
    )

    class Meta:
        db_table = "deck_of_week_selections"
        ordering = ("-week_start",)

    def __str__(self):
        return f"{self.week_start}: {self.deck.name}"