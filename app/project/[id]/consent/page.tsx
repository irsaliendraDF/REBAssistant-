import { redirect } from 'next/navigation'

/** The consent form draft moved to the supporting documents page. */
export default async function ConsentRedirect(props: PageProps<'/project/[id]/consent'>) {
  const { id } = await props.params
  redirect(`/project/${id}/supporting/consent_form`)
}
