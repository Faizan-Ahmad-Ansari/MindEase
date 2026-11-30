"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth, signIn as authSignIn, signOut as authSignOut } from "@/auth";
import connectToDatabase from "@/lib/mongodb";
import User from "@/models/User";
import TherapistProfile from "@/models/TherapistProfile";
import { signUpSchema, credentialsSchema } from "@/lib/validation";

export async function signIn(_previousState, formData) {
  const parsed = credentialsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Enter a valid email and password." };
  try {
    await authSignIn("credentials", { ...parsed.data, redirectTo: "/dashboard" });
  } catch (error) {
    if (error instanceof AuthError) return { error: "We couldn't sign you in with those details." };
    throw error;
  }
}

export async function signUp(_previousState, formData) {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return { error: firstIssue?.message || "Check the registration details and try again." };
  }

  try {
    await connectToDatabase();
    const { name, username, phoneNumber, email, password, role, specialization, biography } = parsed.data;
    const passwordHash = await bcrypt.hash(password, 12);
    await User.init();
    const dbSession = await User.startSession();
    try {
      await dbSession.withTransaction(async () => {
        const [user] = await User.create([{ name, username, phoneNumber, email, passwordHash, role }], { session: dbSession });
        if (role === "therapist") {
          await TherapistProfile.create([{
            userId: user._id,
            publicName: name,
            specialization,
            biography,
          }], { session: dbSession });
        }
      });
    } finally {
      await dbSession.endSession();
    }
  } catch (error) {
    if (error?.code === 11000) {
      if (error.keyPattern?.username || error.keyValue?.username) return { error: "That username is already taken. Choose another one." };
      return { error: "An account with this email already exists. Try signing in." };
    }
    console.error("Account registration failed:", error.message);
    return { error: error.message.includes("MONGODB_URI") ? error.message : "We couldn't create the account. Check the database connection and try again." };
  }

  revalidatePath("/", "layout");
  redirect("/login?registered=1");
}

export async function signOut() {
  await authSignOut({ redirectTo: "/login" });
}

export async function requestPasswordReset() {
  return { error: "Email password reset is not enabled. Sign in and change your password from settings, or contact support." };
}

export async function updatePassword(_previousState, formData) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const currentPassword = String(formData.get("current_password") || "");
  const password = String(formData.get("password") || "");
  const confirmation = String(formData.get("confirmation") || "");
  if (password.length < 10 || password.length > 128) return { error: "Use a password with 10 to 128 characters." };
  if (password !== confirmation) return { error: "Those passwords do not match." };
  if (!currentPassword) return { error: "Enter your current password to continue." };
  await connectToDatabase();
  const user = await User.findById(session.user.id).select("+passwordHash");
  if (!user || !await bcrypt.compare(currentPassword, user.passwordHash)) return { error: "Your current password is incorrect." };
  user.passwordHash = await bcrypt.hash(password, 12);
  await user.save();
  return { success: "Password updated." };
}

