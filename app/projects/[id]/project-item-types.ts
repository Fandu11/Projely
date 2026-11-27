export type ProjectTaskItem = {
  id: string;
  title: string;
  description: string | null;
  type: "TASK" | "BUG";
  status: "TODO" | "IN_PROGRESS" | "TO_REVIEW" | "DONE";
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  storyId: string | null;
  sprintId: string | null;
  assigneeId: string | null;
};

export type ProjectStoryItem = {
  id: string;
  title: string;
  description: string | null;
  epicId: string | null;
};

export type ProjectEpicItem = {
  id: string;
  name: string;
  description: string | null;
};

export type ProjectItemSelection =
  | { type: "task"; item: ProjectTaskItem }
  | { type: "story"; item: ProjectStoryItem }
  | { type: "epic"; item: ProjectEpicItem };

export type ProjectSidebarSprint = {
  id: string;
  name: string;
  status: "PLANNED" | "ACTIVE" | "COMPLETED";
};

export type ProjectSidebarMember = {
  id: string;
  name: string | null;
  email: string;
};
