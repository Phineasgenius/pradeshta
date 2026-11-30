interface Props {
  params: Promise<{ id: string }>;
}

export default async function OfficerIssueDetail({ params }: Props) {
  const { id } = await params;
  // TODO: Fetch issue, verify officer's department matches
  // TODO: Status update form
  // TODO: After-photo upload

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-bold">Manage Issue</h1>
      <p className="text-sm text-gray-500">ID: {id}</p>

      {/* TODO: Issue details */}
      {/* TODO: Status update buttons */}
      {/* TODO: After-photo capture */}
      {/* TODO: Notes input */}
    </div>
  );
}
