"use client";

import { useActionState } from "react";
import { createAppointment } from "@/app/actions/wellness";
import ActionMessage from "./ActionMessage";

export default function AppointmentForm({ therapists, selectedTherapist }) {
  const [state, action, pending] = useActionState(createAppointment, {});
  async function submit(formData) {
    const localStart = String(formData.get("starts_at") || "");
    if (localStart) formData.set("starts_at", new Date(localStart).toISOString());
    return action(formData);
  }
  return <form action={submit} className="workspace-form"><label>Therapist<select name="therapist_id" required defaultValue={selectedTherapist || ""}><option value="" disabled>Select a therapist</option>{therapists.map((therapist) => <option value={therapist.user_id} key={therapist.user_id}>{therapist.public_name} - {therapist.specialization}</option>)}</select></label><label>Date and time<input name="starts_at" type="datetime-local" required/></label><label>Note for your therapist (optional)<textarea name="patient_note" rows="3" maxLength="1000" placeholder="Share anything that may help prepare for your consultation."/></label><label className="checkbox-field"><input type="checkbox" name="share_phone"/> Share my phone number with this therapist so they can call me about this consultation</label><p className="form-hint">Your phone number stays private unless you choose to share it here. If shared, only the therapist for this consultation can see it after accepting your request.</p><p className="form-hint">Your chat uses an anonymous display name. The request stays pending until the therapist accepts it.</p><ActionMessage state={state}/><button className="workspace-submit" disabled={pending || !therapists.length}>{pending ? "Sending request..." : "Request consultation"}</button></form>;
}
