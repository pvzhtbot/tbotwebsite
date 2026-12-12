import { useEffect, useState } from "react";

import { API_BASE_URL } from "../../utils/api";
import { filterDecks } from "../../utils/deckFilters";

function CardModalActions({
  card,
  showShareCard = true,
  showShareHero = false,
  featuredLink = null,
}) {
  const [copied, setCopied] = useState(false);
  const [hasMatchingDecks, setHasMatchingDecks] = useState(false);

  const cardName = String(card?.card_name || "").trim();

  useEffect(() => {
    if (!cardName || showShareHero) {
      setHasMatchingDecks(false);
      return;
    }

    const controller = new AbortController();

    const findMatchingDecks = async () => {
      setHasMatchingDecks(false);

      try {
        const response = await fetch(`${API_BASE_URL}/tbotapp/all-decks/`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          return;
        }

        const data = await response.json();

        let decks = [];

        if (Array.isArray(data)) {
          decks = data;
        } else if (Array.isArray(data?.decks)) {
          decks = data.decks;
        } else if (Array.isArray(data?.results)) {
          decks = data.results;
        }

        setHasMatchingDecks(
          filterDecks({
            decks,
            search: cardName,
          }).length > 0,
        );
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Failed to check decks", err);
        }
      }
    };

    void findMatchingDecks();

    return () => controller.abort();
  }, [cardName, showShareHero]);

  const handleShare = async () => {
    const url = new URL(window.location.href);

    if (cardName) {
      url.searchParams.set("card", cardName.toLowerCase().replace(/\s+/g, "-"));
    }

    try {
      await navigator.clipboard.writeText(url.toString());

      setCopied(true);

      window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy card link", err);
    }
  };

  const findDecks = () => {
    if (!cardName || !hasMatchingDecks) {
      return;
    }

    const search = new URLSearchParams({ search: cardName });

    window.location.assign(`/decks?${search.toString()}`);
  };

  const downloadCard = () => {
    if (!card?.thumbnail) {
      return;
    }

    const params = new URLSearchParams({
      image: card.thumbnail,
      name: cardName || "card",
    });

    window.location.assign(
      `${API_BASE_URL}/tbotapp/cards/download/?${params.toString()}`,
    );
  };

  return (
    <div className="card-modal-actions">
      {showShareCard && (
        <button type="button" className="share-card-btn" onClick={handleShare}>
          {copied ? "Link Copied!" : "Share Card"}
        </button>
      )}

      {showShareHero && (
        <button type="button" className="share-card-btn" onClick={handleShare}>
          {copied ? "Link Copied!" : "Share Hero"}
        </button>
      )}

      {card?.thumbnail && (
        <button
          type="button"
          className="share-card-btn download-card-btn"
          onClick={downloadCard}
        >
          Download Card
        </button>
      )}

      {!showShareHero && hasMatchingDecks && (
        <button
          type="button"
          className="share-card-btn find-decks-btn"
          onClick={findDecks}
        >
          Find {cardName} Decks
        </button>
      )}

      {featuredLink?.href && (
        <button
          type="button"
          className="featured-deck-link-btn"
          onClick={() => window.location.assign(featuredLink.href)}
        >
          {featuredLink.label || "View Card Info"}
        </button>
      )}
    </div>
  );
}

export default CardModalActions;
