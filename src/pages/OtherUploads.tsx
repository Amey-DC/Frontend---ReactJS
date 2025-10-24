"use client"
//@ts-nocheck
import type React from "react"
import { useState, useEffect } from "react"
import { Upload, CheckCircle, Download, Loader } from "lucide-react"

type UploadType = "bsMaster" | "plMaster" | "mplMaster"

interface UploadSectionProps {
  title: string
  uploadType: UploadType
  uploadedFile: File | null
  onFileUpload: (type: UploadType, event: React.ChangeEvent<HTMLInputElement>) => void
  isUploaded: boolean
  isUploading: boolean
  isDownloaded: boolean
  onDownload: (type: UploadType) => void
}

const UploadSection: React.FC<UploadSectionProps> = ({
  title,
  uploadType,
  uploadedFile,
  onFileUpload,
  isUploaded,
  isUploading,
  isDownloaded,
  onDownload,
}) => (
  <div className="border-2 border-dashed border-gray-300 rounded-lg p-6">
    <div className="flex items-center justify-between mb-4">
      <h4 className="font-semibold text-lg">{title}</h4>
      {isUploaded && !isUploading && (
        <div className="flex items-center gap-2 text-green-600">
          <CheckCircle className="w-5 h-5" />
          <span className="text-sm font-medium">Uploaded</span>
          {isDownloaded ? (
            <button
              disabled
              className="flex items-center gap-1 text-gray-500 text-sm font-medium"
            >
              <CheckCircle className="w-4 h-4" />
              Downloaded
            </button>
          ) : (
            <button
              onClick={() => onDownload(uploadType)}
              className="flex items-center gap-1 text-blue-600 hover:text-blue-800 text-sm font-medium"
            >
              <Download className="w-4 h-4" />
              Download
            </button>
          )}
        </div>
      )}
      {isUploading && (
        <div className="flex items-center gap-2 text-blue-600">
          <Loader className="w-5 h-5 animate-spin" />
          <span className="text-sm font-medium">Uploading...</span>
        </div>
      )}
    </div>
    <div className="space-y-3">
      <input
        type="file"
        accept=".xlsx,.xls"
        onChange={(e) => onFileUpload(uploadType, e)}
        className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
        id={`${uploadType}-upload`}
        disabled={isUploading}
      />
      <p className="text-sm text-gray-600">Upload Excel file for {title}</p>
      {uploadedFile && isUploading && (
        <div className="mt-2 p-3 bg-blue-50 rounded-lg">
          <p className="text-sm text-blue-800">Processing: {uploadedFile.name}</p>
          <div className="w-full bg-blue-200 rounded-full h-2 mt-2">
            <div
              className="bg-blue-600 h-2 rounded-full animate-pulse"
              style={{ width: "60%" }}
            ></div>
          </div>
        </div>
      )}
    </div>
  </div>
)

const OtherUploads = () => {
  const [uploadFiles, setUploadFiles] = useState<{
    bsMaster: File | null
    plMaster: File | null
    mplMaster: File | null
  }>({
    bsMaster: null,
    plMaster: null,
    mplMaster: null,
  })
  const [uploadedStatus, setUploadedStatus] = useState({
    bsMaster: false,
    plMaster: false,
    mplMaster: false,
  })
  const [uploadingStatus, setUploadingStatus] = useState({
    bsMaster: false,
    plMaster: false,
    mplMaster: false,
  })
  const [downloadedStatus, setDownloadedStatus] = useState<{ [key in UploadType]?: boolean }>({})
  //@ts-ignore
  const [uploadedFiles, setUploadedFiles] = useState<{ [key in UploadType]?: File }>({})

  useEffect(() => {
    const storedStatus = localStorage.getItem("uploadedStatus")
    if (storedStatus) {
      setUploadedStatus(JSON.parse(storedStatus))
    }
    const storedFiles = localStorage.getItem("uploadedFiles")
    if (storedFiles) {
      const files = JSON.parse(storedFiles)
      const fileObjects: { [key in UploadType]?: File } = {}
      for (const type in files) {
        if (files[type]) {
          fileObjects[type as UploadType] = new File([], files[type].name)
        }
      }
      setUploadedFiles(fileObjects)
    }
    const storedDownloadedStatus = localStorage.getItem("downloadedStatus")
    if (storedDownloadedStatus) {
      setDownloadedStatus(JSON.parse(storedDownloadedStatus))
    }
  }, [])

  useEffect(() => {
    localStorage.setItem("uploadedStatus", JSON.stringify(uploadedStatus))
  }, [uploadedStatus])

  useEffect(() => {
    localStorage.setItem("downloadedStatus", JSON.stringify(downloadedStatus))
  }, [downloadedStatus])

  const handleFileUpload = (
    type: UploadType,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    if (file) {
      setUploadingStatus((prev) => ({ ...prev, [type]: true }))
      setUploadedStatus((prev) => ({ ...prev, [type]: false }))
      setUploadFiles((prev) => ({ ...prev, [type]: file }))
      setDownloadedStatus((prev) => ({ ...prev, [type]: false }))

      const reader = new FileReader()
      reader.onload = (e) => {
        const fileData = e.target?.result
        const storedFiles = JSON.parse(localStorage.getItem("uploadedFiles") || "{}")
        storedFiles[type] = { name: file.name, data: fileData }
        localStorage.setItem("uploadedFiles", JSON.stringify(storedFiles))
      }
      reader.readAsDataURL(file)

      setTimeout(() => {
        setUploadingStatus((prev) => ({ ...prev, [type]: false }))
        setUploadedStatus((prev) => ({ ...prev, [type]: true }))
        setUploadFiles((prev) => ({ ...prev, [type]: null }))
      }, 2000)
    }
  }

  const handleDownload = (type: UploadType) => {
    const storedFiles = JSON.parse(localStorage.getItem("uploadedFiles") || "{}")
    const fileData = storedFiles[type]

    if (fileData) {
      const link = document.createElement("a")
      link.href = fileData.data
      link.download = fileData.name
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      setDownloadedStatus((prev) => ({ ...prev, [type]: true }))
    }
  }

  return (
    <div className="space-y-6 p-4">
      <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
        <Upload className="w-6 h-6" />
        Other Uploads
      </h2>
      <div className="bg-white p-6 rounded-lg shadow-md space-y-6">
        <UploadSection
          title="BS Master"
          uploadType="bsMaster"
          uploadedFile={uploadFiles.bsMaster}
          onFileUpload={handleFileUpload}
          isUploaded={uploadedStatus.bsMaster}
          isUploading={uploadingStatus.bsMaster}
          isDownloaded={!!downloadedStatus.bsMaster}
          onDownload={handleDownload}
        />
        <UploadSection
          title="PL Master"
          uploadType="plMaster"
          uploadedFile={uploadFiles.plMaster}
          onFileUpload={handleFileUpload}
          isUploaded={uploadedStatus.plMaster}
          isUploading={uploadingStatus.plMaster}
          isDownloaded={!!downloadedStatus.plMaster}
          onDownload={handleDownload}
        />
        <UploadSection
          title="MPL Master"
          uploadType="mplMaster"
          uploadedFile={uploadFiles.mplMaster}
          onFileUpload={handleFileUpload}
          isUploaded={uploadedStatus.mplMaster}
          isUploading={uploadingStatus.mplMaster}
          isDownloaded={!!downloadedStatus.mplMaster}
          onDownload={handleDownload}
        />
      </div>
    </div>
  )
}

export default OtherUploads