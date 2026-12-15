
import { useEffect, useRef, useState } from "react";
import {
  API_BASE_URL,
  ensureCsrfToken,
  getApiErrorMessage,
} from "../../utils/api.js";
import "../../css/modals/shareDeckPermissionsModal.css";

function ShareDeckPermissionsModal({
  open,
  deckId,
  onClose,
  onCollaboratorsChange,
  searchEndpoint = "/tbotapp/user-decks/users/search/",
}) {
  const dialogRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [collaborators, setCollaborators] = useState([]);
  const [isOwner, setIsOwner] = useState(false);

  const [loadingCollaborators, setLoadingCollaborators] = useState(false);
  const [searching, setSearching] = useState(false);
  const [addingId, setAddingId] = useState(null);
  const [removingId, setRemovingId] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);

  const [error, setError] = useState("");
  const [searchError, setSearchError] = useState("");

  const collaboratorsUrl =
    `${API_BASE_URL}/tbotapp/user-decks/` +
    `${encodeURIComponent(deckId)}/collaborators/`;

  useEffect(() => {
    if (!open) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open || !deckId) return;

    let cancelled = false;

    const loadCollaborators = async () => {
      setLoadingCollaborators(true);
      setError("");
      setCollaborators([]);
      setIsOwner(false);
      setSearchQuery("");
      setSearchResults([]);
      setCurrentPage(1);
      setTotalPages(1);
      setTotalUsers(0);
      setSearchError("");

      try {
        const response = await fetch(collaboratorsUrl, {
          method: "GET",
          credentials: "include",
          headers: {
            Accept: "application/json",
          },
        });

        if (!response.ok) {
          throw new Error(
            await getApiErrorMessage(
              response,
              "Unable to load deck collaborators.",
            ),
          );
        }

        const result = await response.json();

        if (cancelled) return;

        setCollaborators(result.collaborators || []);
        setIsOwner(Boolean(result.is_owner));
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load deck collaborators.");
        }
      } finally {
        if (!cancelled) {
          setLoadingCollaborators(false);
        }
      }
    };

    void loadCollaborators();

    return () => {
      cancelled = true;
    };
  }, [open, deckId, collaboratorsUrl]);

  const fetchUsersPage = async (page, query = searchQuery) => {
    const url = new URL(searchEndpoint, API_BASE_URL);
    const trimmedQuery = query.trim();

    if (trimmedQuery) {
      url.searchParams.set("q", trimmedQuery);
    }

    url.searchParams.set("page", String(page));

    const response = await fetch(url.toString(), {
      method: "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(
        await getApiErrorMessage(response, "Unable to load Tbot users."),
      );
    }

    return response.json();
  };

  useEffect(() => {
    if (!open || !isOwner || loadingCollaborators) return;

    let cancelled = false;

    const timeout = window.setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      setSearchResults([]);
      setCurrentPage(1);
      setTotalPages(1);
      setTotalUsers(0);

      try {
        const result = await fetchUsersPage(1, searchQuery);

        if (cancelled) return;

        const existingIds = new Set(
          collaborators.map((user) => String(user.id)),
        );

        setSearchResults(
          (result.users || []).filter(
            (user) => !existingIds.has(String(user.id)),
          ),
        );

        const pagination = result.pagination || {};

        setCurrentPage(pagination.page || 1);
        setTotalPages(pagination.total_pages || 1);
        setTotalUsers(pagination.total_count || 0);
      } catch (err) {
        if (!cancelled) {
          setSearchResults([]);
          setSearchError(err.message || "Unable to load Tbot users.");
        }
      } finally {
        if (!cancelled) {
          setSearching(false);
        }
      }
    }, searchQuery.trim() ? 300 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [
    open,
    isOwner,
    loadingCollaborators,
    searchQuery,
    searchEndpoint,
    collaborators,
  ]);

  const handlePageChange = async (page) => {
    if (
      page < 1 ||
      page > totalPages ||
      page === currentPage ||
      searching
    ) {
      return;
    }

    setSearching(true);
    setSearchError("");
    setSearchResults([]);

    try {
      const result = await fetchUsersPage(page, searchQuery);

      const existingIds = new Set(
        collaborators.map((user) => String(user.id)),
      );

      setSearchResults(
        (result.users || []).filter(
          (user) => !existingIds.has(String(user.id)),
        ),
      );

      const pagination = result.pagination || {};

      setCurrentPage(pagination.page || page);
      setTotalPages(pagination.total_pages || totalPages);
      setTotalUsers(pagination.total_count || 0);
    } catch (err) {
      setSearchError(err.message || "Unable to load Tbot users.");
    } finally {
      setSearching(false);
    }
  };

  const handleAddCollaborator = async (user) => {
    if (!isOwner || addingId !== null || !user?.id) return;

    setAddingId(user.id);
    setError("");

    try {
      const csrfToken = await ensureCsrfToken();

      const response = await fetch(collaboratorsUrl, {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-CSRFToken": csrfToken,
        },
        body: JSON.stringify({
          profile_id: user.id,
        }),
      });

      if (!response.ok) {
        throw new Error(
          await getApiErrorMessage(
            response,
            "Unable to add this collaborator.",
          ),
        );
      }

      const result = await response.json();
      const addedUser = result.collaborator || user;

      setCollaborators((current) => {
        if (current.some((item) => String(item.id) === String(addedUser.id))) {
          return current;
        }

        return [...current, addedUser].sort((a, b) =>
          (a.display_name || a.username || "").localeCompare(
            b.display_name || b.username || "",
          ),
        );
      });

      setSearchResults((current) =>
        current.filter((item) => String(item.id) !== String(addedUser.id)),
      );

      onCollaboratorsChange?.();
    } catch (err) {
      setError(err.message || "Unable to add this collaborator.");
    } finally {
      setAddingId(null);
    }
  };

  const handleRemoveCollaborator = async (user) => {
    if (!isOwner || removingId !== null || !user?.id) return;

    setRemovingId(user.id);
    setError("");

    try {
      const csrfToken = await ensureCsrfToken();

      const response = await fetch(
        `${collaboratorsUrl}${encodeURIComponent(user.id)}/`,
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
            "Unable to remove this collaborator.",
          ),
        );
      }

      setCollaborators((current) =>
        current.filter((item) => String(item.id) !== String(user.id)),
      );

      onCollaboratorsChange?.();
    } catch (err) {
      setError(err.message || "Unable to remove this collaborator.");
    } finally {
      setRemovingId(null);
    }
  };

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      className="share-permissions-overlay"
      aria-label="Share editing permissions"
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
    >
      <div className="modal share-permissions-modal">
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close sharing permissions"
          disabled={addingId !== null || removingId !== null}
        >
          ×
        </button>

        <div className="share-permissions-content">
          <div className="share-permissions-header">
            <h2>Share Editing Permissions</h2>
            <p>
              Give other Tbot users permission to edit this deck. Changes made
              by collaborators will update the original deck.
            </p>
          </div>

          {error && (
            <p className="share-permissions-error" role="alert">
              {error}
            </p>
          )}

          {loadingCollaborators ? (
            <p className="share-permissions-loading">
              Loading collaborators...
            </p>
          ) : (
            <>
              {!isOwner && (
                <p className="share-permissions-notice">
                  Only the deck owner can manage editing permissions.
                </p>
              )}

              {isOwner && (
                <section className="share-permissions-search">
                  <h3>Add people</h3>

                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search Tbot users..."
                    aria-label="Search Tbot users"
                  />

                  {searching && (
                    <p className="share-permissions-loading">
                      Loading users...
                    </p>
                  )}

                  {searchError && (
                    <p className="share-permissions-error" role="alert">
                      {searchError}
                    </p>
                  )}

                  {!searching &&
                    !searchError &&
                    searchResults.length === 0 && (
                      <p className="share-permissions-empty">
                        {searchQuery.trim()
                          ? "No available users found."
                          : "No other Tbot users found."}
                      </p>
                    )}

                  {searchResults.length > 0 && (
                    <div className="share-permissions-user-list">
                      {searchResults.map((user) => (
                        <div className="share-permissions-user" key={user.id}>
                          <div className="share-permissions-user-info">
                            {user.avatar ? (
                              <img
                                src={user.avatar}
                                alt=""
                                className="share-permissions-avatar"
                              />
                            ) : (
                              <div className="share-permissions-avatar-placeholder">
                                {(user.display_name || user.username || "?")
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>
                            )}

                            <div>
                              <strong>
                                {user.display_name ||
                                  user.username ||
                                  "Tbot User"}
                              </strong>
                              {user.username && <span>@{user.username}</span>}
                            </div>
                          </div>

                          <button
                            type="button"
                            className="share-permissions-add"
                            onClick={() => handleAddCollaborator(user)}
                            disabled={addingId !== null || removingId !== null}
                          >
                            {String(addingId) === String(user.id)
                              ? "Adding..."
                              : "Add"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {!searching && totalUsers > 0 && (
                    <div className="share-permissions-pagination">
                      <button
                        type="button"
                        className="share-permissions-add"
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage <= 1}
                      >
                        Previous
                      </button>

                      <span>
                        Page {currentPage} of {totalPages}
                      </span>

                      <button
                        type="button"
                        className="share-permissions-add"
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage >= totalPages}
                      >
                        Next
                      </button>
                    </div>
                  )}

                  {!searching && totalUsers > 0 && (
                    <p className="share-permissions-loading">
                      Page {currentPage} of {totalPages} · {totalUsers} users
                    </p>
                  )}
                </section>
              )}

              <section className="share-permissions-collaborators">
                <h3>
                  <span>People with editing access</span>
                  <span className="share-permissions-count">
                    {collaborators.length}
                  </span>
                </h3>

                {collaborators.length === 0 ? (
                  <p className="share-permissions-empty">
                    No collaborators have been added yet.
                  </p>
                ) : (
                  <div className="share-permissions-user-list">
                    {collaborators.map((user) => (
                      <div className="share-permissions-user" key={user.id}>
                        <div className="share-permissions-user-info">
                          {user.avatar ? (
                            <img
                              src={user.avatar}
                              alt=""
                              className="share-permissions-avatar"
                            />
                          ) : (
                            <div className="share-permissions-avatar-placeholder">
                              {(user.display_name || user.username || "?")
                                .charAt(0)
                                .toUpperCase()}
                            </div>
                          )}

                          <div>
                            <strong>
                              {user.display_name ||
                                user.username ||
                                "Tbot User"}
                            </strong>
                            {user.username && <span>@{user.username}</span>}
                          </div>
                        </div>

                        {isOwner && (
                          <button
                            type="button"
                            className="share-permissions-remove"
                            onClick={() => handleRemoveCollaborator(user)}
                            disabled={removingId !== null || addingId !== null}
                          >
                            {String(removingId) === String(user.id)
                              ? "Removing..."
                              : "Remove"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          <div className="share-permissions-footer">
            <button
              type="button"
              className="admin-modal-edit"
              onClick={onClose}
              disabled={addingId !== null || removingId !== null}
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

export default ShareDeckPermissionsModal;
