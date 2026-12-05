import ListingWizard from '@/components/clickme/ListingWizard';

export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ListingWizard mode="edit" listingId={id} />;
}
