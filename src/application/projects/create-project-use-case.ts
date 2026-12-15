import { type CourseRecord, resolveProjectCourse } from '@/application/courses/course-rules'
import type { UseCase } from '@/core/application/use-case'
import { type Either, left, right } from '@/core/either'
import {
  buildProjectLinks,
  buildTechnologyGroups,
} from '@/domain/enterprise/entities/project-details'
import { listProjectImageUrls } from '@/domain/enterprise/entities/project-images'
import type { ProjectImageStorage } from '@/domain/enterprise/repositories/project-image-storage'
import type {
  ProjectCreateRecord,
  ProjectRepository,
  ProjectRevisionCreateRecord,
  ProjectTaskCreateRecord,
} from '@/domain/enterprise/repositories/project-repository'
import type { ProjectUserDirectory } from '@/domain/enterprise/repositories/project-user-directory'
import type { TaskEventNotifier } from '@/domain/enterprise/repositories/task-event-notifier'
import { parseCreateProjectInput } from './create-project'
import { ProjectOperationError } from './project-operation-error'
import { findForeignImageUrl } from './upload-project-image'

interface CreateProjectRequest {
  sessionUserId: string
  body: unknown
  courses?: CourseRecord[]
}

interface CreateProjectResponse {
  id: string
  tasksCreated: number
}

export class CreateProjectUseCase
  implements UseCase<CreateProjectRequest, Either<ProjectOperationError, CreateProjectResponse>>
{
  constructor(
    private readonly projects: ProjectRepository,
    private readonly users: ProjectUserDirectory,
    private readonly notifier?: TaskEventNotifier,
    private readonly imageStorage?: ProjectImageStorage,
  ) {}

  async execute({
    sessionUserId,
    body,
    courses,
  }: CreateProjectRequest): Promise<Either<ProjectOperationError, CreateProjectResponse>> {
    if (!sessionUserId) {
      return left(new ProjectOperationError('É necessário entrar no sistema.', 401))
    }

    const account = await this.users.findActiveAccountById(sessionUserId)
    if (!account || (account.role !== 'admin' && account.role !== 'professor')) {
      return left(
        new ProjectOperationError(
          'Somente professores e administradores podem cadastrar projetos.',
          403,
        ),
      )
    }

    const parsed = parseCreateProjectInput(body)
    if (parsed.isLeft()) {
      return left(new ProjectOperationError(parsed.value.message, 400))
    }
    const input = parsed.value
    if (input.images && this.imageStorage) {
      const urls = input.images.flatMap(listProjectImageUrls)
      if (findForeignImageUrl(urls, this.imageStorage)) {
        return left(
          new ProjectOperationError('Envie as imagens do projeto pelo próprio formulário.', 400),
        )
      }
    }
    if (courses) {
      const course = resolveProjectCourse({ input: input.course, courses })
      if (!course.ok) return left(new ProjectOperationError(course.error, 400))
      input.course = course.course
    }

    const advisorEmail =
      account.role === 'professor' ? account.email.toLowerCase() : input.advisorEmail
    const coAdvisorEmails = input.coAdvisorEmails.filter((email) => email !== advisorEmail)
    const advisorPeople = await this.users.findActiveAdvisorsByEmails([
      advisorEmail,
      ...coAdvisorEmails,
    ])
    const advisorByEmail = new Map(
      advisorPeople.map((person) => [person.email.toLowerCase(), person]),
    )
    const advisor = advisorByEmail.get(advisorEmail)
    if (!advisor) {
      return left(
        new ProjectOperationError('O professor orientador selecionado não é válido.', 400),
      )
    }
    const coAdvisors = coAdvisorEmails.flatMap((email) => {
      const person = advisorByEmail.get(email)
      return person ? [{ email, name: person.name }] : []
    })
    if (coAdvisors.length !== coAdvisorEmails.length) {
      return left(
        new ProjectOperationError(
          'Um ou mais professores orientadores selecionados não são válidos ou estão inativos.',
          400,
        ),
      )
    }

    const students = await this.users.findActiveStudentsByEmails(input.studentEmails)
    if (students.length !== input.studentEmails.length) {
      return left(
        new ProjectOperationError(
          'Um ou mais alunos selecionados não são válidos ou estão inativos.',
          400,
        ),
      )
    }

    const assignmentByEmail = new Map(
      input.teamAssignments.map((assignment) => [assignment.studentEmail, assignment]),
    )
    const teamMembers = students.map((student) => {
      const email = student.email.toLowerCase()
      const assignment = assignmentByEmail.get(email)
      return {
        studentEmail: email,
        name: student.name,
        ...(assignment?.roleTitle ? { roleTitle: assignment.roleTitle } : {}),
        ...(assignment?.isLeader ? { isLeader: true } : {}),
        ...(student.githubUrl ? { githubUrl: student.githubUrl } : {}),
        ...(student.linkedinUrl ? { linkedinUrl: student.linkedinUrl } : {}),
      }
    })

    const id = globalThis.crypto.randomUUID()
    const now = new Date()
    const externalLinks = buildProjectLinks(input.links)
    const project: ProjectCreateRecord = {
      id,
      title: input.title,
      summary: input.summary,
      cycle: input.cycle,
      semester: input.semester,
      course: input.course,
      advisorEmail: advisor.email.toLowerCase(),
      advisorName: advisor.name,
      coAdvisors,
      memberEmails: teamMembers.map((member) => member.studentEmail),
      teamMembers,
      languages: input.languages,
      stack: input.stack,
      theme: input.theme,
      status: input.status,
      verified: false,
      publicDetails: {
        overview: input.overview || undefined,
        externalLinks,
        ...(input.images ? { images: input.images } : {}),
        technologyGroups: buildTechnologyGroups(input.languages, input.stack),
      },
      createdByUserId: account.id,
      createdAt: now,
    }

    const tasks: ProjectTaskCreateRecord[] = input.tasks.map((task, index) => ({
      id: globalThis.crypto.randomUUID(),
      projectId: id,
      title: task.title,
      description: task.description,
      versionMajor: index + 1,
      versionMinor: 0,
      status: 'pending',
      targetStudentEmail: task.targetStudentEmail,
      dueDate: task.dueDate,
      createdByUserId: account.id,
      createdAt: now,
      updatedAt: now,
    }))
    const revisions: ProjectRevisionCreateRecord[] = tasks.map((task) => ({
      id: globalThis.crypto.randomUUID(),
      taskId: task.id,
      projectId: id,
      title: task.title,
      description: task.description,
      versionMajor: task.versionMajor,
      versionMinor: task.versionMinor,
      status: task.status,
      targetStudentEmail: task.targetStudentEmail,
      dueDate: task.dueDate,
      action: 'created',
      changeNote: 'Tarefa inicial do projeto',
      changedByUserId: account.id,
      changedAt: now,
    }))

    await this.projects.create(project, tasks, revisions)

    const notifier = this.notifier
    if (notifier && tasks.length > 0) {
      const subject = {
        title: project.title,
        advisor: { email: project.advisorEmail },
        coAdvisors: project.coAdvisors,
        memberEmails: project.memberEmails,
      }
      await Promise.all(
        tasks.map((task) =>
          notifier.notify({
            event: 'created',
            projectId: id,
            taskId: task.id,
            project: subject,
            task: { title: task.title, targetStudentEmail: task.targetStudentEmail },
            actor: { email: account.email, name: account.name, role: account.role },
          }),
        ),
      )
    }
    return right({ id, tasksCreated: tasks.length })
  }
}
