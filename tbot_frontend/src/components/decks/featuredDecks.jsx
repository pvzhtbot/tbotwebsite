import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE_URL } from "../../utils/api";
import DeckCard from "../modals/deckComponent.jsx";
import CardModal from "../modals/cardModal.jsx";
import GridItem from "../cardInfo/gridItem.jsx";

import "../../css/featuredDecks.css";

function normalizeCardSlug(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function findCardBySlug(cards, slug) {
  const normalizedSlug = normalizeCardSlug(slug);

  if (!normalizedSlug) return null;

  return cards.find((card) => {
    const names = [
      card.card_name,
      card.title,
      ...(Array.isArray(card.aliases)
        ? card.aliases
        : String(card.aliases || "").split(/[,;\n|]/)),
    ];

    return names.some((name) => normalizeCardSlug(name) === normalizedSlug);
  });
}

function FeaturedDecks() {
  const [decks, setDecks] = useState({
    deck_of_week: null,
    featured_public_deck: null,
    event_card: null,
  });

  const [cards, setCards] = useState([]);
  const [selectedEventCard, setSelectedEventCard] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadFeaturedDecks = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/tbotapp/homepage-featured-decks/`,
        );

        if (!response.ok) {
          throw new Error("Unable to load featured decks.");
        }

        const data = await response.json();

        if (!cancelled && data.success) {
          setDecks({
            deck_of_week: data.deck_of_week,
            featured_public_deck: data.featured_public_deck,
            event_card: data.event_card,
          });
        }
      } catch (error) {
        console.error("Featured decks loading failed:", error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    const loadCards = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/tbotapp/cards/`);

        if (!response.ok) {
          throw new Error("Unable to load cards.");
        }

        const data = await response.json();

        if (!cancelled) {
          let cards = [];

          if (Array.isArray(data)) {
            cards = data;
          } else if (Array.isArray(data.results)) {
            cards = data.results;
          }

          setCards(cards);
        }
      } catch (error) {
        console.error("Card loading failed:", error);
      }
    };

    void loadFeaturedDecks();
    void loadCards();

    return () => {
      cancelled = true;
    };
  }, []);

  const openEventCard = (card) => {
    if (!card) return;

    setSelectedEventCard(card);

    const url = new URL(window.location.href);
    const cardName = normalizeCardSlug(card.card_name);

    url.searchParams.set("card", cardName);

    window.history.pushState(
      {
        ...window.history.state,
        card: cardName,
      },
      "",
      url,
    );
  };

  const closeEventCard = () => {
    const url = new URL(window.location.href);

    url.searchParams.delete("card");

    window.history.replaceState(
      {
        ...window.history.state,
        card: null,
      },
      "",
      url,
    );

    setSelectedEventCard(null);
  };

  useEffect(() => {
    const syncCardFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const cardSlug = params.get("card");

      if (!cardSlug) {
        setSelectedEventCard(null);
        return;
      }

      const matchedCard =
        findCardBySlug(cards, cardSlug) ||
        (normalizeCardSlug(decks.event_card?.card_name) ===
        normalizeCardSlug(cardSlug)
          ? decks.event_card
          : null);

      if (matchedCard) {
        setSelectedEventCard(matchedCard);
      }
    };

    syncCardFromUrl();

    window.addEventListener("popstate", syncCardFromUrl);

    return () => {
      window.removeEventListener("popstate", syncCardFromUrl);
    };
  }, [cards, decks.event_card]);

  if (loading) return null;

  const { deck_of_week, featured_public_deck, event_card } = decks;

  const eventCardDetails = event_card
    ? cards.find((card) => String(card.cardid) === String(event_card.cardid)) ||
      event_card
    : null;

  if (!deck_of_week && !featured_public_deck && !event_card) {
    return null;
  }

  return (
    <section className="featured-decks">
      {deck_of_week && (
        <div className="featured-deck-section">
          <h2>Deck of the Week</h2>

          <DeckCard
            decklist={deck_of_week}
            decklists
            autoOpen={false}
            featuredLink={{
              label: "View More Decks",
              href: "/decklists",
            }}
          />
        </div>
      )}
      {featured_public_deck && (
        <div className="featured-deck-section">
          <h2>Tbot Deck Classic Winner</h2>

          <div className="quick-answer-card">
            <div className="grave-content">
              <h3>Tbot Deck Classic</h3>

              <p>
                The Tbot Deck Classic winner will be determined/announced on
                December 14th. You can read more about this event and how to
                enter below.
              </p>

              <div className="grave-links">
                <Link to="/deckclassic">Learn About the Tbot Deck Classic</Link>
              </div>
            </div>
          </div>
        </div>
      )}
      {eventCardDetails && (
        <div className="featured-deck-section">
          <h2>Event Card of the Week</h2>

          <div className="event-card-feature">
            <div className="event-card-feature-grid">
              <GridItem
                card={eventCardDetails}
                userCollection={false}
                onOpen={openEventCard}
              />
            </div>
          </div>
        </div>
      )}
      {selectedEventCard && (
        <CardModal
          card={selectedEventCard}
          allCards={cards}
          onOpenCard={openEventCard}
          showShareCard
          featuredLink={{
            label: "Read More Cards",
            href: `/cardinfo`,
          }}
          close={closeEventCard}
        />
      )}
    </section>
  );
}

export default FeaturedDecks;
