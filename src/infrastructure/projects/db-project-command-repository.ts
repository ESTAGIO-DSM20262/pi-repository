import { and, eq, inArray, notInArray, sql } from 'drizzle-orm'
import { db } from '@/db'
import {
  projectFavorites,
  projectImages,
  projectProgressRevisions,
  projectProgressTasks,
  projects,
} from '@/db/schema'
import type {
  ProjectCreateRecord,
  ProjectFullUpdateRecord,
  ProjectRepository,
  ProjectRevisionCreateRecord,
  ProjectTaskCreateRecord,
} from '@/domain/enterprise/repositories/project-repository'
import { type ProjectImageRow, splitProjectImages, toProjectImageRows } from './project-image-rows'

function upsertImages(rows: ProjectImageRow[]) {
  return db
    .insert(projectImages)
    .values(rows)
    .onConflictDoUpdate({
      target: projectImages.url,
      set: {
        title: sql`excluded.title`,
        orientation: sql`excluded.orientation`,
        position: sql`excluded.position`,
      },
      setWhere: sql`${projectImages.projectId} = excluded.project_id`,
    })
}

export class DbProjectCommandRepository implements ProjectRepository {
  async create(
    project: ProjectCreateRecord,
    tasks: ProjectTaskCreateRecord[],
    revisions: ProjectRevisionCreateRecord[],
  ): Promise<void> {
    const { details, images } = splitProjectImages(project.publicDetails)
    const imageRows = toProjectImageRows(project.id, images ?? [])
    const projectInsert = db.insert(projects).values({ ...project, publicDetails: details })
    if (tasks.length === 0 && imageRows.length === 0) {
      await projectInsert
      return
    }

    await db.batch([
      projectInsert,
      ...(imageRows.length > 0 ? [upsertImages(imageRows)] : []),
      ...(tasks.length > 0
        ? [
            db.insert(projectProgressTasks).values(tasks),
            db.insert(projectProgressRevisions).values(revisions),
          ]
        : []),
    ])
  }

  async update(id: string, record: ProjectFullUpdateRecord): Promise<void> {
    const { details, images } = splitProjectImages(record.publicDetails)
    const projectUpdate = db
      .update(projects)
      .set({ ...record, publicDetails: details })
      .where(eq(projects.id, id))
    if (images === undefined) {
      await projectUpdate
      return
    }

    const imageRows = toProjectImageRows(id, images)
    const keptUrls = imageRows.map((row) => row.url)
    await db.batch([
      projectUpdate,
      db
        .delete(projectImages)
        .where(
          keptUrls.length > 0
            ? and(eq(projectImages.projectId, id), notInArray(projectImages.url, keptUrls))
            : eq(projectImages.projectId, id),
        ),
      ...(imageRows.length > 0 ? [upsertImages(imageRows)] : []),
    ])
  }

  async setActive(id: string, active: boolean, changedAt: Date): Promise<void> {
    await db
      .update(projects)
      .set({ active, deactivatedAt: active ? null : changedAt })
      .where(eq(projects.id, id))
  }

  async delete(id: string): Promise<void> {
    await db.batch([
      db.delete(projectProgressRevisions).where(eq(projectProgressRevisions.projectId, id)),
      db.delete(projectProgressTasks).where(eq(projectProgressTasks.projectId, id)),
      db.delete(projectFavorites).where(eq(projectFavorites.projectId, id)),
      db.delete(projectImages).where(eq(projectImages.projectId, id)),
      db.delete(projects).where(eq(projects.id, id)),
    ])
  }

  async hasTasksAssignedToMembers(projectId: string, memberEmails: string[]): Promise<boolean> {
    if (memberEmails.length === 0) return false
    const [task] = await db
      .select({ id: projectProgressTasks.id })
      .from(projectProgressTasks)
      .where(
        and(
          eq(projectProgressTasks.projectId, projectId),
          inArray(sql<string>`lower(${projectProgressTasks.targetStudentEmail})`, memberEmails),
        ),
      )
      .limit(1)
    return Boolean(task)
  }
}
