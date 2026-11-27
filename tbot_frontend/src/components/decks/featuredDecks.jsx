import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE_URL } from "../../utils/api";
import DeckCard from "../modals/deckComponent.jsx";

import "../../css/featuredDecks.css";

function FeaturedDecks() {
  const [decks, setDecks] = useState({
    deck_of_week: null,
    featured_public_deck: null,
  });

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

    void loadFeaturedDecks();

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return null;

  const { deck_of_week, featured_public_deck } = decks;

  if (!deck_of_week && !featured_public_deck) return null;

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
                The Tbot Deck classic winner will be determined/announced on December 14th, You can read more about this event and how to enter below
              </p>
              <div className="grave-links">
                <Link to="/deckclassic">Learn About the Tbot Deck Classic</Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default FeaturedDecks;
