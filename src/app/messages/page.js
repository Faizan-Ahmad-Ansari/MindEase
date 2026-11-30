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
import User from "@/models/User";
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
  const sharedPatientIds = user.role === "therapist"
    ? appointments.filter((appointment) => appointment.shareProfileWithTherapist || (appointment.status === "confirmed" && appointment.sharePhoneWithTherapist)).map((appointment) => appointment.patientId)
    : [];
  const [messages, therapists, patientUsers] = await Promise.all([
    appointmentIds.length ? Message.find({ appointmentId: { $in: appointmentIds } }).sort({ createdAt: 1 }).lean() : [],
    user.role === "patient" && appointments.length ? TherapistProfile.find({ userId: { $in: appointments.map((appointment) => appointment.therapistId) } }).select("userId publicName specialization").lean() : [],
    sharedPatientIds.length ? User.find({ _id: { $in: sharedPatientIds } }).select("_id name username phoneNumber").lean() : [],
  ]);
  const therapistById = new Map(therapists.map((therapist) => [therapist.userId.toString(), therapist]));
  const patientById = new Map(patientUsers.map((patient) => [patient._id.toString(), patient]));
  const subtitle = user.role === "therapist"
    ? "Review details patients chose to share, then chat during confirmed session times."
    : "Your private consultation chats open after acceptance and at the scheduled time.";

  return <WorkspaceShell patientNav={user.role === "patient"} therapistNav={user.role === "therapist"} activePath="/messages" title="Private chats" subtitle={subtitle}>
    {appointments.length ? <div className="thread-list">{appointments.map((appointment) => {
      const appointmentId = appointment._id.toString();
      const partner = user.role === "therapist" ? appointment.anonymousName : therapistById.get(appointment.therapistId.toString())?.publicName || "Therapist";
      const partnerDetail = user.role === "therapist" ? "Patient consultation" : therapistById.get(appointment.therapistId.toString())?.specialization || "Therapist";
      const threadMessages = messages.filter((message) => message.appointmentId.toString() === appointmentId);
      const canMessage = appointment.status === "confirmed" && new Date(appointment.startsAt) <= new Date();
      const patient = user.role === "therapist" ? patientById.get(appointment.patientId.toString()) : null;
      const sharedProfile = appointment.shareProfileWithTherapist && patient ? {
        displayName: patient.name,
        username: patient.username || "",
      } : null;
      const sharedPhone = user.role === "therapist" && appointment.status === "confirmed" && appointment.sharePhoneWithTherapist && /^\+[1-9]\d{7,14}$/.test(patient?.phoneNumber || "")
        ? patient.phoneNumber
        : "";

      if (user.role === "therapist") {
        const latestMessage = threadMessages.at(-1);
        const chatReady = appointment.status === "confirmed" && new Date(appointment.startsAt) <= new Date();
        return <article className="workspace-card therapist-inbox-card" key={appointmentId}>
          <span className="patient-context-avatar therapist-inbox-avatar">{(sharedProfile?.displayName || appointment.anonymousName || "P").slice(0, 1).toUpperCase()}</span>
          <div className="therapist-inbox-person">
            <strong>{sharedProfile?.displayName || appointment.anonymousName}</strong>
            <small>{sharedProfile?.username ? `@${sharedProfile.username} · ` : ""}{partnerDetail}</small>
          </div>
          <div className="therapist-inbox-info">
            <span className={`status-pill status-${appointment.status}`}>{appointment.status}</span>
            <small>{new Date(appointment.startsAt).toLocaleString()}</small>
            <p>{latestMessage ? `${latestMessage.senderId.toString() === user.id ? "You" : "Patient"}: ${latestMessage.body}` : chatReady ? "No messages yet" : appointment.status === "pending" ? "Awaiting acceptance" : `Chat opens ${new Date(appointment.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}</p>
          </div>
          <Link className="workspace-submit therapist-inbox-open" href={`/consultation/${appointmentId}`}>Open chat</Link>
        </article>;
      }

      return <section className="workspace-card message-thread" key={appointmentId}>
        <div className="thread-heading">
          <div><h2>{partner}</h2><p>{partnerDetail} · {new Date(appointment.startsAt).toLocaleDateString()} · {appointment.status}</p></div>
          <Link className="text-action" href={`/consultation/${appointmentId}`}>Open consultation</Link>
        </div>
        <div className="thread-messages">
          {threadMessages.length ? threadMessages.map((message) => <article className={`thread-message ${message.senderId.toString() === user.id ? "mine" : "theirs"}`} key={message._id.toString()}>
            <span>{message.senderId.toString() === user.id ? "You" : partner}</span><p>{message.body}</p><small>{new Date(message.createdAt).toLocaleString()}</small>
          </article>) : <p className="empty-copy">No messages in this chat yet.</p>}
        </div>
        {canMessage
          ? <MessageForm appointmentId={appointmentId}/>
          : <p className="chat-availability-note">{appointment.status === "pending" ? "Chat opens after the therapist accepts this request and the scheduled start time arrives." : `Chat opens at ${new Date(appointment.startsAt).toLocaleString()}.`}</p>}
      </section>;
    })}</div> : <div className="workspace-card"><h2>No consultation chats yet</h2><p className="empty-copy">When you have a consultation request, its conversation and request details will appear here.</p></div>}
  </WorkspaceShell>;
}
