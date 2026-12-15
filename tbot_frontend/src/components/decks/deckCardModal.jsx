import { useCallback, useEffect, useMemo, useState } from "react";
import { getCardSparkCost } from "../../utils/deckCost";
import { normalizeCardName } from "../../utils/deckFilters";
import AddDeckModal from "../modals/addDeckModal.jsx";

import EditDeckModal from "../modals/editDeckModal.jsx";
import DeckCardActions from "../decks/deckCardActions.jsx";
import DeckSuggestMessage from "../decks/deckSuggestMessage.jsx";
import DeckVersionSelect from "../decks/deckVersionSelect.jsx";
import DeckCardAdminActions from "../decks/deckCardAdminActions";
function removeBudgetCost(name) {
  return String(name || "")
    .replace(/\s\d+$/, "")
    .trim();
}
import {
  formatCardsDisplay,
  formatCost,
  formatDeckDate,
  hasValue,
  toExternalUrl,
} from "../../utils/deckCardHelpers";

import {
  API_BASE_URL,
  ensureCsrfToken,
  getApiErrorMessage,
} from "../../utils/api.js";

function getYouTubeVideoId(parsed) {
  const { hostname, pathname, searchParams } = parsed;

  if (hostname === "youtu.be") {
    return pathname.split("/")[1] || "";
  }

  if (
    hostname !== "www.youtube.com" &&
    hostname !== "youtube.com" &&
    hostname !== "m.youtube.com"
  ) {
    return "";
  }

  if (pathname === "/watch") {
    return searchParams.get("v") || "";
  }

  if (pathname.startsWith("/shorts/") || pathname.startsWith("/embed/")) {
    return pathname.split("/")[2] || "";
  }

  return "";
}

function getYouTubeEmbedUrl(url) {
  const value = String(url || "").trim();

  if (!value) return "";

  try {
    const parsed = new URL(value);
    const videoId = getYouTubeVideoId(parsed);

    if (!videoId) return "";
    if (parsed.pathname.startsWith("/embed/")) return value;

    return `https://www.youtube.com/embed/${videoId}`;
  } catch {
    return "";
  }
}

function getMissingCards(deckCards, userCollection, allCards) {
  const ownedCards = new Map();

  for (const card of userCollection || []) {
    const name = normalizeCardName(
      card.card_name ?? card.cardName ?? card.name ?? "",
    );

    if (!name) continue;

    const quantity = Number(card.quantity ?? card.count ?? 0);

    if (!Number.isFinite(quantity)) continue;

    ownedCards.set(name, Math.max(ownedCards.get(name) || 0, quantity));
  }

  return String(deckCards || "")
    .split(/\r?\n/)
    .map((line) => {
      const separator = line.lastIndexOf("|");

      if (separator === -1) return null;

      const name = line.slice(0, separator).trim();
      const required = Number(line.slice(separator + 1).trim());

      if (!name || !Number.isFinite(required) || required <= 0) {
        return null;
      }

      const normalizedName = normalizeCardName(name);
      const owned = ownedCards.get(normalizedName) || 0;
      const missing = Math.max(0, required - owned);

      if (missing === 0) return null;

      const card = (allCards || []).find(
        (item) =>
          normalizeCardName(
            item?.card_name ?? item?.cardName ?? item?.name ?? item?.title,
          ) === normalizedName,
      );

      const sparkCost = card ? getCardSparkCost(card) : null;

      return {
        name,
        required,
        owned,
        missing,
        sparkCost,
        remainingCost: sparkCost === null ? null : sparkCost * missing,
      };
    })
    .filter(Boolean);
}
function DeckImageContent({
  editing,
  deck,
  deckImage,
  editImage,
  imgError,
  setImgError,
  editImgError,
  setEditImgError,
  viewingOldVersion,
  viewedVersion,
}) {
  if (editing) {
    if (editImage && !editImgError) {
      return (
        <img
          key={`edit-${viewedVersion?.id ?? "current"}-${editImage}`}
          src={editImage}
          alt={deck.name || "Deck image"}
          onError={() => setEditImgError(true)}
        />
      );
    }

    return <div className="deck-image-placeholder">No image</div>;
  }

  if (deckImage && !imgError) {
    return (
      <img
        key={`${viewingOldVersion ? (viewedVersion?.id ?? "") : "current"}-${deckImage}`}
        src={deckImage}
        alt={deck.name || "Deck image"}
        onError={() => setImgError(true)}
      />
    );
  }

  return <div className="deck-image-placeholder">No image</div>;
}

