import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import DatePicker from "../admin/datePicker";
import Select from "react-select";
import { calculateDeckCost } from "../../utils/deckCost";
import DeckVersionSelect from "../decks/deckVersionSelect.jsx";
import {
  ARCHETYPE_OPTIONS,
  CATEGORY_OPTIONS,
  HERO_CLASSES,
  MAX_CARD_RATIO,
  selectStyles,
  TARGET_CARD_RATIO_TOTAL,
} from "../../utils/editDeckModalConstants";

import {
  cardOptionsToRatioLines,
  cardRatioLinesToOptions,
  getCardSide,
  getDeckIdentity,
  getTodayDate,
  isValidDeckTutorialUrl,
  normalizeCardType,
  normalizeSide,
  optionsToCombinedValue,
  sumCardRatios,
  valuesToOptions,
} from "../../utils/editDeckModalUtils";

import AdminModalField from "../admin/adminModalField";
import AdminModalTextArea from "../admin/adminModalTextArea";
import CardRatioEditor from "../admin/cardRatioEditor";

import "../../css/modals/adminModal.css";
import "../../css/deck/deckModal.css";
const toPickerDate = (value) => {
  const date = String(value ?? "").trim();

  if (!date) return "";

  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return date;
  }

  const match = date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);

  if (!match) return "";

  const [, month, day, rawYear] = match;
  const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;

  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
};

