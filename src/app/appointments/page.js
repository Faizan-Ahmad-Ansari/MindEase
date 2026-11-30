import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import AppointmentForm from "@/components/forms/AppointmentForm";
import { getCurrentUser } from "@/lib/access";
import connectToDatabase from "@/lib/mongodb";
import Appointment from "@/models/Appointment";
import TherapistProfile from "@/models/TherapistProfile";
import { cancelAppointment } from "@/app/actions/wellness";
import RouteLoading from "@/components/ui/RouteLoading";

export default function AppointmentsPage({ searchParams }) {
  return <Suspense fallback={<RouteLoading/>}><AppointmentsContent searchParams={searchParams}/></Suspense>;
}

async function AppointmentsContent({ searchParams }) {
  const user = await getCurrentUser();
  if (user.role !== "patient") redirect("/dashboard");
  const params = await searchParams;
  const selectedTherapist = typeof params?.therapist === "string" ? params.therapist : "";
  await connectToDatabase();
  const [therapistDocs, appointmentDocs] = await Promise.all([
    TherapistProfile.find({ acceptingBookings: { $ne: false } }).sort({ publicName: 1 }).lean(),
    Appointment.find({ patientId: user.id }).sort({ startsAt: -1 }).limit(30).lean(),
  ]);
  const acceptingTherapistIds = therapistDocs.map((therapist) => therapist.userId);
  const bookedDocs = acceptingTherapistIds.length ? await Appointment.find({
    therapistId: { $in: acceptingTherapistIds },
    status: { $in: ["pending", "confirmed"] },
    active: { $ne: false },
    endsAt: { $gt: new Date() },
  }).select("therapistId startsAt endsAt").lean() : [];
  const therapistIds = [...new Set(appointmentDocs.map((appointment) => appointment.therapistId.toString()))];
  const historyTherapists = therapistIds.length ? await TherapistProfile.find({ userId: { $in: therapistIds } }).select("userId publicName specialization").lean() : [];
  const therapistById = new Map([...therapistDocs, ...historyTherapists].map((therapist) => [therapist.userId.toString(), therapist]));
  const therapists = therapistDocs.map((therapist) => ({ user_id: therapist.userId.toString(), public_name: therapist.publicName, specialization: therapist.specialization, session_duration_minutes: therapist.sessionDurationMinutes }));
  const busySlots = bookedDocs.map((appointment) => ({
    therapist_id: appointment.therapistId.toString(),
    starts_at: appointment.startsAt.toISOString(),
    ends_at: appointment.endsAt.toISOString(),
  }));
  const appointments = appointmentDocs.map((appointment) => {
    const therapist = therapistById.get(appointment.therapistId.toString());
    return { ...appointment, id: appointment._id.toString(), starts_at: appointment.startsAt, duration_minutes: appointment.durationMinutes, anonymous_name: appointment.anonymousName, therapist: therapist ? { public_name: therapist.publicName, specialization: therapist.specialization } : null };
  });
  return <WorkspaceShell patientNav activePath="/appointments" title="Appointments" subtitle="Request a private text consultation and manage your sessions."><div className="workspace-columns"><section className="workspace-card"><h2>Request a consultation</h2>{therapists.length ? <AppointmentForm therapists={therapists} selectedTherapist={selectedTherapist} busySlots={busySlots}/> : <p className="empty-copy">No therapists are accepting requests yet. <Link href="/therapists">Browse therapist profiles</Link>.</p>}</section><section className="workspace-card"><h2>Your consultations</h2>{appointments.length ? <div className="entry-list">{appointments.map((appointment) => <article className="appointment-record" key={appointment.id}><div><strong>{appointment.therapist?.public_name || "Therapist"}</strong><p>{appointment.therapist?.specialization || "Text consultation"}</p><small>{new Date(appointment.starts_at).toLocaleString()} - {appointment.duration_minutes} min</small><span className={`status-pill status-${appointment.status}`}>{appointment.status}</span>{["pending", "confirmed"].includes(appointment.status) && <Link href={`/consultation/${appointment.id}`} className="text-action">Open consultation details</Link>}</div>{["pending", "confirmed"].includes(appointment.status) && <form action={cancelAppointment}><input type="hidden" name="id" value={appointment.id}/><button className="text-action">Cancel request</button></form>}</article>)}</div> : <p className="empty-copy">You have not requested a consultation yet.</p>}</section></div></WorkspaceShell>;
}
