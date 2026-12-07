import { useCallback, useEffect, useMemo, useState } from "react";

import DeckCard from "../modals/deckComponent.jsx";
import RandomDeckButton from "../decks/randomDeckButton.jsx";
import DeckFilterControls from "../decks/deckFilterControls.jsx";
import useDeckFilters from "../../hooks/useDeckFilters.js";
import useTemporaryMessage from "../../utils/useTemporaryMessage";
import { calculateRemainingDeckCost } from "../../utils/deckCost.js";

import {
  normalizeSide,
  normalizeKey,
  buildCollectionMap,
  sortDecks,
} from "../../utils/deckFilters";

import "../../css/userDecklists.css";

function ProfileDeckBrowser({
  decks = [],
  allCards = [],
  viewerCards = [],
  profileSlug,
  profileName,
  profileIsPublic,
  sharedDeckKey = "",
  isAuthenticated = false,
  hidePublicProfile,
}) {
  const [sharedDeckAutoOpen, setSharedDeckAutoOpen] = useState(
    Boolean(sharedDeckKey),
  );
  const [randomSelection, setRandomSelection] = useState({
    deckKey: null,
    version: 0,
  });

  const { visible: collectionLoginMessage, show: showCollectionLoginMessage } =
    useTemporaryMessage(4000);

  const collectionMap = useMemo(() => {
    if (!isAuthenticated) {
      return new Map();
    }

    return buildCollectionMap(viewerCards);
  }, [viewerCards, isAuthenticated]);

  const sortedDecks = useMemo(() => sortDecks(decks), [decks]);

  const getDeckCost = useCallback(
    (deck) => {
      if (isAuthenticated) {
        return calculateRemainingDeckCost(deck.cards, viewerCards, allCards);
      }

      return Number(deck.cost) || 0;
    },
    [isAuthenticated, viewerCards, allCards],
  );

  const {
    search,
    side,
    hero,
    category,
    archetype,
    collection,
    heroOptions,
    categoryOptions,
    archetypeOptions,
    collectionOptions,
    filteredDecks,
    minOptions,
    maxOptions,
    selectedCostMin,
    selectedCostMax,
    setSearch,
    setHero,
    setCategory,
    setArchetype,
    setCollection,
    setCostMin,
    setCostMax,
    clearFilters,
    handleSideChange,
  } = useDeckFilters({
    decks: sortedDecks,
    allCards,
    collectionMap,
    collectionLoading: false,
    collectionLoaded: isAuthenticated,
    discordUser: isAuthenticated ? {} : null,
    authLoading: false,
    getDeckCost,
  });
  useEffect(() => {
    if (!sharedDeckAutoOpen || !sharedDeckKey) return;

    const matchingDeckExists = filteredDecks.some((deck) => {
      const deckId = deck.deckid ?? deck.deckID ?? deck.deckId ?? deck.id ?? "";

      const deckName = String(deck.name || "deck")
        .trim()
        .toLowerCase()
        .split("")
        .map((char) => (/[a-z0-9]/.test(char) ? char : "-"))
        .join("")
        .replace(/-+/, "-")
        .replace(/^-|-$/g, "");

      const shareDeckKey = deckName ? `${deckName}-${deckId}` : String(deckId);

      return (
        String(sharedDeckKey) === String(deckId) ||
        String(sharedDeckKey) === shareDeckKey
      );
    });

    if (matchingDeckExists) {
      setSharedDeckAutoOpen(false);
    }
  }, [filteredDecks, sharedDeckKey, sharedDeckAutoOpen]);
  const handleRandomDeck = (deck) => {
    const deckId = deck.deckid ?? deck.deckID ?? deck.deckId ?? deck.id ?? "";

    const deckKey = `user-deck-${
      deckId || `${normalizeSide(deck.side)}-${normalizeKey(deck.name)}`
    }`;

    setRandomSelection((current) => ({
      deckKey,
      version: current.version + 1,
    }));
  };

  const handleRandomDeckOpened = () => {
    setRandomSelection((current) => ({
      ...current,
      deckKey: null,
    }));
  };

  const handleCollectionChange = (value) => {
    if (!isAuthenticated) {
      showCollectionLoginMessage();
      return;
    }

    setCollection(value);
  };

  let deckLabel = "decklists";

  if (decks.length === 1) {
    deckLabel = "decklist";
  }

  let deckCountLabel = "0 decklists";

  if (decks.length > 0) {
    deckCountLabel = `${decks.length} ${deckLabel}`;
  }

  return (
    <section className="profile-decks">
      <div className="profile-decks-header">
        <div>
          <h2>{profileName}'s Personal Decks</h2>
          <p>{deckCountLabel}</p>
        </div>
      </div>

      <div className="deck-browser">
        <div className="tabs">
          <button
            type="button"
            className={side === "All" ? "active" : ""}
            onClick={() => handleSideChange("All")}
          >
            All
          </button>

          <button
            type="button"
            className={side === "Plants" ? "active" : ""}
            onClick={() => handleSideChange("Plants")}
          >
            <img
              src="https://cdn.pvzhtbot.com/icons/plants.png"
              alt="Plants"
              className="tab-icon"
            />
            <span>Plants</span>
          </button>

          <button
            type="button"
            className={side === "Zombies" ? "active" : ""}
            onClick={() => handleSideChange("Zombies")}
          >
            <img
              src="https://cdn.pvzhtbot.com/icons/zombies.png"
              alt="Zombies"
              className="tab-icon"
            />
            <span>Zombies</span>
          </button>
        </div>

        <div className="search-container">
          <input
            className="search"
            placeholder="Search decks, creators, heroes, cards..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="random-deck-toolbar">
          <RandomDeckButton
            decks={filteredDecks}
            selectedDeckKey={randomSelection.deckKey}
            onSelectDeck={handleRandomDeck}
          />
        </div>

        <DeckFilterControls
          heroOptions={heroOptions}
          hero={hero}
          setHero={setHero}
          categoryOptions={categoryOptions}
          category={category}
          setCategory={setCategory}
          archetypeOptions={archetypeOptions}
          archetype={archetype}
          setArchetype={setArchetype}
          collectionOptions={collectionOptions}
          collection={collection}
          onCollectionChange={handleCollectionChange}
          isAuthenticated={isAuthenticated}
          onAuthRequired={showCollectionLoginMessage}
          minOptions={minOptions}
          maxOptions={maxOptions}
          selectedCostMin={selectedCostMin}
          selectedCostMax={selectedCostMax}
          setCostMin={setCostMin}
          setCostMax={setCostMax}
          clearFilters={clearFilters}
        />

        {collectionLoginMessage && (
          <div className="collection-login-message">
            <strong>Discord login required</strong>
            <span>Log in with Discord to use the Collection filter.</span>
          </div>
        )}
      </div>

      <div className="user-decklists-results-bar">
        <p className="results-count">
          Showing {filteredDecks.length} of {decks.length} decks
        </p>
      </div>

      {filteredDecks.length === 0 ? (
        <div className="user-decklists-empty">
          <h2>No decks found</h2>
          <p>This user hasn't added any decks matching these filters.</p>
        </div>
      ) : (
        <div className="deck-grid">
          {filteredDecks.map((deck) => {
            const deckId =
              deck.deckid ?? deck.deckID ?? deck.deckId ?? deck.id ?? "";

            const deckKey = `user-deck-${
              deckId || `${normalizeSide(deck.side)}-${normalizeKey(deck.name)}`
            }`;

            const deckName = String(deck.name || "deck")
              .trim()
              .toLowerCase()
              .split("")
              .map((char) => (/[a-z0-9]/.test(char) ? char : "-"))
              .join("")
              .replace(/-+/, "-")
              .replace(/^-|-$/g, "");

            const shareDeckKey = deckName
              ? `${deckName}-${deckId}`
              : String(deckId);

            const isSharedDeck =
              Boolean(sharedDeckKey) &&
              (String(sharedDeckKey) === String(deckId) ||
                String(sharedDeckKey) === shareDeckKey);

            const isRandomSelection = randomSelection.deckKey === deckKey;

            return (
              <DeckCard
                key={deckKey}
                decklist={deck}
                allCards={allCards}
                profileSlug={profileSlug}
                profileIsPublic={profileIsPublic}
                showSuggestDeck={true}
                hidePublicProfile
                autoOpen={sharedDeckAutoOpen && isSharedDeck}
                randomOpenKey={isRandomSelection ? randomSelection.version : 0}
                onRandomOpen={handleRandomDeckOpened}
                isUserDeck={true}
                userCollection={viewerCards}
                collectionLoaded={isAuthenticated}
                discordUser={isAuthenticated ? {} : null}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

export default ProfileDeckBrowser;
