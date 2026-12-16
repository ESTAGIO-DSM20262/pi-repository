import { desc, eq, inArray } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/db'
import { projectImages, projects, semesterAwards } from '@/db/schema'
import { groupProjectImages } from '@/infrastructure/projects/project-image-rows'
import { buildPublicUrl } from '@/libs/public-url'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

const cacheHeaders = {
  'Cache-Control': 'public, max-age=120, s-maxage=300, stale-while-revalidate=600',
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: { ...corsHeaders, ...cacheHeaders } })
}

export async function GET(request: Request) {
  try {
    const rows = await db
      .select({
        id: projects.id,
        title: projects.title,
        summary: projects.summary,
        cycle: projects.cycle,
        semester: projects.semester,
        advisorName: projects.advisorName,
        languages: projects.languages,
        stack: projects.stack,
        theme: projects.theme,
        status: projects.status,
        selectedAt: semesterAwards.selectedAt,
      })
      .from(semesterAwards)
      .innerJoin(projects, eq(projects.id, semesterAwards.projectId))
      .where(eq(projects.active, true))
      .orderBy(desc(semesterAwards.selectedAt))

    const imageRows =
      rows.length === 0
        ? []
        : await db
            .select({
              projectId: projectImages.projectId,
              url: projectImages.url,
              thumbUrl: projectImages.thumbUrl,
              displayUrl: projectImages.displayUrl,
              width: projectImages.width,
              height: projectImages.height,
              title: projectImages.title,
              orientation: projectImages.orientation,
              position: projectImages.position,
            })
            .from(projectImages)
            .where(
              inArray(
                projectImages.projectId,
                rows.map((row) => row.id),
              ),
            )
    const images = groupProjectImages(imageRows)

    const data = rows.map((row) => ({
      ...row,
      images: images.get(row.id) ?? [],
      projectUrl: buildPublicUrl(
        `/projetos/${encodeURIComponent(row.id)}`,
        request.url,
        process.env.BETTER_AUTH_URL,
      ),
    }))

    return NextResponse.json(data, { headers: { ...corsHeaders, ...cacheHeaders } })
  } catch (error) {
    console.error('[GET /api/projects/recommended]', error)
    return NextResponse.json(
      { error: 'Não foi possível carregar os projetos premiados.' },
      { status: 500, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } },
    )
  }
}