function DeckImageMeta({ deck, dateLabel }) {
  const hasCreators =
    hasValue(deck.creator) ||
    hasValue(deck.optimization) ||
    hasValue(deck.inspiration);

  if (
    !hasCreators &&
    !hasValue(deck.suggested_date) &&
    !hasValue(deck.updated_date)
  ) {
    return null;
  }

  return (
    <div className="image-meta">
      {hasCreators && (
        <p>
          {hasValue(deck.creator) && (
            <>
              Created by <span>{deck.creator}</span>
            </>
          )}

          {hasValue(deck.optimization) && (
            <>
              {hasValue(deck.creator) ? ", " : ""}
              Optimized by <span>{deck.optimization}</span>
            </>
          )}

          {hasValue(deck.inspiration) && (
            <>
              {hasValue(deck.creator) || hasValue(deck.optimization)
                ? ", "
                : ""}
              Inspired by <span>{deck.inspiration}</span>
            </>
          )}
        </p>
      )}

      {hasValue(deck.suggested_date) && (
        <p>
          {dateLabel} {formatDeckDate(deck.suggested_date)}
        </p>
      )}

      {hasValue(deck.updated_date) && (
        <p>Updated on {formatDeckDate(deck.updated_date)}</p>
      )}
    </div>
  );
}

function DeckImagePanel(props) {
  const {
    editing,
    deck,
    handleEditImageFileChange,
    isSaving,
    isAdmin,
    canEditDeck,
    canManageVersions,
    copied,
    handleShare,
    showSuggestDeck,
    checkingLogin,
    suggesting,
    suggestStatus,
    handleSuggestDeck,
    deckHasImage,
    handleDownload,
    hideShare,
    isSavedDeck,
    handleRemoveSavedDeck,
    handleSaveDeck,
    publishedDecks,
    savingDeck,
    deckSaved,
    saveMessage,
    startEditing,
    handleDelete,
    cancelEditing,
    handleEditSave,
    isOwner,
    onSharePermissions,
    viewingOldVersion,
    startHistoricalEditing,
    handleDeleteHistoricalVersion,
    cancelHistoricalEditing,
    handleSaveHistoricalVersion,
    showDeckBuilderProfile,
    showPublicProfile,
    deckbuilderName,
    profileSlug,
    creatorName,
    featuredLink,
  } = props;

  return (
    <div className="modal-image">
      <DeckImageContent {...props} />

      {editing && (
        <label className="admin-modal-field">
          <span>Upload Image</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleEditImageFileChange}
            disabled={isSaving}
          />
        </label>
      )}

      {!editing && <DeckImageMeta deck={deck} dateLabel={props.dateLabel} />}

      {!editing && (
        <DeckCardActions
          isAdmin={isAdmin}
          copied={copied}
          onShare={handleShare}
          showSuggestDeck={showSuggestDeck}
          checkingLogin={checkingLogin}
          suggesting={suggesting}
          suggestStatus={suggestStatus}
          side={deck.side}
          hero={deck.hero}
          onSuggestDeck={handleSuggestDeck}
          deckHasImage={deckHasImage}
          onDownload={handleDownload}
          hideShare={hideShare}
          onSaveDeck={isSavedDeck ? handleRemoveSavedDeck : handleSaveDeck}
          publishedDecks={publishedDecks}
          savingDeck={savingDeck}
          deckSaved={deckSaved}
          isSavedDeck={isSavedDeck}
          featuredLink={featuredLink}
          showDeckBuilderProfile={showDeckBuilderProfile}
          showPublicProfile={showPublicProfile}
          deckbuilderName={deckbuilderName}
          profileSlug={profileSlug}
          creatorName={creatorName}
        />
      )}

      {!isAdmin && saveMessage && (
        <p className="saved-deck-message">{saveMessage}</p>
      )}

      {(canEditDeck || isAdmin || (canManageVersions && viewingOldVersion)) && (
        <DeckCardAdminActions
          editing={editing}
          isSaving={isSaving}
          isOwner={isOwner}
          startEditing={
            viewingOldVersion ? startHistoricalEditing : startEditing
          }
          handleDelete={
            viewingOldVersion ? handleDeleteHistoricalVersion : handleDelete
          }
          cancelEditing={
            viewingOldVersion ? cancelHistoricalEditing : cancelEditing
          }
          handleEditSave={
            viewingOldVersion ? handleSaveHistoricalVersion : handleEditSave
          }
          onSharePermissions={onSharePermissions}
        />
      )}
    </div>
  );
}

