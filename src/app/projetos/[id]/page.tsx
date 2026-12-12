import { and, eq, inArray, sql } from 'drizzle-orm'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { GetProjectVerificationUseCase } from '@/application/projects/get-project-verification-use-case'
import {
  canDeleteProject,
  canManageActivation,
  canManageProgress as canManageProjectProgress,
  canVerifyProject,
  canViewProgress,
  canViewProject,
  resolveProjectEditScope,
} from '@/application/projects/project-permissions'
import { canChooseSemesterAward } from '@/application/projects/semester-awards'
import { ProjectPublicView } from '@/components/projects/ProjectPublicView'
import { db } from '@/db'
import { users } from '@/db/schema'
import type { Project, ProjectTeamMember } from '@/domain/enterprise/entities/project'
import { getProjectAdvisors, isProjectActive } from '@/domain/enterprise/entities/project-advisors'
import type {
  ProjectVerificationSummary,
  VerificationCriterionId,
} from '@/domain/enterprise/entities/project-verification'
import { findCourseAbbreviation } from '@/infrastructure/courses/course-queries'
import { CompositeProjectRepository } from '@/infrastructure/projects/composite-project-repository'
import { DbProjectVerificationRepository } from '@/infrastructure/projects/db-project-verification-repository'
import { auth } from '@/libs/auth'
import { getSafeSocialProfileUrl } from '@/presentation/profile/social-profile-url'

export const instant = false

interface ProjectPageProps {
  params: Promise<{ id: string }>
}

async function findProject(id: string): Promise<Project | null> {
  return new CompositeProjectRepository().findById(id)
}

async function findPublicProject(id: string) {
  const project = await findProject(id)
  return project && isProjectActive(project) ? project : null
}

async function addRegisteredSocialProfiles(project: Project): Promise<Project> {
  const sourceTeam = project.teamMembers?.length
    ? project.teamMembers
    : (project.publicDetails?.team ?? [])
  const advisorEmails = getProjectAdvisors(project).map((advisor) =>
    advisor.email.trim().toLowerCase(),
  )
  const emails = [
    ...new Set([
      ...advisorEmails,
      ...project.memberEmails.map((email) => email.trim().toLowerCase()),
      ...sourceTeam
        .map((member) => member.studentEmail?.trim().toLowerCase())
        .filter((email): email is string => Boolean(email)),
    ]),
  ]

  const records = await db
    .select({
      email: users.email,
      name: users.name,
      role: users.role,
      githubUrl: users.githubUrl,
      linkedinUrl: users.linkedinUrl,
    })
    .from(users)
    .where(inArray(sql<string>`lower(${users.email})`, emails))

  const profiles = new Map(records.map((record) => [record.email.trim().toLowerCase(), record]))
  const team: ProjectTeamMember[] = sourceTeam.map((member) => {
    const email = member.studentEmail?.trim().toLowerCase()
    const registered = email ? profiles.get(email) : undefined
    return {
      ...member,
      studentEmail: member.studentEmail ?? email,
      name: registered?.name ?? member.name,
      githubUrl:
        registered?.role === 'student'
          ? (getSafeSocialProfileUrl(registered.githubUrl, 'github') ?? undefined)
          : undefined,
      linkedinUrl:
        registered?.role === 'student'
          ? (getSafeSocialProfileUrl(registered.linkedinUrl, 'linkedin') ?? undefined)
          : undefined,
    }
  })

  const withProfile = (advisor: Project['advisor']): Project['advisor'] => {
    const profile = profiles.get(advisor.email.trim().toLowerCase())
    const isProfessor = profile?.role === 'professor'
    return {
      ...advisor,
      name: profile?.name ?? advisor.name,
      githubUrl: isProfessor
        ? (getSafeSocialProfileUrl(profile.githubUrl, 'github') ?? undefined)
        : undefined,
      linkedinUrl: isProfessor
        ? (getSafeSocialProfileUrl(profile.linkedinUrl, 'linkedin') ?? undefined)
        : undefined,
    }
  }

  return {
    ...project,
    advisor: withProfile(project.advisor),
    coAdvisors: (project.coAdvisors ?? []).map(withProfile),
    teamMembers: team,
    publicDetails: project.publicDetails
      ? { ...project.publicDetails, team }
      : project.publicDetails,
  }
}

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
  const { id } = await params
  const project = await findPublicProject(id)

  if (!project) return { title: 'Projeto | Acervo Acadêmico' }

  return {
    title: `${project.title} | Acervo Acadêmico`,
    description: project.summary,
  }
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { id } = await params
  const foundProject = await findProject(id)
  if (!foundProject) notFound()

  const session = await auth.api.getSession({ headers: await headers() })
  const sessionUserId = session?.user?.id ? String(session.user.id) : ''
  const [account] = sessionUserId
    ? await db
        .select({ id: users.id, email: users.email, name: users.name, role: users.role })
        .from(users)
        .where(and(eq(users.id, sessionUserId), eq(users.active, true)))
        .limit(1)
    : []
  const viewer = account
    ? {
        id: account.id,
        email: account.email.trim().toLowerCase(),
        name: account.name,
        role: account.role,
      }
    : null

  if (!canViewProject(foundProject, viewer)) notFound()
  const project = await addRegisteredSocialProfiles(foundProject)

  const canViewProjectProgress = viewer !== null && canViewProgress(project, viewer)
  const canEditProject =
    viewer !== null &&
    (isProjectActive(project) || viewer.role === 'admin') &&
    resolveProjectEditScope(project, viewer) !== null
  const canManageProgress = viewer !== null && canManageProjectProgress(project, viewer)
  const canVerify = viewer !== null && canVerifyProject(project, viewer)
  const canManageProjectActivation = viewer !== null && canManageActivation(project, viewer)
  const canDeleteInactiveProject = viewer !== null && canDeleteProject(viewer)

  const courseAbbreviation = await findCourseAbbreviation(project.course ?? null)

  let verification: ProjectVerificationSummary | null = null
  let viewerVerification: { criteria: VerificationCriterionId[] } | null = null
  if (project.status === 'publicado') {
    const getVerification = new GetProjectVerificationUseCase(new DbProjectVerificationRepository())
    verification = await getVerification.execute({ project })
    const mine =
      viewer && canVerify ? await getVerification.findViewerCriteria(project.id, viewer.id) : null
    viewerVerification = mine ? { criteria: mine } : null
  }

  return (
    <ProjectPublicView
      project={project}
      isAuthenticated={Boolean(session)}
      canManageProgress={canManageProgress}
      showProjectProgress={canViewProjectProgress}
      canEditProject={canEditProject}
      canVerify={canVerify}
      canManageSemesterAward={viewer !== null && canChooseSemesterAward(project, viewer)}
      canManageActivation={canManageProjectActivation}
      canDelete={canDeleteInactiveProject}
      verification={verification}
      viewerVerification={viewerVerification}
      viewerIsAdmin={viewer?.role === 'admin'}
      courseAbbreviation={courseAbbreviation}
    />
  )
}
