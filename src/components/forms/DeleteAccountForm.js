"use client";

import { useActionState } from "react";
import { deleteAccount } from "@/app/actions/account";
import ActionMessage from "./ActionMessage";

export default function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccount, {});
  return <details className="account-delete-details">
    <summary>Delete my account permanently</summary>
    <div className="account-delete-warning"><strong>This cannot be undone.</strong><p>This deletes your account, private wellness records, therapist profile, appointments, and related chats or session summaries.</p></div>
    <form action={action} className="workspace-form">
      <label>Current password<input name="password" type="password" autoComplete="current-password" required/></label>
      <label>Type DELETE to confirm<input name="confirmation" autoComplete="off" required/></label>
      <ActionMessage state={state}/>
      <button className="danger-submit" type="submit" disabled={pending}>{pending ? "Deleting account..." : "Permanently delete account"}</button>
    </form>
  </details>;
}
