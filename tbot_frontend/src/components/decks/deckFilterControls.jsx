import FilterDropdown from "../filterDropdown.jsx";

function DeckFilterControls({
  className = "",
  extraFilters = null,
  heroOptions,
  hero,
  setHero,
  categoryOptions,
  category,
  setCategory,
  archetypeOptions,
  archetype,
  setArchetype,
  collectionOptions,
  collection,
  onCollectionChange,
  isAuthenticated,
  onAuthRequired,
  minOptions,
  maxOptions,
  selectedCostMin,
  selectedCostMax,
  setCostMin,
  setCostMax,
  clearFilters,
}) {
  return (
    <div className={`filters ${className}`.trim()}>
      {extraFilters}

      <div className="select-wrapper">
        <FilterDropdown
          label="Hero"
          options={heroOptions}
          value={hero}
          onChange={setHero}
          multi
        />
      </div>

      <div className="select-wrapper">
        <FilterDropdown
          label="Category"
          options={categoryOptions}
          value={category}
          onChange={setCategory}
          multi
        />
      </div>

      <div className="select-wrapper archetype-select-wrapper">
        <FilterDropdown
          label="Archetype"
          options={archetypeOptions}
          value={archetype}
          onChange={setArchetype}
          multi
        />
      </div>

      {collectionOptions !== undefined && (
        <div className="select-wrapper">
          <FilterDropdown
            label="Collection"
            options={collectionOptions}
            value={collection}
            onChange={onCollectionChange}
            multi
            requiresAuth
            isAuthenticated={isAuthenticated}
            onAuthRequired={onAuthRequired}
          />
        </div>
      )}

      <div className="select-wrapper">
        <FilterDropdown
          label="Min Cost"
          options={minOptions}
          value={selectedCostMin}
          onChange={setCostMin}
          multi={false}
        />
      </div>

      <div className="select-wrapper">
        <FilterDropdown
          label="Max Cost"
          options={maxOptions}
          value={selectedCostMax}
          onChange={setCostMax}
          multi={false}
        />
      </div>

      <button
        type="button"
        className="clear-filter-btn"
        onClick={clearFilters}
      >
        Clear
      </button>
    </div>
  );
}

export default DeckFilterControls;
