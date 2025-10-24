import { AlertTriangle } from "lucide-react"
import { useApp } from "../context/AppContext"

const ErrorLogs = () => {
  const { errorLogs } = useApp()

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
        <AlertTriangle className="w-6 h-6" />
        Error Logs
      </h2>

      <div className="bg-white p-6 rounded-lg shadow-md">
        <h3 className="text-lg font-semibold mb-4">Backend Exception Reports from Python</h3>
        <div className="overflow-x-auto">
          <table className="w-full table-auto">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-4 py-2 text-left">Area</th>
                <th className="px-4 py-2 text-left">Entity</th>
                <th className="px-4 py-2 text-left">Exception Type</th>
                <th className="px-4 py-2 text-left">File</th>
              </tr>
            </thead>
            <tbody>
              {errorLogs.map((log, index) => (
                <tr key={index} className="border-t">
                  <td className="px-4 py-2">{log.area}</td>
                  <td className="px-4 py-2">{log.entity}</td>
                  <td className="px-4 py-2">
                    <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-sm">{log.type}</span>
                  </td>
                  <td className="px-4 py-2 font-mono text-sm">{log.file}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default ErrorLogs
