
function DeckCardAdminActions({
  editing,
  isSaving,
  isOwner = true,
  startEditing,
  handleDelete,
  cancelEditing,
  handleEditSave,
  onSharePermissions,
}) {
  return (
    <div className="admin-modal-actions">
      {!editing ? (
        <>
          <button
            type="button"
            className="admin-modal-edit"
            onClick={startEditing}
            disabled={isSaving}
          >
            Edit Deck
          </button>

          {isOwner && (
            <>
              <button
                type="button"
                className="share-edit-permissions-btn"
                onClick={onSharePermissions}
                disabled={isSaving}
              >
                Share Editing Permissions
              </button>

              <button
                type="button"
                className="admin-modal-delete"
                onClick={handleDelete}
                disabled={isSaving}
              >
                Delete Deck
              </button>
            </>
          )}
        </>
      ) : (
        <>
          <button
            type="button"
            className="admin-modal-edit"
            onClick={cancelEditing}
            disabled={isSaving}
          >
            Cancel
          </button>

          <button
            type="button"
            className="admin-modal-save"
            onClick={handleEditSave}
            disabled={isSaving}
          >
            {isSaving ? "Saving..." : "Save Changes"}
          </button>
        </>
      )}
    </div>
  );
}

export default DeckCardAdminActions;
