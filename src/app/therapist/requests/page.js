import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Inbox } from "lucide-react";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import TherapistAppointmentCard from "@/components/therapist/TherapistAppointmentCard";
import RouteLoading from "@/components/ui/RouteLoading";
import { getCurrentUser, homeForUser } from "@/lib/access";
import connectToDatabase from "@/lib/mongodb";
import Appointment from "@/models/Appointment";

export default function TherapistRequestsPage() {
  return <Suspense fallback={<RouteLoading/>}><TherapistRequestsContent/></Suspense>;
}

async function TherapistRequestsContent() {
  const user = await getCurrentUser();
  if (user.role !== "therapist") redirect(homeForUser(user));
  await connectToDatabase();
  const requests = await Appointment.find({ therapistId: user.id, status: "pending" })
    .sort({ startsAt: 1 }).limit(100).lean();

  return <WorkspaceShell therapistNav activePath="/therapist/requests" title="New requests" subtitle="Review consultation requests, message patients, and choose which sessions to accept.">
    <section className="workspace-card therapist-dashboard-panel therapist-route-panel">
      <div className="therapist-panel-heading">
        <div><span className="workspace-kicker">NEEDS YOUR REVIEW</span><h2>Patient requests</h2></div>
        <span className="therapist-count-badge">{requests.length}</span>
      </div>
      {requests.length
        ? <div className="entry-list">{requests.map((appointment) => <TherapistAppointmentCard appointment={appointment} key={appointment._id.toString()}/>)}</div>
        : <div className="therapist-empty-state">
          <span className="therapist-empty-icon"><Inbox size={20}/></span>
          <h3>No new requests</h3>
          <p>When a patient requests a consultation, it will appear here for you to review.</p>
          <Link className="workspace-submit" href="/therapist/profile">Review your public profile <ArrowRight size={14}/></Link>
        </div>}
    </section>
  </WorkspaceShell>;
}
