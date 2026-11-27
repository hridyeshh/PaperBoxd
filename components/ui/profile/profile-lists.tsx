"use client";

// The profile's Lists tab: collage cards (the Book page's "On lists" markup),
// with create for the owner and rename/delete on lists they own.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Edit, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/primitives/dialog";
import { Dropdown } from "@/components/ui/primitives/dropdown";
import { Input } from "@/components/ui/primitives/input";
import { Label } from "@/components/ui/primitives/label";
import { Switch } from "@/components/ui/primitives/switch";
import { Cover } from "@/components/ui/shared/cover";
import { EmptyState } from "@/components/ui/shared/empty-state";
import { Spinner } from "@/components/ui/shared/spinner";
import type { ReadingList } from "@/lib/mock/profileBooks";

export type ProfileList = ReadingList & { isPublic?: boolean };

type ListBook = {
  cover?: string;
  thumbnail?: string;
  volumeInfo?: { imageLinks?: { thumbnail?: string; smallThumbnail?: string; medium?: string; large?: string } };
};
const coverOf = (b: ListBook) =>
  b?.cover ||
  b?.thumbnail ||
  b?.volumeInfo?.imageLinks?.thumbnail ||
  b?.volumeInfo?.imageLinks?.smallThumbnail ||
  b?.volumeInfo?.imageLinks?.medium ||
  b?.volumeInfo?.imageLinks?.large ||
  null;

/** "Make this list secret" row, shared by create and edit. */
function SecretToggle({ id, checked, onChange }: { id: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div
      className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-secondary p-4"
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
    >
      <div className="min-w-0">
        <Label htmlFor={id} className="cursor-pointer text-sm font-medium">Make this list secret</Label>
        <p className="mt-1 text-xs text-muted-foreground">Only people you share the link with can see this list</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} onClick={(e) => e.stopPropagation()} />
    </div>
  );
}

