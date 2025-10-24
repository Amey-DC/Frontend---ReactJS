import { useMemo, useState, useCallback } from 'react';
import { Edit2, Save, X, Download, Upload, Loader } from 'lucide-react';
import * as XLSX from 'xlsx';

interface ReusableTableProps {
    title: string;
    data: any[];
    headers: Record<string, string>;
    displayHeaders: Record<string, string>;
    canEdit: boolean;
    onEdit?: (id: number, field: string, value: string | string[]) => void;
    onSave?: (id: number) => void;
    onCancel?: (id: number) => void;
    onStartEdit?: (id: number) => void;
    onDownload?: () => void;
    editingItems: Record<number, any>;
    renderEditRow: (item: any, headers: Record<string, string>, handleEditChange: (id: number, field: string, value: string | string[]) => void) => React.ReactNode;
    renderCell?: (item: any, header: string, value: any) => React.ReactNode;
    fileName?: string;
    uploadUrl?: string;
}

const ReusableTable: React.FC<ReusableTableProps> = ({
    title,
    data,
    headers,
    displayHeaders,
    canEdit,
    onEdit,
    onSave,
    onCancel,
    onStartEdit,
    onDownload,
    editingItems,
    renderEditRow,
    renderCell,
    fileName,
    uploadUrl,
}) => {
    const [sortConfig, setSortConfig] = useState<{ key: string | null; direction: 'ascending' | 'descending' | null }>({ key: null, direction: null });
    const [globalFilter, setGlobalFilter] = useState<string>('');
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [isUploading, setIsUploading] = useState(false)

    const requestSort = useCallback((key: string) => {
        setSortConfig((prevSortConfig) => {
            let direction: 'ascending' | 'descending' = 'ascending';
            if (prevSortConfig.key === key && prevSortConfig.direction === 'ascending') {
                direction = 'descending';
            }
            return { key, direction };
        });
    }, []);

    const sortedItems = useMemo(() => {
        let sortableItems = [...data];
        if (sortConfig.key !== null) {
            sortableItems.sort((a: any, b: any) => {
                const aValue = a[sortConfig.key!];
                const bValue = b[sortConfig.key!];

                if (aValue < bValue) {
                    return sortConfig.direction === 'ascending' ? -1 : 1;
                }
                if (aValue > bValue) {
                    return sortConfig.direction === 'ascending' ? 1 : -1;
                }
                return 0;
            });
        }
        return sortableItems;
    }, [data, sortConfig]);

    const filteredItems = useMemo(() => {
        setCurrentPage(1);
        return sortedItems.filter((item) =>
            globalFilter
                ? Object.values(item).some((value) =>
                    String(value).toLowerCase().includes(globalFilter.toLowerCase()),
                )
                : true,
        );
    }, [sortedItems, globalFilter]);

    const paginatedItems = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredItems.slice(startIndex, startIndex + itemsPerPage);
    }, [filteredItems, currentPage, itemsPerPage]);

    const totalPages = Math.ceil(filteredItems.length / itemsPerPage);

    const handlePageChange = (page: number) => {
        if (page > 0 && page <= totalPages) {
            setCurrentPage(page);
        }
    };

    const getPagination = () => {
        const delta = 2;
        const left = currentPage - delta;
        const right = currentPage + delta + 1;
        const range = [];
        const rangeWithDots = [];
        let l;

        for (let i = 1; i <= totalPages; i++) {
            if (i === 1 || i === totalPages || (i >= left && i < right)) {
                range.push(i);
            }
        }

        for (const i of range) {
            if (l) {
                if (i - l === 2) {
                    rangeWithDots.push(l + 1);
                } else if (i - l !== 1) {
                    rangeWithDots.push('...');
                }
            }
            rangeWithDots.push(i);
            l = i;
        }

        return rangeWithDots;
    };

    const handleDownload = () => {
        if (data.length === 0 || Object.keys(headers).length === 0) {
            alert('No data or headers to download.');
            return;
        }

        const dataForExport = [
            Object.keys(headers).map((header) => displayHeaders[header] || header),
            ...data.map((item: any) => Object.keys(headers).map((header) => item[header] || '')),
        ];

        const ws = XLSX.utils.aoa_to_sheet(dataForExport);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
        XLSX.writeFile(wb, fileName || 'data.xlsx');
    };

    async function uploadGeneratedExcelToSharePoint(data: any, headers: any, displayHeaders: any) {
        setIsUploading(true);
        if (data.length === 0 || Object.keys(headers).length === 0) {
            alert("No data or headers to upload.");
            setIsUploading(false);
            return;
        }

        // 1. Convert your data to a 2D array (including headers)
        const dataForExport = [
            Object.keys(headers).map((header) => displayHeaders[header] || header),
            ...data.map((item: any) => Object.keys(headers).map((header) => item[header] || "")),
        ];

        // 2. Create worksheet and workbook
        const worksheet = XLSX.utils.aoa_to_sheet(dataForExport);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");

        // 3. Write workbook to binary buffer
        const excelBuffer = XLSX.write(workbook, {
            bookType: "xlsx",
            type: "array", // Get it as an ArrayBuffer
        });

        // 4. Create a Blob and FormData
        const file = new Blob([excelBuffer], {
            type:
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
        const uploadFileName = fileName || "";

        const formData = new FormData();
        formData.append("file", file, uploadFileName);

        const url = uploadUrl || '/upload-to-z1-master';
        try {
            // 5. Upload to Flask API
            const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}${url}`, {
                method: "POST",
                body: formData,
            });

            const result = await response.json();
            console.log(result);

            if (response.ok) {
                alert("File uploaded to SharePoint successfully!");
            } else {
                alert("Upload failed: " + result.error);
            }
        } catch (error) {
            console.error("Error uploading file:", error);
            alert("An error occurred while uploading.");
        } finally {
            setIsUploading(false);
        }
    }


    return (
        <div className="bg-white p-6 rounded-lg shadow-md">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">{title}</h3>
                <div className="flex items-center space-x-4">
                    <input
                        type="text"
                        placeholder="Search all columns..."
                        value={globalFilter ?? ''}
                        onChange={e => setGlobalFilter(e.target.value)}
                        className="p-2 border border-gray-300 rounded-md text-sm"
                    />
                    {/* <button
                        onClick={onDownload || handleDownload}
                        className="bg-blue-600 text-sm text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2"
                    >
                        <Download className="w-4 h-4" />
                        Download Data
                    </button> */}

                    <button
                        onClick={() => uploadGeneratedExcelToSharePoint(data, headers, displayHeaders)}
                        className="bg-blue-600 text-sm text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:bg-blue-400 disabled:cursor-not-allowed"
                        disabled={isUploading}
                    >
                        {isUploading ? (
                            <>
                                <Loader className="w-4 h-4 animate-spin" />
                                Uploading...
                            </>
                        ) : (
                            <>
                                <Upload className="w-4 h-4" />
                                Upload to SharePoint
                            </>
                        )}
                    </button>
                </div>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full table-auto">
                    <thead>
                        <tr className="bg-gray-50">
                            {Object.keys(headers).map((header, index) => (
                                <th
                                    key={index}
                                    className="px-4 py-2 text-left text-sm cursor-pointer"
                                    onClick={() => requestSort(header)}
                                >
                                    {displayHeaders[header] || header}
                                    {sortConfig.key === header ? (sortConfig.direction === 'ascending' ? ' ▲' : ' ▼') : ''}
                                </th>
                            ))}
                            {/* {canEdit && <th className="px-4 py-2 text-left text-sm">Actions</th>} */}
                        </tr>
                    </thead>
                    <tbody>
                        {paginatedItems.map((item) => (
                            <tr key={item.id} className="border-t">
                                {editingItems[item.id] && canEdit ? (
                                    renderEditRow(editingItems[item.id], headers, onEdit!)
                                ) : (
                                    <>
                                        {Object.keys(headers).map((header) => (
                                            <td key={header} className="px-4 py-2 text-sm">
                                                {renderCell ? renderCell(item, header, (item as any)[header]) : (
                                                    Array.isArray((item as any)[header])
                                                        ? (item as any)[header].join(', ')
                                                        : (item as any)[header]
                                                )}
                                            </td>
                                        ))}
                                        {/* {canEdit && (
                                            <td className="px-4 py-2 text-sm">
                                                <button onClick={() => onStartEdit!(item.id)} className="text-blue-600 hover:text-blue-800">
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        )} */}
                                    </>
                                )}
                                {canEdit && editingItems[item.id] && (
                                    <td className="px-4 py-2">
                                        <div className="flex gap-2">
                                            <button onClick={() => onSave!(item.id)} className="text-green-600 hover:text-green-800">
                                                <Save className="w-4 h-4" />
                                            </button>
                                            <button onClick={() => onCancel!(item.id)} className="text-red-600 hover:text-red-800">
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className="flex justify-between items-center mt-4">
                <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-700">Items per page:</span>
                    <select
                        value={itemsPerPage}
                        onChange={(e) => setItemsPerPage(Number(e.target.value))}
                        className="p-1 border border-gray-300 rounded-md text-sm"
                    >
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={30}>30</option>
                        <option value={50}>50</option>
                    </select>
                </div>
                <div className="flex items-center space-x-2">
                    <div className="flex items-center space-x-2">
                        <button
                            onClick={() => handlePageChange(currentPage - 1)}
                            disabled={currentPage === 1}
                            className="px-3 py-1 text-sm border rounded-md disabled:opacity-50"
                        >
                            Previous
                        </button>
                        {getPagination().map((page, index) =>
                            typeof page === 'number' ? (
                                <button
                                    key={index}
                                    onClick={() => handlePageChange(page)}
                                    className={`px-3 py-1 text-sm border rounded-md ${currentPage === page ? 'bg-blue-600 text-white' : ''}`}
                                >
                                    {page}
                                </button>
                            ) : (
                                <span key={index} className="px-3 py-1 text-sm">{page}</span>
                            )
                        )}
                        <button
                            onClick={() => handlePageChange(currentPage + 1)}
                            disabled={currentPage === totalPages}
                            className="px-3 py-1 text-sm border rounded-md disabled:opacity-50"
                        >
                            Next
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ReusableTable;