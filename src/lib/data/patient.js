import "server-only";
import { getCurrentUser } from "@/lib/access";

export async function getPatientContext() {
  const user = await getCurrentUser();
  return {
    connected: true,
    user: { id: user.id, email: user.email },
    profile: { display_name: user.name, username: user.username, phone_number: user.phoneNumber, role: user.role, timezone: user.timezone || "UTC" },
  };
}
