"use client";
import { usePathname } from "next/navigation";
import { ROLE_ROUTES, type AppRole } from "@/lib/auth/roles";
import { useI18n } from "@/lib/i18n/provider";

export function PersonalNavigation({
  roles,
  canRegister,
}: {
  roles: AppRole[];
  canRegister: boolean;
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const links = roles.map((role) => ({
    href: ROLE_ROUTES[role],
    label: t("roles." + role),
  }));
  if (canRegister)
    links.push({ href: "/register", label: t("registration.join") });
  return (
    <nav className="bg-indigo-950 text-white" aria-label={t("access.area")}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-1 px-4 py-2 text-sm sm:px-6 lg:px-8">
        <span className="mr-3 font-semibold text-indigo-200">
          {t("access.area")}
        </span>
        {links.map(({ href, label }) => {
          const current = pathname === href || pathname.startsWith(href + "/");
          return (
            <a
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={
                "rounded-lg px-3 py-2 font-medium " +
                (current ? "bg-white text-indigo-950" : "hover:bg-indigo-800")
              }
            >
              {label}
            </a>
          );
        })}
      </div>
    </nav>
  );
}
