import {
  normalizeCardName,
  buildCollectionMap,
  parseDeckCardRequirements,
} from "./deckFilters";

export const CARD_SPARK_COSTS = {
  "Exploding Fruitcake": 2000,
  "Hot Date": 2000,
  Transfiguration: 2000,
  "Witch Hazel": 2000,
  "Red Stinger": 2000,
  "Zombology Teacher": 2000,
  "Leprechaun Imp": 2000,
  "Kitchen Sink Zombie": 2000,
  "King of the Grill": 2000,
  "Hippity Hop Gargantuar": 2000,
  "Gargantuar-Throwing Imp": 2000,
};

export const RARITY_SPARK_COSTS = {
  legendary: 4000,
  "super-rare": 1000,
  event: 1000,
  rare: 250,
  uncommon: 50,
  common: 0,
};

export const getCardSparkCost = (card) => {
  const name = String(
    card?.card_name ??
      card?.name ??
      card?.title ??
      "",
  ).trim();

  const manualCost = CARD_SPARK_COSTS[name];

  if (manualCost !== undefined) {
    return manualCost;
  }

  const rarity = String(
    card?.set_rarity ??
      card?.setRarity ??
      card?.rarity ??
      "",
  )
    .trim()
    .toLowerCase();

  if (rarity.includes("legendary")) {
    return RARITY_SPARK_COSTS.legendary;
  }

  if (rarity.includes("super")) {
    return RARITY_SPARK_COSTS["super-rare"];
  }

  if (rarity.includes("event")) {
    return RARITY_SPARK_COSTS.event;
  }

  if (rarity.includes("rare")) {
    return RARITY_SPARK_COSTS.rare;
  }

  if (rarity.includes("uncommon")) {
    return RARITY_SPARK_COSTS.uncommon;
  }

  if (rarity.includes("common")) {
    return RARITY_SPARK_COSTS.common;
  }

  return null;
};

export const calculateDeckCost = (deckCards, allCards) => {
  const requirements = parseDeckCardRequirements(deckCards);
  const cards = Array.isArray(allCards) ? allCards : [];

  let total = 0;

  requirements.forEach((requiredQuantity, cardKey) => {
    const card = cards.find(
      (item) =>
        normalizeCardName(
          item?.card_name ?? item?.name ?? item?.title,
        ) === cardKey,
    );

    if (!card) {
      return;
    }

    const sparkCost = getCardSparkCost(card);

    if (sparkCost === null) {
      return;
    }

    total += requiredQuantity * sparkCost;
  });

  return total;
};

export const calculateRemainingDeckCost = (
  deckCards,
  userCollection,
  allCards,
  existingCollectionMap = null,
) => {
  const requirements = parseDeckCardRequirements(deckCards);
  const ownedCards =
    existingCollectionMap instanceof Map
      ? existingCollectionMap
      : buildCollectionMap(userCollection);

  const cards = Array.isArray(allCards) ? allCards : [];

  let total = 0;

  requirements.forEach((requiredQuantity, cardKey) => {
    const card = cards.find(
      (item) =>
        normalizeCardName(
          item?.card_name ?? item?.name ?? item?.title,
        ) === cardKey,
    );

    if (!card) {
      return;
    }

    const ownedQuantity = Number(ownedCards.get(cardKey)) || 0;
    const missingQuantity = Math.max(
      0,
      requiredQuantity - ownedQuantity,
    );

    const sparkCost = getCardSparkCost(card);

    if (sparkCost === null) {
      return;
    }

    total += missingQuantity * sparkCost;
  });

  return total;
};