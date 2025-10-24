'use client'

import { useCallback, useState, useEffect, useMemo } from 'react'
import { Users, Plus, Upload, Loader, Download } from 'lucide-react'
import { useApp } from '../context/AppContext'
import * as XLSX from 'xlsx'
import ReusableTable from '../components/ui/ReusableTable'
import { downloadFromSharePoint } from '../lib/sharepoint'

const headerMap: Record<string, string> = {
    'ENTITY NAME': 'name',
    REGION: 'region',
    'ENTITY CODE': 'code',
    CURRENCY: 'currency',
    LTGA_SHEET_CODE: 'ltgaSheetCode',
    'Entity Owner': 'owner',
    'Entity Owner Email': 'email',
    'Cost Centre Applicable': 'costCentreApplicable',
    'Cost Centre': 'costCentre',
    'TB Source/Type': 'tbSource',
}

const displayHeaderMap: Record<string, string> = {
    name: 'ENTITY NAME',
    region: 'REGION',
    code: 'ENTITY CODE',
    currency: 'CURRENCY',
    ltgaSheetCode: 'LTGA_SHEET_CODE',
    owner: 'Entity Owner',
    email: 'Entity Owner Email',
    costCentreApplicable: 'Cost Centre Applicable',
    costCentre: 'Cost Centre',
    tbSource: 'TB Source/Type',
}

