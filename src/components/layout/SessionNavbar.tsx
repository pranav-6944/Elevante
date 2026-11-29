import { getCurrentAuthProfile } from "@/lib/auth/session";
import { Navbar } from "@/components/layout/Navbar";

export async function SessionNavbar() {
  const profile = await getCurrentAuthProfile();
  return (
    <Navbar sessionUser={profile ? { role: profile.role, fullName: profile.fullName } : null} />
  );
}
