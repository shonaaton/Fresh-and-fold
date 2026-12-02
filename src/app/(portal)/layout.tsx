import Sidebar from "@/components/Sidebar";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { logout } from "../login/actions";

export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const settings = await getSettings();
  return (
    <div className="min-h-screen">
      <Sidebar businessName={settings.businessName} isAdmin={user.role === "ADMIN"} userName={user.name} logout={logout} />
      <main className="px-3 pb-24 pt-4 sm:px-6 sm:pt-6 lg:ml-60 lg:p-8">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
