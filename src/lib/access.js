import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import connectToDatabase from "@/lib/mongodb";
import User from "@/models/User";

export function homeForUser(user) {
  if (user?.role === "therapist") return "/therapist";
  return "/dashboard";
}

export async function getCurrentUser() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  await connectToDatabase();
  const user = await User.findById(session.user.id)
    .select("name username phoneNumber email role timezone disabledAt")
    .lean();
  if (!user || user.disabledAt) redirect("/login");
  return {
    id: user._id.toString(),
    name: user.name,
    username: user.username || "",
    phoneNumber: user.phoneNumber || "",
    email: user.email,
    role: user.role,
    timezone: user.timezone || "UTC",
  };
}

export async function requireRole(...roles) {
  const user = await getCurrentUser();
  if (!roles.includes(user.role)) redirect(homeForUser(user));
  return user;
}
