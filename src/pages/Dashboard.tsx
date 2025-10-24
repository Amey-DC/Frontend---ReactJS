//@ts-nocheck
import { AlertTriangle, BarChart3, CheckCircle, Database, DollarSign, FileText, TrendingUp, Upload, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useState } from 'react';

const Dashboard = () => {
    const { entities, localCoAData, uploadedData, errorLogs, currencyData, groupCoAData } = useApp()
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1)
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())


    const totalEntities = entities.length
    const entitiesWithLocalCoA = localCoAData.reduce<string[]>((acc: any[], item: { entityName: any; }) => {
        if (!acc.includes(item.entityName)) acc.push(item.entityName)
        return acc
    }, []).length

    const entitiesWithUploads = Object.keys(uploadedData).filter(
        (entity) => uploadedData[entity].trialBalance || uploadedData[entity].costCentre,
    ).length

    const totalErrors = errorLogs.length
    const currencyRatesCount = currencyData.length

    const dashboardCards = [
        {
            title: "Total Entities",
            value: totalEntities,
            subtitle: "Registered entities",
            color: "bg-blue-500",
            icon: Users,
        },
        {
            title: "Local CoA Mapping",
            value: `${entitiesWithLocalCoA}/${totalEntities}`,
            subtitle: "Entities with local CoA mapped",
            color: entitiesWithLocalCoA === totalEntities ? "bg-green-500" : "bg-yellow-500",
            icon: FileText,
        },
        {
            title: "Data Uploads",
            value: `${entitiesWithUploads}/${totalEntities}`,
            subtitle: "Entities with uploaded data",
            color: entitiesWithUploads === totalEntities ? "bg-green-500" : "bg-orange-500",
            icon: Upload,
        },
        {
            title: "Error Logs",
            value: totalErrors,
            subtitle: "Active error logs",
            color: totalErrors > 0 ? "bg-red-500" : "bg-green-500",
            icon: AlertTriangle,
        },
        {
            title: "Currency Rates",
            value: currencyRatesCount,
            subtitle: "Active currency rates",
            color: "bg-purple-500",
            icon: DollarSign,
        },
        {
            title: "Group CoA Items",
            value: groupCoAData.length,
            subtitle: "Chart of accounts entries",
            color: groupCoAData.length > 0 ? "bg-green-500" : "bg-red-500",
            icon: Database,
        },
    ]

    const pendingActions = [
        ...entities
            .filter((entity) => !localCoAData.some((item) => item.entityName === entity.name))
            .map((entity) => ({ type: "Local CoA Missing", entity: entity.name, priority: "High" as const })),
        ...entities
            .filter((entity) => !uploadedData[entity.name]?.trialBalance)
            .map((entity) => ({ type: "Trial Balance Upload Pending", entity: entity.name, priority: "Medium" as const })),
        ...entities
            .filter((entity) => entity.costCentreApplicable === "Yes" && !uploadedData[entity.name]?.costCentre)
            .map((entity) => ({ type: "Cost Centre Upload Pending", entity: entity.name, priority: "Medium" as const })),
    ]

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                    <BarChart3 className="w-6 h-6" />
                    Dashboard
                </h2>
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
                {/* <div className="text-sm text-gray-600">
                    Welcome back, <span className="font-semibold">{currentUser?.name}</span>
                </div> */}
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {dashboardCards.map((card, index) => {
                    const IconComponent = card.icon
                    return (
                        <div key={index} className="bg-white p-6 rounded-lg shadow-md">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium text-gray-600">{card.title}</p>
                                    <p className="text-2xl font-bold text-gray-900">{card.value}</p>
                                    <p className="text-sm text-gray-500">{card.subtitle}</p>
                                </div>
                                <div className={`p-3 rounded-full ${card.color}`}>
                                    <IconComponent className="w-6 h-6 text-white" />
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>

            {/* Pending Actions */}
            <div className="bg-white p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5" />
                    Pending Actions
                </h3>
                {pendingActions.length > 0 ? (
                    <div className="space-y-3">
                        {pendingActions.map((action, index) => (
                            <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                <div className="flex items-center gap-3">
                                    <div
                                        className={`w-3 h-3 rounded-full ${action.priority === "High"
                                                ? "bg-red-500"
                                                : action.priority === "Medium"
                                                    ? "bg-yellow-500"
                                                    : "bg-blue-500"
                                            }`}
                                    ></div>
                                    <span className="font-medium">{action.entity}</span>
                                    <span className="text-gray-600">-</span>
                                    <span className="text-gray-600">{action.type}</span>
                                </div>
                                <span
                                    className={`px-2 py-1 rounded-full text-xs font-medium ${action.priority === "High"
                                            ? "bg-red-100 text-red-800"
                                            : action.priority === "Medium"
                                                ? "bg-yellow-100 text-yellow-800"
                                                : "bg-blue-100 text-blue-800"
                                        }`}
                                >
                                    {action.priority}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-8 text-gray-500">
                        <CheckCircle className="w-12 h-12 mx-auto mb-4 text-green-500" />
                        <p>All tasks completed! No pending actions.</p>
                    </div>
                )}
            </div>

            {/* Progress Overview */}
            <div className="bg-white p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-semibold mb-4">Progress Overview</h3>
                <div className="space-y-4">
                    <div>
                        <div className="flex justify-between text-sm text-gray-600 mb-1">
                            <span>Local CoA Mapping</span>
                            <span>{Math.round((entitiesWithLocalCoA / totalEntities) * 100)}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                                className="bg-blue-600 h-2 rounded-full"
                                style={{ width: `${(entitiesWithLocalCoA / totalEntities) * 100}%` }}
                            ></div>
                        </div>
                    </div>
                    <div>
                        <div className="flex justify-between text-sm text-gray-600 mb-1">
                            <span>Data Uploads</span>
                            <span>{Math.round((entitiesWithUploads / totalEntities) * 100)}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                                className="bg-green-600 h-2 rounded-full"
                                style={{ width: `${(entitiesWithUploads / totalEntities) * 100}%` }}
                            ></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
