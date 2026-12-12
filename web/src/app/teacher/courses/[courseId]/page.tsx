export const instant = false;

import ManageCoursePage from "./client";

export default async function Page({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return <ManageCoursePage courseId={courseId} />;
}