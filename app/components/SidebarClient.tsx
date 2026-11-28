"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { markProjectUsed } from "./sidebar-actions";

export type SidebarProject = {
  id: string;
  name: string;
  lastUseDate: string | null;
  createdAt: string;
};

const navigation = [
  { label: "Accueil", href: "/", icon: "⌂" },
  { label: "Mes tâches", href: "/tasks", icon: "✓" },
  { label: "Équipe", href: "/teams", icon: "👥" },
  { label: "Notifications", href: "/notifications", icon: "🔔" },
  { label: "Calendrier", href: "/calendar", icon: "📅" },
  { label: "Statistiques", href: "/statistics", icon: "📊" },
  { label: "Mes projets", href: "/projects", icon: "◤" },
];

function sortProjects(projects: SidebarProject[]) {
  return [...projects].sort((left, right) => {
    if (left.lastUseDate && right.lastUseDate) {
      const lastUseDifference =
        Date.parse(right.lastUseDate) - Date.parse(left.lastUseDate);
      if (lastUseDifference !== 0) return lastUseDifference;
    } else if (left.lastUseDate) {
      return -1;
    } else if (right.lastUseDate) {
      return 1;
    }

    return Date.parse(right.createdAt) - Date.parse(left.createdAt);
  });
}

export default function SidebarClient({
  initialProjects,
  isAuthenticated,
}: {
  initialProjects: SidebarProject[];
  isAuthenticated: boolean;
}) {
  const pathname = usePathname();
  const [projects, setProjects] = useState(initialProjects);
  const activeProjectId = useRef<string | null>(null);

  useEffect(() => {
    const projectId = pathname.match(/^\/projects\/([^/]+)/)?.[1];
    const nextProjectId = projectId && projectId !== "new" ? projectId : null;

    if (nextProjectId === activeProjectId.current) return;
    activeProjectId.current = nextProjectId;

    if (!nextProjectId) return;

    const optimisticLastUseDate = new Date().toISOString();
    setProjects((current) =>
      sortProjects(
        current.map((project) =>
          project.id === nextProjectId
            ? { ...project, lastUseDate: optimisticLastUseDate }
            : project,
        ),
      ),
    );

    void markProjectUsed(nextProjectId)
      .then((result) => {
        if (!result.success) return;

        setProjects((current) =>
          sortProjects([
            ...current.filter((project) => project.id !== result.project.id),
            {
              ...result.project,
              createdAt:
                current.find((project) => project.id === result.project.id)
                  ?.createdAt ?? result.project.lastUseDate,
            },
          ]),
        );
      })
      .catch((error) => {
        console.error("Impossible de mettre à jour l'ordre des projets :", error);
      });
  }, [pathname]);

  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex h-screen w-64 flex-col overflow-y-auto border-r border-slate-800 bg-slate-900 p-5 text-white">
      <Link href="/" className="mb-8 text-2xl font-bold">
        Project<span className="text-indigo-400">Ly</span>
      </Link>

      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
        Menu principal
      </p>

      <nav className="flex flex-col gap-2">
        {navigation.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <span className="text-lg">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Projets
          </p>

          <Link
            href="/projects/new"
            title="Voir tous les projets"
            className="rounded px-2 text-lg text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            +
          </Link>
        </div>

        <nav className="flex flex-col gap-1">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              title={project.name}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <span className="text-indigo-400">◤</span>
              <span className="truncate">{project.name}</span>
            </Link>
          ))}

          {isAuthenticated && projects.length === 0 && (
            <p className="px-3 py-2 text-xs text-slate-500">
              Aucun projet pour le moment.
            </p>
          )}

          {!isAuthenticated && (
            <Link
              href="/login"
              className="rounded-lg px-3 py-2 text-sm text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              Connectez-vous pour voir vos projets
            </Link>
          )}
        </nav>
      </div>

      <div className="mt-auto border-t border-slate-800 pt-4">
        <Link
          href="/settings"
          className="block rounded-lg px-3 py-3 text-sm text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          ⚙ Paramètres
        </Link>
      </div>
    </aside>
  );
}
