"use client";

import { useEffect, useState, useTransition } from "react";
import type { FormEvent } from "react";

import {
  deleteBacklogEpic,
  deleteBacklogStory,
  deleteProjectTask,
  updateBacklogEpic,
  updateBacklogStory,
  updateProjectTask,
} from "./actions";
import type {
  ProjectEpicItem,
  ProjectItemSelection,
  ProjectSidebarMember,
  ProjectSidebarSprint,
  ProjectStoryItem,
  ProjectTaskItem,
} from "./project-item-types";

type ProjectItemSidebarProps = {
  projectId: string;
  selection: ProjectItemSelection;
  epics: ProjectEpicItem[];
  stories: ProjectStoryItem[];
  sprints: ProjectSidebarSprint[];
  members: ProjectSidebarMember[];
  onClose: () => void;
  onSaved: () => void;
};

const statuses = [
  { value: "TODO", label: "À faire" },
  { value: "IN_PROGRESS", label: "En cours" },
  { value: "TO_REVIEW", label: "À vérifier" },
  { value: "DONE", label: "Terminé" },
] as const;

const priorities = [
  { value: "LOW", label: "Faible" },
  { value: "MEDIUM", label: "Moyenne" },
  { value: "HIGH", label: "Haute" },
  { value: "CRITICAL", label: "Critique" },
] as const;

function getTitle(selection: ProjectItemSelection) {
  return selection.type === "epic"
    ? selection.item.name
    : selection.item.title;
}

function getDescription(selection: ProjectItemSelection) {
  return selection.item.description ?? "";
}

function getTypeLabel(selection: ProjectItemSelection) {
  if (selection.type === "epic") return "Epic";
  if (selection.type === "story") return "Story";
  return selection.item.type === "BUG" ? "Bug" : "Tâche";
}

export default function ProjectItemSidebar(props: ProjectItemSidebarProps) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") props.onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [props.onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/35"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) props.onClose();
      }}
    >
      <aside
        className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-item-sidebar-title"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {getTypeLabel(props.selection)}
            </p>
            <h2
              id="project-item-sidebar-title"
              className="mt-1 break-words text-xl font-semibold text-slate-900"
            >
              {getTitle(props.selection)}
            </h2>
          </div>
          <button
            type="button"
            onClick={props.onClose}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            aria-label="Fermer le panneau"
          >
            ×
          </button>
        </header>

        <SidebarEditor
          key={`${props.selection.type}:${props.selection.item.id}`}
          {...props}
        />
      </aside>
    </div>
  );
}

