import { useCallback, useEffect, useMemo, useState } from "react";
import DeckCard from "../../components/modals/deckComponent.jsx";
import RandomDeckButton from "../../components/decks/randomDeckButton.jsx";
import DeckFilterControls from "../../components/decks/deckFilterControls.jsx";
import FilterDropdown from "../../components/filterDropdown.jsx";
import { calculateRemainingDeckCost } from "../../utils/deckCost.js";
import Navbar from "../../components/navbar.jsx";
import useDeckFilters from "../../hooks/useDeckFilters.js";
import Footer from "../../components/footer.jsx";
import Seo from "../../components/seo.jsx";
import useTemporaryMessage from "../../utils/useTemporaryMessage.js";

import {
  normalizeSide,
  buildCollectionMap,
  sortDecks,
  getDeckKey,
} from "../../utils/deckFilters.js";

import "../../css/decklists.css";
import "../../css/navbar.css";
import "../../css/loading.css";

import { API_BASE_URL } from "../../utils/api.js";

const STORAGE_KEYS = {
  decks: "tbot_all_decks",
  cards: "tbot_cards",
  deckCount: "tbot_all_deck_count",
};

function readSessionCache(key, fallback) {
  if (typeof window === "undefined") {
    return fallback;
  }

  try {
    const value = window.sessionStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.warn(`Unable to read session cache "${key}":`, error);
    return fallback;
  }
}

function writeSessionCache(key, value) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`Unable to write session cache "${key}":`, error);
  }
}

function getDeckResults(data) {
  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.decks)) {
    return data.decks;
  }

  if (Array.isArray(data?.results)) {
    return data.results;
  }

  return [];
}

function getCollectionCards(data) {
  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.cards)) {
    return data.cards;
  }

  if (Array.isArray(data?.results)) {
    return data.results;
  }

  return [];
}

async function fetchAllDecks(signal) {
  const response = await fetch(`${API_BASE_URL}/tbotapp/all-decks/`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    signal,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;

    try {
      const payload = await response.json();
      const detail = payload?.detail || payload?.error;

      if (detail) {
        message += `: ${detail}`;
      }
    } catch {}

    throw new Error(message);
  }

  const contentType = (
    response.headers.get("content-type") || ""
  ).toLowerCase();

  if (!contentType.includes("application/json")) {
    throw new Error("The unified decks endpoint did not return JSON.");
  }

  const data = await response.json();
  const results = getDeckResults(data);
  const responseTotal = Number(data?.total);

  return {
    results,
    count: Number.isFinite(responseTotal) ? responseTotal : results.length,
  };
}