function ToggleSectionHeader({ title, expanded, onToggle }) {
  return (
    <div className="missing-cards-header">
      <h3>{title}</h3>

      <button
        type="button"
        className="missing-cards-toggle"
        onClick={onToggle}
        aria-expanded={expanded}
      >
        {expanded ? "Hide ▲" : "Show ▼"}
      </button>
    </div>
  );
}

function DescriptionSection({ description }) {
  const [expanded, setExpanded] = useState(true);

  return (
    <section className="modal-section description-section">
      <ToggleSectionHeader
        title="Description"
        expanded={expanded}
        onToggle={() => setExpanded((current) => !current)}
      />

      {expanded ? (
        <p className="description">{description}</p>
      ) : (
        <p className="missing-cards-summary">Description hidden.</p>
      )}
    </section>
  );
}

function MissingCardsSection({ missingCards, remainingCost }) {
  const [expanded, setExpanded] = useState(true);

  return (
    <section className="modal-section missing-cards-section">
      <div className="missing-cards-header">
        <h3>Missing Cards</h3>

        {missingCards.length > 0 && (
          <button
            type="button"
            className="missing-cards-toggle"
            onClick={() => setExpanded((current) => !current)}
            aria-expanded={expanded}
          >
            {expanded ? "Hide ▲" : "Show ▼"}
          </button>
        )}
      </div>

      {!expanded && (
        <p className="missing-cards-summary">
          {missingCards.length > 0
            ? `${missingCards.length} cards missing`
            : "You own every card needed for this deck."}
        </p>
      )}

      {expanded && missingCards.length > 0 && (
        <ul className="missing-cards-list">
          {missingCards.map((card) => (
            <li key={card.name}>
              <span>{card.name}</span>
              <span>
                ({card.owned}/{card.required} owned)
              </span>
            </li>
          ))}
        </ul>
      )}

      {expanded && missingCards.length === 0 && (
        <p>You own every card needed for this deck.</p>
      )}
      {missingCards.length > 0 && (
        <div className="missing-cards-cost">
          <span>Remaining Cost:</span>
          <strong>
            {formatCost(remainingCost)}
            <img
              src="https://cdn.pvzhtbot.com/icons/spark.webp"
              alt="Spark icon"
              className="spark-icon"
            />
          </strong>
        </div>
      )}
    </section>
  );
}

