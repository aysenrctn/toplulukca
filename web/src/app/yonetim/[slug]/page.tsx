import { redirect } from "next/navigation";

export default async function AdminHome({ params }: PageProps<"/yonetim/[slug]">) {
  const { slug } = await params;
  redirect(`/yonetim/${slug}/basvurular`);
}
