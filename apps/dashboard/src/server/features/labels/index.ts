import { TRPCError } from '@trpc/server';
import { and, asc, eq, or, sql } from 'drizzle-orm';
import { db } from '@/server/db';
import { labels, projectLabels, projects, type Label } from '@/server/db/schema';

export type LabelListItem = {
  id: string;
  name: string;
  color: string;
  createdAt: Date;
  projectCount: number;
};

/**
 * Identifies the label owner. `owner` stores the Better Auth email (same form as
 * `projects.owner`); the id is matched too as a defensive fallback, mirroring
 * the projects feature's `isProjectOwner`.
 */
export type Requester = { id: string; email: string };

// SQL predicate: labels owned by `r`.
const ownedBy = (r: Requester) => or(eq(labels.owner, r.email), eq(labels.owner, r.id));

// Load a label and assert `requester` owns it. Labels are personal, so there is
// no admin reach here (no admin UI manages another user's labels).
const requireOwnedLabel = async (id: string, requester: Requester): Promise<Label> => {
  const label = await db.query.labels.findFirst({ where: eq(labels.id, id) });
  if (!label) throw new TRPCError({ code: 'NOT_FOUND', message: 'Label not found.' });
  if (label.owner !== requester.email && label.owner !== requester.id) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'You do not have access to this label.' });
  }
  return label;
};

// Postgres unique_violation — two labels racing for the same name. The DB
// unique index is the source of truth, mirroring the project feature.
const isUniqueViolation = (err: unknown): boolean =>
  typeof err === 'object' &&
  err !== null &&
  'code' in err &&
  (err as { code: unknown }).code === '23505';

const takenError = () =>
  new TRPCError({ code: 'CONFLICT', message: 'A label with that name already exists.' });

/**
 * Labels with how many projects each is assigned to — drives the labels page
 * and the projects filter. Left join so unused labels still report a 0 count.
 *
 * Scoped to `requester` when given (the regular dashboard); called with no
 * argument only from the admin features, which span all owners.
 */
export const listLabels = (requester?: Requester): Promise<LabelListItem[]> =>
  db
    .select({
      id: labels.id,
      name: labels.name,
      color: labels.color,
      createdAt: labels.createdAt,
      projectCount: sql<number>`count(${projectLabels.projectId})`.mapWith(Number),
    })
    .from(labels)
    .leftJoin(projectLabels, eq(projectLabels.labelId, labels.id))
    .where(requester ? ownedBy(requester) : undefined)
    .groupBy(labels.id)
    .orderBy(asc(labels.name));

export const createLabel = async (input: {
  name: string;
  color: string;
  owner: string;
}): Promise<Label> => {
  try {
    const [row] = await db
      .insert(labels)
      .values({ name: input.name, color: input.color, owner: input.owner })
      .returning();
    if (!row) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
    return row;
  } catch (err) {
    if (isUniqueViolation(err)) throw takenError();
    throw err;
  }
};

// Deleting a label cascades to its assignments (project_labels FK), so this is
// a single delete — projects keep their other labels. Owner-gated.
export const deleteLabel = async (input: {
  id: string;
  requester: Requester;
}): Promise<{ id: string }> => {
  await requireOwnedLabel(input.id, input.requester);
  await db.delete(labels).where(eq(labels.id, input.id));
  return { id: input.id };
};

// Whether `requester` owns the project. Assignments only ever connect a user's
// own label to their own project, so both sides are checked.
const ownsProject = async (projectId: string, requester: Requester): Promise<boolean> => {
  const project = await db.query.projects.findFirst({
    where: eq(projects.id, projectId),
    columns: { owner: true },
  });
  return (
    Boolean(project) && (project!.owner === requester.email || project!.owner === requester.id)
  );
};

// Idempotent assign — re-assigning an already-attached label is a no-op rather
// than a unique-violation error. Both the project and the label must belong to
// the requester.
export const assignLabel = async (input: {
  projectId: string;
  labelId: string;
  requester: Requester;
}): Promise<{ projectId: string; labelId: string }> => {
  await requireOwnedLabel(input.labelId, input.requester);
  if (!(await ownsProject(input.projectId, input.requester))) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'You do not have access to this project.' });
  }
  await db
    .insert(projectLabels)
    .values({ projectId: input.projectId, labelId: input.labelId })
    .onConflictDoNothing();
  return { projectId: input.projectId, labelId: input.labelId };
};

export const unassignLabel = async (input: {
  projectId: string;
  labelId: string;
  requester: Requester;
}): Promise<{ projectId: string; labelId: string }> => {
  await requireOwnedLabel(input.labelId, input.requester);
  if (!(await ownsProject(input.projectId, input.requester))) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'You do not have access to this project.' });
  }
  await db
    .delete(projectLabels)
    .where(
      and(eq(projectLabels.projectId, input.projectId), eq(projectLabels.labelId, input.labelId))
    );
  return { projectId: input.projectId, labelId: input.labelId };
};
