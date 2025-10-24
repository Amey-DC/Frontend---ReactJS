"use client"

import type React from "react"
import { useState, useCallback } from "react"
import { Upload, CheckCircle, AlertCircle, Download, Loader } from "lucide-react"
import { downloadFromSharePoint } from '../lib/sharepoint'
import { useApp } from "../context/AppContext"

const DataUpload = () => {
  const { entities, uploadedData, setUploadedData, hasPermission } = useApp()
  const [selectedEntity, setSelectedEntity] = useState("")
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1) // Current month (1-indexed)
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear()) // Current year
  const [uploadFiles, setUploadFiles] = useState<{ trialBalance: File | null; costCentre: File | null }>({
    trialBalance: null,
    costCentre: null,
  })
  const [isDownloadingTB, setIsDownloadingTB] = useState(false)
  const [isDownloadingCC, setIsDownloadingCC] = useState(false)
  const canEdit = hasPermission("data-upload", "edit")

  const isCostCentreApplicable = (value: string[] | string): boolean => {
    if (value === "NA") {
      return false;
    }
    return true;
  };

  const handleEntityChange = (entityCode: string) => {
    setSelectedEntity(entityCode)
    const entityData = entities.find((e) => e.code === entityCode)
    if (entityData && isCostCentreApplicable(entityData.costCentre)) {
      // Logic for when cost centre is applicable
    }
  }

  const handleFileUpload = async (type: "trialBalance" | "costCentre", event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file && selectedEntity) {
      setUploadFiles({ ...uploadFiles, [type]: file })

      const month = String(selectedMonth).padStart(2, '0');
    
      let fileName = `${month}${selectedYear}-${selectedEntity}`;

      let url = `${import.meta.env.VITE_API_BASE_URL}`;
      if (type === 'trialBalance') {
        fileName += '.xlsx'
        url += `/upload-to-tb`;
      } else {
        fileName += '_CC.xlsx';
        url += `/upload-to-cc`;
      }

      const formData = new FormData();
      formData.append("file", file, fileName);
      formData.append("year", selectedYear.toString());

      try {
        const response = await fetch(url, { method: "POST", body: formData });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Upload failed');
        alert('File uploaded successfully!');
        setUploadedData({
          ...uploadedData,
          [selectedEntity]: { ...uploadedData[selectedEntity], [type]: true },
        });
      } catch (error: any) {
        alert(`Upload failed: ${error.message}`);
      } finally {
        setUploadFiles({ ...uploadFiles, [type]: null })
      }
    }
  }

  const handleDownload = useCallback(async (type: 'TB' | 'CC') => {
    if (!selectedEntity) {
      alert('Please select an entity first.');
      return;
    }

    if (type === 'TB') setIsDownloadingTB(true);
    else setIsDownloadingCC(true);

    const month = String(selectedMonth).padStart(2, '0');
    
    let fileName = `${month}${selectedYear}-${selectedEntity}`;
    if (type === 'CC') {
      fileName += '_CC';
    }
    fileName += '.xlsx';

    const filePath = `${type === 'CC' ? 'CC' : 'TB'}/${selectedYear}/${fileName}`;

    try {
      await downloadFromSharePoint(filePath);
      alert('File downloaded successfully!');
    } catch (error: any) {
      console.error("An error occurred during download:", error);
      alert(`Download failed: ${error.message}`);
    } finally {
      if (type === 'TB') setIsDownloadingTB(false); else setIsDownloadingCC(false);
    }
  }, [selectedEntity, selectedMonth, selectedYear]);

  const selectedEntityData = entities.find((e) => e.code === selectedEntity)
  const showCostCentre = selectedEntityData && isCostCentreApplicable(selectedEntityData.costCentre)

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
        <Upload className="w-6 h-6" />
        Data Upload
      </h2>

      <div className="bg-white p-6 rounded-lg shadow-md">
        <h3 className="text-lg font-semibold mb-4">Upload Configuration</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Entity*</label>
            <select
              value={selectedEntity}
              onChange={(e) => handleEntityChange(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select Entity</option>
              {entities.map((entity) => (
                <option key={entity.id} value={entity.code}>
                  {entity.name} ({entity.code})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                >
                  {[...Array(12).keys()].map((monthIndex) => (
                    <option key={monthIndex + 1} value={monthIndex + 1}>
                      {new Date(0, monthIndex).toLocaleString('en-US', { month: 'long' })}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Year</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                >
                  {[...Array(3).keys()].map((yearOffset) => {
                    const year = new Date().getFullYear()  + yearOffset;
                    return (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
        </div>
        {selectedEntity && (
          <div className="space-y-6">
            {/* Trial Balance Upload */}
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-semibold text-lg">Trial Balance Upload</h4>
                <div className="flex items-center gap-4">
                  {uploadedData[selectedEntity]?.trialBalance && (
                    <div className="flex items-center gap-2 text-green-600">
                      <CheckCircle className="w-5 h-5" />
                      <span className="text-sm font-medium">Uploaded</span>
                    </div>
                  )}
                  <button
                    onClick={() => handleDownload('TB')}
                    className="bg-blue-600 text-sm text-white px-3 py-1.5 rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:bg-blue-400 disabled:cursor-not-allowed"
                    disabled={isDownloadingTB || !selectedEntity}
                  >
                    {isDownloadingTB ? (
                      <><Loader className="w-4 h-4 animate-spin" /> Downloading...</>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        Download
                      </>
                    )}
                  </button>
                </div>
              </div>

              {canEdit && (
                <div className="space-y-3">
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={(e) => handleFileUpload("trialBalance", e)}
                    className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    id="tb-upload"
                  />
                  <p className="text-sm text-gray-600">
                    Upload Excel file with trial balance data for {selectedEntity}
                  </p>

                  {uploadFiles.trialBalance && (
                    <div className="mt-2 p-3 bg-blue-50 rounded-lg">
                      <p className="text-sm text-blue-800">Processing: {uploadFiles.trialBalance.name}</p>
                      <div className="w-full bg-blue-200 rounded-full h-2 mt-2">
                        <div className="bg-blue-600 h-2 rounded-full animate-pulse" style={{ width: "60%" }}></div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Cost Centre Upload */}
            {showCostCentre && (
              <div className="border-2 border-dashed border-green-300 rounded-lg p-6 bg-green-50">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-semibold text-lg text-green-800">Cost Centre Report Upload</h4>
                  <div className="flex items-center gap-4">
                    {uploadedData[selectedEntity]?.costCentre && (
                      <div className="flex items-center gap-2 text-green-600">
                        <CheckCircle className="w-5 h-5" />
                        <span className="text-sm font-medium">Uploaded</span>
                      </div>
                    )}
                    <button
                      onClick={() => handleDownload('CC')}
                      className="bg-blue-600 text-sm text-white px-3 py-1.5 rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:bg-blue-400 disabled:cursor-not-allowed"
                      disabled={isDownloadingCC || !selectedEntity}
                    >
                      {isDownloadingCC ? (
                        <><Loader className="w-4 h-4 animate-spin" /> Downloading...</>
                      ) : (
                        <>
                          <Download className="w-4 h-4" />
                          Download
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {canEdit && (
                  <div className="space-y-3">
                    <input
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={(e) => handleFileUpload("costCentre", e)}
                      className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-green-100 file:text-green-700 hover:file:bg-green-200"
                      id="cc-upload"
                    />
                    <p className="text-sm text-green-700">
                      Upload Excel file with cost centre data for {selectedEntity}
                      <span className="block text-xs mt-1">✓ Cost Centre is enabled for this entity</span>
                    </p>

                    {uploadFiles.costCentre && (
                      <div className="mt-2 p-3 bg-green-100 rounded-lg">
                        <p className="text-sm text-green-800">Processing: {uploadFiles.costCentre.name}</p>
                        <div className="w-full bg-green-200 rounded-full h-2 mt-2">
                          <div className="bg-green-600 h-2 rounded-full animate-pulse" style={{ width: "70%" }}></div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Info message when no cost centre */}
            {selectedEntity && !showCostCentre && (
              <div className="border border-gray-300 rounded-lg p-6 bg-gray-50">
                <div className="flex items-center gap-3">
                  <AlertCircle className="w-5 h-5 text-gray-500" />
                  <div>
                    <h4 className="font-semibold text-gray-700">Cost Centre Not Applicable</h4>
                    <p className="text-sm text-gray-600">
                      {selectedEntity} does not have cost centre enabled. Only Trial Balance upload is required.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {!selectedEntity && (
          <div className="text-center py-12 text-gray-500">
            <Upload className="w-16 h-16 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Select an Entity</h3>
            <p>Choose an entity from the dropdown above to start uploading data files.</p>
          </div>
        )}
      </div>
      {/* Upload Status Summary */}
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h3 className="text-lg font-semibold mb-4">Upload Status Summary</h3>
        <div className="overflow-x-auto">
          <table className="w-full table-auto">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-4 py-2 text-left text-sm">Entity</th>
                <th className="px-4 py-2 text-left text-sm">Cost Centre Enabled</th>
                <th className="px-4 py-2 text-left text-sm">Trial Balance</th>
                <th className="px-4 py-2 text-left text-sm">Cost Centre</th>
                <th className="px-4 py-2 text-left text-sm">Status</th>
              </tr>
            </thead>
            <tbody>
              {entities.map((entity) => {
                const hasTrialBalance = uploadedData[entity.code]?.trialBalance
                const hasCostCentre = uploadedData[entity.code]?.costCentre
                const needsCostCentre = isCostCentreApplicable(entity.costCentre)
                const isComplete = hasTrialBalance && (!needsCostCentre || hasCostCentre)

                return (
                  <tr key={entity.id} className="border-t">
                    <td className="px-4 py-2 font-medium text-sm">{entity.name} ({entity.code})</td>
                    <td className="px-4 py-2">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${isCostCentreApplicable(entity.costCentre) ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"
                          }`}
                      >
                        {entity.costCentre}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      {hasTrialBalance ? (
                        <span className="flex items-center gap-2 text-green-600">
                          <CheckCircle className="w-4 h-4" />
                          <span className="text-sm">Uploaded</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-2 text-red-600">
                          <AlertCircle className="w-4 h-4" />
                          <span className="text-sm">Pending</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      {!needsCostCentre ? (
                        <span className="text-gray-500 text-sm">Not Applicable</span>
                      ) : hasCostCentre ? (
                        <span className="flex items-center gap-2 text-green-600">
                          <CheckCircle className="w-4 h-4" />
                          <span className="text-sm">Uploaded</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-2 text-red-600">
                          <AlertCircle className="w-4 h-4" />
                          <span className="text-sm">Pending</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${isComplete ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"
                          }`}
                      >
                        {isComplete ? "Complete" : "Incomplete"}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default DataUpload