function SidebarEditor({
  projectId,
  selection,
  epics,
  stories,
  sprints,
  members,
  onClose,
  onSaved,
}: ProjectItemSidebarProps) {
  const [title, setTitle] = useState(getTitle(selection));
  const [description, setDescription] = useState(getDescription(selection));
  const [epicId, setEpicId] = useState(
    selection.type === "story" ? selection.item.epicId ?? "" : "",
  );
  const [type, setType] = useState<ProjectTaskItem["type"]>(
    selection.type === "task" ? selection.item.type : "TASK",
  );
  const [status, setStatus] = useState<ProjectTaskItem["status"]>(
    selection.type === "task" ? selection.item.status : "TODO",
  );
  const [priority, setPriority] = useState<ProjectTaskItem["priority"]>(
    selection.type === "task" ? selection.item.priority : "MEDIUM",
  );
  const [storyId, setStoryId] = useState(
    selection.type === "task" ? selection.item.storyId ?? "" : "",
  );
  const [sprintId, setSprintId] = useState(
    selection.type === "task" ? selection.item.sprintId ?? "" : "",
  );
  const [assigneeId, setAssigneeId] = useState(
    selection.type === "task" ? selection.item.assigneeId ?? "" : "",
  );
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    startTransition(async () => {
      let result: { success: boolean; error?: string };

      if (selection.type === "epic") {
        result = await updateBacklogEpic(
          projectId,
          selection.item.id,
          title,
          description,
        );
      } else if (selection.type === "story") {
        result = await updateBacklogStory(
          projectId,
          selection.item.id,
          title,
          epicId || null,
          description,
        );
      } else {
        result = await updateProjectTask(projectId, selection.item.id, {
          title,
          description,
          type,
          status,
          priority,
          storyId: storyId || null,
          sprintId: sprintId || null,
          assigneeId: assigneeId || null,
        });
      }

      if (!result.success) {
        setError(result.error ?? "Impossible d'enregistrer les modifications.");
        return;
      }

      onSaved();
    });
  }

  function remove() {
    if (!window.confirm(`Supprimer « ${getTitle(selection)} » ?`)) return;

    setError("");
    startTransition(async () => {
      let result: { success: boolean; error?: string };

      if (selection.type === "epic") {
        result = await deleteBacklogEpic(projectId, selection.item.id);
      } else if (selection.type === "story") {
        result = await deleteBacklogStory(projectId, selection.item.id);
      } else {
        result = await deleteProjectTask(projectId, selection.item.id);
      }

      if (!result.success) {
        setError(result.error ?? "Impossible de supprimer cet élément.");
        return;
      }

      onSaved();
    });
  }

  return (
    <form onSubmit={save} className="flex flex-1 flex-col">
      <div className="flex-1 space-y-5 p-6">
        <div>
          <label
            htmlFor="item-title"
            className="mb-2 block text-sm font-medium text-slate-700"
          >
            {selection.type === "epic" ? "Nom" : "Titre"}
          </label>
          <input
            id="item-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={selection.type === "task" ? 150 : 200}
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div>
          <label
            htmlFor="item-description"
            className="mb-2 block text-sm font-medium text-slate-700"
          >
            Description
          </label>
          <textarea
            id="item-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={5}
            maxLength={selection.type === "task" ? 2000 : 5000}
            className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        {selection.type === "story" && (
          <div>
            <label
              htmlFor="item-epic"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Epic associée
            </label>
            <select
              id="item-epic"
              value={epicId}
              onChange={(event) => setEpicId(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              <option value="">Aucune Epic</option>
              {epics.map((epic) => (
                <option key={epic.id} value={epic.id}>
                  {epic.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {selection.type === "task" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="item-type"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Type
                </label>
                <select
                  id="item-type"
                  value={type}
                  onChange={(event) =>
                    setType(event.target.value as typeof type)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="TASK">Tâche</option>
                  <option value="BUG">Bug</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="item-status"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Statut
                </label>
                <select
                  id="item-status"
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as typeof status)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
                >
                  {statuses.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="item-priority"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Priorité
              </label>
              <select
                id="item-priority"
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as typeof priority)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
              >
                {priorities.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="item-story"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Story associée
              </label>
              <select
                id="item-story"
                value={storyId}
                onChange={(event) => setStoryId(event.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
              >
                <option value="">Aucune Story</option>
                {stories.map((story) => {
                  const epicName = epics.find(
                    (epic) => epic.id === story.epicId,
                  )?.name;

                  return (
                    <option key={story.id} value={story.id}>
                      {epicName ? `${epicName} — ${story.title}` : story.title}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label
                htmlFor="item-sprint"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Sprint
              </label>
              <select
                id="item-sprint"
                value={sprintId}
                onChange={(event) => setSprintId(event.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
              >
                <option value="">Aucun Sprint</option>
                {sprints.map((sprint) => (
                  <option key={sprint.id} value={sprint.id}>
                    {sprint.name}
                    {sprint.status === "ACTIVE"
                      ? " (En cours)"
                      : sprint.status === "COMPLETED"
                        ? " (Terminé)"
                        : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="item-assignee"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Assigné à
              </label>
              <select
                id="item-assignee"
                value={assigneeId}
                onChange={(event) => setAssigneeId(event.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
              >
                <option value="">Personne</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name || member.email} — {member.email}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-5">
        <button
          type="button"
          onClick={remove}
          disabled={isPending}
          className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
        >
          Supprimer
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Fermer
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? "Enregistrement..." : "Enregistrer"}
          </button>
        </div>
      </footer>
    </form>
  );
}