const EntityMaster = () => {
    const { entities, setEntities, hasPermission, editingItems, setEditingItems, fileHeaders, setFileHeaders } = useApp()

    const [uploadFile, setUploadFile] = useState<File | null>(null)
    const [uploadProgress, setUploadProgress] = useState(0)
    const [isFileUploadedSuccessfully, setIsFileUploadedSuccessfully] = useState(false)
    const [isDownloading, setIsDownloading] = useState(false)
    const [ltgaSheetCodeOptions, setLtgaSheetCodeOptions] = useState<string[]>([])
    const [showCustomLtgaSheetCodeInput, setShowCustomLtgaSheetCodeInput] = useState(false)
    const [isLoading, setIsLoading] = useState(true);

    const costCentreOptions = [
        "CC Egypt",
        "CC Hungary",
        "CC Italy",
        "CC Spain",
        "CC Australia",
        "NA"
    ];

    const [newEntity, setNewEntity] = useState<Record<string, string | string[]>>({
        name: '',
        region: '',
        code: '',
        currency: '',
        ltgaSheetCode: '',
        owner: '',
        email: '',
        costCentre: 'CC Egypt', // Default to an existing CC or 'NA'
        tbSource: '',
    })

    const canEdit = hasPermission('entity-master', 'edit')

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

        const mappedHeaders = headers.map((header) => headerMap[header] || header)
        setFileHeaders(mappedHeaders)

        const formattedData = rawParsedData.map((row, rowIndex) => {
            const rowObject: Record<string, any> = { id: Date.now() + rowIndex }
            let costCentreValueFromFile: string | undefined;

            headers.forEach((header, index) => {
                const propertyName = headerMap[header] || header
                let value = row[index]

                if (propertyName === 'costCentre' && typeof value === 'string') {
                    rowObject[propertyName] = value.split(',').map((item) => item.trim())
                } else if (propertyName === 'costCentreApplicable') {
                    costCentreValueFromFile = String(value).trim();
                } else {
                    rowObject[propertyName] = value
                }
            })

            const finalCostCentreValue = costCentreValueFromFile && costCentreValueFromFile !== '' && costCentreOptions.includes(costCentreValueFromFile)
                ? costCentreValueFromFile
                : 'NA';
            rowObject['costCentre'] = finalCostCentreValue;

            return rowObject
        })

        setEntities(formattedData as any)
        setIsFileUploadedSuccessfully(true)
    }

    useEffect(() => {
        if (entities.length > 0) {
            setIsFileUploadedSuccessfully(true)
            if (fileHeaders.length === 0) {
                setFileHeaders(Object.keys(displayHeaderMap))
            }
            const uniqueLtgaSheetCodes = Array.from(new Set(entities.map((e) => e.ltgaSheetCode).filter(Boolean)))
                .filter(code => code !== 'Other'); // Filter out 'Other' if it exists
            setLtgaSheetCodeOptions([...uniqueLtgaSheetCodes, 'Other']); // Add 'Other' once at the end
            setIsLoading(false); // Make sure to turn off loading indicator
        }
        else {
            // Check local storage before fetching
            const storedEntities = JSON.parse(localStorage.getItem('appEntities') || '[]');
            if (storedEntities.length > 0) {
                setEntities(storedEntities); // Load from storage into context
                setIsLoading(false); // Data is available, stop loading
            } else {
                loadAndProcessData(); // Fetch only if nothing in storage
            }
        }
    }, [entities]);

    const loadAndProcessData = async () => {
        setIsLoading(true);
        try {
            // This will fetch the file content but not trigger a browser download
            const fileContent = await handleDownloadEntity(false);
            if (fileContent) {
                processExcelData(fileContent);
            } else {
                throw new Error("File content was not received.");
            }
        } catch (error) {
            console.error("Error loading initial data:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleFileUpload = useCallback(
        (event: React.ChangeEvent<HTMLInputElement>) => {
            const file = event.target.files?.[0]
            setUploadFile(file || null)
            if (file) {
                setUploadProgress(0)
                setIsFileUploadedSuccessfully(false)
                setEditingItems({}) // Clear any active edits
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

                        const mappedHeaders = headers.map((header) => headerMap[header] || header)
                        setFileHeaders(mappedHeaders)

                        const formattedData = rawParsedData.map((row, rowIndex) => {
                            const rowObject: Record<string, any> = { id: Date.now() + rowIndex }
                            let costCentreValueFromFile: string | undefined; // To temporarily hold value from 'Cost Centre Applicable' column

                            headers.forEach((header, index) => {
                                const propertyName = headerMap[header] || header
                                let value = row[index]

                                if (propertyName === 'costCentre' && typeof value === 'string') {
                                    // This handles the original 'Cost Centre' column if it exists
                                    rowObject[propertyName] = value.split(',').map((item) => item.trim())
                                } else if (propertyName === 'costCentreApplicable') {
                                    // Store the value from 'Cost Centre Applicable' column
                                    costCentreValueFromFile = String(value).trim();
                                } else {
                                    // Assign other properties as usual
                                    rowObject[propertyName] = value
                                }
                            })

                            // After processing all headers, set the final costCentre value
                            // Prioritize costCentreApplicable from file, then default to 'NA'
                            const finalCostCentreValue = costCentreValueFromFile && costCentreValueFromFile !== '' && costCentreOptions.includes(costCentreValueFromFile)
                                ? costCentreValueFromFile
                                : 'NA';
                            rowObject['costCentre'] = finalCostCentreValue;

                            return rowObject
                        })

                        setEntities(formattedData as any)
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
        },
        [setUploadFile, setUploadProgress, setIsFileUploadedSuccessfully, setEditingItems, setFileHeaders, setEntities],
    )


    const startEditing = (id: number) => {
        if (!canEdit) return
        const entity = entities.find((e) => e.id === id)
        if (!entity) return
        setEditingItems({ ...editingItems, [id]: { ...entity } })
    }

    const cancelEditing = (id: number) => {
        const copy = { ...editingItems }
        delete copy[id]
        setEditingItems(copy)
    }

    const saveEntity = (id: number) => {
        const updatedEntity = editingItems[id]

        const mandatoryFields: (keyof typeof updatedEntity)[] = [
            'name',
            'region',
            'code',
            'currency',
            'ltgaSheetCode',
            'costCentre',
            'tbSource',
        ]

        for (const field of mandatoryFields) {
            if (
                !updatedEntity[field as keyof typeof updatedEntity] ||
                (Array.isArray(updatedEntity[field as keyof typeof updatedEntity]) &&
                    (updatedEntity[field as keyof typeof updatedEntity] as string[]).length === 0)
            ) {
                alert(`Please fill in all mandatory fields. Missing: ${String(field)}`)
                return
            }
        }

        // Add validation for custom LTGA Sheet Code
        if (updatedEntity.ltgaSheetCode === 'Other') {
            alert('Please enter a custom LTGA Sheet Code when "Other" is selected.');
            return;
        }

        setEntities(entities.map((e) => (e.id === id ? updatedEntity : e)))
        cancelEditing(id)
    }

    const handleEditChange = (id: number, field: string, value: string | string[]) => {
        setEditingItems(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }))
    }

    const handleDownload = useCallback(() => {
        if (entities.length === 0 || fileHeaders.length === 0) {
            alert('No data or headers to download.')
            return
        }

        const dataForExport = [
            fileHeaders.map((header) => displayHeaderMap[header] || header),
            ...entities.map((item: any) => fileHeaders.map((header) => item[header] || '')),
        ]

        const ws = XLSX.utils.aoa_to_sheet(dataForExport)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, 'EntityMaster')
        XLSX.writeFile(wb, 'EntityMaster_Updated.xlsx')
    }, [entities, fileHeaders])

    const handleAddEntity = () => {
        if (!canEdit) return

        const mandatoryFields: (keyof typeof newEntity)[] = [
            'name',
            'region',
            'code',
            'currency',
            'ltgaSheetCode',
            'costCentre',
            'tbSource',
        ]

        for (const field of mandatoryFields) {
            if (
                !newEntity[field as keyof typeof newEntity] ||
                (Array.isArray(newEntity[field as keyof typeof newEntity]) &&
                    (newEntity[field as keyof typeof newEntity] as string[]).length === 0)
            ) {
                alert(`Please fill in all mandatory fields. Missing: ${String(field)}`)
                return
            }
        }

        if (newEntity.email && !validateEmail(newEntity.email as string)) {
            alert('Please enter a valid email address.')
            return
        }

        if (showCustomLtgaSheetCodeInput && !newEntity.ltgaSheetCode) {
            alert('Please enter a custom LTGA Sheet Code when "Other" is selected.');
            return;
        }

        const newId = Math.max(...entities.map((e) => e.id), 0) + 1
        const entityToAdd = {
            ...newEntity,
            id: newId,
            Concat: `${newEntity.name}|${newEntity.code}`,
            Waterfall: newEntity.region,
        }
        setEntities([...entities, entityToAdd as any])
        setNewEntity({ name: '', region: '', code: '', currency: '', ltgaSheetCode: '', owner: '', email: '', costCentre: '', tbSource: '' })
        alert('Entity added successfully.')
    }
    const validateEmail = (email: string) => {
        const emailRegex = /^[^S@]+@[^S@]+\.[^S@]+$/
        return emailRegex.test(email)
    }

    const renderCell = useCallback((item: any, header: string, value: any) => {
        if (header === 'costCentreApplicable') {
            // Display the actual cost center value in the "Cost Centre Applicable" column
            return item.costCentre || 'NA'; // If item.costCentre is falsy, display 'NA'
        }
        if (header === 'costCentre') {
            // Display the cost center value directly, defaulting to 'NA' if falsy
            return value || 'NA';
        }
        // Default rendering for other cells
        return Array.isArray(value) ? value.join(', ') : value;
    }, []);

    const renderEditRow = (item: any, headers: Record<string, string>, handleEditChange: (id: number, field: string, value: string | string[]) => void) => {
        return (
            <>
                {Object.keys(headers).map((header) => (
                    <td key={header} className="px-4 py-2">
                        {(() => {
                            const value = editingItems[item.id]?.[header] !== undefined ? editingItems[item.id][header] : (item as any)[header];
                            const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
                                let newValue: string | string[] = e.target.value;
                                if (e.target.multiple) {
                                    newValue = Array.from(
                                        (e.target as HTMLSelectElement).selectedOptions,
                                        (option) => option.value,
                                    );
                                }
                                handleEditChange(item.id, header, newValue);
                            };

                            switch (header) {
                                case 'costCentreApplicable':
                                    return (
                                        <select
                                            value={editingItems[item.id]?.costCentre !== undefined ? editingItems[item.id].costCentre : (item as any).costCentre}
                                            onChange={(e) => {
                                                let newValue: string | string[] = e.target.value;
                                                handleEditChange(item.id, 'costCentre', newValue); // Update costCentre field
                                            }}
                                            className="w-full p-1 border rounded text-sm"
                                        >
                                            {costCentreOptions.map((option) => (
                                                <option key={option} value={option}>
                                                    {option}
                                                </option>
                                            ))}
                                        </select>
                                    );
                                case 'costCentre':
                                    const currentCostCentreValue = value;
                                    const displayCostCentreValue = costCentreOptions.includes(currentCostCentreValue) ? currentCostCentreValue : 'NA';
                                    return (
                                        <select value={displayCostCentreValue} onChange={handleChange} className="w-full p-1 border rounded text-sm">
                                            {costCentreOptions.map((option) => (
                                                <option key={option} value={option}>
                                                    {option}
                                                </option>
                                            ))}
                                        </select>
                                    );
                                case 'tbSource':
                                    return (
                                        <select value={value} onChange={handleChange} className="w-full p-1 border rounded text-sm">
                                            <option value="">Select TB Source</option>
                                            <option value="list_A">list_A</option>
                                            <option value="list_B">list_B</option>
                                            <option value="list_C">list_C</option>
                                            <option value="list_D">list_D</option>
                                            <option value="list_E">list_E</option>
                                        </select>
                                    );
                                case 'email':
                                    return (
                                        <input
                                            type="email"
                                            value={value}
                                            onChange={handleChange}
                                            className="w-full p-1 border rounded text-sm"
                                        />
                                    );
                                case 'ltgaSheetCode':
                                    const currentLtgaValue = editingItems[item.id]?.[header] !== undefined ? editingItems[item.id][header] : (item as any)[header];
                                    const isOtherSelected = currentLtgaValue === 'Other';
                                    const isTrulyCustom = currentLtgaValue && !ltgaSheetCodeOptions.includes(currentLtgaValue);
                                    const showCustomInput = isOtherSelected || isTrulyCustom;

                                    return (
                                        <>
                                            <select
                                                value={isOtherSelected || isTrulyCustom ? 'Other' : currentLtgaValue}
                                                onChange={(e) => {
                                                    const selectedValue = e.target.value;
                                                    handleEditChange(item.id, header, selectedValue);
                                                }}
                                                className="w-full p-1 border rounded text-sm"
                                            >
                                                <option value="">Select LTGA Sheet Code</option>
                                                {ltgaSheetCodeOptions.map((option) => (
                                                    <option key={option} value={option}>
                                                        {option}
                                                    </option>
                                                ))}
                                            </select>
                                            {showCustomInput && (
                                                <input
                                                    type="text"
                                                    value={isOtherSelected ? '' : currentLtgaValue}
                                                    onChange={(e) => handleEditChange(item.id, header, e.target.value)}
                                                    className="w-full p-1 border rounded text-sm mt-1"
                                                    placeholder="Enter custom code"
                                                />
                                            )}
                                        </>
                                    );
                                default:
                                    return (
                                        <input
                                            type="text"
                                            value={value}
                                            onChange={handleChange}
                                            className="w-full p-1 border rounded text-sm"
                                        />
                                    );
                            }
                        })()}
                    </td>
                ))}
            </>
        );
    };


    const handleDownloadEntity = async (triggerBrowserDownload = true) => {
        if (triggerBrowserDownload) {
            setIsDownloading(true);
        }
        const filePath = "MASTER/ENTITY_MASTER_SHEET.xlsx";
        try {
            const fileContent = await downloadFromSharePoint(filePath, triggerBrowserDownload);
            if (triggerBrowserDownload) {
                alert('File downloaded successfully!');
            }
            return fileContent; // Returns ArrayBuffer or null
        } catch (error: any) {
            console.error("An error occurred during download:", error);
            alert(`Download failed: ${error.message}`);
        } finally {
            if (triggerBrowserDownload) setIsDownloading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                    <Users className="w-6 h-6" />
                    Entity Master
                </h2>
                <button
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
                            Download Entity Master
                        </>
                    )}
                </button>
            </div>

            <div className="bg-white p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-semibold mb-4">Upload Entities</h3>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                    <Upload className="w-8 h-8 mx-auto text-gray-400 mb-4" />
                    <input
                        type="file"
                        accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                        onChange={handleFileUpload}
                        className="hidden"
                        id="entity-upload"
                    />
                    <label htmlFor="entity-upload" className="cursor-pointer">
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
                            {uploadProgress === 100 && (
                                <p className="text-xs text-gray-500 mt-1 text-green-600">Upload Complete!</p>
                            )}
                            {uploadProgress > 0 && uploadProgress < 100 && (
                                <p className="text-xs text-gray-500 mt-1">Uploading... {uploadProgress}%</p>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {isFileUploadedSuccessfully && canEdit && (
                <div className="bg-white p-6 rounded-lg shadow-md">
                    <h3 className="text-lg font-semibold mb-4">Add New Entity</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Entity Name*</label>
                            <input
                                type="text"
                                value={newEntity.name}
                                onChange={(e) => setNewEntity({ ...newEntity, name: e.target.value })}
                                className="w-full p-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                placeholder="Enter entity name"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Region/Reporting Group*</label>
                            <input
                                type="text"
                                value={newEntity.region}
                                onChange={(e) => setNewEntity({ ...newEntity, region: e.target.value })}
                                className="w-full p-2 border text-sm border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                placeholder="Enter region"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Entity Code*</label>
                            <input
                                type="text"
                                value={newEntity.code}
                                onChange={(e) => setNewEntity({ ...newEntity, code: e.target.value })}
                                className="w-full p-2 border text-sm border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                                placeholder="Alphanumeric code"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Local Currency*</label>
                            <input
                                type="text"
                                value={newEntity.currency}
                                onChange={(e) => setNewEntity({ ...newEntity, currency: e.target.value })}
                                className="w-full p-2 border text-sm border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                                placeholder="Currency code"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">LTGA Sheet Code*</label>
                            <select
                                value={newEntity.ltgaSheetCode}
                                onChange={(e) => {
                                    const value = e.target.value;
                                    setNewEntity({ ...newEntity, ltgaSheetCode: value });
                                    setShowCustomLtgaSheetCodeInput(value === 'Other');
                                }}
                                className="w-full p-2 border text-sm border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                            >
                                <option value="">Select LTGA Sheet Code</option>
                                {ltgaSheetCodeOptions.map((option) => (
                                    <option key={option} value={option}>
                                        {option}
                                    </option>
                                ))}
                            </select>
                        </div>
                        {showCustomLtgaSheetCodeInput && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Custom LTGA Sheet Code*</label>
                                <input
                                    type="text"
                                    value={newEntity.ltgaSheetCode !== 'Other' ? newEntity.ltgaSheetCode : ''}
                                    onChange={(e) => setNewEntity({ ...newEntity, ltgaSheetCode: e.target.value })}
                                    className="w-full p-2 border text-sm border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                                    placeholder="Enter custom LTGA Sheet Code"
                                />
                            </div>
                        )}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Entity Owner</label>
                            <input
                                type="text"
                                value={newEntity.owner}
                                onChange={(e) => setNewEntity({ ...newEntity, owner: e.target.value })}
                                className="w-full p-2 border text-sm border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                                placeholder="Owner name"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Entity Owner Email</label>
                            <input
                                type="email"
                                value={newEntity.email}
                                onChange={(e) => setNewEntity({ ...newEntity, email: e.target.value })}
                                className={`w-full p-2 border text-sm rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${newEntity.email && !validateEmail(newEntity.email as any) ? 'border-red-500' : 'border-gray-300'}`}
                                placeholder="Email address"
                            />
                            {newEntity.email && !validateEmail(newEntity.email as any) && (
                                <p className="text-red-500 text-sm mt-1">Please enter a valid email address</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Cost Centre*</label>
                            <select
                                value={newEntity.costCentre}
                                onChange={(e) => setNewEntity({ ...newEntity, costCentre: e.target.value })}
                                className="w-full p-2 border text-sm border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                            >
                                <option value="CC Egypt">CC Egypt</option>
                                <option value="CC Hungary">CC Hungary</option>
                                <option value="CC Italy">CC Italy</option>
                                <option value="CC Spain">CC Spain</option>
                                <option value="CC Australia">CC Australia</option>
                                <option value="NA">NA</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">TB Source/Type*</label>
                            <select
                                value={newEntity.tbSource}
                                onChange={(e) => setNewEntity({ ...newEntity, tbSource: e.target.value })}
                                className="w-full p-2 border text-sm border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                            >
                                <option value="">Select TB Source</option>
                                <option value="list_A">list_A</option>
                                <option value="list_B">list_B</option>
                                <option value="list_C">list_C</option>
                                <option value="list_D">list_D</option>
                                <option value="list_E">list_E</option>
                            </select>
                        </div>
                    </div>
                    <button
                        onClick={handleAddEntity}
                        className="mt-4 bg-blue-600 text-sm text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2"
                    >
                        <Plus className="w-4 h-4" />
                        Add Entity
                    </button>
                </div>
            )}

            {isLoading ? (
                <div className="flex justify-center items-center p-10">
                    <Loader className="w-8 h-8 animate-spin text-blue-600" />
                    <p className="ml-4 text-lg">Loading Entity Master Data...</p>
                </div>
            )
                :
                isFileUploadedSuccessfully && (
                    <ReusableTable
                        title="Existing Entities"
                        data={entities}
                        headers={fileHeaders.reduce((acc, header) => ({ ...acc, [header]: header }), {})}
                        displayHeaders={displayHeaderMap}
                        canEdit={canEdit}
                        onEdit={handleEditChange}
                        onSave={saveEntity}
                        onCancel={cancelEditing}
                        onStartEdit={startEditing}
                        onDownload={handleDownload}
                        editingItems={editingItems}
                        renderEditRow={renderEditRow}
                        renderCell={renderCell}
                        fileName='ENTITY_MASTER_SHEET.xlsx'
                    />
                )}
        </div>
    )
}

export default EntityMaster