function ListCard({
  list,
  canEdit,
  username,
  onChanged,
}: {
  list: ProfileList;
  canEdit: boolean;
  username: string;
  onChanged?: () => void;
}) {
  const [isDropdownOpen, setIsDropdownOpen] = React.useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false);
  const [editListName, setEditListName] = React.useState(list.title);
  const [editIsSecret, setEditIsSecret] = React.useState(false);
  const [isUpdating, setIsUpdating] = React.useState(false);

  // A saved list ("from @" in its description) belongs to someone else.
  const canEditList = canEdit && !list.description?.includes("from @");

  React.useEffect(() => {
    setEditListName(list.title);
    setEditIsSecret(false);
  }, [list.title]);

  const handleDeleteList = async () => {
    if (!list.id || isDeleting) return;
    try {
      setIsDeleting(true);
      const response = await fetch(`/api/users/${encodeURIComponent(username)}/lists/${list.id}`, { method: "DELETE" });
      if (response.ok) {
        toast.success("List deleted");
        setIsDeleteDialogOpen(false);
        onChanged?.();
      } else {
        const error = await response.json().catch(() => ({}));
        toast.error(error.error || "Failed to delete list");
      }
    } catch (err) {
      console.error("Error deleting list:", err);
      toast.error("Failed to delete list");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEditList = async () => {
    if (!list.id || !editListName.trim() || isUpdating) return;
    try {
      setIsUpdating(true);
      const response = await fetch(`/api/users/${encodeURIComponent(username)}/lists/${list.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: editListName.trim(), isPublic: !editIsSecret }),
      });
      if (response.ok) {
        toast.success("List updated");
        setIsEditDialogOpen(false);
        onChanged?.();
      } else {
        const error = await response.json().catch(() => ({}));
        toast.error(error.error || "Failed to update list");
      }
    } catch (err) {
      console.error("Error updating list:", err);
      toast.error("Failed to update list");
    } finally {
      setIsUpdating(false);
    }
  };

  const covers = ((list.books ?? []) as ListBook[]).map(coverOf).filter((c): c is string => !!c).slice(0, 4);
  const meta = [
    list.isPublic === false ? "Private" : null,
    `${list.booksCount} ${list.booksCount === 1 ? "book" : "books"}`,
    list.updatedAgo || null,
  ].filter(Boolean).join(" · ");

  return (
    <div className="group relative min-w-0">
      <Link href={`/u/${username}/lists/${list.id}`} className="block">
        <span className="cw-collage">
          {covers.map((c, i) => (
            <Cover key={i} src={c} title={list.title} alt="" sizes="120px" />
          ))}
        </span>
        <div className="cw-cap">
          <b>{list.title}</b>
          <span>{meta}</span>
        </div>
      </Link>

      {canEditList && (
        <div className="absolute right-3 top-3 z-10 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
          <Dropdown.Root isOpen={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
            <Dropdown.Trigger
              aria-label={`Options for ${list.title}`}
              className="grid size-9 place-items-center !rounded-full bg-card !p-0 shadow-[var(--shadow-cover)] hover:!bg-card"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              <MoreHorizontal className="size-4" />
            </Dropdown.Trigger>
            <Dropdown.Popover align="end">
              <Dropdown.Menu>
                <Dropdown.Item
                  label="Edit list name"
                  icon={Edit}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDropdownOpen(false);
                    setIsEditDialogOpen(true);
                  }}
                />
                <Dropdown.Separator />
                <Dropdown.Item
                  label="Delete list"
                  icon={Trash2}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDropdownOpen(false);
                    setIsDeleteDialogOpen(true);
                  }}
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive focus-visible:ring-destructive [&_svg]:text-destructive"
                />
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown.Root>
        </div>
      )}

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <div className="mb-2 grid size-12 place-items-center rounded-full bg-destructive/10">
            <AlertTriangle className="size-6 text-destructive" />
          </div>
          <DialogHeader className="text-left">
            <DialogTitle className="cw-h3">Delete list?</DialogTitle>
          </DialogHeader>
          <p className="text-sm leading-relaxed text-muted-foreground">
            This will permanently delete <span className="font-medium text-foreground">“{list.title}”</span> from your profile and remove it from anyone who saved it. This cannot be undone.
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button type="button" className="cw-btn cw-btn-line flex-1" onClick={() => setIsDeleteDialogOpen(false)} disabled={isDeleting}>
              Cancel
            </button>
            <button
              type="button"
              className="cw-btn flex-1 bg-destructive text-white disabled:opacity-60"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleDeleteList();
              }}
              disabled={isDeleting}
            >
              {isDeleting ? <Spinner /> : <Trash2 className="size-4" />}
              {isDeleting ? "Deleting…" : "Delete list"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-[90vw] rounded-3xl p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="cw-h3">Edit list</DialogTitle>
            <DialogDescription>Update your list name and privacy settings</DialogDescription>
          </DialogHeader>
          <div className="mt-2 space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`edit-list-name-${list.id}`} className="text-sm font-medium">List name</Label>
              <Input
                id={`edit-list-name-${list.id}`}
                placeholder="Name your list"
                value={editListName}
                onChange={(e) => setEditListName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && editListName.trim()) handleEditList();
                }}
                autoFocus
              />
            </div>
            <SecretToggle id={`edit-secret-${list.id}`} checked={editIsSecret} onChange={setEditIsSecret} />
            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <button type="button" className="cw-btn cw-btn-line flex-1" onClick={() => setIsEditDialogOpen(false)} disabled={isUpdating}>
                Cancel
              </button>
              <button
                type="button"
                className="cw-btn cw-btn-ink flex-1 disabled:opacity-50"
                onClick={handleEditList}
                disabled={isUpdating || !editListName.trim()}
              >
                {isUpdating && <Spinner />}
                {isUpdating ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ListsSection({
  lists,
  canEdit,
  username,
  onChanged,
}: {
  lists: ProfileList[];
  canEdit: boolean;
  username: string;
  /** Re-fetch after a create, rename or delete. */
  onChanged?: () => void;
}) {
  const router = useRouter();
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [listName, setListName] = React.useState("");
  const [isSecret, setIsSecret] = React.useState(false);
  const [isCreating, setIsCreating] = React.useState(false);

  const setCreateOpen = (open: boolean) => {
    setIsCreateOpen(open);
    if (!open) {
      setListName("");
      setIsSecret(false);
    }
  };

  const handleCreateList = async () => {
    if (!listName.trim() || !username || isCreating) return;
    try {
      setIsCreating(true);
      const response = await fetch(`/api/users/${encodeURIComponent(username)}/lists`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: listName.trim(), description: "", isPublic: !isSecret, books: [] }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || "Failed to create list");
      }
      const data = await response.json();
      const created = data?.list ?? data;
      const listId = created?._id ?? created?.id ?? created?.list_id ?? null;
      setCreateOpen(false);
      onChanged?.();
      // Open the new list when the backend returns its id.
      if (listId) router.push(`/u/${username}/lists/${listId}`);
      else console.warn("List created but response did not include an id:", data);
    } catch (error) {
      console.error("Failed to create list:", error);
      toast.error(error instanceof Error ? error.message : "Failed to create list");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="cw-fadeUp">
      <div className="mt-8 mb-7 flex items-center justify-between gap-4">
        <p className="text-[13.5px] text-muted-foreground">
          {canEdit ? "Your curated collections" : `${username}’s curated collections`}
        </p>
        {canEdit && (
          <button type="button" className="cw-btn cw-btn-line cw-btn-sm" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" /> New list
          </button>
        )}
      </div>

      {lists.length === 0 ? (
        <EmptyState
          title={canEdit ? "No lists yet" : "No public lists"}
          description={
            canEdit
              ? "A list is the one thing here you write for other people. Books that changed you, comfort reads, anything."
              : "This reader hasn’t published any lists yet."
          }
          actionLabel={canEdit ? "Make a list" : undefined}
          onAction={canEdit ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        <div className="cw-lists3">
          {lists.map((list) => (
            <ListCard key={list.id} list={list} canEdit={canEdit} username={username} onChanged={onChanged} />
          ))}
        </div>
      )}

      {canEdit && (
        <Dialog open={isCreateOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="w-[95vw] max-w-md rounded-3xl p-6 sm:w-full">
            <DialogHeader>
              <DialogTitle className="cw-h3">Create a list</DialogTitle>
            </DialogHeader>
            <span className="cw-collage mt-2" aria-hidden />
            <div className="mt-2 space-y-2">
              <Label htmlFor="list-name" className="text-sm font-medium">List name</Label>
              <Input
                id="list-name"
                placeholder="Name your list"
                value={listName}
                onChange={(e) => setListName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && listName.trim()) handleCreateList();
                }}
                autoFocus
              />
            </div>
            <SecretToggle id="secret-toggle" checked={isSecret} onChange={setIsSecret} />
            <button
              type="button"
              onClick={handleCreateList}
              disabled={!listName.trim() || isCreating}
              className="cw-btn cw-btn-ink mt-2 w-full disabled:opacity-50"
            >
              {isCreating && <Spinner />}
              {isCreating ? "Creating…" : "Create"}
            </button>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
