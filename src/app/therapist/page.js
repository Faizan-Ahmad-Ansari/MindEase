import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowRight, CalendarDays, MessageCircle, Sparkles, UsersRound } from "lucide-react";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import SessionSummaryForm from "@/components/forms/SessionSummaryForm";
import TherapistAppointmentAction from "@/components/forms/TherapistAppointmentAction";
import TherapistCalendar from "@/components/therapist/TherapistCalendar";
import { getCurrentUser, homeForUser } from "@/lib/access";
import connectToDatabase from "@/lib/mongodb";
import Appointment from "@/models/Appointment";
import TherapistProfile from "@/models/TherapistProfile";
import User from "@/models/User";
import RouteLoading from "@/components/ui/RouteLoading";

export default function TherapistPage() {
  return <Suspense fallback={<RouteLoading/>}><TherapistContent/></Suspense>;
}

async function TherapistContent() {
  const user = await getCurrentUser();
  if (user.role !== "therapist") redirect(homeForUser(user));
  await connectToDatabase();

  const [profile, appointments] = await Promise.all([
    TherapistProfile.findOne({ userId: user.id }).lean(),
    Appointment.find({ therapistId: user.id }).sort({ startsAt: -1 }).limit(50).lean(),
  ]);
  const pending = appointments.filter((appointment) => appointment.status === "pending");
  const accepted = appointments.filter((appointment) => appointment.status === "confirmed");
  const dateKeyInTherapistTimeZone = (date) => {
    const parts = new Intl.DateTimeFormat("en", {
      timeZone: user.timezone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `${values.year}-${values.month}-${values.day}`;
  };
  const todayKey = dateKeyInTherapistTimeZone(new Date());
  const todayAppointments = accepted.filter((appointment) => dateKeyInTherapistTimeZone(appointment.startsAt) === todayKey);
  const calendarAppointments = accepted.map((appointment) => ({
    id: appointment._id.toString(),
    patientName: appointment.anonymousName,
    startsAt: appointment.startsAt.toISOString(),
    durationMinutes: appointment.durationMinutes,
    status: appointment.status,
  }));
  const history = appointments.filter((appointment) => ["completed", "cancelled", "rejected"].includes(appointment.status));
  const shareablePatientIds = accepted.filter((appointment) => appointment.sharePhoneWithTherapist).map((appointment) => appointment.patientId);
  const patientsWithSharedPhone = shareablePatientIds.length
    ? await User.find({ _id: { $in: shareablePatientIds } }).select("_id phoneNumber").lean()
    : [];
  const phoneByPatientId = new Map(patientsWithSharedPhone.map((patient) => [
    patient._id.toString(), /^\+[1-9]\d{7,14}$/.test(patient.phoneNumber || "") ? patient.phoneNumber : "",
  ]));

  const renderAppointment = (appointment) => {
    const sharedPhone = appointment.status === "confirmed" && appointment.sharePhoneWithTherapist
      ? phoneByPatientId.get(appointment.patientId.toString())
      : "";
    return <article className="therapist-appointment" key={appointment._id.toString()}>
      <div className="therapist-appointment-main">
        <div className="therapist-appointment-heading"><span className="patient-avatar-small"><UsersRound size={16}/></span><div><h3>{appointment.anonymousName}</h3><p>{new Date(appointment.startsAt).toLocaleString()} <span>·</span> {appointment.durationMinutes} min</p></div></div>
        <span className={`status-pill status-${appointment.status}`}>{appointment.status}</span>
        {sharedPhone && <p className="patient-call-contact">Patient shared a call number: <a href={`tel:${sharedPhone}`}>{sharedPhone}</a></p>}
      </div>
      <div className="therapist-appointment-actions">
        {appointment.status === "pending" && <><Link className="text-action" href={`/consultation/${appointment._id}`}>Review request details</Link><TherapistAppointmentAction appointmentId={appointment._id.toString()} status="confirmed" label="Accept request"/><TherapistAppointmentAction appointmentId={appointment._id.toString()} status="rejected" label="Decline" variant="secondary"/></>}
        {appointment.status === "confirmed" && <><Link className="workspace-submit" href={`/consultation/${appointment._id}`}>Open private chat <ArrowRight size={14}/></Link><TherapistAppointmentAction appointmentId={appointment._id.toString()} status="completed" label="Complete session" variant="secondary"/></>}
      </div>
      {["confirmed", "completed"].includes(appointment.status) && <SessionSummaryForm appointmentId={appointment._id.toString()}/>}
    </article>;
  };

  const publicName = profile?.publicName || user.name;
  const profileIsReady = Boolean(profile?.specialization);
  const acceptingBookings = profile?.acceptingBookings !== false;
  const completedCount = history.filter((appointment) => appointment.status === "completed").length;
  return <WorkspaceShell therapistNav title="Therapist dashboard" subtitle="A clear view of your requests, conversations, and sessions.">
    <div className="therapist-dashboard">
      <section className="therapist-welcome-panel">
        <div className="therapist-welcome-copy">
          <span className="therapist-welcome-kicker"><Sparkles size={14}/> YOUR PRACTICE</span>
          <div className="therapist-welcome-person"><span className="therapist-avatar-large">{publicName.slice(0, 1).toUpperCase()}</span><div><h2>Welcome, {publicName}</h2><p>{profile?.specialization || "Complete your profile to introduce your practice."}</p></div></div>
          <div className="therapist-welcome-actions"><Link className="therapist-light-button" href="/therapist/profile">Manage public profile <ArrowRight size={14}/></Link><Link className="therapist-quiet-link" href="/messages"><MessageCircle size={15}/> Patient chats</Link></div>
        </div>
        <div className={`therapist-booking-status ${acceptingBookings && profileIsReady ? "is-open" : "is-paused"}`}><span/><div><strong>{acceptingBookings && profileIsReady ? "Accepting requests" : "Profile needs attention"}</strong><small>{acceptingBookings && profileIsReady ? "Your listing is visible to patients" : "Complete your profile or turn bookings on"}</small></div></div>
      </section>

      <div className="therapist-metrics" aria-label="Practice overview">
        <article className="therapist-metric-card"><span className="therapist-metric-icon metric-pending"><UsersRound size={18}/></span><div><small>New requests</small><strong>{pending.length}</strong></div><Link href="/therapist/requests" aria-label="View new requests"><ArrowRight size={15}/></Link></article>
        <article className="therapist-metric-card"><span className="therapist-metric-icon metric-sessions"><CalendarDays size={18}/></span><div><small>Accepted sessions</small><strong>{accepted.length}</strong></div><Link href="/therapist/sessions" aria-label="View accepted sessions"><ArrowRight size={15}/></Link></article>
        <article className="therapist-metric-card"><span className="therapist-metric-icon metric-completed"><Sparkles size={18}/></span><div><small>Completed sessions</small><strong>{completedCount}</strong></div><a href="#history" aria-label="View session history"><ArrowRight size={15}/></a></article>
      </div>

      <div className="therapist-dashboard-grid">
        <section id="requests" className="workspace-card therapist-dashboard-panel">
          <div className="therapist-panel-heading"><div><span className="workspace-kicker">NEEDS YOUR REVIEW</span><h2>New requests</h2></div><span className="therapist-count-badge">{pending.length}</span></div>
          {pending.length ? <div className="entry-list">{pending.map(renderAppointment)}</div> : <div className="therapist-empty-state"><span className="therapist-empty-icon"><UsersRound size={20}/></span><h3>You&apos;re all caught up</h3><p>New consultation requests will appear here.</p></div>}
        </section>

        <section id="sessions" className="workspace-card therapist-dashboard-panel">
          <div className="therapist-panel-heading"><div><span className="workspace-kicker">TODAY&apos;S SCHEDULE</span><h2>Today&apos;s sessions</h2></div><span className="therapist-count-badge calm-count">{todayAppointments.length}</span></div>
          {todayAppointments.length ? <div className="entry-list">{todayAppointments.map(renderAppointment)}</div> : <div className="therapist-empty-state"><span className="therapist-empty-icon"><CalendarDays size={20}/></span><h3>No sessions scheduled today</h3><p>Your confirmed sessions for today will appear here.</p></div>}
        </section>
      </div>

      <div className="therapist-calendar-history-grid">
        <TherapistCalendar appointments={calendarAppointments}/>
        <section id="history" className="workspace-card therapist-history-card">
          <div className="therapist-panel-heading"><div><span className="workspace-kicker">PAST CONSULTATIONS</span><h2>Session history</h2></div></div>
          {history.length ? <div className="entry-list">{history.map(renderAppointment)}</div> : <p className="empty-copy">Completed, cancelled, and declined appointments will appear here.</p>}
        </section>
      </div>
    </div>
  </WorkspaceShell>;
}
