import { redirect } from "next/navigation";
import { personalArea } from "@/lib/registration/server";
import { PersonalNavigation } from "./_components/personal-navigation";

export default async function PersonalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const area = await personalArea();
  if (!area) redirect("/login");
  return (
    <>
      <PersonalNavigation {...area} />
      {children}
    </>
  );
}
