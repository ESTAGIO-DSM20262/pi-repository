import { and, eq, inArray, notInArray, sql } from 'drizzle-orm'
import { type DbTransaction, db } from '@/db'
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

function upsertImages(tx: DbTransaction, rows: ProjectImageRow[]) {
  return tx
    .insert(projectImages)
    .values(rows)
    .onConflictDoUpdate({
      target: projectImages.url,
      set: {
        thumbUrl: sql`coalesce(excluded.thumb_url, ${projectImages.thumbUrl})`,
        displayUrl: sql`coalesce(excluded.display_url, ${projectImages.displayUrl})`,
        width: sql`coalesce(excluded.width, ${projectImages.width})`,
        height: sql`coalesce(excluded.height, ${projectImages.height})`,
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
    if (tasks.length === 0 && imageRows.length === 0) {
      await db.insert(projects).values({ ...project, publicDetails: details })
      return
    }

    await db.transaction(async (tx) => {
      await tx.insert(projects).values({ ...project, publicDetails: details })
      if (imageRows.length > 0) await upsertImages(tx, imageRows)
      if (tasks.length > 0) {
        await tx.insert(projectProgressTasks).values(tasks)
        await tx.insert(projectProgressRevisions).values(revisions)
      }
    })
  }

  async update(id: string, record: ProjectFullUpdateRecord): Promise<void> {
    const { details, images } = splitProjectImages(record.publicDetails)
    if (images === undefined) {
      await db
        .update(projects)
        .set({ ...record, publicDetails: details })
        .where(eq(projects.id, id))
      return
    }

    const imageRows = toProjectImageRows(id, images)
    const keptUrls = imageRows.map((row) => row.url)
    await db.transaction(async (tx) => {
      await tx
        .update(projects)
        .set({ ...record, publicDetails: details })
        .where(eq(projects.id, id))
      await tx
        .delete(projectImages)
        .where(
          keptUrls.length > 0
            ? and(eq(projectImages.projectId, id), notInArray(projectImages.url, keptUrls))
            : eq(projectImages.projectId, id),
        )
      if (imageRows.length > 0) await upsertImages(tx, imageRows)
    })
  }

  async setActive(id: string, active: boolean, changedAt: Date): Promise<void> {
    await db
      .update(projects)
      .set({ active, deactivatedAt: active ? null : changedAt })
      .where(eq(projects.id, id))
  }

  async delete(id: string): Promise<void> {
    await db.transaction(async (tx) => {
      await tx.delete(projectProgressRevisions).where(eq(projectProgressRevisions.projectId, id))
      await tx.delete(projectProgressTasks).where(eq(projectProgressTasks.projectId, id))
      await tx.delete(projectFavorites).where(eq(projectFavorites.projectId, id))
      await tx.delete(projectImages).where(eq(projectImages.projectId, id))
      await tx.delete(projects).where(eq(projects.id, id))
    })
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
