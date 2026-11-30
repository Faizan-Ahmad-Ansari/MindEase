import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import MessageForm from "@/components/forms/MessageForm";
import { getCurrentUser } from "@/lib/access";
import connectToDatabase from "@/lib/mongodb";
import Appointment from "@/models/Appointment";
import Message from "@/models/Message";
import TherapistProfile from "@/models/TherapistProfile";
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
  const [messages, therapist] = await Promise.all([
    Message.find({ appointmentId }).sort({ createdAt: 1 }).lean(),
    user.role === "patient" ? TherapistProfile.findOne({ userId: appointment.therapistId }).select("publicName specialization").lean() : null,
  ]);
  const title = user.role === "therapist" ? appointment.anonymousName : therapist?.publicName || "Your therapist";
  const canMessage = ["pending", "confirmed"].includes(appointment.status);
  return <WorkspaceShell patientNav={user.role === "patient"} therapistNav={user.role === "therapist"} activePath="/messages" title="Private text consultation" subtitle={`${title} / ${new Date(appointment.startsAt).toLocaleString()} / ${appointment.status}`}><section className="workspace-card message-thread"><div className="thread-messages consultation-history">{messages.length ? messages.map((message) => <article className={`thread-message ${message.senderId.toString() === user.id ? "mine" : "theirs"}`} key={message._id.toString()}><span>{message.senderId.toString() === user.id ? "You" : title}</span><p>{message.body}</p><small>{new Date(message.createdAt).toLocaleString()}</small></article>) : <p className="empty-copy">Start the conversation when you are ready.</p>}</div>{canMessage ? <MessageForm appointmentId={appointmentId}/> : <p className="empty-copy">This consultation is closed. You can still read the chat history.</p>}</section></WorkspaceShell>;
}
