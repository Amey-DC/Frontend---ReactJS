'use client'

import type React from 'react'
import { useCallback, useMemo, useState, useEffect } from 'react'
import { Database, Upload, Plus, Download, Loader } from 'lucide-react'
import { useApp } from '../context/AppContext'
import * as XLSX from 'xlsx'
import ReusableTable from '../components/ui/ReusableTable'
import { downloadFromSharePoint } from '../lib/sharepoint'

const displayHeaderMap: Record<string, string> = {
  'GROUP_CODE': 'GROUP_CODE',  
  'GROUP_DESCRIPTION': 'GROUP_DESCRIPTION',
  'ACCOUNT_TYPE': 'ACCOUNT_TYPE',
  'ACCOUNT_CODE': 'ACCOUNT_CODE',
  'ASSET/LIABILITY/INCOME/EXENPSES/EQUITY': 'ASSET/LIABILITY/INCOME/EXENPSES/EQUITY',
  'SPL': 'SPL',
  'MPL': 'MPL',
  'STATEMENT': 'STATEMENT',
  'SUB_HEAD_INDEX': 'SUB_HEAD_INDEX',
  'MPL_INDEX': 'MPL_INDEX',
}
const GroupCoA = () => {
  const {
    groupCoAData,
    setGroupCoAData,
    hasPermission,
    editingItems,
    setEditingItems,
    groupCoAHeaders: fileHeaders,
    setGroupCoAHeaders: setFileHeaders,
  } = useApp()
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isFileUploadedSuccessfully, setIsFileUploadedSuccessfully] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [newCoAItem, setNewCoAItem] = useState<Record<string, string>>({})

  const canEdit = hasPermission('group-coa', 'edit')

  const accountTypeOptions = useMemo(() => {
    if (!groupCoAData) return []
    const accType = groupCoAData.map((item: any) => item['ACCOUNT_TYPE'])
    return [...new Set(accType.filter(Boolean))]
  }, [groupCoAData])


  const statementOptions = useMemo(() => {
    if (!groupCoAData) return []
    const statements = groupCoAData.map((item: any) => item['STATEMENT'])
    return [...new Set(statements.filter(Boolean))]
  }, [groupCoAData])

  const processExcelData = (content: ArrayBuffer) => {
    let headers: string[] = []
    let rawParsedData: any[] = []

    const workbook = XLSX.read(content, { type: 'array' })
    const sheetName = workbook.SheetNames[0]
    const sheet = workbook.Sheets[sheetName]
    rawParsedData = XLSX.utils.sheet_to_json(sheet, { header: 1 })

    if (rawParsedData.length > 0) {
      headers = rawParsedData[0] as string[]
      rawParsedData = rawParsedData.slice(1)
    }

    setFileHeaders(headers)

    const formattedData = rawParsedData.map((row, rowIndex) => {
      const rowObject: Record<string, any> = { id: Date.now() + rowIndex }
      headers.forEach((header, index) => {
        rowObject[header] = row[index]
      })
      return rowObject
    })

    setGroupCoAData(formattedData as any)
    setIsFileUploadedSuccessfully(true)
  }

  useEffect(() => {
    if (groupCoAData.length > 0) {
      setIsFileUploadedSuccessfully(true)
      if (fileHeaders.length === 0 && groupCoAData[0]) {
        setFileHeaders(Object.keys(groupCoAData[0]).filter((key) => key !== 'id'))
      }
    } else {
      const storedData = JSON.parse(localStorage.getItem('appGroupCoaData') || '[]')
      if (storedData.length > 0) {
        setGroupCoAData(storedData)
      } else {
        loadAndProcessData()
      }
    }
  }, [groupCoAData, fileHeaders, setFileHeaders])

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    setUploadFile(file || null)
    if (file) {
      setUploadProgress(0)
      setIsFileUploadedSuccessfully(false)
      setEditingItems({})
      const reader = new FileReader()

      reader.onprogress = (e) => {
        if (e.lengthComputable) {
          const percentLoaded = Math.round((e.loaded / e.total) * 100)
          setUploadProgress(percentLoaded)
        }
      }

      reader.onload = (e) => {
        const content = e.target?.result
        if (content) {
          let headers: string[] = []
          let rawParsedData: any[] = []

          if (file.type === 'text/csv') {
            const lines = (content as string).split('\n')
            if (lines.length > 0) {
              headers = lines[0].split(',').map((header) => header.trim())
              rawParsedData = lines.slice(1).map((line) => line.split(',').map((cell) => cell.trim()))
            }
          } else if (
            file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
            file.type === 'application/vnd.ms-excel'
          ) {
            const workbook = XLSX.read(content, { type: 'array' })
            const sheetName = workbook.SheetNames[0]
            const sheet = workbook.Sheets[sheetName]
            rawParsedData = XLSX.utils.sheet_to_json(sheet, { header: 1 })

            if (rawParsedData.length > 0) {
              headers = rawParsedData[0] as string[]
              rawParsedData = rawParsedData.slice(1)
            }
          }

          setFileHeaders(headers)

          const formattedData = rawParsedData.map((row, rowIndex) => {
            const rowObject: Record<string, any> = { id: Date.now() + rowIndex }
            headers.forEach((header, index) => {
              rowObject[header] = row[index]
            })
            return rowObject
          })

          setGroupCoAData(formattedData as any)
          setUploadProgress(100)
          setIsFileUploadedSuccessfully(true)
          setTimeout(() => {
            setUploadFile(null)
            setUploadProgress(0)
          }, 1000)
        }
      }

      if (file.type === 'text/csv') {
        reader.readAsText(file)
      } else if (
        file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
        file.type === 'application/vnd.ms-excel'
      ) {
        reader.readAsArrayBuffer(file)
      } else {
        console.error('Unsupported file type selected.')
        setUploadFile(null)
        setUploadProgress(0)
        setIsFileUploadedSuccessfully(false)
      }
    }
  }

  const handleAddCoAItem = () => {
    if (!canEdit) return
    if (Object.values(newCoAItem).some((value) => value !== '')) {
      const newId = Math.max(...groupCoAData.map((i: any) => i.id), 0) + 1
      setGroupCoAData([...groupCoAData, { ...newCoAItem, id: newId } as any])
      setNewCoAItem({})
      alert('Chart of Account added successfully.')
    }
  }

  const startEditing = useCallback(
    (id: number) => {
      if (!canEdit) return
      const item = groupCoAData.find((it: any) => it.id === id)
      if (!item) return
      setEditingItems({ ...editingItems, [id]: { ...item } })
    },
    [canEdit, groupCoAData, editingItems, setEditingItems],
  )

  const cancelEditing = useCallback(
    (id: number) => {
      const copy = { ...editingItems }
      delete copy[id]
      setEditingItems(copy)
    },
    [editingItems, setEditingItems],
  )

  const saveCoAItem = useCallback(
    (id: number) => {
      const updatedItem = editingItems[id]
      setGroupCoAData(groupCoAData.map((it: any) => (it.id === id ? updatedItem : it)))
      cancelEditing(id)
    },
    [editingItems, groupCoAData, setGroupCoAData, cancelEditing],
  )

  const handleEditChange = useCallback(
    (id: number, field: string, value: string | string[]) => {
      setEditingItems(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }))
    },
    [setEditingItems],
  )

  const handleDownload = () => {
    if (groupCoAData.length === 0 || fileHeaders.length === 0) {
      alert('No data or headers to download.')
      return
    }

    const dataForExport = [
      fileHeaders.map((header) => displayHeaderMap[header] || header),
      ...groupCoAData.map((item: any) => fileHeaders.map((header) => item[header] || '')),
    ]

    const ws = XLSX.utils.aoa_to_sheet(dataForExport)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'GroupCoA')

    XLSX.writeFile(wb, 'GroupCoA_Updated.xlsx')
  }

  const aseetlibOptions = ['ASSET', 'LIABILITY', 'INCOME', 'EXPENSES', 'EQUITY'];

  const renderEditRow = (item: any, headers: Record<string, string>, handleEditChange: (id: number, field: string, value: string | string[]) => void) => {
    return (
      <>
        {Object.keys(headers).map((header) => {
          if (header === 'ACCOUNT_TYPE') {
            return (
              <td key={header} className="px-4 py-2">
                <select
                  value={item[header] || ''}
                  onChange={(e) => handleEditChange(item.id, header, e.target.value)}
                  className="w-full p-1 border border-gray-300 rounded-md text-sm"
                >
                  {accountTypeOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </td>
            );
          }
          if (header === 'STATEMENT') {
            return (
              <td key={header} className="px-4 py-2">
                <select
                  value={item[header] || ''}
                  onChange={(e) => handleEditChange(item.id, header, e.target.value)}
                  className="w-full p-1 border border-gray-300 rounded-md text-sm"
                >
                  {statementOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </td>
            );
          }
          if (header === 'ASSET/LIABILITY/INCOME/EXENPSES/EQUITY'.trim()) {
            return (
              <td key={header} className="px-4 py-2">
                <select
                  value={item[header] || ''}
                  onChange={(e) => handleEditChange(item.id, header, e.target.value)}
                  className="w-full p-1 border border-gray-300 rounded-md text-sm"
                >
                  {aseetlibOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </td>
            );
          }
          return (
            <td key={header} className="px-4 py-2">
              <input
                type="text"
                value={item[header] || ''}
                onChange={(e) => handleEditChange(item.id, header, e.target.value)}
                className="w-full p-1 border border-gray-300 rounded-md text-sm"
              />
            </td>
          );
        })}
      </>
    );
  };

  const loadAndProcessData = async () => {
    setIsDownloading(true)
    try {
      const fileContent = await handleDownloadEntity(false)
      if (fileContent) {
        processExcelData(fileContent)
      } else {
        throw new Error('File content was not received.')
      }
    } catch (error) {
      console.error('Error loading initial data:', error)
    } finally {
      setIsDownloading(false)
    }
  }

  const handleDownloadEntity = async (triggerBrowserDownload = true) => {
    if (triggerBrowserDownload) setIsDownloading(true)
    const filePath = "MASTER/GROUP_ACCOUNT_HIERARCHY_MAPPING.xlsx";
    try {
      const fileContent = await downloadFromSharePoint(filePath, triggerBrowserDownload);
      if (triggerBrowserDownload) alert('File downloaded successfully!');
      return fileContent
    } catch (error: any) {
      console.error("An error occurred during download:", error);
      alert(`Download failed: ${error.message}`);
    } finally {
      if (triggerBrowserDownload) setIsDownloading(false)
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <Database className="w-6 h-6" />
          Group Chart of Accounts
        </h2>
        {/* <button
          onClick={() => handleDownloadEntity(true)}
          className="bg-blue-600 text-sm text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:bg-blue-400 disabled:cursor-not-allowed"
          disabled={isDownloading}
        >
          {isDownloading ? (
            <>
              <Loader className="w-4 h-4 animate-spin" />
              Downloading...
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              Download Group COA
            </>
          )}
        </button> */}
      </div>

      {canEdit && (
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-lg font-semibold mb-4">Excel Upload</h3>
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            <Upload className="w-8 h-8 mx-auto text-gray-400 mb-4" />
            <input
              type="file"
              accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              onChange={handleFileUpload}
              className="hidden"
              id="coa-upload"
            />
            <label htmlFor="coa-upload" className="cursor-pointer">
              <span className="text-blue-600 hover:text-blue-800 text-sm">Choose Excel file to upload</span>
            </label>
            {uploadFile && (
              <div className="mt-2">
                <p className="text-sm text-gray-600">Selected: {uploadFile.name}</p>
                {uploadProgress > 0 && uploadProgress < 100 && (
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                    <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${uploadProgress}%` }}></div>
                  </div>
                )}
                {uploadProgress === 100 && <p className="text-xs text-gray-500 mt-1 text-green-600">Upload Complete!</p>}
                {uploadProgress > 0 && uploadProgress < 100 && <p className="text-xs text-gray-500 mt-1">Uploading... {uploadProgress}%</p>}
              </div>
            )}
          </div>
        </div>
      )}

      {isFileUploadedSuccessfully && canEdit && (
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-lg font-semibold mb-4">Add New Chart of Account</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {fileHeaders.map((header) => {
              if (header === 'ACCOUNT_TYPE') {
                return (
                  <div key={header}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{header}</label>
                    <select
                      value={newCoAItem[header] || 'PL'}
                      onChange={(e) => setNewCoAItem({ ...newCoAItem, [header]: e.target.value })}
                      className="w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                    >
                      {accountTypeOptions.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  </div>
                );
              }
              if (header === 'STATEMENT') {
                return (
                  <div key={header}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{header}</label>
                    <select
                      value={newCoAItem[header] || ''}
                      onChange={(e) => setNewCoAItem({ ...newCoAItem, [header]: e.target.value })}
                      className="w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                    >
                      {statementOptions.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  </div>
                );
              }
              if (header === 'ASSET/LIABILITY/INCOME/EXENPSES/EQUITY'.trim()) {
                return (
                  <div key={header}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{displayHeaderMap[header] || header}</label>
                    <select
                      value={newCoAItem[header] || ''}
                      onChange={(e) => setNewCoAItem({ ...newCoAItem, [header]: e.target.value })}
                      className="w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                    >
                      {aseetlibOptions.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  </div>
                );
              }
              return (
                <div key={header}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{displayHeaderMap[header] || header}</label>
                  <input
                    type="text"
                    value={newCoAItem[header] || ''}
                    onChange={(e) => setNewCoAItem({ ...newCoAItem, [header]: e.target.value })}
                    className="w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                    placeholder={`Enter ${header}`}
                  />
                </div>
              );
            })}
          </div>
          <button
            onClick={handleAddCoAItem}
            className="mt-4 bg-blue-600 text-sm text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Chart of Account
          </button>
        </div>
      )}

      {isFileUploadedSuccessfully && (
        <ReusableTable
          title="Chart of Accounts Data"
          data={groupCoAData}
          headers={fileHeaders.reduce((acc, header) => ({ ...acc, [header]: header }), {})}
          displayHeaders={displayHeaderMap}
          canEdit={canEdit}
          onEdit={handleEditChange}
          onSave={saveCoAItem}
          onCancel={cancelEditing}
          onStartEdit={startEditing}
          onDownload={handleDownload}
          editingItems={editingItems}
          renderEditRow={renderEditRow}
          fileName='GROUP_ACCOUNT_HIERARCHY_MAPPING.xlsx'
        />
      )}
    </div>
  )
}

export default GroupCoA
