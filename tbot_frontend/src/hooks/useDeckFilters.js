import { useCallback, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import {
  normalizeKey,
  normalizeCardName,
  getHeroOptions,
  getCategoryOptions,
  getArchetypeOptions,
  COLLECTION_OPTIONS,
  getFilterOptions,
  filterDecks,
  getCostFilterOptions,
  getSelectedCostOption,
} from "../utils/deckFilters.js";

import { calculateRemainingDeckCost } from "../utils/deckCost.js";

function resolveSelectedOptions(values = [], options = []) {
  const optionsByValue = new Map(
    options.map((option) => [normalizeKey(option.value), option]),
  );

  return values
    .map((value) => {
      const selectedValue =
        value && typeof value === "object" ? value.value : value;

      return optionsByValue.get(normalizeKey(selectedValue));
    })
    .filter(Boolean);
}

function getInitialFilters(params) {
  return {
    search: params.get("search") || "",
    side: params.get("side") || "All",
    cost_min: params.get("cost_min") || "",
    cost_max: params.get("cost_max") || "",
    hero: params.getAll("hero"),
    category: params.getAll("category"),
    archetype: params.getAll("archetype"),
    collection: params.getAll("collection"),
  };
}

function hasFullCollection(catalog, collectionMap) {
  if (!Array.isArray(catalog) || catalog.length === 0) {
    return false;
  }

  return catalog.every((card) => {
    const key = normalizeCardName(card?.card_name ?? card?.name ?? card?.title);
    return key && (Number(collectionMap.get(key)) || 0) >= 4;
  });
}

export default function useDeckFilters({
  decks = [],
  allCards = [],
  catalog = [],
  userCollection = [],
  collectionMap = new Map(),
  collectionLoading = false,
  collectionLoaded = false,
  discordUser = null,
  authLoading = false,
} = {}) {
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState(() => getInitialFilters(searchParams));
  const filtersRef = useRef(filters);
  const { search, side, cost_min: costMin, cost_max: costMax } = filters;

  const selectedHeroValues = filters.hero;
  const selectedCategoryValues = filters.category;
  const selectedArchetypeValues = filters.archetype;
  const selectedCollectionValues = filters.collection;

  const updateFilters = useCallback(
    (updates) => {
      const replace = Object.keys(updates).length === 1 && "search" in updates;

      const nextFilters = {
        ...filtersRef.current,
        ...updates,
      };

      filtersRef.current = nextFilters;
      setFilters(nextFilters);

      setSearchParams(
        (currentParams) => {
          const params = new URLSearchParams(currentParams);

          const filterKeys = [
            "search",
            "side",
            "cost_min",
            "cost_max",
            "hero",
            "category",
            "archetype",
            "collection",
          ];

          filterKeys.forEach((key) => {
            params.delete(key);

            const value = nextFilters[key];
            const values = Array.isArray(value) ? value : [value];

            values.forEach((item) => {
              const paramValue =
                item && typeof item === "object" ? item.value : item;

              if (
                paramValue === null ||
                paramValue === undefined ||
                paramValue === "" ||
                (key === "side" && paramValue === "All")
              ) {
                return;
              }

              params.append(key, String(paramValue));
            });
          });

          return params;
        },
        { replace },
      );
    },
    [setSearchParams],
  );

  const setSearch = useCallback(
    (value) => updateFilters({ search: value }),
    [updateFilters],
  );

  const setHero = useCallback(
    (value) => updateFilters({ hero: value }),
    [updateFilters],
  );

  const setCategory = useCallback(
    (value) => updateFilters({ category: value }),
    [updateFilters],
  );

  const setArchetype = useCallback(
    (value) => updateFilters({ archetype: value }),
    [updateFilters],
  );

  const setCollection = useCallback(
    (value) => updateFilters({ collection: value }),
    [updateFilters],
  );

  const setCostMin = useCallback(
    (option) => updateFilters({ cost_min: option?.value ?? "" }),
    [updateFilters],
  );

  const setCostMax = useCallback(
    (option) => updateFilters({ cost_max: option?.value ?? "" }),
    [updateFilters],
  );

  const baseHeroOptions = useMemo(
    () => getHeroOptions(decks, allCards),
    [decks, allCards],
  );

  const baseCategoryOptions = useMemo(() => getCategoryOptions(decks), [decks]);

  const baseArchetypeOptions = useMemo(
    () => getArchetypeOptions(decks),
    [decks],
  );

  const hero = useMemo(
    () => resolveSelectedOptions(selectedHeroValues, baseHeroOptions),
    [selectedHeroValues, baseHeroOptions],
  );

  const category = useMemo(
    () => resolveSelectedOptions(selectedCategoryValues, baseCategoryOptions),
    [selectedCategoryValues, baseCategoryOptions],
  );

  const archetype = useMemo(
    () => resolveSelectedOptions(selectedArchetypeValues, baseArchetypeOptions),
    [selectedArchetypeValues, baseArchetypeOptions],
  );

  const collection = useMemo(
    () => resolveSelectedOptions(selectedCollectionValues, COLLECTION_OPTIONS),
    [selectedCollectionValues],
  );

  const { heroOptions, categoryOptions, archetypeOptions, collectionOptions } =
    useMemo(
      () =>
        getFilterOptions({
          decks,
          allCards,
          search,
          side,
          hero,
          category,
          archetype,
          collection,
          collectionMap,
          collectionLoading,
          collectionLoaded,
          discordUser,
          authLoading,
        }),
      [
        decks,
        allCards,
        search,
        side,
        hero,
        category,
        archetype,
        collection,
        collectionMap,
        collectionLoading,
        collectionLoaded,
        discordUser,
        authLoading,
      ],
    );

  const collectionDebug = useMemo(() => {
    const cards = Array.isArray(catalog) ? catalog : [];

    const missing = cards
      .map((card) => {
        const key = normalizeCardName(
          card?.card_name ?? card?.name ?? card?.title,
        );

        const owned = Number(collectionMap.get(key)) || 0;

        return {
          name: card?.card_name ?? card?.name ?? card?.title,
          key,
          owned,
        };
      })
      .filter((card) => !card.key || card.owned < 4);

    return {
      catalogLength: cards.length,
      collectionMapSize: collectionMap.size,
      fullCollection: cards.length > 0 && missing.length === 0,
      missingCount: missing.length,
      firstMissing: missing.slice(0, 10),
    };
  }, [catalog, collectionMap]);

  console.log("COLLECTION DEBUG", collectionDebug);

  const fullCollection =
    Boolean(discordUser) &&
    collectionLoaded &&
    !collectionLoading &&
    collectionDebug.fullCollection;

  const getDeckCost = useCallback(
    (deck) => {
      if (!discordUser) {
        return Number(deck?.cost) || 0;
      }

      if (!collectionLoaded || collectionLoading) {
        return null;
      }

      if (fullCollection) {
        return Number(deck?.cost) || 0;
      }

      return calculateRemainingDeckCost(deck?.cards, userCollection, allCards);
    },
    [
      discordUser,
      collectionLoaded,
      collectionLoading,
      fullCollection,
      userCollection,
      allCards,
    ],
  );

  const filteredDecks = useMemo(
    () =>
      filterDecks({
        decks,
        search,
        side,
        hero,
        category,
        archetype,
        collection,
        collectionMap,
        collectionLoading,
        collectionLoaded,
        discordUser,
        costMin,
        costMax,
        getDeckCost,
      }),
    [
      decks,
      search,
      side,
      hero,
      category,
      archetype,
      collection,
      collectionMap,
      collectionLoading,
      collectionLoaded,
      discordUser,
      costMin,
      costMax,
      getDeckCost,
    ],
  );

  const { minOptions, maxOptions } = useMemo(
    () => getCostFilterOptions(costMin, costMax),
    [costMin, costMax],
  );

  const selectedCostMin = getSelectedCostOption(costMin);
  const selectedCostMax = getSelectedCostOption(costMax);

  const clearFilters = useCallback(() => {
    updateFilters({
      search: "",
      hero: [],
      category: [],
      archetype: [],
      collection: [],
      cost_min: "",
      cost_max: "",
    });
  }, [updateFilters]);

  const handleSideChange = useCallback(
    (newSide) => {
      updateFilters({
        side: newSide,
        search: "",
        hero: [],
        category: [],
        archetype: [],
        collection: [],
        cost_min: "",
        cost_max: "",
      });
    },
    [updateFilters],
  );

  return {
    search,
    side,
    costMin,
    costMax,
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
    updateFilters,
    setSearch,
    setHero,
    setCategory,
    setArchetype,
    setCollection,
    setCostMin,
    setCostMax,
    clearFilters,
    handleSideChange,
  };
}
