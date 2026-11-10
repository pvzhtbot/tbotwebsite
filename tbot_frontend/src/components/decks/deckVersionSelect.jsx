
import { useEffect, useRef, useState } from "react";

import { API_BASE_URL } from "../../utils/api.js";

import "../../css/modals/deckVersionSelect.css";

function getVersionName(version) {
  return (
    version.snapshot?.name ||
    version.data?.name ||
    version.name ||
    "Untitled deck"
  );
}

function getDisplayedVersions(mode, availableVersions, versions) {
  return mode === "select" ? availableVersions : versions;
}

function getSelectedVersionLabel(
  mode,
  selectedOption,
  selectedVersion,
  currentNumber,
) {
  if (mode === "select") {
    if (!selectedOption) return "Select version...";

    return `v${selectedOption.version_number} · ${getVersionName(selectedOption)}`;
  }

  if (!selectedVersion) {
    return `Current (v${currentNumber})`;
  }

  return `v${selectedVersion.version_number} · ${getVersionName(selectedVersion)}`;
}

function filterVersionOptions(versions, search) {
  const query = search.trim().toLowerCase();

  if (!query) return versions;

  return versions.filter((version) => {
    const versionName = getVersionName(version).toLowerCase();
    const versionNumber = String(version.version_number);
    const versionLabel = String(version.version_label ?? "").toLowerCase();

    return (
      versionName.includes(query) ||
      `v${versionNumber}`.includes(query) ||
      versionNumber.includes(query) ||
      versionLabel.includes(query)
    );
  });
}

function DeckVersionSelect({
  source,
  deckId,
  selectedVersion,
  onSelect,
  onVersionsLoaded,
  mode = "history",
  availableVersions = [],
  value,
  refreshKey = 0,
}) {
  const [versions, setVersions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    if (mode !== "history") return undefined;

    if (!source || !deckId) {
      setVersions([]);
      onVersionsLoaded?.([]);
      return undefined;
    }

    const controller = new AbortController();

    const loadVersions = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/tbotapp/deck-versions/${source}/${encodeURIComponent(
            deckId,
          )}/`,
          {
            method: "GET",
            credentials: "include",
            signal: controller.signal,
            headers: {
              Accept: "application/json",
            },
          },
        );

        if (!response.ok) {
          throw new Error(
            `Version request failed with status ${response.status}`,
          );
        }

        const data = await response.json();

        const loadedVersions = Array.isArray(data?.versions)
          ? data.versions
          : [];

        if (controller.signal.aborted) return;

        setVersions(loadedVersions);
        onVersionsLoaded?.(loadedVersions);
      } catch (err) {
        if (err.name !== "AbortError" && !controller.signal.aborted) {
          console.error("Unable to load deck versions:", err);
          setVersions([]);
          onVersionsLoaded?.([]);
        }
      }
    };

    void loadVersions();

    return () => controller.abort();
}, [mode, source, deckId, onVersionsLoaded, refreshKey]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const closeDropdown = () => {
      setIsOpen(false);
      setSearch("");
    };

    const handlePointerDown = (event) => {
      if (!dropdownRef.current?.contains(event.target)) {
        closeDropdown();
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closeDropdown();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    searchRef.current?.focus();

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const displayedVersions = getDisplayedVersions(
    mode,
    availableVersions,
    versions,
  );

  if (mode === "history" && versions.length === 0) {
    return null;
  }

  const currentNumber = versions.length
    ? Number(versions[0].version_number) + 1
    : 1;

  const selectedOption =
    mode === "select"
      ? displayedVersions.find(
          (version) => Number(version.version_number) === Number(value),
        )
      : null;

  const selectedLabel = getSelectedVersionLabel(
    mode,
    selectedOption,
    selectedVersion,
    currentNumber,
  );

  const filteredVersions = filterVersionOptions(displayedVersions, search);

  const handleSelect = (version) => {
    onSelect(version);
    setIsOpen(false);
    setSearch("");
  };

  return (
    <section
      className={
        mode === "history"
          ? "modal-section deck-version-section"
          : "deck-version-section"
      }
    >
      <div className="deck-version-selector" ref={dropdownRef}>
        {mode === "history" && <span className="label">Version history</span>}

        <button
          type="button"
          className={`deck-version-trigger${isOpen ? " is-open" : ""}`}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
        >
          <span className="deck-version-trigger-value">{selectedLabel}</span>

          <span
            className={`deck-version-caret${isOpen ? " is-open" : ""}`}
            aria-hidden="true"
          >
            ▾
          </span>
        </button>

        {isOpen && (
          <div className="deck-version-menu">
            <div className="deck-version-search-wrap">
              <input
                ref={searchRef}
                type="search"
                className="deck-version-search"
                placeholder="Search versions..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search deck versions"
              />
            </div>

            <div className="deck-version-options" role="listbox">
              {mode === "history" && (
                <>
                  <button
                    type="button"
                    role="option"
                    aria-selected={!selectedVersion}
                    className={`deck-version-option deck-version-current${
                      !selectedVersion ? " selected" : ""
                    }`}
                    onClick={() => handleSelect(null)}
                  >
                    <span className="deck-version-option-text">
                      <span className="deck-version-option-title">Current</span>
                    </span>

                    <span className="deck-version-number">
                      v{currentNumber}
                    </span>
                  </button>

                  <div className="deck-version-divider" />
                </>
              )}

              {filteredVersions.length > 0 ? (
                filteredVersions.map((version) => {
                  const isSelected =
                    mode === "select"
                      ? Number(value) === Number(version.version_number)
                      : String(selectedVersion?.id) === String(version.id);

                  return (
                    <button
                      key={version.id ?? version.version_number}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`deck-version-option${
                        isSelected ? " selected" : ""
                      }`}
                      onClick={() => handleSelect(version)}
                    >
                      <span className="deck-version-option-text">
                        <span className="deck-version-option-title">
                          {getVersionName(version)}
                        </span>

                        {version.version_label && (
                          <span className="deck-version-option-name">
                            {version.version_label}
                          </span>
                        )}
                      </span>

                      <span className="deck-version-number">
                        v{version.version_number}
                      </span>
                    </button>
                  );
                })
              ) : (
                <p className="deck-version-empty">
                  No matching versions found.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {mode === "history" && selectedVersion && (
        <p className="deck-version-notice">
          You are viewing an older version of this deck.{" "}
          <button
            type="button"
            className="deck-version-back"
            onClick={() => handleSelect(null)}
          >
            Back to current
          </button>
        </p>
      )}
    </section>
  );
}

export default DeckVersionSelect;
