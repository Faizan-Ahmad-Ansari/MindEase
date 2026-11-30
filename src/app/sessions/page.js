import { Suspense } from "react";
import { BookOpen } from "lucide-react";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import RouteLoading from "@/components/ui/RouteLoading";
import connectToDatabase from "@/lib/mongodb";
import { requireRole } from "@/lib/access";
import Appointment from "@/models/Appointment";
import SessionRecord from "@/models/SessionRecord";

export default function SessionsPage() {
  return <Suspense fallback={<RouteLoading/>}><SessionsContent/></Suspense>;
}

async function SessionsContent() {
  const user = await requireRole("patient");
  await connectToDatabase();
  const appointments = await Appointment.find({ patientId: user.id }).select("_id").lean();
  const records = await SessionRecord.find({ appointmentId: { $in: appointments.map((item) => item._id) }, patientAuthorized: true })
    .populate("therapistId", "name").sort({ createdAt: -1 }).lean();
  return <WorkspaceShell patientNav activePath="/sessions" title="Session records" subtitle="Authorized consultation summaries shared by your care team.">{records.length ? <div className="record-grid">{records.map((record) => <article className="workspace-card record-card" key={record._id.toString()}><div className="record-card-head"><span className="play-icon"><BookOpen size={15}/></span><div><h2>{record.title}</h2><small>{record.therapistId?.name || "Care team"} · {new Date(record.createdAt).toLocaleDateString()}</small></div></div><p>{record.summary || "No written summary was shared."}</p>{record.durationMinutes != null && <small>Consultation duration: {record.durationMinutes} minutes</small>}</article>)}</div> : <div className="workspace-card"><h2>No session summaries yet</h2><p className="empty-copy">This area shows therapist-authorized written summaries. It does not imply that calls are recorded.</p></div>}</WorkspaceShell>;
}
