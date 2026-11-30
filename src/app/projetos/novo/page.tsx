import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { buildCourseSelectOptions } from '@/application/courses/course-rules'
import { ProjectFormPage } from '@/components/projects/ProjectFormPage'
import { toDomainUser } from '@/infrastructure/auth/better-auth-user-mapper'
import { listCourses } from '@/infrastructure/courses/course-queries'
import { listActiveProjectPeople } from '@/infrastructure/projects/list-active-project-people'
import { isProjectImageStorageConfigured } from '@/infrastructure/storage/make-project-image-storage'
import { auth } from '@/libs/auth'
import { ROLE_DASHBOARD_PATH } from '@/presentation/auth/role-path'

export const metadata = { title: 'Cadastrar projeto • Acervo Acadêmico' }
export const instant = false

export default async function NewProjectPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) redirect('/login')

  const user = toDomainUser(session.user)
  if (!user) redirect('/login')
  if (user.role === 'student') redirect(ROLE_DASHBOARD_PATH.student)

  const [students, professors, courses] = await Promise.all([
    listActiveProjectPeople('student'),
    listActiveProjectPeople('professor'),
    listCourses(),
  ])

  return (
    <ProjectFormPage
      mode="create"
      role={user.role}
      currentUserEmail={user.emailAddress.toLowerCase()}
      students={students}
      professors={professors}
      courses={buildCourseSelectOptions(courses)}
      imageUploadEnabled={isProjectImageStorageConfigured()}
      backHref={ROLE_DASHBOARD_PATH[user.role]}
    />
  )
}
