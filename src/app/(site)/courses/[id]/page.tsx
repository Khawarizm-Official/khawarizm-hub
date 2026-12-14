import { CourseTimelinePage, buildCourseMetadata, listCourseParams } from '@/features/courses';

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  return listCourseParams();
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return buildCourseMetadata((await params).id);
}

export default CourseTimelinePage;
