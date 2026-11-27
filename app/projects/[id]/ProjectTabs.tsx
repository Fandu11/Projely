
"use client";

import {
  useActionState,
  useState,
  useTransition,
} from "react";
import type { MouseEvent as ReactMouseEvent, ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import BacklogSection from "./BacklogSection";
import ProjectItemSidebar from "./ProjectItemSidebar";
import SprintsSection from "./SprintsSection";
import ProjectSettings from "./ProjectSettings";
import type {
  ProjectEpicItem,
  ProjectItemSelection,
  ProjectSidebarSprint,
  ProjectStoryItem,
  ProjectTaskItem,
} from "./project-item-types";

import {
  addProjectMember,
  removeProjectMember,
  updateStorySprint,
  type MemberActionState,
} from "./actions";

type ProjectMember = {
  id: string;
  name: string | null;
  email: string;
};

type SprintStory = {
  id: string;
  title: string;
  sprintId: string;
  epicName: string | null;
  assignees: ProjectMember[];
  taskCount: number;
  completedTaskCount: number;
  status: "TODO" | "IN_PROGRESS" | "DONE";
};

type ProjectSprint = {
  id: string;
  name: string;
  goal: string | null;
  startDate: string;
  endDate: string;
  status: "PLANNED" | "ACTIVE" | "COMPLETED";
  totalStories: number;
  completedStories: number;
  stories: SprintStory[];
};

type BacklogTask = ProjectTaskItem & {
  assignee: ProjectMember | null;
};

type BacklogStory = ProjectStoryItem & {
  sprintId: string | null;
  tasks: BacklogTask[];
};

type BacklogEpic = ProjectEpicItem & {
  stories: BacklogStory[];
};

type ProjectTabsProps = {
  projectId: string;
  currentUserId: string;
  ownerId: string;
  owner: ProjectMember;
  members: ProjectMember[];
  tasksContent: ReactNode;
  calendarContent: ReactNode;
  sprints: ProjectSprint[];
  projectTasks: ProjectTaskItem[];
  sidebarSprints: ProjectSidebarSprint[];
  epics: BacklogEpic[];
  standaloneStories: BacklogStory[];
  standaloneTasks: BacklogTask[];
  projectName: string;
  projectDescription: string | null;
};

const tabs = [
  { id: "tasks", label: "Tâches" },
  { id: "backlog", label: "Backlog" },
  { id: "sprints", label: "Sprints" },
  { id: "calendar", label: "Vue calendrier" },
  { id: "members", label: "Membres" },
  { id: "settings", label: "Paramètres" },
] as const;

type TabId = (typeof tabs)[number]["id"];

const initialMemberState: MemberActionState = {};


function StorySprintAssignment({
  projectId,
  story,
  sprints,
}: {
  projectId: string;
  story: BacklogStory;
  sprints: ProjectSprint[];
}) {
  const router = useRouter();
  const [selectedSprintId, setSelectedSprintId] = useState(
    story.sprintId ?? "",
  );
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const availableSprints = sprints.filter(
    (sprint) =>
      sprint.status !== "COMPLETED" ||
      sprint.id === story.sprintId,
  );

  function updateSprintAssignment(sprintId: string) {
    setError("");
    setSelectedSprintId(sprintId);

    startTransition(async () => {
      const result = await updateStorySprint(
        projectId,
        story.id,
        sprintId || null,
      );

      if (!result.success) {
        setSelectedSprintId(story.sprintId ?? "");
        setError(result.error ?? "Impossible de déplacer la Story.");
        return;
      }

      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <div className="flex items-center gap-2">
        <label
          htmlFor={`story-sprint-${story.id}`}
          className="sr-only"
        >
          Sprint de la story {story.title}
        </label>
        <select
          id={`story-sprint-${story.id}`}
          value={selectedSprintId}
          onChange={(event) => updateSprintAssignment(event.target.value)}
          disabled={isPending}
          className="max-w-52 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
        >
          <option value="">Aucun sprint</option>
          {availableSprints.map((sprint) => (
            <option
              key={sprint.id}
              value={sprint.id}
              disabled={sprint.status === "COMPLETED"}
            >
              {sprint.name}
              {sprint.status === "COMPLETED" ? " (terminé)" : ""}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export default function ProjectTabs({
  projectId,
  projectName,
  projectDescription,
  currentUserId,
  ownerId,
  owner,
  members,
  tasksContent,
  calendarContent,
  sprints,
  projectTasks,
  sidebarSprints,
  epics,
  standaloneStories,
  standaloneTasks,
}: ProjectTabsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [selectedItem, setSelectedItem] =
    useState<ProjectItemSelection | null>(null);

  const tabParam = searchParams.get("tab");
  const activeTab: TabId = tabs.some((item) => item.id === tabParam)
    ? (tabParam as TabId)
    : "tasks";

  const allMembers = [
    { ...owner, role: "Propriétaire" },
    ...members
      .filter((member) => member.id !== owner.id)
      .map((member) => ({
        ...member,
        role: "Membre",
      })),
  ];
  const assignees = [owner, ...members.filter((member) => member.id !== owner.id)];

  const [memberState, memberFormAction, isAddingMember] = useActionState(
    addProjectMember.bind(null, projectId),
    initialMemberState,
  );

  const projectStories = [
    ...epics.flatMap((epic) =>
      epic.stories.map((story) => ({
        ...story,
        epicId: epic.id,
        epicName: epic.name,
      })),
    ),
    ...standaloneStories.map((story) => ({
      ...story,
      epicName: null,
    })),
  ];

  function handleProjectTaskClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) return;

    const taskCard = target.closest<HTMLElement>("[data-project-task-id]");
    const taskId = taskCard?.dataset.projectTaskId;
    if (!taskId) return;

    const task = projectTasks.find((item) => item.id === taskId);
    if (!task) return;

    event.preventDefault();
    setSelectedItem({ type: "task", item: task });
  }

  const unfinishedStories = projectStories.filter((story) => {
    const isUnfinished =
      story.tasks.length === 0 ||
      story.tasks.some((task) => task.status !== "DONE");

    return isUnfinished && story.sprintId === null;
  });

  const hasUnfinishedStories = projectStories.some(
    (story) =>
      story.tasks.length === 0 ||
      story.tasks.some((task) => task.status !== "DONE"),
  );

  return (
    <div onClickCapture={handleProjectTaskClick}>
      <nav
        className="mb-6 flex gap-6 overflow-x-auto border-b border-slate-200"
        aria-label="Sections du projet"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              const params = new URLSearchParams(searchParams.toString());
              params.set("tab", tab.id);

              router.replace(`${pathname}?${params.toString()}`, {
                scroll: false,
              });
            }}
            className={`shrink-0 border-b-2 px-3 py-3 text-sm font-medium transition ${
              activeTab === tab.id
                ? "border-blue-600 text-blue-700"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
            aria-current={activeTab === tab.id ? "page" : undefined}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "tasks" && tasksContent}

      {activeTab === "backlog" && (
        <BacklogSection
          projectId={projectId}
          epics={epics}
          standaloneStories={standaloneStories}
          standaloneTasks={standaloneTasks ?? []}
          onSelectEpic={(epic) => setSelectedItem({ type: "epic", item: epic })}
          onSelectStory={(story) => setSelectedItem({ type: "story", item: story })}
          onSelectTask={(task) => setSelectedItem({ type: "task", item: task })}
        />
      )}

      {activeTab === "sprints" && (
        <div className="space-y-8">
          <SprintsSection
            projectId={projectId}
            sprints={sprints}
            onStoryClick={(storyId) => {
              const story = projectStories.find(
                (item) => item.id === storyId,
              );

              if (story) {
                setSelectedItem({ type: "story", item: story });
              }
            }}
          />

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Stories non terminées
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {unfinishedStories.length} story(s) sans sprint à organiser
              </p>
            </div>

            {unfinishedStories.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">
                {hasUnfinishedStories
                  ? "Toutes les stories non terminées sont déjà placées dans un sprint."
                  : "Toutes les stories du projet sont terminées."}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {unfinishedStories.map((story) => {
                  const remainingTasks = story.tasks.filter(
                    (task) => task.status !== "DONE",
                  ).length;

                  return (
                    <div
                      key={story.id}
                      className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
                    >
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">
                        <button
                          type="button"
                          onClick={() => setSelectedItem({ type: "story", item: story })}
                          className="truncate text-left hover:text-blue-700"
                        >
                          {story.title}
                        </button>
                      </span>

                      {story.epicName && (
                        <span className="text-xs text-slate-500">
                          Epic : {story.epicName}
                        </span>
                      )}

                      <span className="text-xs font-medium text-amber-600">
                        {remainingTasks} tâche(s) restante(s)
                      </span>

                      <StorySprintAssignment
                        projectId={projectId}
                        story={story}
                        sprints={sprints}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === "calendar" && calendarContent}

      {activeTab === "members" && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-900">
              Membres du projet
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {allMembers.length} personne(s) dans ce projet
            </p>
          </div>

          {currentUserId === ownerId && (
            <form
              action={memberFormAction}
              className="mb-6 rounded-lg border border-slate-200 p-4"
            >
              <label
                htmlFor="member-email"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Ajouter un membre par e-mail
              </label>

              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  id="member-email"
                  name="email"
                  type="email"
                  required
                  placeholder="exemple@email.com"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />

                <button
                  type="submit"
                  disabled={isAddingMember}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isAddingMember ? "Ajout..." : "Ajouter"}
                </button>
              </div>

              {memberState.error && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {memberState.error}
                </p>
              )}

              {memberState.success && (
                <p role="status" className="mt-3 text-sm text-green-700">
                  {memberState.success}
                </p>
              )}
            </form>
          )}

          <div className="divide-y divide-slate-100">
            {allMembers.map((member) => (
              <div
                key={member.id}
                className="flex items-center gap-3 py-4"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-700">
                  {(member.name || member.email)
                    .charAt(0)
                    .toUpperCase()}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">
                    {member.name || "Sans nom"}
                  </p>

                  <p className="truncate text-sm text-slate-500">
                    {member.email}
                  </p>
                </div>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  {member.role}
                </span>

                {currentUserId === ownerId && member.id !== ownerId && (
                  <form
                    action={removeProjectMember.bind(null, projectId)}
                    onSubmit={(event) => {
                      const confirmed = window.confirm(
                        `Retirer ${
                          member.name || member.email
                        } de ce projet ?`,
                      );

                      if (!confirmed) {
                        event.preventDefault();
                      }
                    }}
                  >
                    <input
                      type="hidden"
                      name="memberId"
                      value={member.id}
                    />

                    <button
                      type="submit"
                      className="rounded-lg px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      Retirer
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === "settings" && (
        <ProjectSettings
          projectId={projectId}
          projectName={projectName}
          projectDescription={projectDescription}
          isOwner={currentUserId === ownerId}
        />
      )}

      {selectedItem && (
        <ProjectItemSidebar
          projectId={projectId}
          selection={selectedItem}
          epics={epics.map(({ id, name, description }) => ({ id, name, description }))}
          stories={projectStories.map(({ id, title, description, epicId }) => ({
            id,
            title,
            description,
            epicId,
          }))}
          sprints={sidebarSprints}
          members={assignees}
          onClose={() => setSelectedItem(null)}
          onSaved={() => {
            setSelectedItem(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