async function fetchAllDeckCount(signal) {
  const response = await fetch(`${API_BASE_URL}/tbotapp/all-deck-count/`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Deck count request failed with status ${response.status}`);
  }

  const data = await response.json();
  const count = Number(data?.total ?? data?.count);

  if (!Number.isFinite(count)) {
    throw new TypeError("The deck count endpoint returned an invalid count.");
  }

  return count;
}

function useUserCollection(discordUser, authLoading) {
  const [userCollection, setUserCollection] = useState([]);
  const [collectionLoading, setCollectionLoading] = useState(false);
  const [collectionLoaded, setCollectionLoaded] = useState(false);

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!discordUser) {
      setUserCollection([]);
      setCollectionLoading(false);
      setCollectionLoaded(false);
      return undefined;
    }

    const controller = new AbortController();

    const fetchUserCollection = async () => {
      setCollectionLoading(true);
      setCollectionLoaded(false);

      try {
        const response = await fetch(`${API_BASE_URL}/tbotapp/collection/`, {
          method: "GET",
          credentials: "include",
          headers: {
            Accept: "application/json",
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `User collection request failed with status ${response.status}`,
          );
        }

        const data = await response.json();

        setUserCollection(getCollectionCards(data));
        setCollectionLoaded(true);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Unable to load user collection:", err);
          setUserCollection([]);
          setCollectionLoaded(false);
        }
      } finally {
        if (!controller.signal.aborted) {
          setCollectionLoading(false);
        }
      }
    };

    void fetchUserCollection();

    return () => {
      controller.abort();
    };
  }, [discordUser, authLoading]);

  return {
    userCollection,
    collectionLoading,
    collectionLoaded,
  };
}

function DeckResults({
  error,
  filteredDecks,
  randomSelection,
  decks,
  allCards,
  userCollection,
  collectionLoaded,
  discordUser,
  onRandomOpen,
}) {
  if (error) {
    return null;
  }

  if (filteredDecks.length === 0) {
    return <p className="no-results">No decks found.</p>;
  }

  return (
    <div className="deck-grid">
      {filteredDecks.map((deck) => {
        const sourceType = String(
          deck.source_type ?? deck.sourceType ?? "decklist",
        )
          .trim()
          .toLowerCase();

        const deckKey = `${sourceType}-${normalizeSide(deck.side)}-${getDeckKey(deck)}`;
        const isRandomSelection = randomSelection.deckKey === deckKey;
        const isDecklist = sourceType === "decklist" || sourceType === "deck";

        return (
          <DeckCard
            key={`${sourceType}-${deckKey}`}
            decklist={deck}
            deckbuilderName={deck.deckbuilder_name || ""}
            publishedDecks={decks}
            allCards={allCards}
            decklists={isDecklist}
            legacy={sourceType === "legacy"}
            isUserDeck={sourceType === "user_deck"}
            userCollection={userCollection}
            showSource={true}
            collectionLoaded={collectionLoaded}
            discordUser={discordUser}
            autoOpen={false}
            randomOpenKey={isRandomSelection ? randomSelection.version : 0}
            onRandomOpen={onRandomOpen}
          />
        );
      })}
    </div>
  );
}

function matchesDeckSource(deck, selectedSource) {
  if (selectedSource === "All") {
    return true;
  }

  const sourceType = String(deck.source_type ?? deck.sourceType ?? "decklist")
    .trim()
    .toLowerCase();

  const sourceTypes = {
    "Tbot Decks": ["decklist", "deck"],
    "Legacy Decks": ["legacy"],
    "Public Decks": ["user_deck"],
  };

  return sourceTypes[selectedSource]?.includes(sourceType) ?? true;
}

function calculateDeckCost({
  deck,
  discordUser,
  collectionLoaded,
  collectionLoading,
  userCollection,
  allCards,
}) {
  if (!discordUser) {
    return Number(deck.cost) || 0;
  }

  if (!collectionLoaded || collectionLoading) {
    return null;
  }

  return calculateRemainingDeckCost(deck.cards, userCollection, allCards);
}

function AllDecksPage() {
  const initialDecks = readSessionCache(STORAGE_KEYS.decks, []);
  const initialCards = readSessionCache(STORAGE_KEYS.cards, []);
  const initialDeckCount = readSessionCache(STORAGE_KEYS.deckCount, null);

  const hasCachedDecks = Array.isArray(initialDecks) && initialDecks.length > 0;

  const [decks, setDecks] = useState(
    Array.isArray(initialDecks) ? initialDecks : [],
  );

  const [allCards, setAllCards] = useState(
    Array.isArray(initialCards) ? initialCards : [],
  );

  const {
    visible: collectionLoginMessage,
    show: showCollectionLoginMessage,
    hide: hideCollectionLoginMessage,
  } = useTemporaryMessage(4000);

  const [totalDecks, setTotalDecks] = useState(() => {
    const count = Number(initialDeckCount);

    return initialDeckCount !== null &&
      initialDeckCount !== undefined &&
      Number.isFinite(count)
      ? count
      : null;
  });

  const [countPending, setCountPending] = useState(
    initialDeckCount === null || initialDeckCount === undefined,
  );

  const [loading, setLoading] = useState(!hasCachedDecks);
  const [error, setError] = useState("");

  const [randomSelection, setRandomSelection] = useState({
    deckKey: null,
    version: 0,
  });

  const [deckPage, setDeckPage] = useState("All");
  const [discordUser, setDiscordUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const { userCollection, collectionLoading, collectionLoaded } =
    useUserCollection(discordUser, authLoading);

  useEffect(() => {
    const controller = new AbortController();

    const loadDecks = async () => {
      try {
        const { results, count } = await fetchAllDecks(controller.signal);

        setDecks(results);
        writeSessionCache(STORAGE_KEYS.decks, results);

        setTotalDecks(count);
        writeSessionCache(STORAGE_KEYS.deckCount, count);

        setError("");
      } catch (err) {
        if (err.name === "AbortError") {
          return;
        }

        console.error("Unable to load all decks:", err);

        if (!hasCachedDecks) {
          setError(
            `Unable to load decks right now. ${err.message || ""}`.trim(),
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void loadDecks();

    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const loadDeckCount = async () => {
      try {
        const count = await fetchAllDeckCount(controller.signal);

        setTotalDecks(count);
        writeSessionCache(STORAGE_KEYS.deckCount, count);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Unable to load unique deck count:", err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setCountPending(false);
        }
      }
    };

    void loadDeckCount();

    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const fetchDiscordUser = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/tbotapp/auth/discord/me/`,
          {
            method: "GET",
            credentials: "include",
            headers: {
              Accept: "application/json",
            },
            signal: controller.signal,
          },
        );

        if (!response.ok) {
          throw new Error(
            `Discord authentication request failed with status ${response.status}`,
          );
        }

        const data = await response.json();

        setDiscordUser(data?.authenticated && data?.user ? data.user : null);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Unable to check Discord authentication:", err);
          setDiscordUser(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setAuthLoading(false);
        }
      }
    };

    void fetchDiscordUser();

    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const fetchCards = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/tbotapp/cards/`, {
          method: "GET",
          headers: {
            Accept: "application/json",
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `Card information request failed with status ${response.status}`,
          );
        }

        const data = await response.json();
        const cards = Array.isArray(data) ? data : [];

        setAllCards(cards);
        writeSessionCache(STORAGE_KEYS.cards, cards);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Unable to refresh card information:", err);
        }
      }
    };

    void fetchCards();

    return () => {
      controller.abort();
    };
  }, []);

  const sortedDecks = useMemo(() => sortDecks(decks), [decks]);

  const collectionMap = useMemo(() => {
    if (!collectionLoaded || collectionLoading || !discordUser) {
      return new Map();
    }

    return buildCollectionMap(userCollection);
  }, [userCollection, collectionLoaded, collectionLoading, discordUser]);

  const getDeckCost = useCallback(
    (deck) =>
      calculateDeckCost({
        deck,
        discordUser,
        collectionLoaded,
        collectionLoading,
        userCollection,
        allCards,
      }),
    [
      discordUser,
      collectionLoaded,
      collectionLoading,
      userCollection,
      allCards,
    ],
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
    collectionLoading,
    collectionLoaded,
    discordUser,
    authLoading,
    getDeckCost,
  });

  const handleClearFilters = () => {
    clearFilters();
    setDeckPage("All");
  };

  const pageFilteredDecks = useMemo(
    () => filteredDecks.filter((deck) => matchesDeckSource(deck, deckPage)),
    [filteredDecks, deckPage],
  );

  const handleRandomDeck = (deck) => {
    const sourceType = String(deck.source_type ?? deck.sourceType ?? "decklist")
      .trim()
      .toLowerCase();

    setRandomSelection((current) => ({
      deckKey: `${sourceType}-${normalizeSide(deck.side)}-${getDeckKey(deck)}`,
      version: current.version + 1,
    }));
  };

  const handleRandomDeckOpened = () => {
    setRandomSelection((current) => ({
      ...current,
      deckKey: null,
    }));
  };

  if (loading || (countPending && !hasCachedDecks)) {
    return (
      <div className="loading-page">
        <div className="loading-card">
          <div className="loading-spinner" />
          <h2>Loading all decks</h2>
          <p>Preparing the unified deck browser and loading available decks.</p>

          <div className="loading-status">
            <span>Unique decks available</span>
            <strong>
              {totalDecks !== null
                ? `${totalDecks.toLocaleString()} decks`
                : "Calculating..."}
            </strong>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="deck-page">
      <Seo
        title="All PVZ Heroes Decks | Tbot"
        description="Browse official, legacy, and community Plants vs. Zombies Heroes decks in one place on Tbot."
        canonical="/decks"
      />

      <Navbar />

      <main className="deck-content">
        <h1>All PVZ Heroes Decks</h1>

        <div className="deck-browser">
          <img
            className="deck-banner"
            src="https://cdn.pvzhtbot.com/art/airheadz/all_deck_banner.webp"
            alt="Deck Banner"
          />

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
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="random-deck-toolbar">
            <RandomDeckButton
              decks={pageFilteredDecks}
              selectedDeckKey={randomSelection.deckKey}
              onSelectDeck={handleRandomDeck}
            />
          </div>

          <DeckFilterControls
            className="deck-page-filters"
            extraFilters={
              <div className="select-wrapper">
                <FilterDropdown
                  label="Source"
                  options={[
                    { value: "Tbot Decks", label: "Tbot Decks" },
                    { value: "Legacy Decks", label: "Legacy Decks" },
                    { value: "Public Decks", label: "Public Decks" },
                  ]}
                  value={
                    deckPage === "All"
                      ? null
                      : {
                          value: deckPage,
                          label: deckPage,
                        }
                  }
                  onChange={(selected) => {
                    setDeckPage(selected?.value || "All");
                  }}
                  multi={false}
                />
              </div>
            }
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
            onCollectionChange={(value) => {
              setCollection(value);
              hideCollectionLoginMessage();
            }}
            isAuthenticated={!authLoading && Boolean(discordUser)}
            onAuthRequired={showCollectionLoginMessage}
            minOptions={minOptions}
            maxOptions={maxOptions}
            selectedCostMin={selectedCostMin}
            selectedCostMax={selectedCostMax}
            setCostMin={setCostMin}
            setCostMax={setCostMax}
            clearFilters={handleClearFilters}
          />

          {collectionLoginMessage && (
            <div className="collection-login-message">
              <strong>Discord login required</strong>
              <span>Log in with Discord to use the Collection filter.</span>
            </div>
          )}
        </div>

        {error ? (
          <p className="error-message">{error}</p>
        ) : (
          <p className="deck-note">
            All decks on the Tbot website are exclusive to Tbot and have
            permission to be used and added from the deck creator. Permission
            from Tbone and the original creators is required before reposting or
            adding the deck to another database. <br />
            Showing {pageFilteredDecks.length} of{" "}
            {totalDecks !== null ? totalDecks : decks.length} decks
          </p>
        )}

        {!authLoading && discordUser && collectionLoading && (
          <p className="results-count">Loading your collection...</p>
        )}

        {!authLoading &&
          discordUser &&
          !collectionLoading &&
          !collectionLoaded && (
            <p className="results-count">
              Unable to load your collection. Collection filters are temporarily
              unavailable.
            </p>
          )}

        <DeckResults
          error={error}
          filteredDecks={pageFilteredDecks}
          randomSelection={randomSelection}
          decks={decks}
          allCards={allCards}
          userCollection={userCollection}
          collectionLoaded={collectionLoaded}
          discordUser={discordUser}
          onRandomOpen={handleRandomDeckOpened}
        />
      </main>

      <Footer credits="Special thanks to everyone in the PVZH community who continues to contribute great decks and help grow the Tbot website and Discord bot." />
    </div>
  );
}

export default AllDecksPage;
