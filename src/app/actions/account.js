"use server";

import bcrypt from "bcryptjs";
import { signOut as authSignOut } from "@/auth";
import { getCurrentUser } from "@/lib/access";
import connectToDatabase from "@/lib/mongodb";
import Appointment from "@/models/Appointment";
import ExerciseAssignment from "@/models/ExerciseAssignment";
import JournalEntry from "@/models/JournalEntry";
import Message from "@/models/Message";
import MoodEntry from "@/models/MoodEntry";
import ResourceProgress from "@/models/ResourceProgress";
import SessionRecord from "@/models/SessionRecord";
import TherapistProfile from "@/models/TherapistProfile";
import User from "@/models/User";
import WellnessGoal from "@/models/WellnessGoal";

export async function deleteAccount(_previousState, formData) {
  const password = String(formData.get("password") || "");
  const confirmation = String(formData.get("confirmation") || "").trim();
  if (!password) return { error: "Enter your current password to delete your account." };
  if (confirmation !== "DELETE") return { error: 'Type "DELETE" exactly to confirm.' };

  const currentUser = await getCurrentUser();
  await connectToDatabase();
  const dbSession = await User.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const user = await User.findById(currentUser.id).select("+passwordHash").session(dbSession);
      if (!user) throw new Error("ACCOUNT_NOT_FOUND");
      if (!await bcrypt.compare(password, user.passwordHash)) throw new Error("PASSWORD_MISMATCH");

      const appointments = await Appointment.find({
        $or: [{ patientId: user._id }, { therapistId: user._id }],
      }).select("_id").session(dbSession).lean();
      const appointmentIds = appointments.map((appointment) => appointment._id);

      await Message.deleteMany({
        $or: [{ senderId: user._id }, { appointmentId: { $in: appointmentIds } }],
      }, { session: dbSession });
      await SessionRecord.deleteMany({
        $or: [{ therapistId: user._id }, { appointmentId: { $in: appointmentIds } }],
      }, { session: dbSession });
      await Appointment.deleteMany({ $or: [{ patientId: user._id }, { therapistId: user._id }] }, { session: dbSession });
      await MoodEntry.deleteMany({ patientId: user._id }, { session: dbSession });
      await WellnessGoal.deleteMany({ patientId: user._id }, { session: dbSession });
      await JournalEntry.deleteMany({ patientId: user._id }, { session: dbSession });
      await ResourceProgress.deleteMany({ patientId: user._id }, { session: dbSession });
      await ExerciseAssignment.deleteMany({ patientId: user._id }, { session: dbSession });
      await TherapistProfile.deleteOne({ userId: user._id }, { session: dbSession });
      await User.deleteOne({ _id: user._id }, { session: dbSession });
    });
  } catch (error) {
    if (error.message === "PASSWORD_MISMATCH") return { error: "Your current password is incorrect." };
    if (error.message === "ACCOUNT_NOT_FOUND") return { error: "This account is no longer available. Sign in again." };
    console.error("Account deletion failed:", error.message);
    return { error: "We couldn't delete your account. No account data was removed; please try again." };
  } finally {
    await dbSession.endSession();
  }

  await authSignOut({ redirectTo: "/login?deleted=1" });
}
