import logging
import random

from django.db import connection
from rest_framework.decorators import api_view
from rest_framework.response import Response

from ..models import CustomStatus

logger = logging.getLogger(__name__)


@api_view(["GET"])
def random_custom_status(request):
    try:
        custom_statuses = list(
            CustomStatus.objects.values("status", "creator")
        )

        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT name
                FROM web_decks
                ORDER BY LOWER(name) ASC
            """)
            decks = [row[0] for row in cursor.fetchall()]

            cursor.execute("""
                SELECT id, name
                FROM discord_servers
                WHERE name IS NOT NULL
                  AND TRIM(name) <> ''
                ORDER BY id ASC
            """)
            tourneys = [row[1] for row in cursor.fetchall()]

        youtubers = [
            "FryEmUp",
            "PvzTryHard",
            "PVZHTbot",
            "AirheadZ",
            "SurferZombieFan",
            "Mr. AP",
            "Outcastsage",
            "zagzig",
            "Xenoblast",
            "Sustained_x",
            "TinyGargantuar",
            "SybertoxGaming",
            "Something_From_Space",
            "stormallan",
            "creeperblade711",
            "Highlight Em Up",
        ]

        streamers = [
            "FryEmUp",
            "first hero",
            "Sustained_x",
            "SurferZombieFan",
        ]

        random_youtuber = random.choice(youtubers)  # NOSONAR
        random_streamer = random.choice(streamers)  # NOSONAR
        random_deck = random.choice(decks) if decks else "PvZ Heroes"  # NOSONAR
        random_tourney = random.choice(tourneys) if tourneys else "a tournament"  # NOSONAR

        dynamic_statuses = [
            f"Watching every {random_youtuber} video",
            f"Waiting for {random_youtuber} next post",
            f"Playing {random_deck}",
            f"Throwing in {random_tourney}",
            f"Watching {random_youtuber}'s Latest Video",
            f"Watching {random_streamer}'s Latest Stream",
            f"Waiting for {random_streamer}'s next Stream",
            f"{len(decks)} decks are in the tbot system",
            f"Craft {random_deck} today!",
            f"Stream Sniping {random_streamer}",
        ]

        all_statuses = custom_statuses + [
            {
                "status": status,
                "creator": "Tbone",
            }
            for status in dynamic_statuses
        ]

        if not all_statuses:
            return Response({
                "status": None,
                "creator": None,
            })

        return Response(random.choice(all_statuses))  # NOSONAR

    except Exception:
        logger.exception("Failed to generate random footer status.")
        return Response(
            {"error": "Unable to load a random custom status."},
            status=500,
        )
