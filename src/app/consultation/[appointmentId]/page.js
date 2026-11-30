import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import MessageForm from "@/components/forms/MessageForm";
import TherapistAppointmentAction from "@/components/forms/TherapistAppointmentAction";
import PatientRequestProfile from "@/components/therapist/PatientRequestProfile";
import { getCurrentUser } from "@/lib/access";
import connectToDatabase from "@/lib/mongodb";
import Appointment from "@/models/Appointment";
import Message from "@/models/Message";
import TherapistProfile from "@/models/TherapistProfile";
import User from "@/models/User";
import { objectIdSchema } from "@/lib/validation";
import RouteLoading from "@/components/ui/RouteLoading";

export default function ConsultationPage({ params }) {
  return <Suspense fallback={<RouteLoading/>}><ConsultationContent params={params}/></Suspense>;
}

async function ConsultationContent({ params }) {
  const user = await getCurrentUser();
  if (!["patient", "therapist"].includes(user.role)) redirect("/");
  const { appointmentId } = await params;
  if (!objectIdSchema.safeParse(appointmentId).success) notFound();
  await connectToDatabase();
  const appointment = await Appointment.findOne({
    _id: appointmentId,
    ...(user.role === "patient" ? { patientId: user.id } : { therapistId: user.id }),
  }).lean();
  if (!appointment) notFound();

  const [messages, therapist, patient] = await Promise.all([
    Message.find({ appointmentId }).sort({ createdAt: 1 }).lean(),
    user.role === "patient" ? TherapistProfile.findOne({ userId: appointment.therapistId }).select("publicName specialization").lean() : null,
    user.role === "therapist" && (appointment.shareProfileWithTherapist || (appointment.status === "confirmed" && appointment.sharePhoneWithTherapist))
      ? User.findById(appointment.patientId).select("name username phoneNumber").lean()
      : null,
  ]);
  const title = user.role === "therapist" ? appointment.anonymousName : therapist?.publicName || "Your therapist";
  const canMessage = appointment.status === "confirmed" && appointment.startsAt <= new Date();
  const canComplete = user.role === "therapist" && appointment.status === "confirmed" && appointment.endsAt <= new Date();
  const sharedProfile = user.role === "therapist" && appointment.shareProfileWithTherapist && patient ? {
    displayName: patient.name,
    username: patient.username || "",
  } : null;
  const sharedPhone = user.role === "therapist" && appointment.status === "confirmed" && appointment.sharePhoneWithTherapist && /^\+[1-9]\d{7,14}$/.test(patient?.phoneNumber || "")
    ? patient.phoneNumber
    : "";
  const chatMessage = appointment.status === "pending"
    ? "The chat opens after the therapist accepts this request and the scheduled start time arrives."
    : appointment.status === "confirmed" && appointment.startsAt > new Date()
      ? `The chat opens at ${new Date(appointment.startsAt).toLocaleString()}.`
      : "This consultation is closed. You can still read the chat history.";

  return <WorkspaceShell patientNav={user.role === "patient"} therapistNav={user.role === "therapist"} activePath="/messages" title="Private consultation chat" subtitle={`${title} · ${new Date(appointment.startsAt).toLocaleString()} · ${appointment.status}`}>
    <section className="workspace-card message-thread consultation-panel">
      {user.role === "therapist" && <PatientRequestProfile appointment={appointment} sharedProfile={sharedProfile} sharedPhone={sharedPhone}/>}
      <div className="consultation-actions">
        <Link className="text-action" href="/messages"><ArrowLeft size={14}/> Back to messages</Link>
        {canComplete && <TherapistAppointmentAction appointmentId={appointmentId} status="completed" label="Complete session"/>}
      </div>
      {appointment.status === "completed" && <p className="session-complete-banner"><CheckCircle2 size={16}/> Session marked complete.</p>}
      <div className="thread-messages consultation-history">
        {messages.length ? messages.map((message) => <article className={`thread-message ${message.senderId.toString() === user.id ? "mine" : "theirs"}`} key={message._id.toString()}>
          <span>{message.senderId.toString() === user.id ? "You" : title}</span><p>{message.body}</p><small>{new Date(message.createdAt).toLocaleString()}</small>
        </article>) : <p className="empty-copy">The session chat will be available at its scheduled time.</p>}
      </div>
      {canMessage ? <MessageForm appointmentId={appointmentId}/> : <p className="chat-availability-note">{chatMessage}</p>}
    </section>
  </WorkspaceShell>;
}
