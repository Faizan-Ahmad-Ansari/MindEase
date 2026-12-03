import "server-only";
import connectToDatabase from "@/lib/mongodb";
import Appointment from "@/models/Appointment";
import MoodEntry from "@/models/MoodEntry";
import WellnessGoal from "@/models/WellnessGoal";
import TherapistProfile from "@/models/TherapistProfile";
import SessionRecord from "@/models/SessionRecord";
import "@/models/Exercise";
import ExerciseAssignment from "@/models/ExerciseAssignment";
import "@/models/Resource";
import ResourceProgress from "@/models/ResourceProgress";

const id = (value) => value?._id?.toString?.() || value?.toString?.() || "";

export async function getDashboardData(user) {
  await connectToDatabase();
  const now = new Date();
  const [moodDocs, goalDocs, appointmentDocs, completedSessions, exerciseDocs, resourceDocs, pastAppointmentIds] = await Promise.all([
    MoodEntry.find({ patientId: user.id }).sort({ recordedAt: -1 }).limit(365).lean(),
    WellnessGoal.find({ patientId: user.id }).sort({ createdAt: -1 }).limit(12).lean(),
    Appointment.find({ patientId: user.id, status: { $in: ["pending", "confirmed"] }, startsAt: { $gte: now } }).sort({ startsAt: 1 }).limit(6).lean(),
    Appointment.countDocuments({ patientId: user.id, status: "completed" }),
    ExerciseAssignment.find({ patientId: user.id }).sort({ createdAt: -1 }).limit(8).populate("exerciseId", "title category").lean(),
    ResourceProgress.find({ patientId: user.id, completedAt: { $ne: null } }).sort({ completedAt: -1 }).limit(4).populate("resourceId", "title").lean(),
    Appointment.find({ patientId: user.id }).select("_id").sort({ startsAt: -1 }).limit(100).lean(),
  ]);

  const therapistIds = [...new Set(appointmentDocs.map((appointment) => id(appointment.therapistId)))];
  const [therapistDocs, records] = await Promise.all([
    therapistIds.length ? TherapistProfile.find({ userId: { $in: therapistIds } }).select("userId publicName specialization").lean() : [],
    pastAppointmentIds.length ? SessionRecord.find({ appointmentId: { $in: pastAppointmentIds.map((appointment) => appointment._id) }, patientAuthorized: true }).sort({ createdAt: -1 }).limit(5).lean() : [],
  ]);
  const therapistById = new Map(therapistDocs.map((therapist) => [id(therapist.userId), therapist]));
  const allAppointmentIds = new Set(pastAppointmentIds.map((appointment) => id(appointment._id)));
  const recordAppointments = records.length ? await Appointment.find({ _id: { $in: records.map((record) => record.appointmentId) } }).select("_id therapistId").lean() : [];
  const recordTherapistIds = [...new Set(recordAppointments.map((appointment) => id(appointment.therapistId)))];
  const extraTherapists = recordTherapistIds.length ? await TherapistProfile.find({ userId: { $in: recordTherapistIds } }).select("userId publicName").lean() : [];
  for (const therapist of extraTherapists) therapistById.set(id(therapist.userId), therapist);
  const appointmentById = new Map(recordAppointments.map((appointment) => [id(appointment._id), appointment]));

  return {
    displayName: user.name,
    role: user.role,
    moods: moodDocs.map((entry) => ({ id: id(entry._id), mood_score: entry.moodScore, mood_label: entry.moodLabel, recorded_at: entry.recordedAt })),
    goals: goalDocs.map((goal) => ({ id: id(goal._id), title: goal.title, progress: goal.progress, completed_at: goal.completedAt, due_on: goal.dueOn })),
    appointments: appointmentDocs.map((appointment) => {
      const therapist = therapistById.get(id(appointment.therapistId));
      return { id: id(appointment._id), starts_at: appointment.startsAt, duration_minutes: appointment.durationMinutes, status: appointment.status, anonymous_name: appointment.anonymousName, therapist: therapist ? { public_name: therapist.publicName, specialization: therapist.specialization } : null };
    }),
    completedSessions,
    records: records.map((record) => {
      const appointment = appointmentById.get(id(record.appointmentId));
      const therapist = therapistById.get(id(appointment?.therapistId));
      return { id: id(record._id), title: record.title, summary: record.summary, duration_minutes: record.durationMinutes, created_at: record.createdAt, appointment: { therapist: { public_name: therapist?.publicName || "Your therapist" } } };
    }),
    exercises: exerciseDocs.map((assignment) => ({
      id: id(assignment._id),
      exercise: { title: assignment.exerciseId?.title || "Wellness practice", category: assignment.exerciseId?.category || "Wellness" },
      progress: { completion_percent: assignment.completionPercent, minutes_spent: assignment.minutesSpent, note_count: 0, attachment_count: 0 },
    })),
    completedResources: resourceDocs.map((progress) => ({ completed_at: progress.completedAt, resource: { title: progress.resourceId?.title || "Completed resource" } })),
    connected: true,
  };
}
