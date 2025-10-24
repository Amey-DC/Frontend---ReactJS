//@ts-nocheck
import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import ReusableTable from "../components/ui/ReusableTable";
import { useApp } from "../context/AppContext";

const Reports = () => {
  const { months, years } = useApp();
  const [entities, setEntities] = useState<any[]>([]);
  const [selectedEntity, setSelectedEntity] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [selectedYear, setSelectedYear] = useState("");

  useEffect(() => {
    const savedEntities = localStorage.getItem("appEntities");
    if (savedEntities) {
      setEntities(JSON.parse(savedEntities));
    }
  }, []);

  // Dummy data for the table
  const reportData = [
    {
      id: 1,
      description: "Report Item 1",
      amount: 1000,
      date: "2023-01-15",
    },
    {
      id: 2,
      description: "Report Item 2",
      amount: 2500,
      date: "2023-01-20",
    },
    {
      id: 3,
      description: "Report Item 3",
      amount: 500,
      date: "2023-02-10",
    },
  ];

  const handleDownloadRow = (rowData: any) => {
    // Logic to download the report data for a specific row
    console.log("Downloading report for row:", rowData);
  };

  const columns = useMemo(
    () => [
      {
        Header: "ID",
        accessor: "id",
      },
      {
        Header: "Description",
        accessor: "description",
      },
      {
        Header: "Amount",
        accessor: "amount",
      },
      {
        Header: "Date",
        accessor: "date",
      },
      {
        Header: "Actions",
        Cell: ({ row }: any) => (
          <Button onClick={() => handleDownloadRow(row.original)}>Download</Button>
        ),
      },
    ],
    []
  );

  const [previewData, setPreviewData] = useState<any>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const reportSelections = {
      entity: selectedEntity,
      month: selectedMonth,
      year: selectedYear,
    };
    localStorage.setItem("reportSelections", JSON.stringify(reportSelections));
    setPreviewData(reportSelections);
  };

  const handleDownloadPreview = () => {
    // Logic to download the preview data
    console.log("Downloading preview data:", previewData);
  };

  return (
    <div className="p-4">
      <Card>
        <CardHeader>
          <CardTitle>Reports</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <div className="flex flex-col md:flex-row gap-4 mb-4">
              {/* Entity Dropdown */}
              <div className="flex-1">
                <label htmlFor="entity" className="block text-sm font-medium text-gray-700 mb-1">
                  Entity
                </label>
                <select
                  id="entity"
                  value={selectedEntity}
                  onChange={(e) => setSelectedEntity(e.target.value)}
                  className="w-full p-2 border rounded-md"
                >
                  <option value="">Select Entity</option>
                  {entities.map((entity) => (
                    <option key={entity.code} value={entity.code}>
                      {entity.name} ({entity.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Month Dropdown */}
              <div className="flex-1">
                <label htmlFor="month" className="block text-sm font-medium text-gray-700 mb-1">
                  Month
                </label>
                <select
                  id="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-full p-2 border rounded-md"
                >
                  <option value="">Select Month</option>
                  {months.map((month) => (
                    <option key={month.value} value={month.value}>
                      {month.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Year Dropdown */}
              <div className="flex-1">
                <label htmlFor="year" className="block text-sm font-medium text-gray-700 mb-1">
                  Year
                </label>
                <select
                  id="year"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="w-full p-2 border rounded-md"
                >
                  <option value="">Select Year</option>
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-4 mb-4">
              <Button type="submit">Submit</Button>
            </div>
          </form>

          {previewData && (
            <div className="mt-4 p-4 border rounded-md bg-gray-50">
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-lg font-semibold">Preview Sample</h3>
                <Button onClick={handleDownloadPreview}>Download</Button>
              </div>
              <p><strong>Entity:</strong> {previewData.entity}</p>
              <p><strong>Month:</strong> {previewData.month}</p>
              <p><strong>Year:</strong> {previewData.year}</p>
            </div>
          )}

          {/* <ReusableTable columns={columns} data={reportData} /> */}
        </CardContent>
      </Card>
    </div>
  );
};

export default Reports;
