import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { API_BASE_URL } from "../../utils/api";
import ShareDeckPermissionsModal from "../modals/shareDeckPermissionsModal";
import {
  getHeroColors,
  getImageUrl,
  hasValue,
  getOwnerName,
  normalizeDeckShareValue,
  getDeckCardShareUrl,
  downloadDeckCard,
} from "../../utils/deckCardHelpers";

import { useDiscordLoginStatus } from "../../hooks/useDiscordLoginStatus";
import { useDeckSuggestion } from "../../hooks/useDeckSuggestion";

import AddDeckModal from "../modals/addDeckModal";
import DeckCardPreview from "../decks/deckCardPreview";
import DeckCardModal from "../decks/deckCardModal";

import "../../css/deck/deckListing.css";
import "../../css/deck/formControls.css";
import "../../css/deck/suggestUpdate.css";
import "../../css/deck/deckModal.css";

import { removeSavedDeck, saveDeck } from "../../utils/savedDecks";

function resolveDeckSource({ showSource, deckSource, isUserDeck, legacy }) {
  if (!showSource) return "";
  if (deckSource) return deckSource;
  if (isUserDeck) return "Public Deck";
  if (legacy) return "Legacy Deck";

  return "Tbot Deck";
}

function resolveSourceType(deck, legacy, isUserDeck) {
  let defaultSourceType = "deck";

  if (legacy) {
    defaultSourceType = "legacy";
  } else if (isUserDeck) {
    defaultSourceType = "user_deck";
  }

  return String(deck.source_type ?? deck.sourceType ?? defaultSourceType)
    .trim()
    .toLowerCase();
}

function resolveDeckId(deck, sourceType) {
  const sourceId = deck.source_deck_id ?? deck.sourceDeckId;

  if (sourceType === "user_deck") {
    return sourceId ?? deck.id ?? deck.deckid ?? "";
  }

  return sourceId ?? deck.deckid ?? deck.deckID ?? deck.deckId ?? deck.id ?? "";
}

function matchesDeckUrl(urlDeck, deckKey, shareDeckKey) {
  const normalizedUrlDeck = normalizeDeckShareValue(urlDeck);

  if (!normalizedUrlDeck) return false;

  return (
    normalizedUrlDeck === normalizeDeckShareValue(deckKey) ||
    normalizedUrlDeck === normalizeDeckShareValue(shareDeckKey)
  );
}

function getDeckModalAction({
  addMode,
  deckKey,
  isAdmin,
  urlDeck,
  shareDeckKey,
  autoOpen,
  randomOpen,
}) {
  if (addMode) return "open";
  if (!deckKey) return "close";
  if (isAdmin) return "none";
  if (matchesDeckUrl(urlDeck, deckKey, shareDeckKey)) return "open";

  return !autoOpen && !randomOpen ? "close" : "none";
}

function getCacheBustedImageUrl(image, updatedDate) {
  const imageUrl = getImageUrl(image);

  if (!imageUrl || imageUrl.startsWith("blob:") || !updatedDate) {
    return imageUrl;
  }

  try {
    const url = new URL(imageUrl, window.location.origin);
    url.searchParams.set("v", updatedDate);

    return url.toString();
  } catch {
    return imageUrl;
  }
}

function shouldCloseDeckModal(event, editSavingLocal, editSaving) {
  return event.key === "Escape" && !editSavingLocal && !editSaving;
}