const formatSuggestedDate = (value) => {
  if (!value) return "";

  const [year, month, day] = value.split("-");

  return `${Number(month)}/${Number(day)}/${year.slice(-2)}`;
};
const EditDeckModal = forwardRef(function EditDeckModal(
  {
    deck,
    allCards = [],
    onSave,
    onComplete,
    imageFile,
    imageUrl,
    onSavingChange,
    isHistoricalVersion,
    versionNumber,
    availableVersions = [],
  },
  ref,
) {
  const [cardsError, setCardsError] = useState("");

  const cardsInitializedRef = useRef(false);
  const initializedDeckRef = useRef("");
  const originalFormRef = useRef(null);
  const [openDatePicker, setOpenDatePicker] = useState(null);
  const [form, setForm] = useState({
    name: "",
    hero: "",
    side: "",
    category: "",
    archetype: "",
    description: "",
    image: "",
    creator: "",
    cost: "",
    inspiration: "",
    optimization: "",
    deck_doc: "",
    cards: "",
    suggested_date: "",
    categorySelected: [],
    archetypeSelected: [],
    cardsSelected: [],
    updated_date: "",
  });

  const deckIdentity = getDeckIdentity(deck);
  const normalizedAvailableVersions = useMemo(() => {
    const versions = availableVersions
      .map((version) =>
        Number(
          typeof version === "object" && version !== null
            ? version.version_number
            : version,
        ),
      )
      .filter((version) => Number.isInteger(version) && version >= 1);

    return [...new Set(versions)].sort((a, b) => a - b);
  }, [availableVersions]);

  const [selectedVersionNumber, setSelectedVersionNumber] = useState(
    versionNumber ?? 1,
  );

  useEffect(() => {
    if (!normalizedAvailableVersions.length) {
      return;
    }

    setSelectedVersionNumber((current) =>
      normalizedAvailableVersions.includes(Number(current))
        ? Number(current)
        : normalizedAvailableVersions.includes(Number(versionNumber))
          ? Number(versionNumber)
          : normalizedAvailableVersions[0],
    );
  }, [normalizedAvailableVersions, versionNumber]);

  useEffect(() => {
    if (!deck) {
      initializedDeckRef.current = "";
      cardsInitializedRef.current = false;
      originalFormRef.current = null;
      return;
    }

    if (initializedDeckRef.current === deckIdentity && deckIdentity !== "") {
      return;
    }

    initializedDeckRef.current = deckIdentity;
    cardsInitializedRef.current = false;

    setCardsError("");

    const initialForm = {
      name: deck?.name ?? "",
      hero: deck?.hero ?? "",
      side: normalizeSide(deck?.side ?? ""),
      category: deck?.category ?? "",
      archetype: deck?.archetype ?? "",
      description: deck?.description ?? "",
      image: deck?.image ?? "",
      creator: deck?.creator ?? "",
      cost: deck?.cost ?? "",
      inspiration: deck?.inspiration ?? "",
      optimization: deck?.optimization ?? "",
      deck_doc: deck?.deck_doc ?? "",
      cards: deck?.cards ?? "",
      suggested_date: toPickerDate(deck?.suggested_date),
      updated_date: toPickerDate(deck?.updated_date),
      categorySelected: valuesToOptions(deck?.category ?? ""),
      archetypeSelected: valuesToOptions(deck?.archetype ?? ""),
      cardsSelected: [],
    };

    originalFormRef.current = {
      name: String(initialForm.name ?? "").trim(),
      hero: String(initialForm.hero ?? "").trim(),
      side: normalizeSide(initialForm.side),
      category: optionsToCombinedValue(initialForm.categorySelected),
      archetype: optionsToCombinedValue(initialForm.archetypeSelected),
      description: String(initialForm.description ?? ""),
      image: String(initialForm.image ?? "").trim(),
      creator: String(initialForm.creator ?? "").trim(),
      cost: String(initialForm.cost ?? ""),
      inspiration: String(initialForm.inspiration ?? ""),
      optimization: String(initialForm.optimization ?? ""),
      deck_doc: String(initialForm.deck_doc ?? "").trim(),
      cards: String(initialForm.cards ?? "").trim(),
      suggested_date: toPickerDate(deck?.suggested_date),
      updated_date: toPickerDate(deck?.updated_date),
    };

    setForm(initialForm);
  }, [deck, deckIdentity]);

  useEffect(() => {
    if (!imageUrl) {
      return;
    }

    setForm((previous) => {
      if (previous.image === imageUrl) {
        return previous;
      }

      return {
        ...previous,
        image: imageUrl,
      };
    });
  }, [imageUrl]);
  useEffect(() => {
    setSelectedVersionNumber(versionNumber ?? 1);
  }, [versionNumber]);
  const normalizedFormSide = normalizeSide(form.side);

  const heroOptions = useMemo(() => {
    const seen = new Set();
    const options = [];

    allCards.forEach((card) => {
      const rarity = String(
        card?.set_rarity ?? card?.setRarity ?? card?.rarity ?? "",
      )
        .trim()
        .toLowerCase();

      if (rarity !== "premium - hero") {
        return;
      }

      const cardSide = getCardSide(card);

      if (normalizedFormSide && cardSide !== normalizedFormSide) {
        return;
      }

      const name = String(
        card?.card_name ?? card?.title ?? card?.name ?? "",
      ).trim();

      if (!name) {
        return;
      }

      const key = name.toLowerCase();

      if (seen.has(key)) {
        return;
      }

      seen.add(key);

      options.push({
        value: name,
        label: name,
        card,
      });
    });

    return options.sort((a, b) => a.label.localeCompare(b.label));
  }, [allCards, normalizedFormSide]);

  const selectedHeroClasses = useMemo(
    () => HERO_CLASSES[form.hero] || [],
    [form.hero],
  );

  const cardOptions = useMemo(() => {
    if (normalizedFormSide !== "Plants" && normalizedFormSide !== "Zombies") {
      return [];
    }

    if (!form.hero) {
      return [];
    }

    const heroClasses = selectedHeroClasses.map(normalizeCardType);

    if (!heroClasses.length) {
      return [];
    }

    const seen = new Set();
    const options = [];

    allCards.forEach((card) => {
      const name = String(
        card?.card_name ?? card?.title ?? card?.name ?? "",
      ).trim();

      if (!name) {
        return;
      }

      const rarity = String(
        card?.set_rarity ?? card?.setRarity ?? card?.rarity ?? "",
      )
        .trim()
        .toLowerCase();

      if (rarity === "premium - hero") {
        return;
      }

      if (rarity.includes("token")) {
        return;
      }

      const description = String(card?.description ?? "")
        .trim()
        .toLowerCase();

      if (description.includes("superpower")) {
        return;
      }

      if (getCardSide(card) !== normalizedFormSide) {
        return;
      }

      const cardTypes = String(
        card?.card_type ?? card?.cardType ?? card?.type ?? "",
      )
        .split(/[,&/|]+/)
        .map(normalizeCardType)
        .filter(Boolean);

      if (!cardTypes.some((type) => heroClasses.includes(type))) {
        return;
      }

      const key = name.toLowerCase();

      if (seen.has(key)) {
        return;
      }

      seen.add(key);

      options.push({
        value: name,
        label: name,
      });
    });

    return options.sort((a, b) => a.label.localeCompare(b.label));
  }, [allCards, normalizedFormSide, form.hero, selectedHeroClasses]);

  useEffect(() => {
    if (!deck || !cardOptions.length) {
      return;
    }

    if (cardsInitializedRef.current) {
      return;
    }

    const loadedCards = cardRatioLinesToOptions(deck.cards ?? "", cardOptions);

    const cardsValue = cardOptionsToRatioLines(loadedCards);

    setForm((previous) => ({
      ...previous,
      cardsSelected: loadedCards,
      cards: cardsValue,
    }));

    cardsInitializedRef.current = true;
  }, [deck, cardOptions]);

  const totalCardRatio = useMemo(
    () => sumCardRatios(form.cardsSelected),
    [form.cardsSelected],
  );

  const calculatedDeckCost = useMemo(
    () => calculateDeckCost(form.cardsSelected, allCards),
    [form.cardsSelected, allCards],
  );

  const selectedHero =
    heroOptions.find(
      (option) =>
        option.value.toLowerCase() ===
        String(form.hero || "")
          .trim()
          .toLowerCase(),
    ) || null;

  const selectedSide = normalizedFormSide
    ? {
        value: normalizedFormSide,
        label: normalizedFormSide,
      }
    : null;

  const handleChange = useCallback((field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: field === "side" ? normalizeSide(value) : value,
    }));
  }, []);

  const handleSideChange = useCallback((selected) => {
    const value = normalizeSide(selected?.value || "");

    cardsInitializedRef.current = true;

    setForm((previous) => ({
      ...previous,
      side: value,
      hero: "",
      cardsSelected: [],
      cards: "",
    }));

    setCardsError("");
  }, []);

  const handleHeroChange = useCallback((selected) => {
    cardsInitializedRef.current = true;

    setForm((previous) => ({
      ...previous,
      hero: selected?.value || "",
      cardsSelected: [],
      cards: "",
    }));

    setCardsError("");
  }, []);

  const handleCategoryChange = useCallback((selected) => {
    const options = selected || [];

    setForm((previous) => ({
      ...previous,
      categorySelected: options,
      category: optionsToCombinedValue(options),
    }));
  }, []);

  const handleArchetypeChange = useCallback((selected) => {
    const options = selected || [];

    setForm((previous) => ({
      ...previous,
      archetypeSelected: options,
      archetype: optionsToCombinedValue(options),
    }));
  }, []);

  const handleCardsChange = useCallback((selected) => {
    setForm((previous) => {
      const previousCounts = new Map(
        (previous.cardsSelected || []).map((option) => [
          String(option.value).toLowerCase(),
          option.count,
        ]),
      );

      const nextSelected = (selected || []).map((option) => ({
        ...option,
        count: previousCounts.get(String(option.value).toLowerCase()) ?? 1,
      }));

      return {
        ...previous,
        cardsSelected: nextSelected,
        cards: cardOptionsToRatioLines(nextSelected),
      };
    });

    setCardsError("");
  }, []);

  const handleCardRatioChange = useCallback((cardValue, delta) => {
    setForm((previous) => {
      const cardsSelected = previous.cardsSelected || [];

      const index = cardsSelected.findIndex(
        (option) =>
          String(option.value).toLowerCase() ===
          String(cardValue).toLowerCase(),
      );

      if (index === -1) {
        return previous;
      }

      const currentCount = Number(cardsSelected[index].count) || 1;

      const nextCount = currentCount + delta;

      if (nextCount < 1) {
        const nextSelected = cardsSelected.filter((_, i) => i !== index);

        return {
          ...previous,
          cardsSelected: nextSelected,
          cards: cardOptionsToRatioLines(nextSelected),
        };
      }

      if (nextCount > MAX_CARD_RATIO) {
        return previous;
      }

      const nextSelected = [...cardsSelected];

      nextSelected[index] = {
        ...nextSelected[index],
        count: nextCount,
      };

      return {
        ...previous,
        cardsSelected: nextSelected,
        cards: cardOptionsToRatioLines(nextSelected),
      };
    });

    setCardsError("");
  }, []);

  const hasActualChanges = useCallback((payload) => {
    const original = originalFormRef.current;

    if (!original) {
      return true;
    }

    return (
      String(payload.name ?? "").trim() !== original.name ||
      String(payload.hero ?? "").trim() !== original.hero ||
      normalizeSide(payload.side) !== original.side ||
      String(payload.category ?? "").trim() !== original.category ||
      String(payload.archetype ?? "").trim() !== original.archetype ||
      String(payload.description ?? "") !== original.description ||
      String(payload.image ?? "").trim() !== original.image ||
      String(payload.creator ?? "").trim() !== original.creator ||
      String(payload.inspiration ?? "") !== original.inspiration ||
      String(payload.optimization ?? "") !== original.optimization ||
      String(payload.deck_doc ?? "").trim() !== original.deck_doc ||
      String(payload.cards ?? "").trim() !== original.cards ||
      String(payload.suggested_date ?? "") !==
        String(original.suggested_date ?? "") ||
      String(payload.updated_date ?? "") !==
        String(original.updated_date ?? "") ||
      String(payload.cost ?? "") !== String(original.cost ?? "")
    );
  }, []);

  const handleSave = useCallback(async () => {
    if (typeof onSave !== "function") {
      setCardsError("Save handler is unavailable.");
      return null;
    }

    if (!isValidDeckTutorialUrl(form.deck_doc)) {
      setCardsError(
        "Tutorial URL must be a Google Docs, Word, or YouTube link.",
      );
      return null;
    }

    if (!normalizedFormSide) {
      setCardsError("Please select Plants or Zombies.");
      return null;
    }

    if (!form.hero) {
      setCardsError("Please select a hero.");
      return null;
    }

    if (!form.cardsSelected?.length) {
      setCardsError("Please select at least one card.");
      return null;
    }

    const ratioTotal = sumCardRatios(form.cardsSelected);

    if (ratioTotal !== TARGET_CARD_RATIO_TOTAL) {
      setCardsError(
        `Card ratios must add up to ${TARGET_CARD_RATIO_TOTAL} (currently ${ratioTotal}).`,
      );
      return null;
    }
    if (
      isHistoricalVersion &&
      (!Number.isInteger(Number(selectedVersionNumber)) ||
        Number(selectedVersionNumber) < 1)
    ) {
      setCardsError("Version number must be a positive whole number.");
      return null;
    }
    setCardsError("");

    try {
      onSavingChange?.(true);

      const hasNewImage = imageFile instanceof File;

      const validCards = form.cardsSelected.filter((option) =>
        cardOptions.some(
          (cardOption) =>
            String(cardOption.value).toLowerCase() ===
            String(option?.value || "").toLowerCase(),
        ),
      );

      const cardsValue = cardOptionsToRatioLines(validCards);

      const payload = {
        name: form.name ?? "",
        hero: form.hero ?? "",
        side: normalizedFormSide,
        category: optionsToCombinedValue(form.categorySelected),
        archetype: optionsToCombinedValue(form.archetypeSelected),
        description: form.description ?? "",
        image: hasNewImage ? "" : String(imageUrl ?? form.image ?? "").trim(),
        image_file: hasNewImage ? imageFile : null,
        creator: form.creator ?? "",
        cost: String(calculatedDeckCost),
        inspiration: form.inspiration ?? "",
        optimization: form.optimization ?? "",
        deck_doc: form.deck_doc ?? "",
        cards: cardsValue,
        ...(isHistoricalVersion && {
          version_number: Number(selectedVersionNumber),
        }),
        suggested_date: formatSuggestedDate(form.suggested_date),
        updated_date: form.updated_date,
      };

      const changed = hasActualChanges(payload);

      const updatedDateChanged =
        form.updated_date !== originalFormRef.current?.updated_date;

      if (updatedDateChanged) {
        payload.updated_date = form.updated_date;
      } else if (changed && !isHistoricalVersion) {
        payload.updated_date = getTodayDate();
      } else if (isHistoricalVersion) {
        payload.updated_date = deck?.updated_date
          ? toPickerDate(deck.updated_date)
          : "";
      } else if (deck?.updated_date) {
        payload.updated_date = deck.updated_date;
      }

      const result = await onSave(deck, payload);

      if (!result) {
        setCardsError("The server did not return an updated deck.");
        return null;
      }

      if (typeof onComplete === "function") {
        onComplete(result);
      }

      return result;
    } catch (error) {
      console.error("Failed to save deck:", error);

      setCardsError(error?.message || "Failed to save deck.");

      return null;
    } finally {
      onSavingChange?.(false);
    }
  }, [
    onSave,
    onComplete,
    onSavingChange,
    deck,
    imageFile,
    imageUrl,
    form,
    cardOptions,
    normalizedFormSide,
    calculatedDeckCost,
    hasActualChanges,

    selectedVersionNumber,
  ]);

  useImperativeHandle(
    ref,
    () => ({
      save: handleSave,
    }),
    [handleSave],
  );

  if (!deck) {
    return null;
  }
  let cardsPlaceholder;

  if (!normalizedFormSide) {
    cardsPlaceholder = "Select side first...";
  } else if (!form.hero) {
    cardsPlaceholder = "Select hero first...";
  } else {
    cardsPlaceholder = "Search cards...";
  }
  return (
    <div className="edit-deck-fields">
      <div className="modal-info">
        <div className="modal-header">
          <div className="modal-title-content">
            <AdminModalField
              label="Deck Name"
              value={form.name}
              onChange={(value) => handleChange("name", value)}
            />
          </div>
        </div>
        {isHistoricalVersion && (
          <div className="admin-modal-field">
            <label htmlFor="deck-version">Deck Version</label>

            <DeckVersionSelect
              mode="select"
              availableVersions={availableVersions}
              value={selectedVersionNumber}
              onSelect={(version) =>
                setSelectedVersionNumber(Number(version.version_number))
              }
            />
          </div>
        )}
        <section className="modal-section">
          <h3>Deck Setup</h3>

          <div className="modal-metadata">
            <div className="admin-modal-field">
              <span className="admin-modal-label">Side</span>

              <Select
                className="admin-modal-single-select"
                classNamePrefix="admin-select"
                options={[
                  {
                    value: "Plants",
                    label: "Plants",
                  },
                  {
                    value: "Zombies",
                    label: "Zombies",
                  },
                ]}
                value={selectedSide}
                onChange={handleSideChange}
                placeholder="Select side..."
                isDisabled
                isClearable={false}
                styles={selectStyles}
              />
            </div>

            <div className="admin-modal-field">
              <span className="admin-modal-label">Hero</span>

              <Select
                className="admin-modal-single-select"
                classNamePrefix="admin-select"
                options={heroOptions}
                value={selectedHero}
                onChange={handleHeroChange}
                placeholder={
                  normalizedFormSide ? "Select hero..." : "Select side first..."
                }
                isDisabled
                isClearable={false}
                isSearchable
                styles={selectStyles}
              />
            </div>

            <div className="admin-modal-field">
              <span className="admin-modal-label">Category</span>

              <Select
                classNamePrefix="admin-select"
                isMulti
                options={CATEGORY_OPTIONS}
                value={form.categorySelected}
                onChange={handleCategoryChange}
                placeholder="Select categories..."
                styles={selectStyles}
                closeMenuOnSelect={false}
                isSearchable
              />
            </div>

            <div className="admin-modal-field">
              <span className="admin-modal-label">Archetype</span>

              <Select
                classNamePrefix="admin-select"
                isMulti
                options={ARCHETYPE_OPTIONS}
                value={form.archetypeSelected}
                onChange={handleArchetypeChange}
                placeholder="Select archetypes..."
                styles={selectStyles}
                closeMenuOnSelect={false}
                isSearchable
              />
            </div>
          </div>
        </section>
        <section className="modal-section">
          <h3>Deck Dates</h3>

          <div className="modal-metadata">
            <DatePicker
              label="Suggested Date"
              value={form.suggested_date}
              onChange={(value) => handleChange("suggested_date", value)}
              pickerId="edit-suggested"
              openPicker={openDatePicker}
              setOpenPicker={setOpenDatePicker}
            />

            <DatePicker
              label="Updated Date"
              value={form.updated_date}
              onChange={(value) => handleChange("updated_date", value)}
              pickerId="edit-updated"
              openPicker={openDatePicker}
              setOpenPicker={setOpenDatePicker}
            />
          </div>
        </section>
        <section className="modal-section description-section">
          <h3>Description</h3>

          <AdminModalTextArea
            value={form.description}
            onChange={(value) => handleChange("description", value)}
          />
        </section>

        <section className="modal-metadata">
          <AdminModalField
            label="Creator"
            value={form.creator}
            onChange={(value) => handleChange("creator", value)}
          />

          <AdminModalField
            label="Optimization"
            value={form.optimization}
            onChange={(value) => handleChange("optimization", value)}
          />

          <AdminModalField
            label="Inspiration"
            value={form.inspiration}
            onChange={(value) => handleChange("inspiration", value)}
          />

          <AdminModalField
            label="Deck Tutorial URL"
            value={form.deck_doc}
            onChange={(value) => handleChange("deck_doc", value)}
          />

          <div className="admin-modal-field admin-modal-cards-field">
            <span className="admin-modal-label">
              Cards
              {form.hero && selectedHeroClasses.length > 0
                ? ` — ${selectedHeroClasses.join(" / ")}`
                : ""}
            </span>
            <Select
              classNamePrefix="deck-cards-select"
              isMulti
              options={cardOptions}
              value={form.cardsSelected}
              onChange={handleCardsChange}
              placeholder={cardsPlaceholder}
              styles={selectStyles}
              closeMenuOnSelect={false}
              isSearchable
              isDisabled={!normalizedFormSide || !form.hero}
            />
          </div>

          <CardRatioEditor
            options={form.cardsSelected}
            onChange={handleCardRatioChange}
            disabled={false}
            total={totalCardRatio}
          />

          {cardsError && <div className="admin-modal-error">{cardsError}</div>}
        </section>
      </div>
    </div>
  );
});

export default EditDeckModal;
