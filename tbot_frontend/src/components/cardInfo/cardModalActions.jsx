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
  const [deckDestination, setDeckDestination] = useState(null);

  const cardName = String(card?.card_name || "").trim();

  useEffect(() => {
    if (!cardName || showShareHero) {
      setDeckDestination(null);
      return;
    }

    const controller = new AbortController();

    function getDecks(data, keys = []) {
      if (Array.isArray(data)) return data;

      for (const key of keys) {
        if (Array.isArray(data?.[key])) {
          return data[key];
        }
      }

      return [];
    }

    function hasMatchingDecks(data, name, keys = []) {
      return (
        filterDecks({
          decks: getDecks(data, keys),
          search: name,
        }).length > 0
      );
    }

    const findMatchingDecks = async () => {
      setDeckDestination(null);

      try {
        const mainResponse = await fetch(`${API_BASE_URL}/tbotapp/decks/`, {
          signal: controller.signal,
        });

        if (mainResponse.ok) {
          const mainData = await mainResponse.json();

          if (hasMatchingDecks(mainData, cardName, ["results"])) {
            setDeckDestination("decklists");
            return;
          }
        }
      } catch (err) {
        if (err.name === "AbortError") return;
      }

      try {
        const publicResponse = await fetch(
          `${API_BASE_URL}/tbotapp/community-decks/`,
          { signal: controller.signal },
        );

        if (!publicResponse.ok) return;

        const publicData = await publicResponse.json();

        if (hasMatchingDecks(publicData, cardName, ["decks", "results"])) {
          setDeckDestination("publicdecks");
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Failed to check public decks", err);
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
    if (!cardName || !deckDestination) return;

    const search = new URLSearchParams({ search: cardName });

    window.location.assign(`/${deckDestination}?${search.toString()}`);
  };

  const downloadCard = () => {
    if (!card?.thumbnail) return;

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

      {featuredLink?.href && (
        <button
          type="button"
          className="share-card-btn featured-card-link-btn"
          onClick={() => window.location.assign(featuredLink.href)}
        >
          {featuredLink.label || "View Card Info"}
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

      {!showShareHero && deckDestination && (
        <button
          type="button"
          className="share-card-btn find-decks-btn"
          onClick={findDecks}
        >
          Find {cardName} Decks
        </button>
      )}
    </div>
  );
}

export default CardModalActions;