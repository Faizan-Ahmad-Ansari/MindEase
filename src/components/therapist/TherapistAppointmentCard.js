import Link from "next/link";
import { ArrowRight, UsersRound } from "lucide-react";
import TherapistAppointmentAction from "@/components/forms/TherapistAppointmentAction";
import SessionSummaryForm from "@/components/forms/SessionSummaryForm";

export default function TherapistAppointmentCard({ appointment, sharedPhone = "" }) {
  const appointmentId = appointment._id.toString();
  const isPending = appointment.status === "pending";
  const isAccepted = appointment.status === "confirmed";
  const canComplete = isAccepted && new Date(appointment.endsAt) <= new Date();

  return <article className="therapist-appointment">
    <div className="therapist-appointment-main">
      <div className="therapist-appointment-heading">
        <span className="patient-avatar-small"><UsersRound size={16}/></span>
        <div>
          <h3>{appointment.anonymousName}</h3>
          <p>{new Date(appointment.startsAt).toLocaleString()} <span>·</span> {appointment.durationMinutes} min</p>
        </div>
      </div>
      <span className={`status-pill status-${appointment.status}`}>{appointment.status}</span>
      {appointment.patientNote && <p className="patient-note">Patient note: {appointment.patientNote}</p>}
      {sharedPhone && <p className="patient-call-contact">Patient shared a call number: <a href={`tel:${sharedPhone}`}>{sharedPhone}</a></p>}
    </div>
    <div className="therapist-appointment-actions">
      {isPending && <>
        <Link className="text-action" href={`/consultation/${appointmentId}`}>Review request details <ArrowRight size={14}/></Link>
        <TherapistAppointmentAction appointmentId={appointmentId} status="confirmed" label="Accept request"/>
        <TherapistAppointmentAction appointmentId={appointmentId} status="rejected" label="Decline" variant="secondary"/>
      </>}
      {isAccepted && <>
        <Link className="workspace-submit" href={`/consultation/${appointmentId}`}>Open private chat <ArrowRight size={14}/></Link>
        {canComplete
          ? <TherapistAppointmentAction appointmentId={appointmentId} status="completed" label="Complete session" variant="secondary"/>
          : <span className="form-hint">Complete the session after its scheduled end time.</span>}
      </>}
    </div>
    {["confirmed", "completed"].includes(appointment.status) && <SessionSummaryForm appointmentId={appointmentId}/>}
  </article>;
}
