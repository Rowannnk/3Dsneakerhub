"use client";
import { deleteListing } from "../actions";

export function DeleteListing({ id, title }: { id: string; title: string }) {
  return (
    <form action={deleteListing} onSubmit={(e) => { if (!confirm(`Delete ${title}? Its photos and 3D preview are deleted too. You can't undo this.`)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="link">Delete</button>
    </form>
  );
}
