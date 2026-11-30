"use client";

import { useActionState } from "react";
import { sendConsultationMessage } from "@/app/actions/wellness";
import ActionMessage from "./ActionMessage";

export default function MessageForm({ appointmentId }) {
  const [state, action, pending] = useActionState(sendConsultationMessage, {});
  return <form action={action} className="thread-form"><input type="hidden" name="appointment_id" value={appointmentId}/><label className="sr-only" htmlFor={`message-${appointmentId}`}>Message</label><textarea id={`message-${appointmentId}`} name="body" rows="2" maxLength="4000" required placeholder="Write a message to your consultation partner"/><ActionMessage state={state}/><button className="workspace-submit" disabled={pending}>{pending ? "Sending..." : "Send message"}</button></form>;
}