function DeckMetadata({
  deck,
  tutorialUrl,
  youtubeEmbedUrl,
  isAdmin,
  ownerName,
}) {
  return (
    <section className="modal-metadata">
      <div className="metadata-item">
        <span className="label">Category</span>
        <span className="value">{deck.category || "-"}</span>
      </div>
      <div className="metadata-item cost-item">
        <span className="label">Total Cost</span>
        <span className="cost-value">
          {formatCost(deck.cost)}
          <img
            src="https://cdn.pvzhtbot.com/icons/spark.webp"
            alt="Spark icon"
            className="spark-icon"
          />
        </span>
      </div>
      {hasValue(tutorialUrl) && (
        <div className="metadata-item deck-tutorial-item">
          <span className="label">Deck Tutorial</span>

          {!youtubeEmbedUrl && (
            <a
              href={tutorialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="deck-doc-link"
            >
              Open tutorial
            </a>
          )}

          {youtubeEmbedUrl && (
            <div className="deck-youtube-player">
              <iframe
                src={youtubeEmbedUrl}
                title={`${deck.name || "Deck"} tutorial`}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          )}
        </div>
      )}
      <div className="metadata-item">
        <span className="label">Archetype</span>
        <span className="value">{deck.archetype || "-"}</span>
      </div>

      {isAdmin && hasValue(ownerName) && (
        <div className="metadata-item">
          <span className="label">Owner</span>
          <span className="value">{ownerName}</span>
        </div>
      )}
    </section>
  );
}

function DeckInfoPanel({
  editing,
  deck,
  allCards,
  editModalRef,
  onSave,
  handleEditComplete,
  editImageFile,
  editImagePreview,
  setEditSavingLocal,
  description,
  missingCards,
  remainingCost,
  userCollection,
  deckSource,
  discordUser,
  heroColor1,
  heroColor2,
  collectionLoaded,
  tutorialUrl,
  youtubeEmbedUrl,
  isAdmin,
  canManageVersions,
  ownerName,
  showSuggestDeck,
  suggestStatus,
  suggestMessage,
  suggestCooldown,
  suggestionId,
  versionSource,
  versionDeckId,
  viewedVersion,
  onSelectVersion,
  versionSelectorKey,
  versionActionLoading,
  versionActionError,
  versionActionMessage,
  onStartVersionDraft,
  onRestoreVersion,
  isHistoricalVersion,
  versionNumber,
  availableVersions,
  onVersionsLoaded,
}) {
  if (editing) {
    return (
      <div className="modal-info">
        <EditDeckModal
          key={viewedVersion?.id ?? "current"}
          ref={editModalRef}
          deck={deck}
          allCards={allCards}
          onSave={onSave}
          onComplete={handleEditComplete}
          imageFile={editImageFile}
          imageUrl={editImagePreview}
          onSavingChange={setEditSavingLocal}
          isHistoricalVersion={isHistoricalVersion}
          versionNumber={versionNumber}
          versionId={viewedVersion?.id}
          availableVersions={availableVersions}
        />
      </div>
    );
  }

  return (
    <div className="modal-info">
      <div className="modal-header">
        <div className="modal-title-content">
          <h2 className="modal-title">
            {removeBudgetCost(deck.name) || "Untitled Deck"}
          </h2>
          <div
            className="deck-hero-info"
            style={{
              "--hero-color-1": heroColor1,
              "--hero-color-2": heroColor2,
            }}
          >
            <span className="deck-hero">{deck.hero || "Unknown Hero"}</span>
            {deckSource && <span className="deck-source">{deckSource}</span>}
          </div>
        </div>
      </div>

      {versionSource && versionDeckId && (
        <DeckVersionSelect
          key={versionSelectorKey}
          source={versionSource}
          deckId={versionDeckId}
          selectedVersion={viewedVersion}
          onSelect={onSelectVersion}
          onVersionsLoaded={onVersionsLoaded}
          refreshKey={versionSelectorKey}
        />
      )}

      {canManageVersions && versionSource && versionDeckId && (
        <section className="modal-section deck-version-admin">
          <h3>Version management</h3>

          <button
            type="button"
            className="admin-save-button"
            disabled={versionActionLoading}
            onClick={onStartVersionDraft}
          >
            Create Historical Version
          </button>

          {viewedVersion && (
            <button
              type="button"
              className="admin-save-button"
              disabled={versionActionLoading}
              onClick={onRestoreVersion}
            >
              {versionActionLoading
                ? "Processing..."
                : `Restore Version ${viewedVersion.version_number}`}
            </button>
          )}

          {versionActionError && (
            <p className="admin-error">{versionActionError}</p>
          )}

          {versionActionMessage && (
            <p className="saved-deck-message">{versionActionMessage}</p>
          )}

          <p className="deck-version-help">
            Creating a historical version does not modify the live deck.
            Restoring a version replaces the live deck fields and saves the
            previous state to history.
          </p>
        </section>
      )}

      <DescriptionSection description={description} />

      {discordUser && collectionLoaded && userCollection.length > 0 && (
        <MissingCardsSection
          missingCards={missingCards}
          remainingCost={remainingCost}
        />
      )}

      <DeckMetadata
        deck={deck}
        tutorialUrl={tutorialUrl}
        youtubeEmbedUrl={youtubeEmbedUrl}
        isAdmin={isAdmin}
        ownerName={ownerName}
      />

      {isAdmin && (
        <section className="modal-section admin-cards-section">
          <h3>Cards</h3>

          <div className="admin-cards-value">
            {hasValue(deck.cards)
              ? formatCardsDisplay(deck.cards) || deck.cards
              : "No cards listed."}
          </div>
        </section>
      )}

      <DeckSuggestMessage
        show={showSuggestDeck && !isAdmin}
        suggestStatus={suggestStatus}
        suggestMessage={suggestMessage}
        suggestCooldown={suggestCooldown}
        suggestionId={suggestionId}
        isUserDeck={false}
      />
    </div>
  );
}

function DeckCardModal(props) {
  const {
    open,
    editing,
    deck,
    allCards,
    editModalRef,
    deckImage,
    editImage,
    imgError,
    setImgError,
    editImgError,
    setEditImgError,
    editImageFile,
    editImagePreview,
    handleEditImageFileChange,
    historicalEditImageFile,
    historicalEditImagePreview,
    historicalEditImgError,
    setHistoricalEditImgError,
    handleHistoricalEditImageFileChange,
    resetHistoricalEditImageState,
    isSaving,
    isAdmin,
    canEditDeck = false,
    canManageVersions = false,
    isOwner = true,
    onSharePermissions,
    copied,
    handleShare,
    showSuggestDeck,
    checkingLogin,
    suggesting,
    suggestStatus,
    handleSuggestDeck,
    deckHasImage,
    handleDownload,
    hideShare,
    isSavedDeck,
    handleRemoveSavedDeck,
    handleSaveDeck,
    savingDeck,
    deckSaved,
    saveMessage,
    heroColor1,
    heroColor2,
    startEditing,
    handleDelete,
    cancelEditing,
    handleEditSave,
    publishedDecks = [],
    suggestMessage,
    suggestCooldown,
    suggestionId,
    description,
    ownerName,
    dateLabel,
    onSave,
    handleEditComplete,
    setEditSavingLocal,
    closeModal,
    userCollection = [],
    collectionLoaded = false,
    discordUser = null,
    versionSource,
    requestedVersionId,
    onVersionUrlChange,
    versionDeckId: versionDeckIdProp,
    showDeckBuilderProfile = false,
    showPublicProfile = false,
    deckbuilderName = "",
    creatorName = "",
    profileSlug = "",
    deckSource = "",
    featuredLink = null,
  } = props;

  const [viewedVersion, setViewedVersion] = useState(null);
  const [versionSelectorKey, setVersionSelectorKey] = useState(0);
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [versionActionLoading, setVersionActionLoading] = useState(false);
  const [versionActionError, setVersionActionError] = useState("");
  const [versionActionMessage, setVersionActionMessage] = useState("");
  const [editingHistoricalVersion, setEditingHistoricalVersion] =
    useState(false);
  const [availableVersions, setAvailableVersions] = useState([]);

  const handleVersionsLoaded = useCallback((versions) => {
    setAvailableVersions(versions);
  }, []);

  useEffect(() => {
    if (!availableVersions.length) return;

    if (!requestedVersionId) {
      setViewedVersion((current) => (current ? null : current));
      return;
    }

    const matchingVersion = availableVersions.find(
      (version) =>
        String(version.version_number) === String(requestedVersionId),
    );

    if (matchingVersion) {
      setViewedVersion((current) =>
        String(current?.id) === String(matchingVersion.id)
          ? current
          : matchingVersion,
      );
    }
  }, [requestedVersionId, availableVersions]);
  const isEditingDisplayedDeck = editing || editingHistoricalVersion;
  const versionDeckId =
    versionDeckIdProp ??
    (versionSource === "user_deck"
      ? (deck.source_deck_id ?? deck.sourceDeckId ?? deck.id ?? deck.deckid)
      : (deck.source_deck_id ??
        deck.sourceDeckId ??
        deck.deckid ??
        deck.deckID ??
        deck.deckId ??
        deck.id));
  const viewingOldVersion = Boolean(viewedVersion);

  const displayDeck = useMemo(() => {
    if (!viewedVersion) {
      return deck;
    }

    const versionData = viewedVersion.data || {};

    return {
      ...deck,
      ...versionData,
      suggested_date: versionData.suggested_date ?? "",
      updated_date: versionData.updated_date ?? "",
    };
  }, [deck, viewedVersion]);

  const missingCards = useMemo(() => {
    if (!collectionLoaded || !discordUser) return [];
    return getMissingCards(displayDeck.cards, userCollection, allCards);
  }, [
    displayDeck.cards,
    userCollection,
    collectionLoaded,
    discordUser,
    allCards,
  ]);
  const remainingCost = useMemo(() => {
    return missingCards.reduce(
      (total, card) =>
        card.remainingCost === null ? total : total + card.remainingCost,
      0,
    );
  }, [missingCards]);
  const handleStartVersionDraft = () => {
    setVersionActionError("");
    setVersionActionMessage("");
    setShowVersionModal(true);
  };

  const handleCancelVersionDraft = () => {
    setShowVersionModal(false);
  };

  const handleUpdateVersion = async (version, payload) => {
    if (!version || !versionSource || !versionDeckId) {
      throw new Error("Unable to identify the historical version.");
    }

    setVersionActionLoading(true);
    setVersionActionError("");
    setVersionActionMessage("");

    try {
      const csrfToken = await ensureCsrfToken();
      const formData = new FormData();
      const { image_file, ...snapshot } = payload;

      formData.append("data", JSON.stringify(snapshot));

      if (image_file instanceof File) {
        formData.append("image_file", image_file);
      }

      const response = await fetch(
        `${API_BASE_URL}/tbotapp/deck-versions/${encodeURIComponent(
          versionSource,
        )}/${encodeURIComponent(versionDeckId)}/${version.id}/`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "X-CSRFToken": csrfToken,
          },
          body: formData,
        },
      );

      if (!response.ok) {
        throw new Error(
          await getApiErrorMessage(
            response,
            `Version update failed (${response.status}).`,
          ),
        );
      }

      const result = await response.json();
      const updatedVersion = result.version || (result.id ? result : null);

      if (!updatedVersion) {
        throw new Error("The server did not return an updated version.");
      }

      setViewedVersion(updatedVersion);
      onVersionUrlChange?.(updatedVersion.version_number);
      setVersionActionMessage("Historical version updated successfully.");
      setVersionSelectorKey((key) => key + 1);

      return updatedVersion;
    } catch (error) {
      setVersionActionError(error.message || "Unable to update this version.");
      throw error;
    } finally {
      setVersionActionLoading(false);
    }
  };

  const startHistoricalEditing = () => {
    if (!viewedVersion) return;

    resetHistoricalEditImageState?.();
    setVersionActionError("");
    setVersionActionMessage("");
    setEditingHistoricalVersion(true);
  };

  const cancelHistoricalEditing = () => {
    setEditingHistoricalVersion(false);
    setVersionActionError("");
    resetHistoricalEditImageState?.();
  };

  const handleDeleteHistoricalVersion = async () => {
    if (!viewedVersion || !versionSource || !versionDeckId) return;

    const confirmed = window.confirm(
      `Delete historical version ${viewedVersion.version_number}? This cannot be undone.`,
    );

    if (!confirmed) return;

    setVersionActionLoading(true);
    setVersionActionError("");
    setVersionActionMessage("");

    try {
      const csrfToken = await ensureCsrfToken();

      const response = await fetch(
        `${API_BASE_URL}/tbotapp/deck-versions/${encodeURIComponent(
          versionSource,
        )}/${encodeURIComponent(versionDeckId)}/${viewedVersion.id}/delete/`,
        {
          method: "DELETE",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "X-CSRFToken": csrfToken,
          },
        },
      );

      if (!response.ok) {
        throw new Error(
          await getApiErrorMessage(
            response,
            `Version deletion failed (${response.status}).`,
          ),
        );
      }

      resetHistoricalEditImageState?.();
      setViewedVersion(null);
      setEditingHistoricalVersion(false);
      setVersionSelectorKey((key) => key + 1);
      setVersionActionMessage("Historical version deleted successfully.");
    } catch (error) {
      setVersionActionError(
        error.message || "Unable to delete this historical version.",
      );
    } finally {
      setVersionActionLoading(false);
    }
  };

  const handleDisplayedEditComplete = (result) => {
    if (!result) return;

    if (viewingOldVersion) {
      setEditingHistoricalVersion(false);
      resetHistoricalEditImageState?.();
      setVersionActionError("");
      return;
    }

    handleEditComplete(result);
  };

  const handleSaveHistoricalVersion = () => {
    if (versionActionLoading || isSaving) return;

    editModalRef.current?.save();
  };

  const handleUploadVersion = async (payload) => {
    if (!versionSource || !versionDeckId) {
      throw new Error("Unable to identify the deck for version history.");
    }

    setVersionActionLoading(true);
    setVersionActionError("");
    setVersionActionMessage("");

    try {
      const csrfToken = await ensureCsrfToken();
      const formData = new FormData();
      const { image_file, ...snapshot } = payload;

      formData.append("data", JSON.stringify(snapshot));

      if (image_file instanceof File) {
        formData.append("image_file", image_file);
      }

      const response = await fetch(
        `${API_BASE_URL}/tbotapp/deck-versions/${encodeURIComponent(
          versionSource,
        )}/${encodeURIComponent(versionDeckId)}/upload/`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "X-CSRFToken": csrfToken,
          },
          body: formData,
        },
      );

      if (!response.ok) {
        throw new Error(
          await getApiErrorMessage(
            response,
            `Version upload failed (${response.status}).`,
          ),
        );
      }

      setShowVersionModal(false);
      setViewedVersion(null);
      setEditingHistoricalVersion(false);
      resetHistoricalEditImageState?.();
      setVersionActionMessage("Historical version uploaded successfully.");
      setVersionSelectorKey((key) => key + 1);
    } catch (error) {
      setVersionActionError(
        error.message || "Unable to upload this historical version.",
      );
      throw error;
    } finally {
      setVersionActionLoading(false);
    }
  };

  const handleRestoreVersion = async () => {
    if (!viewedVersion || !versionSource || !versionDeckId) return;

    const confirmed = window.confirm(
      `Restore all deck fields from version ${viewedVersion.version_number}?\n\nThe current deck state will be saved to version history first.`,
    );

    if (!confirmed) return;

    setVersionActionLoading(true);
    setVersionActionError("");
    setVersionActionMessage("");

    try {
      const csrfToken = await ensureCsrfToken();

      const response = await fetch(
        `${API_BASE_URL}/tbotapp/deck-versions/${encodeURIComponent(
          versionSource,
        )}/${encodeURIComponent(versionDeckId)}/${viewedVersion.id}/restore/`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "X-CSRFToken": csrfToken,
          },
        },
      );

      if (!response.ok) {
        throw new Error(
          await getApiErrorMessage(
            response,
            `Version restore failed (${response.status}).`,
          ),
        );
      }

      window.location.reload();
    } catch (error) {
      console.error("Unable to restore deck version:", error);
      setVersionActionError(error.message || "Unable to restore this version.");
    } finally {
      setVersionActionLoading(false);
    }
  };

  const handleSaveDisplayedDeck = (targetDeck, payload) => {
    if (viewingOldVersion) {
      return handleUpdateVersion(viewedVersion, payload);
    }

    return onSave(targetDeck, payload);
  };

  const handleDownloadDisplayedDeck = () => {
    if (!viewedVersion || !versionSource || !versionDeckId) {
      handleDownload();
      return;
    }

    const url =
      `${API_BASE_URL}/tbotapp/deck-versions/` +
      `${encodeURIComponent(versionSource)}/` +
      `${encodeURIComponent(versionDeckId)}/` +
      `${encodeURIComponent(viewedVersion.id)}/download/`;

    window.location.assign(url);
  };

  const tutorialUrl = toExternalUrl(displayDeck.deck_doc);
  const youtubeEmbedUrl = getYouTubeEmbedUrl(tutorialUrl);

  const handleSelectVersion = (version) => {
    resetHistoricalEditImageState?.();
    setEditingHistoricalVersion(false);
    setViewedVersion(version);
    setVersionActionError("");
    setVersionActionMessage("");
    setImgError(false);
    onVersionUrlChange?.(version?.version_number ?? null);
  };
  const handleClose = () => {
    resetHistoricalEditImageState?.();
    setEditingHistoricalVersion(false);
    setViewedVersion(null);
    setShowVersionModal(false);
    setVersionActionError("");
    setVersionActionMessage("");
    closeModal();
  };

  if (!open) return null;

  const displayedEditImage = viewingOldVersion
    ? historicalEditImagePreview || displayDeck.image || ""
    : editImage;

  const displayedEditImageFile = viewingOldVersion
    ? historicalEditImageFile
    : editImageFile;

  const displayedEditImageError = viewingOldVersion
    ? historicalEditImgError
    : editImgError;

  const displayedSetEditImageError = viewingOldVersion
    ? setHistoricalEditImgError
    : setEditImgError;

  const displayedEditImageChange = viewingOldVersion
    ? handleHistoricalEditImageFileChange
    : handleEditImageFileChange;

  return (
    <>
      <div className="modal-overlay">
        <dialog
          open
          className="modal"
          aria-label={
            isEditingDisplayedDeck
              ? `Edit ${displayDeck.name || "deck"}`
              : `Details for ${displayDeck.name || "deck"}`
          }
        >
          <button
            type="button"
            className="modal-close"
            onClick={handleClose}
            aria-label="Close details"
            disabled={isSaving || versionActionLoading}
          >
            ×
          </button>

          <div className="modal-scroll-content">
            <div className="modal-content">
              <DeckImagePanel
                editing={isEditingDisplayedDeck}
                deck={displayDeck}
                deckImage={viewedVersion ? displayDeck.image : deckImage}
                editImage={displayedEditImage}
                imgError={imgError}
                setImgError={setImgError}
                editImgError={displayedEditImageError}
                setEditImgError={displayedSetEditImageError}
                editImageFile={displayedEditImageFile}
                handleEditImageFileChange={displayedEditImageChange}
                isSaving={isSaving || versionActionLoading}
                isAdmin={isAdmin}
                canEditDeck={canEditDeck}
                featuredLink={featuredLink}
                copied={copied}
                handleShare={() =>
                  handleShare(viewingOldVersion ? viewedVersion : null)
                }
                showSuggestDeck={showSuggestDeck}
                checkingLogin={checkingLogin}
                suggesting={suggesting}
                suggestStatus={suggestStatus}
                handleSuggestDeck={handleSuggestDeck}
                deckHasImage={Boolean(
                  viewingOldVersion ? displayDeck.image : deckHasImage,
                )}
                isOwner={isOwner}
                onSharePermissions={onSharePermissions}
                handleDownload={
                  viewingOldVersion
                    ? handleDownloadDisplayedDeck
                    : handleDownload
                }
                hideShare={hideShare}
                isSavedDeck={isSavedDeck}
                handleRemoveSavedDeck={handleRemoveSavedDeck}
                handleSaveDeck={handleSaveDeck}
                publishedDecks={publishedDecks}
                savingDeck={savingDeck}
                deckSaved={deckSaved}
                saveMessage={saveMessage}
                startEditing={startEditing}
                handleDelete={handleDelete}
                cancelEditing={cancelEditing}
                handleEditSave={handleEditSave}
                creatorName={creatorName}
                dateLabel={dateLabel}
                viewingOldVersion={viewingOldVersion}
                startHistoricalEditing={startHistoricalEditing}
                handleDeleteHistoricalVersion={handleDeleteHistoricalVersion}
                cancelHistoricalEditing={cancelHistoricalEditing}
                handleSaveHistoricalVersion={handleSaveHistoricalVersion}
                viewedVersion={viewedVersion}
                canManageVersions={canManageVersions}
                showDeckBuilderProfile={showDeckBuilderProfile}
                showPublicProfile={showPublicProfile}
                deckbuilderName={deckbuilderName}
                profileSlug={profileSlug}
              />

              <DeckInfoPanel
                editing={isEditingDisplayedDeck}
                deck={displayDeck}
                allCards={allCards}
                editModalRef={editModalRef}
                onSave={handleSaveDisplayedDeck}
                handleEditComplete={handleDisplayedEditComplete}
                editImageFile={displayedEditImageFile}
                editImagePreview={
                  viewingOldVersion
                    ? historicalEditImagePreview || displayDeck.image || ""
                    : editImagePreview
                }
                setEditSavingLocal={setEditSavingLocal}
                description={
                  viewedVersion ? displayDeck.description : description
                }
                missingCards={missingCards}
                discordUser={discordUser}
                userCollection={userCollection}
                collectionLoaded={collectionLoaded}
                tutorialUrl={tutorialUrl}
                youtubeEmbedUrl={youtubeEmbedUrl}
                isAdmin={isAdmin}
                ownerName={ownerName}
                deckSource={deckSource}
                showSuggestDeck={showSuggestDeck}
                suggestStatus={suggestStatus}
                suggestMessage={suggestMessage}
                suggestCooldown={suggestCooldown}
                suggestionId={suggestionId}
                versionSource={versionSource}
                remainingCost={remainingCost}
                versionDeckId={versionDeckId}
                viewedVersion={viewedVersion}
                onSelectVersion={handleSelectVersion}
                versionSelectorKey={versionSelectorKey}
                versionActionLoading={versionActionLoading}
                versionActionError={versionActionError}
                versionActionMessage={versionActionMessage}
                onStartVersionDraft={handleStartVersionDraft}
                onRestoreVersion={handleRestoreVersion}
                heroColor1={heroColor1}
                heroColor2={heroColor2}
                isHistoricalVersion={viewingOldVersion}
                versionNumber={viewedVersion?.version_number}
                onVersionsLoaded={handleVersionsLoaded}
                availableVersions={availableVersions}
                canManageVersions={canManageVersions}
              />
            </div>
          </div>
        </dialog>
      </div>

      {canManageVersions && showVersionModal && (
        <AddDeckModal
          open={showVersionModal}
          allCards={allCards}
          isAdmin
          historicalVersion
          initialDeck={deck}
          onAdd={null}
          onCreateVersion={handleUploadVersion}
          onClose={handleCancelVersionDraft}
          onComplete={() => {}}
        />
      )}
    </>
  );
}

export default DeckCardModal;
