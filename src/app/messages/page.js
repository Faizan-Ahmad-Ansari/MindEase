import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import MessageForm from "@/components/forms/MessageForm";
import { getCurrentUser } from "@/lib/access";
import connectToDatabase from "@/lib/mongodb";
import Appointment from "@/models/Appointment";
import Message from "@/models/Message";
import TherapistProfile from "@/models/TherapistProfile";
import RouteLoading from "@/components/ui/RouteLoading";

export default function MessagesPage() {
  return <Suspense fallback={<RouteLoading/>}><MessagesContent/></Suspense>;
}

async function MessagesContent() {
  const user = await getCurrentUser();
  if (!["patient", "therapist"].includes(user.role)) redirect("/");
  await connectToDatabase();
  const appointments = await Appointment.find({
    status: { $in: ["pending", "confirmed"] },
    ...(user.role === "patient" ? { patientId: user.id } : { therapistId: user.id }),
  }).sort({ startsAt: -1 }).limit(50).lean();
  const appointmentIds = appointments.map((appointment) => appointment._id);
  const [messages, therapists] = await Promise.all([
    appointmentIds.length ? Message.find({ appointmentId: { $in: appointmentIds } }).sort({ createdAt: 1 }).lean() : [],
    user.role === "patient" && appointments.length ? TherapistProfile.find({ userId: { $in: appointments.map((appointment) => appointment.therapistId) } }).select("userId publicName specialization").lean() : [],
  ]);
  const therapistById = new Map(therapists.map((therapist) => [therapist.userId.toString(), therapist]));
  return <WorkspaceShell patientNav={user.role === "patient"} therapistNav={user.role === "therapist"} activePath="/messages" title="Private chats" subtitle="Text conversations with your consultation partner. Your therapist sees your anonymous chat name.">{appointments.length ? <div className="thread-list">{appointments.map((appointment) => {
    const partner = user.role === "therapist" ? appointment.anonymousName : therapistById.get(appointment.therapistId.toString())?.publicName || "Therapist";
    const partnerDetail = user.role === "therapist" ? "Anonymous patient" : therapistById.get(appointment.therapistId.toString())?.specialization || "Therapist";
    const threadMessages = messages.filter((message) => message.appointmentId.toString() === appointment._id.toString());
    return <section className="workspace-card message-thread" key={appointment._id.toString()}><div className="thread-heading"><div><h2>{partner}</h2><p>{partnerDetail} / {new Date(appointment.startsAt).toLocaleDateString()} / {appointment.status}</p></div><Link className="text-action" href={`/consultation/${appointment._id.toString()}`}>Open chat</Link></div><div className="thread-messages">{threadMessages.length ? threadMessages.map((message) => <article className={`thread-message ${message.senderId.toString() === user.id ? "mine" : "theirs"}`} key={message._id.toString()}><span>{message.senderId.toString() === user.id ? "You" : partner}</span><p>{message.body}</p><small>{new Date(message.createdAt).toLocaleString()}</small></article>) : <p className="empty-copy">No messages in this chat yet.</p>}</div><MessageForm appointmentId={appointment._id.toString()}/></section>;
  })}</div> : <div className="workspace-card"><h2>No consultation chats yet</h2><p className="empty-copy">When you have a pending or accepted consultation, its private chat will appear here.</p></div>}</WorkspaceShell>;
}
