import { CalendarClock, Phone, ShieldCheck, UserRound } from "lucide-react";

export default function PatientRequestProfile({ appointment, sharedProfile = null, sharedPhone = "" }) {
  return <aside className="patient-context-card">
    <div className="patient-context-heading">
      <span className="patient-context-icon"><UserRound size={17}/></span>
      <div><strong>Patient request profile</strong><small>Details shared for this consultation</small></div>
      <ShieldCheck className="patient-context-secure" size={17}/>
    </div>
    <div className="patient-context-identity">
      <span className="patient-context-avatar">{(sharedProfile?.displayName || appointment.anonymousName || "P").slice(0, 1).toUpperCase()}</span>
      <div>
        <strong>{sharedProfile?.displayName || appointment.anonymousName}</strong>
        {sharedProfile?.username
          ? <small>@{sharedProfile.username}</small>
          : <small>{sharedProfile ? "Profile shared" : "Anonymous profile"}</small>}
      </div>
    </div>
    {!sharedProfile && <p className="patient-context-private">The patient has kept their account name and username private. Their anonymous chat name is shown here.</p>}
    <div className="patient-context-details">
      <span><CalendarClock size={15}/>{new Date(appointment.startsAt).toLocaleString()} · {appointment.durationMinutes} min</span>
      {appointment.patientNote && <p><strong>Note for the therapist</strong>{appointment.patientNote}</p>}
      {sharedPhone && <span><Phone size={15}/><a href={`tel:${sharedPhone}`}>{sharedPhone}</a><small>Patient chose to share this number</small></span>}
    </div>
  </aside>;
}
