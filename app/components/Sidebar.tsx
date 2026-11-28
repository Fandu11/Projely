import { headers } from "next/headers";

import { auth } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";

import SidebarClient from "./SidebarClient";

export default async function Sidebar() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const projects = session?.user
    ? await prisma.project.findMany({
        where: {
          OR: [
            { ownerId: session.user.id },
            { members: { some: { id: session.user.id } } },
          ],
        },
        select: {
          id: true,
          name: true,
          lastUseDate: true,
          createdAt: true,
        },
        orderBy: [
          { lastUseDate: { sort: "desc", nulls: "last" } },
          { createdAt: "desc" },
        ],
      })
    : [];

  return (
    <SidebarClient
      isAuthenticated={Boolean(session?.user)}
      initialProjects={projects.map((project) => ({
        ...project,
        lastUseDate: project.lastUseDate?.toISOString() ?? null,
        createdAt: project.createdAt.toISOString(),
      }))}
    />
  );
}
