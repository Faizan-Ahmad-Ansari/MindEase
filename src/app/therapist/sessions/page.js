import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CalendarDays, Clock3 } from "lucide-react";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import TherapistAppointmentCard from "@/components/therapist/TherapistAppointmentCard";
import RouteLoading from "@/components/ui/RouteLoading";
import { getCurrentUser, homeForUser } from "@/lib/access";
import connectToDatabase from "@/lib/mongodb";
import Appointment from "@/models/Appointment";
import User from "@/models/User";

export default function TherapistSessionsPage() {
  return <Suspense fallback={<RouteLoading/>}><TherapistSessionsContent/></Suspense>;
}

async function TherapistSessionsContent() {
  const user = await getCurrentUser();
  if (user.role !== "therapist") redirect(homeForUser(user));
  await connectToDatabase();

  const appointments = await Appointment.find({ therapistId: user.id, status: { $in: ["confirmed", "completed"] } })
    .sort({ startsAt: -1 }).limit(100).lean();
  const confirmed = appointments.filter((appointment) => appointment.status === "confirmed");
  const completed = appointments.filter((appointment) => appointment.status === "completed");
  const sharedPatientIds = confirmed.filter((appointment) => appointment.sharePhoneWithTherapist).map((appointment) => appointment.patientId);
  const sharedPatients = sharedPatientIds.length
    ? await User.find({ _id: { $in: sharedPatientIds } }).select("_id phoneNumber").lean()
    : [];
  const phoneByPatientId = new Map(sharedPatients.map((patient) => [
    patient._id.toString(), /^\+[1-9]\d{7,14}$/.test(patient.phoneNumber || "") ? patient.phoneNumber : "",
  ]));

  const renderAppointment = (appointment) => <TherapistAppointmentCard
    appointment={appointment}
    sharedPhone={appointment.status === "confirmed" && appointment.sharePhoneWithTherapist ? phoneByPatientId.get(appointment.patientId.toString()) || "" : ""}
    key={appointment._id.toString()}
  />;

  return <WorkspaceShell therapistNav activePath="/therapist/sessions" title="Accepted sessions" subtitle="Keep track of confirmed consultations, open private chats, and add patient-approved summaries.">
    <div className="therapist-dashboard">
      <section className="workspace-card therapist-dashboard-panel therapist-route-panel">
        <div className="therapist-panel-heading">
          <div><span className="workspace-kicker">YOUR UPCOMING CARE</span><h2>Confirmed sessions</h2></div>
          <span className="therapist-count-badge calm-count">{confirmed.length}</span>
        </div>
        {confirmed.length
          ? <div className="entry-list">{confirmed.map(renderAppointment)}</div>
          : <div className="therapist-empty-state">
            <span className="therapist-empty-icon"><CalendarDays size={20}/></span>
            <h3>No accepted sessions yet</h3>
            <p>Sessions you accept from the New requests page will appear here with their time and private chat.</p>
            <Link className="workspace-submit" href="/therapist/requests">View new requests <ArrowRight size={14}/></Link>
          </div>}
      </section>

      <section className="workspace-card therapist-dashboard-panel therapist-route-panel">
        <div className="therapist-panel-heading">
          <div><span className="workspace-kicker">CONSULTATION HISTORY</span><h2>Completed sessions</h2></div>
          <span className="therapist-count-badge calm-count">{completed.length}</span>
        </div>
        {completed.length
          ? <div className="entry-list">{completed.map(renderAppointment)}</div>
          : <div className="therapist-empty-state therapist-empty-compact">
            <span className="therapist-empty-icon"><Clock3 size={20}/></span>
            <h3>No completed sessions yet</h3>
            <p>After a confirmed consultation ends, mark it complete to keep your history up to date.</p>
          </div>}
      </section>
    </div>
  </WorkspaceShell>;
}
