"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import connectToDatabase from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/access";
import User from "@/models/User";
import TherapistProfile from "@/models/TherapistProfile";
import MoodEntry from "@/models/MoodEntry";
import WellnessGoal from "@/models/WellnessGoal";
import JournalEntry from "@/models/JournalEntry";
import Appointment from "@/models/Appointment";
import Message from "@/models/Message";
import Resource from "@/models/Resource";
import ResourceProgress from "@/models/ResourceProgress";
import Exercise from "@/models/Exercise";
import ExerciseAssignment from "@/models/ExerciseAssignment";
import SessionRecord from "@/models/SessionRecord";
import { bookingSchema, goalSchema, messageSchema, moodEntrySchema, objectIdSchema, phoneNumberSchema, usernameSchema } from "@/lib/validation";

const moodLabels = ["Very low", "Low", "Low", "A little low", "Below average", "Okay", "Fair", "Good", "Very good", "Great"];
const aliasAdjectives = ["Calm", "Bright", "Gentle", "Quiet", "Kind", "Hopeful", "Steady", "Brave"];
const aliasNouns = ["Willow", "Robin", "Cedar", "River", "Dawn", "Sage", "Cloud", "Finch"];

function anonymousName() {
  return `${aliasAdjectives[randomInt(aliasAdjectives.length)]} ${aliasNouns[randomInt(aliasNouns.length)]} ${randomInt(100, 1000)}`;
}

function invalidate(...paths) {
  for (const path of paths) revalidatePath(path);
}

