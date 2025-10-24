'use client'
import type React from 'react'
import { useState, useCallback, useEffect, useMemo } from 'react'
import { FileText, Upload, Download, Loader } from 'lucide-react'
import { useApp, type LocalCoAItem } from '../context/AppContext'
import * as XLSX from 'xlsx'
import ReusableTable from '../components/ui/ReusableTable'
import { downloadFromSharePoint } from '../lib/sharepoint'

const LocalCoA = () => {
  const { entities, localCoAData, setLocalCoAData, hasPermission, editingItems, setEditingItems } = useApp()
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [selectedEntity, setSelectedEntity] = useState<string>('')
  const [newGlCode, setNewGlCode] = useState<string>('')
  const [newGroupCode, setNewGroupCode] = useState<string>('')
  const [selectedLtgaCode, setSelectedLtgaCode] = useState<string>('')
  const [isDownloading, setIsDownloading] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  const canEdit = hasPermission('local-coa', 'edit')

  const processExcelData = (content: ArrayBuffer) => {
    const workbook = XLSX.read(content, { type: 'array' })
    const sheetName = workbook.SheetNames[0]
    const sheet = workbook.Sheets[sheetName]
    const jsonData: { 'GL_CODE': string; 'GROUP_CODE': string }[] = XLSX.utils.sheet_to_json(sheet)

    const transformedData: Omit<LocalCoAItem, 'id'>[] = jsonData.map((item) => ({
      entityCode: selectedEntity,
      glCode: item['GL_CODE'],
      groupCode: item['GROUP_CODE'],
    }))

    const existingDataFiltered = localCoAData.filter((item) => item.entityCode !== (selectedEntity || selectedLtgaCode))

    const newDataWithIds: LocalCoAItem[] = transformedData.map((item, index) => ({
      ...item,
      id: Date.now() + index,
    }))

    setLocalCoAData([...existingDataFiltered, ...newDataWithIds])
  }

  useEffect(() => {
    const entity = entities.find(e => e.code === selectedEntity)
    const ltgaCode = entity?.ltgaSheetCode || ''
    setSelectedLtgaCode(ltgaCode)
    if (localCoAData.length > 0 && ltgaCode) {
      setIsLoading(false)
    } else {
      const storedData = JSON.parse(localStorage.getItem('appLocalCoaData') || '[]')
      if (storedData.length > 0) {
        setLocalCoAData(storedData)
        setIsLoading(false)
      } else if (selectedLtgaCode) {
        loadAndProcessData(ltgaCode)
      }
    }
  }, [selectedEntity, entities, selectedLtgaCode, setLocalCoAData])

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null
    setUploadFile(file)
    if (file) {
      const reader = new FileReader()
      reader.onload = (e) => {
        const content = e.target?.result
        if (content) processExcelData(content as ArrayBuffer)
      }
      reader.readAsArrayBuffer(file)
    }
  }

  const handleDownload = useCallback(() => {
    const dataToDownload = selectedEntity ? localCoAData.filter((item) => item.entityCode === selectedEntity) : []
    if (dataToDownload.length === 0) {
      alert('No data to download.')
      return
    }

    const entityDisplayName = entities.find(entity => entity.code === selectedEntity)?.name || 'LocalCoaMapping'

    const dataForExport = [
      ['GL_CODE', 'GROUP_CODE'],
      ...dataToDownload.map((item) => [item.glCode, item.groupCode]),
    ]

    const ws = XLSX.utils.aoa_to_sheet(dataForExport)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'LocalCoaMapping')
    XLSX.writeFile(wb, `${entityDisplayName}.xlsx`)
  }, [localCoAData, selectedEntity, entities])

  const handleAddEntry = () => {
    if (!newGlCode || !newGroupCode) {
      alert('Please enter both GL_CODE and GROUP_CODE.')
      return
    }

    const newItem: LocalCoAItem = {
      id: Date.now(), // Simple unique ID
      entityCode: selectedEntity,
      glCode: newGlCode,
      groupCode: newGroupCode,
    }

    setLocalCoAData((prevData) => [...prevData, newItem])
    setNewGlCode('')
    setNewGroupCode('')
    alert('GL_CODE and GROUP_CODE added successfully.')
  }

  const startEditing = (id: number) => {
    if (!canEdit) return
    const item = localCoAData.find((it) => it.id === id)
    if (!item) return
    setEditingItems({ ...editingItems, [id]: { ...item } })
  }

  const cancelEditing = (id: number) => {
    const copy = { ...editingItems }
    delete copy[id]
    setEditingItems(copy)
  }

  const saveLocalCoA = (id: number) => {
    const updatedItem = editingItems[id]
    setLocalCoAData(localCoAData.map((it) => (it.id === id ? updatedItem : it)))
    cancelEditing(id)
  }

  const handleEditChange = (id: number, field: string, value: string | string[]) => {
    setEditingItems(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }))
  }

  //@ts-ignore
  const renderEditRow = (item: any, headers: Record<string, string>, handleEditChange: (id: number, field: string, value: string | string[]) => void) => {
    return (
      <>
        <td className="px-4 py-2">
          <select
            value={item.entityCode}
            onChange={(e) => handleEditChange(item.id, 'entityCode', e.target.value)}
            className="w-full p-1 border rounded"
            disabled
          >
            {entities.map((entity) => (
              <option key={entity.id} value={entity.code}>
                {entity.name} {entity.code} - {entity.ltgaSheetCode}
              </option>
            ))}
          </select>
        </td>
        <td className="px-4 py-2">
          <input
            type="text"
            value={item.glCode}
            onChange={(e) => handleEditChange(item.id, 'glCode', e.target.value)}
            className="w-full p-1 border rounded"
          />
        </td>
        <td className="px-4 py-2">
          <input
            type="text"
            value={item.groupCode}
            onChange={(e) => handleEditChange(item.id, 'groupCode', e.target.value)}
            className="w-full p-1 border rounded"
          />
        </td>
      </>
    );
  };

  const loadAndProcessData = async (ltgaCode: string) => {
    setIsLoading(true)
    try {
      const fileContent = await handleDownloadEntity(false, ltgaCode)
      if (fileContent && selectedEntity) {
        processExcelData(fileContent)
      }
    } catch (error) {
      console.error('Error loading initial data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDownloadEntity = async (triggerBrowserDownload = true, ltgaCode?: string) => {
    if (triggerBrowserDownload) setIsDownloading(true)
    const codeToDownload = ltgaCode || selectedLtgaCode
    if (!codeToDownload) {
      if (triggerBrowserDownload) {
        alert('Please select an LTGA Sheet Code to download the mapping file.')
        setIsDownloading(false)
      }
      return
    }
    const filePath = `MASTER/LOCAL_TO_GROUP_ACCOUNT_MAPPING/${codeToDownload}-LOCAL_TO_GROUP_ACCOUNT_MAPPING.xlsx`;
    try {
      const fileContent = await downloadFromSharePoint(filePath, triggerBrowserDownload)
      if (triggerBrowserDownload) alert('File downloaded successfully!')
      return fileContent
    } catch (error: any) {
      console.error("An error occurred during download:", error);
      if (triggerBrowserDownload) alert(`Download failed for ${selectedLtgaCode}: ${error.message}`)
    } finally {
      if (triggerBrowserDownload) setIsDownloading(false)
    }
  };


  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <FileText className="w-6 h-6" />
          Local Chart of Accounts to Group Master
        </h2>
        {/* <div className="flex items-center gap-4">
          <button
            onClick={() => handleDownloadEntity(true)}
            className="bg-blue-600 text-sm text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:bg-blue-400 disabled:cursor-not-allowed mt-5"
          // disabled={isDownloading || !selectedLtgaCode}
          >
            {isDownloading ? (
              <>
                <Loader className="w-4 h-4 animate-spin" />
                Downloading...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Download Local COA
              </>
            )}
          </button>
        </div> */}
      </div>


      <div className="bg-white p-6 rounded-lg shadow-md">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="entity-select" className="block text-sm font-medium text-gray-700 mb-1">Select Entity</label>
            <select
              id="entity-select"
              value={selectedEntity}
              onChange={(e) => setSelectedEntity(e.target.value)}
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
          {selectedLtgaCode && (
            <div className="flex items-end gap-4">
              <div className="flex flex-col flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  LTGA Sheet Code
                </label>
                <input
                  type="text"
                  value={selectedLtgaCode}
                  disabled
                  className="w-full p-2 border border-gray-300 rounded-md bg-gray-100"
                />
              </div>

              <button
                onClick={() => handleDownloadEntity(true)}
                className="bg-blue-600 text-sm text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:bg-blue-400 disabled:cursor-not-allowed"
                disabled={isDownloading || !selectedLtgaCode}
              >
                {isDownloading ? (
                  <>
                    <Loader className="w-4 h-4 animate-spin" />
                    Downloading...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    Download Local COA
                  </>
                )}
              </button>
            </div>

          )}
        </div>
      </div>

      {/* Excel Upload Section */}
      {canEdit && selectedEntity && (
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-lg font-semibold mb-4">Excel Upload for {selectedEntity}</h3>
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            <Upload className="w-12 h-12 mx-auto text-gray-400 mb-4" />
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileUpload}
              className="hidden"
              id="local-coa-upload"
              disabled={!selectedEntity}
            />
            <label
              htmlFor="local-coa-upload"
              className={`cursor-pointer ${!selectedEntity ? 'cursor-not-allowed' : ''}`}
            >
              <span className={`text-blue-600 hover:text-blue-800 ${!selectedEntity ? 'opacity-50' : ''}`}>
                Choose Excel file to upload
              </span>
            </label>
            {uploadFile && (
              <div className="mt-2">
                <p className="text-sm text-gray-600">Selected: {uploadFile.name}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {canEdit && selectedEntity && (
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-lg font-semibold mb-4">Add New GL_CODE and GROUP_CODE for {selectedEntity}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label htmlFor="newGlCode" className="block text-sm font-medium text-gray-700">GL_CODE</label>
              <input
                type="text"
                id="newGlCode"
                value={newGlCode}
                onChange={(e) => setNewGlCode(e.target.value)}
                className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label htmlFor="newGroupCode" className="block text-sm font-medium text-gray-700">GROUP_CODE</label>
              <input
                type="text"
                id="newGroupCode"
                value={newGroupCode}
                onChange={(e) => setNewGroupCode(e.target.value)}
                className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
          <button
            onClick={handleAddEntry}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Add Entry
          </button>
        </div>
      )}

      {isLoading && !localCoAData.length ? (
        <div className="flex justify-center items-center p-10">
          <Loader className="w-8 h-8 animate-spin text-blue-600" />
          <p className="ml-4 text-lg">Loading Local COA Data...</p>
        </div>
      ) : (
        selectedEntity && (
          <ReusableTable
            title="Mapping Configuration"
            data={localCoAData.filter((item) => item.entityCode === selectedEntity)}
            headers={{'glCode': 'GL_CODE', 'groupCode': 'GROUP_CODE' }}
            displayHeaders={{'glCode': 'GL_CODE', 'groupCode': 'GROUP_CODE' }}
            canEdit={canEdit}
            onEdit={handleEditChange}
            onSave={saveLocalCoA}
            onCancel={cancelEditing}
            onStartEdit={startEditing}
            onDownload={handleDownload}
            editingItems={editingItems}
            //@ts-ignore
            renderEditRow={renderEditRow}
            fileName={`${selectedLtgaCode}-LOCAL_TO_GROUP_ACCOUNT_MAPPING.xlsx`}
            uploadUrl="/upload-to-z1-master-ltga"
          />
        ))}

    </div>
  )
}

export default LocalCoA