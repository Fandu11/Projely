"use server";

import { headers } from "next/headers";

import { auth } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";

export async function markProjectUsed(projectId: string) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user?.id) {
      return { success: false as const };
    }

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [
          { ownerId: session.user.id },
          { members: { some: { id: session.user.id } } },
        ],
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (!project) {
      return { success: false as const };
    }

    const lastUseDate = new Date();

    await prisma.project.update({
      where: { id: project.id },
      data: { lastUseDate },
    });

    return {
      success: true as const,
      project: {
        ...project,
        lastUseDate: lastUseDate.toISOString(),
      },
    };
  } catch (error) {
    console.error("Impossible d'enregistrer la dernière utilisation du projet :", error);
    return { success: false as const };
  }
}