export async function saveMood(_previousState, formData) {
  const parsed = moodEntrySchema.safeParse({ moodScore: formData.get("mood_score"), notes: formData.get("notes") || "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Choose a mood score from 1 to 10." };
  const user = await getCurrentUser();
  if (user.role !== "patient") return { error: "Mood check-ins are available to patient accounts." };
  await connectToDatabase();
  await MoodEntry.create({ patientId: user.id, moodScore: parsed.data.moodScore, moodLabel: moodLabels[parsed.data.moodScore - 1], notes: parsed.data.notes });
  invalidate("/dashboard", "/mood", "/progress");
  return { success: "Mood entry saved." };
}

export async function saveJournal(_previousState, formData) {
  const title = String(formData.get("title") || "Journal entry").trim().slice(0, 160);
  const body = String(formData.get("body") || "").trim();
  if (!body) return { error: "Write something before saving." };
  if (body.length > 10000) return { error: "Entries must be 10,000 characters or fewer." };
  const user = await getCurrentUser();
  if (user.role !== "patient") return { error: "Private journals are available to patient accounts." };
  await connectToDatabase();
  await JournalEntry.create({ patientId: user.id, title: title || "Journal entry", body });
  invalidate("/journal");
  return { success: "Your private entry was saved." };
}

export async function deleteJournalEntry(formData) {
  const id = String(formData.get("id") || "");
  if (!objectIdSchema.safeParse(id).success) return;
  const user = await getCurrentUser();
  if (user.role !== "patient") return;
  await connectToDatabase();
  await JournalEntry.deleteOne({ _id: id, patientId: user.id });
  invalidate("/journal");
}

export async function saveGoal(_previousState, formData) {
  const parsed = goalSchema.safeParse({ title: formData.get("title"), description: formData.get("description") || "", dueOn: formData.get("due_on") || "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Check the goal details and try again." };
  const user = await getCurrentUser();
  if (user.role !== "patient") return { error: "Wellness goals are available to patient accounts." };
  await connectToDatabase();
  await WellnessGoal.create({ patientId: user.id, title: parsed.data.title, description: parsed.data.description, dueOn: parsed.data.dueOn ? new Date(`${parsed.data.dueOn}T00:00:00`) : null });
  invalidate("/goals", "/progress", "/dashboard");
  return { success: "Wellness goal added." };
}

export async function updateGoalProgress(formData) {
  const id = String(formData.get("id") || "");
  const progress = Number(formData.get("progress"));
  if (!objectIdSchema.safeParse(id).success || !Number.isInteger(progress) || progress < 0 || progress > 100) return;
  const user = await getCurrentUser();
  if (user.role !== "patient") return;
  await connectToDatabase();
  await WellnessGoal.updateOne({ _id: id, patientId: user.id }, { $set: { progress, completedAt: progress === 100 ? new Date() : null } });
  invalidate("/goals", "/progress", "/dashboard");
}

export async function createAppointment(_previousState, formData) {
  const parsed = bookingSchema.safeParse({ therapistId: formData.get("therapist_id"), startsAt: formData.get("starts_at"), patientNote: formData.get("patient_note") || "", shareProfileWithTherapist: formData.get("share_profile"), sharePhoneWithTherapist: formData.get("share_phone") });
  if (!parsed.success) return { error: "Choose a therapist and a valid appointment time." };
  const patient = await getCurrentUser();
  if (patient.role !== "patient") return { error: "Only patient accounts can request consultations." };
  const startsAt = new Date(parsed.data.startsAt);
  if (startsAt.getTime() < Date.now() + 60 * 60 * 1000 || startsAt.getUTCSeconds() !== 0 || startsAt.getUTCMilliseconds() !== 0) {
    return { error: "Choose a time at least one hour from now." };
  }
  await connectToDatabase();
  const therapistProfile = await TherapistProfile.findOne({ userId: parsed.data.therapistId, acceptingBookings: { $ne: false } }).lean();
  if (!therapistProfile) return { error: "That therapist is not currently accepting requests." };
  const durationMinutes = therapistProfile.sessionDurationMinutes;
  const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);
  const slotKeys = Array.from({ length: durationMinutes }, (_, minute) => new Date(startsAt.getTime() + minute * 60_000));
  try {
    await Appointment.init();
    await Appointment.create({
      patientId: patient.id,
      therapistId: parsed.data.therapistId,
      anonymousName: anonymousName(),
      startsAt,
      endsAt,
      durationMinutes,
      patientNote: parsed.data.patientNote,
      shareProfileWithTherapist: parsed.data.shareProfileWithTherapist,
      sharePhoneWithTherapist: parsed.data.sharePhoneWithTherapist,
      slotKeys,
      active: true,
    });
  } catch (error) {
    if (error?.code === 11000) return { error: "This therapist is already booked for that time. Please choose another time." };
    console.error("Appointment request failed:", error.message);
    return { error: "Couldn't request this consultation. Please try again." };
  }
  invalidate("/appointments", "/messages", "/dashboard", "/therapist");
  return { success: "Consultation request sent. The session chat opens after acceptance at the scheduled start time." };
}

export async function cancelAppointment(formData) {
  const id = String(formData.get("id") || "");
  if (!objectIdSchema.safeParse(id).success) return;
  const user = await getCurrentUser();
  if (user.role !== "patient") return;
  await connectToDatabase();
  await Appointment.updateOne(
    { _id: id, patientId: user.id, status: { $in: ["pending", "confirmed"] } },
    { $set: { status: "cancelled", active: false, slotKeys: [] } },
  );
  invalidate("/appointments", "/messages", "/dashboard", "/progress", "/therapist");
}

export async function updateProfile(_previousState, formData) {
  const displayName = String(formData.get("display_name") || "").trim();
  const usernameResult = usernameSchema.safeParse(formData.get("username") || "");
  const phoneResult = phoneNumberSchema.safeParse(formData.get("phone_number") || "");
  const timezone = String(formData.get("timezone") || "UTC").trim().slice(0, 80);
  if (displayName.length < 2 || displayName.length > 80) return { error: "Name must be 2 to 80 characters." };
  if (!usernameResult.success) return { error: usernameResult.error.issues[0]?.message || "Enter a valid username." };
  if (!phoneResult.success) return { error: phoneResult.error.issues[0]?.message || "Enter a valid phone number with country code." };
  const user = await getCurrentUser();
  await connectToDatabase();
  try {
    await User.updateOne({ _id: user.id }, { $set: { name: displayName, username: usernameResult.data, phoneNumber: phoneResult.data, timezone } }, { runValidators: true });
  } catch (error) {
    if (error?.code === 11000 && (error.keyPattern?.username || error.keyValue?.username)) return { error: "That username is already taken. Choose another one." };
    throw error;
  }
  invalidate("/settings", "/dashboard");
  return { success: "Profile updated." };
}

export async function updateTherapistProfile(_previousState, formData) {
  const publicName = String(formData.get("public_name") || "").trim();
  const specialization = String(formData.get("specialization") || "").trim();
  const biography = String(formData.get("biography") || "").trim();
  const areasOfSupport = String(formData.get("areas_of_support") || "").trim();
  const therapeuticApproach = String(formData.get("therapeutic_approach") || "").trim();
  const languages = String(formData.get("languages") || "").trim();
  const firstSession = String(formData.get("first_session") || "").trim();
  const yearsExperience = Number(formData.get("years_experience"));
  const sessionDurationMinutes = Number(formData.get("session_duration"));
  const acceptingBookings = formData.get("accepting_bookings") === "on";
  if (publicName.length < 2 || publicName.length > 80) return { error: "Public name must be 2 to 80 characters." };
  if (specialization.length < 2 || specialization.length > 120) return { error: "Specialization must be 2 to 120 characters." };
  if (biography.length > 1200) return { error: "Biography must be 1,200 characters or fewer." };
  if (areasOfSupport.length > 400) return { error: "Areas of support must be 400 characters or fewer." };
  if (therapeuticApproach.length > 160) return { error: "Therapeutic approach must be 160 characters or fewer." };
  if (languages.length > 160) return { error: "Languages must be 160 characters or fewer." };
  if (firstSession.length > 700) return { error: "First session details must be 700 characters or fewer." };
  if (!Number.isInteger(yearsExperience) || yearsExperience < 0 || yearsExperience > 80) return { error: "Experience must be between 0 and 80 years." };
  if (![15, 30, 45, 50, 60, 90, 120].includes(sessionDurationMinutes)) return { error: "Choose a supported session duration." };
  const user = await getCurrentUser();
  if (user.role !== "therapist") return { error: "Only therapist accounts can edit this profile." };
  await connectToDatabase();
  await TherapistProfile.findOneAndUpdate(
    { userId: user.id },
    { $set: { publicName, specialization, biography, areasOfSupport, therapeuticApproach, languages, firstSession, yearsExperience, sessionDurationMinutes, acceptingBookings } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
  await User.updateOne({ _id: user.id }, { $set: { name: publicName } });
  invalidate("/therapist", "/therapist/profile", "/therapists", "/appointments", "/dashboard");
  return { success: "Therapist profile updated." };
}

export async function markResourceComplete(formData) {
  const resourceId = String(formData.get("resource_id") || "");
  if (!objectIdSchema.safeParse(resourceId).success) return;
  const user = await getCurrentUser();
  if (user.role !== "patient") return;
  await connectToDatabase();
  await ResourceProgress.findOneAndUpdate(
    { patientId: user.id, resourceId },
    { $set: { viewedAt: new Date(), completedAt: new Date() } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  invalidate("/resources", "/progress", "/dashboard");
}

export async function saveExerciseProgress(formData) {
  const assignmentId = String(formData.get("assignment_id") || "");
  const completion = Number(formData.get("completion_percent"));
  const minutes = Number(formData.get("minutes_spent"));
  if (!objectIdSchema.safeParse(assignmentId).success || !Number.isInteger(completion) || completion < 0 || completion > 100 || !Number.isInteger(minutes) || minutes < 0 || minutes > 10000) return;
  const user = await getCurrentUser();
  if (user.role !== "patient") return;
  await connectToDatabase();
  await ExerciseAssignment.updateOne({ _id: assignmentId, patientId: user.id }, { $set: { completionPercent: completion }, $inc: { minutesSpent: minutes } });
  invalidate("/dashboard", "/exercises", "/progress");
}

export async function assignExercise(formData) {
  const exerciseId = String(formData.get("exercise_id") || "");
  if (!objectIdSchema.safeParse(exerciseId).success) return;
  const user = await getCurrentUser();
  if (user.role !== "patient") return;
  await connectToDatabase();
  const exercise = await Exercise.findOne({ _id: exerciseId, published: true }).select("_id").lean();
  if (!exercise) return;
  await ExerciseAssignment.updateOne({ patientId: user.id, exerciseId }, { $setOnInsert: { assignedBy: user.id } }, { upsert: true });
  invalidate("/exercises", "/dashboard");
}

export async function sendConsultationMessage(_previousState, formData) {
  const parsed = messageSchema.safeParse({ appointmentId: formData.get("appointment_id"), body: formData.get("body") });
  if (!parsed.success) return { error: "Write a message before sending." };
  const user = await getCurrentUser();
  if (!["patient", "therapist"].includes(user.role)) return { error: "Only consultation participants can message here." };
  await connectToDatabase();
  const appointment = await Appointment.findOne({
    _id: parsed.data.appointmentId,
    status: "confirmed",
    ...(user.role === "patient" ? { patientId: user.id } : { therapistId: user.id }),
  }).select("_id startsAt");
  if (!appointment) return { error: "The session chat opens after the therapist accepts the request." };
  if (appointment.startsAt > new Date()) return { error: "The session chat will open at the scheduled start time." };
  await Message.create({ appointmentId: appointment._id, senderId: user.id, senderRole: user.role, body: parsed.data.body });
  invalidate("/messages", `/consultation/${appointment._id}`);
  return { success: "Message sent." };
}

export async function updateTherapistAppointment(_previousState, formData) {
  const appointmentId = String(formData.get("appointment_id") || "");
  const nextStatus = String(formData.get("status") || "");
  if (!objectIdSchema.safeParse(appointmentId).success || !["confirmed", "rejected", "cancelled", "completed"].includes(nextStatus)) return { error: "Invalid appointment update." };
  const user = await getCurrentUser();
  if (user.role !== "therapist") return { error: "Sign in with a therapist account to continue." };
  await connectToDatabase();
  const appointment = await Appointment.findOne({ _id: appointmentId, therapistId: user.id });
  if (!appointment) return { error: "Appointment not found." };
  const valid = appointment.status === "pending" && ["confirmed", "rejected", "cancelled"].includes(nextStatus)
    || appointment.status === "confirmed" && ["completed", "cancelled"].includes(nextStatus);
  if (!valid) return { error: "This appointment can no longer be changed." };
  if (nextStatus === "completed" && appointment.endsAt > new Date()) return { error: "You can mark this consultation complete after its scheduled end time." };
  appointment.status = nextStatus;
  if (["rejected", "cancelled", "completed"].includes(nextStatus)) {
    appointment.active = false;
    appointment.slotKeys = [];
  }
  await appointment.save();
  invalidate("/therapist", "/therapist/requests", "/therapist/sessions", "/appointments", "/messages", `/consultation/${appointment._id}`, "/progress", "/dashboard");
  return { success: `Appointment ${nextStatus}.` };
}

export async function saveSessionSummary(_previousState, formData) {
  const appointmentId = String(formData.get("appointment_id") || "");
  const title = String(formData.get("title") || "").trim().slice(0, 160);
  const summary = String(formData.get("summary") || "").trim();
  const duration = Number(formData.get("duration_minutes"));
  const patientAuthorized = formData.get("patient_authorized") === "on";
  if (!objectIdSchema.safeParse(appointmentId).success || title.length < 2 || !summary || summary.length > 5000 || !Number.isInteger(duration) || duration < 0 || duration > 300) return { error: "Enter a title, summary, and duration from 0 to 300 minutes." };
  const user = await getCurrentUser();
  if (user.role !== "therapist") return { error: "Only therapists can write session summaries." };
  await connectToDatabase();
  const appointment = await Appointment.findOne({ _id: appointmentId, therapistId: user.id, status: { $in: ["confirmed", "completed"] } }).select("_id");
  if (!appointment) return { error: "Only an accepted consultation can have a summary." };
  await SessionRecord.findOneAndUpdate(
    { appointmentId },
    { $set: { therapistId: user.id, title, summary, durationMinutes: duration, patientAuthorized } },
    { upsert: true, new: true, runValidators: true },
  );
  invalidate("/therapist", "/sessions", "/dashboard");
  return { success: patientAuthorized ? "Summary saved and shared with the patient." : "Private therapist summary saved." };
}
