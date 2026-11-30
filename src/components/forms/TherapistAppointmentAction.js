"use client";

import { useActionState } from "react";
import { updateTherapistAppointment } from "@/app/actions/wellness";
import ActionMessage from "./ActionMessage";

export default function TherapistAppointmentAction({ appointmentId, status, label, variant = "primary" }) {
  const [state, action, pending] = useActionState(updateTherapistAppointment, {});
  return <form action={action} className="therapist-action-form"><input type="hidden" name="appointment_id" value={appointmentId}/><input type="hidden" name="status" value={status}/><button className={variant === "primary" ? "workspace-submit" : "text-action"} disabled={pending}>{pending ? "Saving..." : label}</button><ActionMessage state={state}/></form>;
}
