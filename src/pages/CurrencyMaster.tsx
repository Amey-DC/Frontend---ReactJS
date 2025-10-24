'use client'
import { useCallback, useState, useEffect } from 'react'
import { DollarSign, Plus, Upload, Download, Loader } from 'lucide-react'
import { useApp } from '../context/AppContext'
import * as XLSX from 'xlsx'
import ReusableTable from '../components/ui/ReusableTable'
import { downloadFromSharePoint } from '../lib/sharepoint'

const headerMap: Record<string, string> = {
  Currency: 'currency',
  currency: 'currency',
  'PL_BS': 'type',
  Month: 'month',
  month: 'month',
  Year: 'year',
  year: 'year',
  'Exchange Rate': 'rate',
  rate: 'rate',
  YTD: 'ytd',
  ytd: 'ytd',
}

const displayHeaderMap: Record<string, string> = {
  currency: 'Currency',
  type: 'PL_BS',
  month: 'Month',
  year: 'Year',
  rate: 'Exchange Rate',
  ytd: 'YTD',
}

const CurrencyMaster = () => {
  const {
    currencyData,
    setCurrencyData,
    hasPermission,
    currencyMasterHeaders: fileHeaders,
    setCurrencyMasterHeaders: setFileHeaders,
    months,
    years,
    currencyYear: selectedYear,
    setCurrencyYear: setSelectedYear,
  } = useApp()
  const [newCurrency, setNewCurrency] = useState<Record<string, string>>({ currency: '', type: 'PL', month: '1', year: '2025', rate: '', ytd: '' })
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isFileUploadedSuccessfully, setIsFileUploadedSuccessfully] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [editingItems, setEditingItems] = useState<Record<string, any>>({}); // For editing rows
  const [isLoading, setIsLoading] = useState(true);
  const canEdit = hasPermission('currency-master', 'edit')

  const processExcelData = (content: ArrayBuffer) => {
    const workbook = XLSX.read(content, { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    let rawParsedData = XLSX.utils.sheet_to_json(sheet, { header: 1 });

    let headers: string[] = [];
    if (rawParsedData.length > 0) {
        headers = rawParsedData[0] as string[];
        rawParsedData = rawParsedData.slice(1);
    }

    const mappedHeaders = headers.map(header => headerMap[header] || header);
    setFileHeaders(mappedHeaders);

    const formattedData = rawParsedData.map((row:any, rowIndex) => {
        const rowObject: Record<string, any> = { id: Date.now() + rowIndex };
        headers.forEach((header, index) => {
            const propertyName = headerMap[header.trim()] || header.trim();
            rowObject[propertyName] = row[index];
        });
        if (!rowObject.year) {
            rowObject.year = selectedYear;
        }
        return rowObject;
    });

    const newYearData = formattedData.filter(
        (item) => String(item.year) === selectedYear
    );

    setCurrencyData(newYearData as any);
    setIsFileUploadedSuccessfully(true);
  }

  const handleDownloadEntity = async (triggerBrowserDownload = true) => {
    if (triggerBrowserDownload) {
        setIsDownloading(true);
    }
    const filePath = `MASTER/EXCHANGE_RATE/Exchange rate information_${selectedYear}.xlsx`;
    try {
        const fileContent = await downloadFromSharePoint(filePath, triggerBrowserDownload);
        if (triggerBrowserDownload) {
            alert('File downloaded successfully!');
        }
        return fileContent; // Returns ArrayBuffer or null
    } catch (error: any) {
        console.error("An error occurred during download:", error);
        if (triggerBrowserDownload) {
          alert(`Download failed: ${error.message}`);
        }
        return null;
    } finally {
        if (triggerBrowserDownload) setIsDownloading(false);
    }
  };

  const loadAndProcessData = async () => {
    setIsLoading(true);
    // Check if data for the selectedYear is already available in the context
    // (which might have been loaded from localStorage by AppContext)
    if (currencyData.length > 0) {
      setIsFileUploadedSuccessfully(true);
      if (fileHeaders.length === 0) setFileHeaders(Object.keys(displayHeaderMap));
      setIsLoading(false);
      return; // Data already loaded, no need to call API
    }
    try {
        const fileContent = await handleDownloadEntity(false);
        if (fileContent) {
            processExcelData(fileContent);
        } else {
            setCurrencyData([]);
        }
    } catch (error) {
        console.error("Error loading initial data:", error);
    } finally {
        setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAndProcessData();
  }, [selectedYear, setCurrencyData]);

  useEffect(() => {
    if (currencyData.length > 0) {
        setIsFileUploadedSuccessfully(true);
        if (fileHeaders.length === 0) setFileHeaders(Object.keys(displayHeaderMap));
    }
  }, [currencyData, fileHeaders.length, setFileHeaders]);

  useEffect(() => {
    setNewCurrency(prev => ({ ...prev, year: selectedYear }));
  }, [selectedYear]);

  const handleFileUpload = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      setUploadFile(file || null)
      if (file) {
        setUploadProgress(0)
        setIsFileUploadedSuccessfully(false)
        setEditingItems({}); // Clear any active edits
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
            processExcelData(content as ArrayBuffer);
            setUploadProgress(100)
            setIsFileUploadedSuccessfully(true)
            setTimeout(() => {
              setUploadFile(null)
              setUploadProgress(0)
            }, 1000)
          }
        }

        reader.readAsArrayBuffer(file)
      }
    },
    [processExcelData],
  )

  const handleAddCurrency = () => {
    if (!canEdit) return;

    // Basic validation to ensure required fields are filled
    if (!newCurrency.currency || !newCurrency.rate) {
      alert('Please fill in all required fields: Currency, Exchange Rate, and YTD.');
      return;
    }

    const newId = currencyData.length > 0 ? Math.max(...currencyData.map((i) => i.id)) + 1 : 1;

    const newItemToAdd = {
      ...newCurrency,
      id: newId,
    };

    setCurrencyData([...currencyData, newItemToAdd as any]);
    setNewCurrency({ currency: '', type: 'PL', month: '1', year: selectedYear, rate: '', ytd: '' });
    alert('Currency Rate added successfully.');
  }

  const startEditing = (id: number) => {
    if (!canEdit) return
    const item = currencyData.find((i) => i.id === id)
    if (!item) return
    setEditingItems({ ...editingItems, [id]: { ...item } })
  }

  const cancelEditing = (id: number) => {
    const copy = { ...editingItems }
    delete copy[id]
    setEditingItems(copy)
  }

  const saveCurrencyItem = (id: number) => {
    const updatedItem = editingItems[id];
    setCurrencyData(currencyData.map((i) => (i.id === id ? updatedItem : i)));
    cancelEditing(id);
  }

  const handleEditChange = (id: number, field: string, value: string | string[]) => {
    setEditingItems(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }))
  }

  const handleDownload = useCallback(() => {
    const dataToDownload = currencyData.filter(item => String(item.year) === selectedYear);
    const headersToExport = fileHeaders.length > 0 ? fileHeaders : Object.keys(displayHeaderMap);

    if (dataToDownload.length === 0) {
      alert(`No data to download for the year ${selectedYear}.`);
      return;
    }

    const dataForExport = [
      headersToExport.map(header => displayHeaderMap[header] || header), // Use display names for headers
      ...dataToDownload.map((item: any) => headersToExport.map(header => item[header] || '')) // Data rows
    ];

    const ws = XLSX.utils.aoa_to_sheet(dataForExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'CurrencyMaster');
    XLSX.writeFile(wb, `Exchange rate information_${selectedYear}.xlsx`);
  }, [currencyData, fileHeaders, selectedYear]);

  const renderEditRow = (item: any, headers: Record<string, string>, handleEditChange: (id: number, field: string, value: string | string[]) => void) => {
    return (
      <>
        {Object.keys(headers).map((header) => (
          <td key={header} className="px-4 py-2">
            {(() => {
              const value = item[header];
              const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
                handleEditChange(item.id, header, e.target.value);
              };

              switch (header) {
                case 'type':
                  return (
                    <select value={item.type} onChange={handleChange} className='w-full p-1 border rounded text-sm'>
                      <option value='PL'>PL</option>
                      <option value='BS'>BS</option>
                    </select>
                  )
                case 'month':
                  return (
                    <select value={item.month} onChange={handleChange} className='w-full p-1 border rounded text-sm'>
                      {months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                    </select>
                  )
                case 'year':
                  return (
                    <select value={item.year} onChange={handleChange} className='w-full p-1 border rounded text-sm' disabled>
                      {years.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                  )
                case 'rate':
                case 'ytd':
                  return (
                    <input type='number' value={value} onChange={handleChange} className='w-full p-1 border rounded text-sm' />
                  )
                case 'currency':
                  return (
                    <input type='text' value={value} onChange={handleChange} className='w-full p-1 border rounded text-sm' />
                  )
                default:
                  return (
                    <input type='text' value={value} onChange={handleChange} className='w-full p-1 border rounded text-sm' />
                  )
              }
            })()}
          </td>
        ))}
      </>
    );
  };

  return (
    <div className='space-y-6'>
      <div className="flex justify-between items-center">
        <h2 className='text-2xl font-bold text-gray-800 flex items-center gap-2'>
          <DollarSign className='w-6 h-6' />
          Currency Master
        </h2>
        <div className="flex items-center gap-4">
          <div>
            <label htmlFor="ltga-select" className="block text-sm font-medium text-gray-700 mb-1">Year</label>
            <select
              id="ltga-select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            >
              {years.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => handleDownloadEntity(true)}
            className="bg-blue-600 text-sm text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:bg-blue-400 disabled:cursor-not-allowed mt-5"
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
                Download Currency Master
              </>
            )}
          </button>
        </div>
      </div>


      {/* Upload section */}
      <div className='bg-white p-6 rounded-lg shadow-md'>
        <h3 className='text-lg font-semibold mb-4'>Upload Currency Rates</h3>
        <div className='border-2 border-dashed border-gray-300 rounded-lg p-6 text-center'>
          <Upload className='w-8 h-8 mx-auto text-gray-400 mb-4' />
          <input type='file' accept='.csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel' onChange={handleFileUpload} className='hidden' id='currency-upload' />
          <label htmlFor='currency-upload' className='cursor-pointer'>
            <span className='text-blue-600 hover:text-blue-800 text-sm'>Choose Excel file to upload</span>
          </label>
          {uploadFile && (
            <div className='mt-2'>
              <p className='text-sm text-gray-600'>Selected: {uploadFile.name}</p>
              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className='w-full bg-gray-200 rounded-full h-2 mt-2'>
                  <div className='bg-blue-600 h-2 rounded-full' style={{ width: `${uploadProgress}%` }}></div>
                </div>
              )}
              {uploadProgress === 100 && (
                <p className='text-xs text-gray-500 mt-1 text-green-600'>Upload Complete!</p>
              )}
              {uploadProgress > 0 && uploadProgress < 100 && (
                <p className='text-xs text-gray-500 mt-1'>Uploading... {uploadProgress}%</p>
              )}
            </div>
          )}
        </div>
      </div>

      {selectedYear && canEdit && (
        <div className='bg-white p-6 rounded-lg shadow-md'>
          <h3 className='text-lg font-semibold mb-4'>Add Currency Rate</h3>
          <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
            {Object.keys(displayHeaderMap).map((header) => (

              <div key={header}>
                <label className='block text-sm font-medium text-gray-700 mb-1'>
                  {displayHeaderMap[header] || header}
                </label>
                {header === 'type' ? (
                  <select
                    value={newCurrency[header] || 'PL'}
                    onChange={(e) => setNewCurrency({ ...newCurrency, [header]: e.target.value })}
                    className='w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500'
                  >
                    <option value='PL'>PL</option>
                    <option value='BS'>BS</option>
                  </select>
                ) : header === 'month' ? (
                  <select value={newCurrency.month} onChange={(e) => setNewCurrency({ ...newCurrency, month: e.target.value })} className='w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500'>
                    {months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                ) : header === 'year' ? (
                  <select value={newCurrency.year} onChange={(e) => setNewCurrency({ ...newCurrency, year: e.target.value })} className='w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500' disabled>
                    {years.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                ) : header === 'rate' ? (
                  <input
                    type={'number'}
                    placeholder={`Enter ${displayHeaderMap[header] || header}`}
                    value={newCurrency[header] || ''}
                    onChange={(e) => setNewCurrency({ ...newCurrency, [header]: e.target.value })}
                    className='w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500'
                  />
                ) : (
                  <input
                    type={'text'}
                    placeholder={`Enter ${displayHeaderMap[header] || header}`}
                    value={newCurrency[header] || ''}
                    onChange={(e) => setNewCurrency({ ...newCurrency, [header]: e.target.value })}
                    className='w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500'
                  />
                )}
              </div>
            ))}
          </div>
          <button
            onClick={handleAddCurrency}
            className='mt-4 bg-blue-600 text-sm text-white px-4 py-2 rounded-md hover:bg-blue-700 flex items-center gap-2'
          >
            <Plus className='w-4 h-4' />
            Add Rate
          </button>
        </div>
      )}

      {isLoading ? (
          <div className="flex justify-center items-center p-10">
              <Loader className="w-8 h-8 animate-spin text-blue-600" />
              <p className="ml-4 text-lg">Loading Currency Master Data...</p>
          </div>
      ) :
      (selectedYear && (
        <ReusableTable
          title={`Currency Rates for ${selectedYear}`}
          data={currencyData.filter(item => String(item.year) === selectedYear)}
          headers={fileHeaders.reduce((acc, header) => ({ ...acc, [header]: header }), {})}
          displayHeaders={displayHeaderMap}
          canEdit={canEdit}
          onEdit={handleEditChange}
          onSave={saveCurrencyItem}
          onCancel={cancelEditing}
          onStartEdit={startEditing}
          onDownload={handleDownload}
          editingItems={editingItems}
          renderEditRow={renderEditRow} // This is correct
          fileName={`Exchange rate information_${selectedYear}.xlsx`}
          uploadUrl="/upload-to-z1-master-exchange-rate"
        />
      ))}
    </div>
  )
}

export default CurrencyMaster
