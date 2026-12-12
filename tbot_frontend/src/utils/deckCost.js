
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

const MANUAL_COSTS = new Map(
  Object.entries(CARD_SPARK_COSTS).map(([name, cost]) => [
    normalizeCardName(name),
    cost,
  ]),
);

export const getCardSparkCost = (card) => {
  const name = normalizeCardName(
    card?.card_name ?? card?.name ?? card?.title ?? "",
  );

  const manualCost = MANUAL_COSTS.get(name);

  if (manualCost !== undefined) {
    return manualCost;
  }

  const rarity = String(
    card?.set_rarity ?? card?.setRarity ?? card?.rarity ?? "",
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

  if (rarity.includes("uncommon")) {
    return RARITY_SPARK_COSTS.uncommon;
  }

  if (rarity.includes("rare")) {
    return RARITY_SPARK_COSTS.rare;
  }

  if (rarity.includes("common")) {
    return RARITY_SPARK_COSTS.common;
  }

  return null;
};

const getCardLookup = (allCards) => {
  const lookup = new Map();

  (Array.isArray(allCards) ? allCards : []).forEach((card) => {
    const name = normalizeCardName(
      card?.card_name ?? card?.name ?? card?.title ?? "",
    );

    if (name && !lookup.has(name)) {
      lookup.set(name, card);
    }
  });

  return lookup;
};

const calculateCost = (requirements, allCards, getQuantity) => {
  const cardLookup = getCardLookup(allCards);
  let total = 0;

  for (const [cardKey, requiredQuantity] of requirements) {
    const quantity = getQuantity(cardKey, requiredQuantity);

    if (quantity <= 0) {
      continue;
    }

    const card = cardLookup.get(cardKey);

    if (!card) {
      return null;
    }

    const sparkCost = getCardSparkCost(card);

    if (sparkCost === null) {
      return null;
    }

    total += sparkCost * quantity;
  }

  return total;
};

const getRequirements = (cardsSelected) => {
  if (!Array.isArray(cardsSelected)) {
    return parseDeckCardRequirements(cardsSelected);
  }

  const requirements = new Map();

  cardsSelected.forEach((selected) => {
    if (typeof selected === "string") {
      const parsed = parseDeckCardRequirements([selected]);

      parsed.forEach((quantity, key) => {
        requirements.set(
          key,
          (requirements.get(key) || 0) + quantity,
        );
      });

      return;
    }

    if (!selected || typeof selected !== "object") {
      return;
    }

    const name =
      selected.value ??
      selected.card_name ??
      selected.cardName ??
      selected.name ??
      selected.title ??
      selected.card?.card_name ??
      selected.card?.name;

    const key = normalizeCardName(name);

    if (!key) {
      return;
    }

    const quantity = Number(
      selected.count ?? selected.quantity ?? selected.amount ?? 1,
    );

    if (!Number.isFinite(quantity) || quantity <= 0) {
      return;
    }

    requirements.set(
      key,
      (requirements.get(key) || 0) + quantity,
    );
  });

  return requirements;
};

export const calculateDeckCost = (cardsSelected, allCards) => {
  const requirements = getRequirements(cardsSelected);

  return calculateCost(
    requirements,
    allCards,
    (_cardKey, requiredQuantity) => requiredQuantity,
  );
};

export const calculateRemainingDeckCost = (
  deckCards,
  userCollection,
  allCards,
  existingCollectionMap = null,
) => {
  const requirements = getRequirements(deckCards);

  const ownedCards =
    existingCollectionMap instanceof Map
      ? existingCollectionMap
      : buildCollectionMap(userCollection);

  return calculateCost(
    requirements,
    allCards,
    (cardKey, requiredQuantity) => {
      const ownedQuantity = Number(ownedCards.get(cardKey)) || 0;

      return Math.max(0, requiredQuantity - ownedQuantity);
    },
  );
};

