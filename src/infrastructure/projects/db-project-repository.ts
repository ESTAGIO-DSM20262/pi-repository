import { desc, eq } from 'drizzle-orm'
import { db } from '@/db'
import { projectImages, projects, semesterAwards } from '@/db/schema'
import type { Project, ProjectImage } from '@/domain/enterprise/entities/project'
import type { ProjectReader } from '@/domain/enterprise/repositories/project-reader'
import { attachProjectImages, groupProjectImages } from './project-image-rows'

type ProjectRow = typeof projects.$inferSelect

const imageColumns = {
  projectId: projectImages.projectId,
  url: projectImages.url,
  thumbUrl: projectImages.thumbUrl,
  displayUrl: projectImages.displayUrl,
  width: projectImages.width,
  height: projectImages.height,
  title: projectImages.title,
  orientation: projectImages.orientation,
  position: projectImages.position,
}

export function toDomainProject(
  row: ProjectRow,
  bestOfSemester = false,
  images?: ProjectImage[],
): Project {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    cycle: row.cycle,
    semester: row.semester,
    course: row.course,
    advisor: { email: row.advisorEmail, name: row.advisorName },
    coAdvisors: row.coAdvisors,
    memberEmails: row.memberEmails,
    teamMembers: row.teamMembers,
    languages: row.languages,
    stack: row.stack,
    theme: row.theme,
    status: row.status,
    verified: row.verified,
    bestOfSemester,
    active: row.active,
    accessCount: 0,
    cover: {
      icon: 'fi-rr-folder-open',
      label: row.theme,
      tone: row.status === 'publicado' ? 'blue' : 'slate',
    },
    publicDetails: attachProjectImages(row.publicDetails, images),
  }
}

async function loadAwardedProjectIds() {
  try {
    const rows = await db.select({ projectId: semesterAwards.projectId }).from(semesterAwards)
    return new Set(rows.map((row) => row.projectId))
  } catch (error) {
    console.error('[Melhor PI do semestre]', error)
    return new Set<string>()
  }
}

export class DbProjectRepository implements ProjectReader {
  async findAll(): Promise<Project[]> {
    const [rows, imageRows, awarded] = await Promise.all([
      db.select().from(projects).orderBy(desc(projects.createdAt)),
      db.select(imageColumns).from(projectImages),
      loadAwardedProjectIds(),
    ])
    const images = groupProjectImages(imageRows)
    return rows.map((row) => toDomainProject(row, awarded.has(row.id), images.get(row.id)))
  }

  async findById(id: string): Promise<Project | null> {
    const [[row], imageRows, awarded] = await Promise.all([
      db.select().from(projects).where(eq(projects.id, id)).limit(1),
      db.select(imageColumns).from(projectImages).where(eq(projectImages.projectId, id)),
      loadAwardedProjectIds(),
    ])
    if (!row) return null
    return toDomainProject(row, awarded.has(row.id), groupProjectImages(imageRows).get(row.id))
  }
}
