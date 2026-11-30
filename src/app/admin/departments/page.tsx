export default function DepartmentsPage() {
  // TODO: List departments, CRUD operations
  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold">Departments</h1>
        <button className="bg-cyan-600 hover:bg-cyan-700 text-white text-sm rounded-lg px-3 py-2">
          + Add Department
        </button>
      </div>
      {/* TODO: Department table/cards */}
      <p className="text-gray-500 text-sm text-center py-8">
        No departments configured.
      </p>
    </div>
  );
}