function DeckCard({
  decklist,
  deckSource,
  admin = false,
  adminMode = false,
  addMode = false,
  adminForm = false,
  onDelete,
  onSave,
  onAdd,
  onComplete,
  onRemoveSaved,
  randomOpenKey = 0,
  onRandomOpen,
  editSaving = false,
  allCards = [],
  publishedDecks = [],
  userCollection = [],
  collectionLoaded = false,
  discordUser = null,
  featuredLink = null,
  profileSlug = "",
  deckbuilderName = "",
  profileIsPublic = null,
  autoOpen = false,
  legacy = false,
  decklists = false,
  deckbuilder = false,
  showSuggestDeck = false,
  isUserDeck = false,
  isSavedDeck = false,
  savedDeckTab = false,
  hideShare = false,
  versionSource,
  isOwner: isOwnerProp,
  hidePublicProfile = false,
  showSource = false,
  canManageVersions: canManageVersionsProp = false,
}) {
  const deck = decklist ?? {};

  const isAdmin = admin || adminMode;

  const isOwner = isOwnerProp ?? isAdmin;

  const canEditDeck =
    isAdmin || (isUserDeck && (isOwner || deck.is_collaborator));

  const canManageVersions =
    isAdmin || (isUserDeck && canManageVersionsProp && canEditDeck);

  const [heroColor1, heroColor2] = getHeroColors(deck.hero);

  const sourceType = resolveSourceType(deck, legacy, isUserDeck);

  const resolvedVersionSource =
    versionSource ?? (sourceType === "decklist" ? "deck" : sourceType);

  const sourceDeckId = resolveDeckId(deck, sourceType);
  const deckId = sourceDeckId;
  const versionDeckId = resolveDeckId(deck, resolvedVersionSource);

  const resolvedDeckSource = resolveDeckSource({
    showSource,
    deckSource,
    isUserDeck,
    legacy,
  });

  const deckKey = String(deckId || deck.name || "").trim();

  const deckName = String(deck.name || "deck")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .replace(/-$/, "");

  const shareDeckKey = deckName ? `${deckName}-${deckKey}` : deckKey;

  const [searchParams, setSearchParams] = useSearchParams();

  const [open, setOpen] = useState(addMode);
  const [editing, setEditing] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sharePermissionsOpen, setSharePermissionsOpen] = useState(false);
  const [editImageFile, setEditImageFile] = useState(null);
  const [editImagePreview, setEditImagePreview] = useState("");
  const [editImgError, setEditImgError] = useState(false);

  const [historicalEditImageFile, setHistoricalEditImageFile] = useState(null);
  const [historicalEditImagePreview, setHistoricalEditImagePreview] =
    useState("");
  const [historicalEditImgError, setHistoricalEditImgError] = useState(false);

  const [editSavingLocal, setEditSavingLocal] = useState(false);
  const [savingDeck, setSavingDeck] = useState(false);
  const [deckSaved, setDeckSaved] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [randomOpen, setRandomOpen] = useState(false);

  const editModalRef = useRef(null);
  const lastRandomOpenKey = useRef(0);

  const { isLoggedIn, setIsLoggedIn, checkingLogin } = useDiscordLoginStatus();

  const {
    suggesting,
    suggestStatus,
    suggestMessage,
    suggestCooldown,
    suggestionId,
    handleSuggestDeck,
  } = useDeckSuggestion({
    showSuggestDeck,
    deckId,
    isLoggedIn,
    setIsLoggedIn,
  });

  const deckImage = getCacheBustedImageUrl(deck.image, deck.updated_date);

  const description = hasValue(deck.description)
    ? deck.description
    : "No description available.";

  const ownerName = getOwnerName(deck);

  useEffect(() => {
    const action = getDeckModalAction({
      addMode,
      deckKey,
      isAdmin,
      urlDeck: searchParams.get("deck"),
      shareDeckKey,
      autoOpen,
      randomOpen,
    });

    if (action === "open") {
      setOpen(true);
      setEditing(false);
    } else if (action === "close") {
      setOpen(false);
      setEditing(false);
    }
  }, [
    searchParams,
    deckKey,
    shareDeckKey,
    addMode,
    autoOpen,
    randomOpen,
    isAdmin,
  ]);

  useEffect(() => {
    setImgError(false);
  }, [deck.image]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event) => {
      if (shouldCloseDeckModal(event, editSavingLocal, editSaving)) {
        closeModal();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, editSavingLocal, editSaving]);

  useEffect(() => {
    if (!editing) return;

    setEditImgError(false);

    if (!editImageFile) {
      setEditImagePreview(deck.image ?? "");
    }
  }, [editing, deck.image, editImageFile]);

  useEffect(() => {
    if (randomOpenKey <= 0 || lastRandomOpenKey.current === randomOpenKey) {
      return;
    }

    lastRandomOpenKey.current = randomOpenKey;
    setRandomOpen(true);
    setOpen(true);
    setEditing(false);
    onRandomOpen?.();
  }, [randomOpenKey, onRandomOpen]);

  const openModal = () => {
    if (addMode) {
      setOpen(true);
      return;
    }

    setOpen(true);
    setEditing(false);

    if (isAdmin || autoOpen || !deckKey) {
      return;
    }

    const next = new URLSearchParams();

    next.set("deck", shareDeckKey);

    if (savedDeckTab) {
      next.set("tab", "saved");
    }

    setSearchParams(next);
  };

  const closeModal = () => {
    if (editSavingLocal || editSaving) {
      return;
    }

    if (addMode) {
      setOpen(false);
      onComplete?.(null);
      return;
    }

    setOpen(false);
    setEditing(false);
    setEditImageFile(null);
    setEditImagePreview("");
    setEditImgError(false);
    setRandomOpen(false);

    const currentDeck = searchParams.get("deck");
    const currentVersion = searchParams.get("version");

    const shouldRemoveDeck =
      !isAdmin &&
      !autoOpen &&
      currentDeck &&
      matchesDeckUrl(currentDeck, deckKey, shareDeckKey);

    if (shouldRemoveDeck || currentVersion) {
      const next = new URLSearchParams(searchParams);

      if (shouldRemoveDeck) {
        next.delete("deck");

        if (savedDeckTab) {
          next.delete("tab");
        }
      }

      next.delete("version");

      setSearchParams(next);
    }
  };

  const handleVersionUrlChange = (versionNumber) => {
    const next = new URLSearchParams(searchParams);

    if (versionNumber) {
      next.set("version", String(versionNumber));
    } else {
      next.delete("version");
    }

    setSearchParams(next);
  };

  const handleSaveDeck = async () => {
    if (isSavedDeck || checkingLogin) return;

    if (!isLoggedIn) {
      setSaveMessage("Please log in with Discord to save decks.");
      return;
    }

    if (!deckId || savingDeck || deckSaved) return;

    setSavingDeck(true);
    setSaveMessage("");

    try {
      const result = await saveDeck(sourceType, deckId);

      setDeckSaved(true);
      setSaveMessage(
        result.message || `${deck.name || "Deck"} was saved to your profile.`,
      );
    } catch (error) {
      console.error("Unable to save deck:", error);
      setSaveMessage(error.message || "Unable to save deck.");
    } finally {
      setSavingDeck(false);
    }
  };

  const handleRemoveSavedDeck = async () => {
    if (!isSavedDeck || checkingLogin) return;

    if (!isLoggedIn) {
      setSaveMessage("Please log in with Discord to remove saved decks.");
      return;
    }

    if (!deckId || savingDeck) return;

    setSavingDeck(true);
    setSaveMessage("");

    try {
      await removeSavedDeck(sourceType, deckId);

      setSaveMessage(
        `${deck.name || "Deck"} was removed from your saved decks.`,
      );

      onRemoveSaved?.(deck);
    } catch (error) {
      console.error("Unable to remove saved deck:", error);
      setSaveMessage(error.message || "Unable to remove saved deck.");
    } finally {
      setSavingDeck(false);
    }
  };

  const resetEditImageState = () => {
    setEditImageFile(null);
    setEditImagePreview(deck.image ?? "");
    setEditImgError(false);
  };

  const isSaving = editSavingLocal || editSaving;

  const startEditing = () => {
    if (!canEditDeck || isSaving) return;

    setEditImageFile(null);
    setEditImagePreview(deck.image ?? "");
    setEditImgError(false);
    setEditing(true);
  };

  const cancelEditing = () => {
    if (isSaving) return;

    resetEditImageState();
    setEditing(false);
  };

  const handleEditImageFileChange = (event) => {
    const file = event.target.files?.[0] || null;

    setEditImgError(false);

    if (!file?.type?.startsWith("image/")) {
      event.target.value = file ? "" : event.target.value;

      setEditImageFile(null);
      setEditImagePreview(deck.image ?? "");
      return;
    }

    const previewUrl = URL.createObjectURL(file);

    setEditImageFile(file);
    setEditImagePreview(previewUrl);
  };

  const resetHistoricalEditImageState = () => {
    if (historicalEditImagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(historicalEditImagePreview);
    }

    setHistoricalEditImageFile(null);
    setHistoricalEditImagePreview("");
    setHistoricalEditImgError(false);
  };

  const handleHistoricalEditImageFileChange = (event) => {
    const file = event.target.files?.[0] || null;

    setHistoricalEditImgError(false);

    if (!file) {
      setHistoricalEditImageFile(null);
      setHistoricalEditImagePreview("");
      return;
    }

    if (!file.type.startsWith("image/")) {
      event.target.value = "";
      setHistoricalEditImageFile(null);
      setHistoricalEditImagePreview("");
      setHistoricalEditImgError(true);
      return;
    }

    setHistoricalEditImagePreview((previousPreview) => {
      if (previousPreview.startsWith("blob:")) {
        URL.revokeObjectURL(previousPreview);
      }

      return URL.createObjectURL(file);
    });

    setHistoricalEditImageFile(file);
  };

  const handleEditSave = async () => {
    if (!editModalRef.current?.save) {
      console.error("EditDeckModal save method is unavailable.");
      return;
    }

    try {
      await editModalRef.current.save();
    } catch (error) {
      console.error("Unable to save deck:", error);
    }
  };

  const handleDelete = () => {
    onDelete?.(deck);
  };

  const handleShare = async (version = null) => {
    if (isAdmin || !deckKey) return;

    const shareUrl = getDeckCardShareUrl({
      deck,
      deckKey,
      shareDeckKey,
      sourceDeckId,
      sourceType,
      profileSlug,
      profileIsPublic,
      isSavedDeck,
      isUserDeck,
      legacy,
      decklists,
      deckbuilder,
    });

    if (!shareUrl) return;

    if (version?.version_number) {
      shareUrl.searchParams.set("version", String(version.version_number));
    } else {
      shareUrl.searchParams.delete("version");
    }

    try {
      await navigator.clipboard.writeText(shareUrl.toString());

      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (error) {
      console.error("Failed to copy link", error);
    }
  };

  const handleDownload = () => {
    console.log("Download clicked", {
      deck,
      isSavedDeck,
      isUserDeck,
      legacy,
    });

    downloadDeckCard({
      deck,
      isSavedDeck,
      isUserDeck,
      legacy,
      apiBaseUrl: API_BASE_URL,
    });
  };

  const handleAddComplete = (result) => {
    onComplete?.(result);

    if (result) {
      setOpen(false);
    }
  };

  const handleEditComplete = (result) => {
    if (!result) return;

    resetEditImageState();
    setEditing(false);
  };

  if (addMode && !open) return null;

  if (addMode) {
    return (
      <AddDeckModal
        open={open}
        allCards={allCards}
        onAdd={onAdd}
        onClose={closeModal}
        onComplete={handleAddComplete}
        isAdmin={adminForm}
      />
    );
  }

  const editImage = getCacheBustedImageUrl(editImagePreview, deck.updated_date);

  const dateLabel =
    !isUserDeck && (decklists || deckbuilder || legacy || admin)
      ? "Suggested on"
      : "Added on";

  return (
    <>
      <DeckCardPreview
        deck={deck}
        deckImage={deckImage}
        imgError={imgError}
        setImgError={setImgError}
        heroColor1={heroColor1}
        heroColor2={heroColor2}
        isSavedDeck={isSavedDeck}
        showSource={showSource}
        isAdmin={isAdmin}
        ownerName={ownerName}
        onOpen={openModal}
        allCards={allCards}
        userCollection={userCollection}
        collectionLoaded={collectionLoaded}
        discordUser={discordUser}
      />

      <DeckCardModal
        open={open}
        editing={editing}
        deck={deck}
        allCards={allCards}
        editModalRef={editModalRef}
        deckImage={deckImage}
        editImage={editImage}
        imgError={imgError}
        publishedDecks={publishedDecks}
        setImgError={setImgError}
        editImgError={editImgError}
        setEditImgError={setEditImgError}
        editImageFile={editImageFile}
        editImagePreview={editImagePreview}
        featuredLink={featuredLink}
        handleEditImageFileChange={handleEditImageFileChange}
        isSaving={isSaving}
        isAdmin={isAdmin}
        canEditDeck={canEditDeck}
        isOwner={isOwner}
        onSharePermissions={() => setSharePermissionsOpen(true)}
        canManageVersions={canManageVersions}
        copied={copied}
        showDeckBuilderProfile={decklists && !deckbuilder}
        showPublicProfile={isUserDeck && !isSavedDeck && !hidePublicProfile}
        deckbuilderName={deckbuilderName}
        profileSlug={decklist?.profile_slug || ""}
        deckSource={resolvedDeckSource}
        heroColor1={heroColor1}
        heroColor2={heroColor2}
        creatorName={
          decklist?.display_name ||
          decklist?.creator_name ||
          decklist?.creator ||
          "Creator"
        }
        handleShare={handleShare}
        showSuggestDeck={showSuggestDeck}
        checkingLogin={checkingLogin}
        suggesting={suggesting}
        suggestStatus={suggestStatus}
        handleSuggestDeck={handleSuggestDeck}
        deckHasImage={hasValue(deck.image)}
        handleDownload={handleDownload}
        hideShare={hideShare}
        isSavedDeck={isSavedDeck}
        handleRemoveSavedDeck={handleRemoveSavedDeck}
        handleSaveDeck={handleSaveDeck}
        savingDeck={savingDeck}
        deckSaved={deckSaved}
        saveMessage={saveMessage}
        startEditing={startEditing}
        handleDelete={handleDelete}
        cancelEditing={cancelEditing}
        handleEditSave={handleEditSave}
        suggestMessage={suggestMessage}
        suggestCooldown={suggestCooldown}
        suggestionId={suggestionId}
        description={description}
        ownerName={ownerName}
        dateLabel={dateLabel}
        onSave={onSave}
        handleEditComplete={handleEditComplete}
        setEditSavingLocal={setEditSavingLocal}
        closeModal={closeModal}
        userCollection={userCollection}
        collectionLoaded={collectionLoaded}
        discordUser={discordUser}
        versionSource={resolvedVersionSource}
        requestedVersionId={searchParams.get("version")}
        onVersionUrlChange={handleVersionUrlChange}
        historicalEditImageFile={historicalEditImageFile}
        historicalEditImagePreview={historicalEditImagePreview}
        historicalEditImgError={historicalEditImgError}
        setHistoricalEditImgError={setHistoricalEditImgError}
        handleHistoricalEditImageFileChange={
          handleHistoricalEditImageFileChange
        }
        versionDeckId={versionDeckId}
        resetHistoricalEditImageState={resetHistoricalEditImageState}
      />
      <ShareDeckPermissionsModal
        open={sharePermissionsOpen}
        deckId={deckId}
        onClose={() => setSharePermissionsOpen(false)}
      />
    </>
  );
}

export default DeckCard;
