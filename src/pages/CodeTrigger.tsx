"use client"
import { useState, useEffect, useMemo } from "react"
import { CodeIcon, Database, Users, CheckCircle, AlertCircle, Play, Loader, Group, X, Download, FileDown } from "lucide-react"
import { downloadFromSharePoint } from "../lib/sharepoint"
import { useApp } from "../context/AppContext"

type CodeType = "Trial Balance" | "Cost Centre" | "Consolidation";

const CodeTrigger = () => {
  const { entities, processingStatus, setProcessingStatus, setErrorLogs, hasPermission, currencyData, setCurrencyYear, months, years } =
    useApp()
  const [selectedEntity, setSelectedEntity] = useState("")
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth()); // Changed to 0-indexed for consistency
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [consolidateMonth, setConsolidateMonth] = useState(new Date().getMonth());
  const [consolidateYear, setConsolidateYear] = useState(new Date().getFullYear());
  const [isRunning, setIsRunning] = useState(false)
  const [currency, setCurrency] = useState<string | null>(null)
  const [plExchangeRate, setPlExchangeRate] = useState<any | null>(null)
  const [bsExchangeRate, setBsExchangeRate] = useState<any | null>(null)
  const canEdit = hasPermission("code-trigger", "edit")
  const [isDownloading, setIsDownloading] = useState(false);
  const [isAllRunning, setIsAllRunning] = useState(false);
  const [allRunResults, setAllRunResults] = useState<any[] | null>(null);
  const [consolidationResult, setConsolidationResult] = useState<any | null>(null);
  const [allRunDuration, setAllRunDuration] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"single" | "batch">("single");

  const currentYear = new Date().getFullYear();

  useEffect(() => {
    const savedAllRunResults = localStorage.getItem('allRunResults');
    if (savedAllRunResults) {
      const results = JSON.parse(savedAllRunResults);
      const duration = results[0]?.duration;
      if (duration === consolidateMonthYear) {
        setAllRunResults(results);
        const savedConsolidationResult = localStorage.getItem('consolidationResult');
        if (savedConsolidationResult) {
          setConsolidationResult(JSON.parse(savedConsolidationResult));
        }
        const savedAllRunDuration = localStorage.getItem('allRunDuration');
        if (savedAllRunDuration) {
          setAllRunDuration(savedAllRunDuration);
        }
      }
    }
  }, [consolidateMonth, consolidateYear]);
  const currentMonth = new Date().getMonth(); // 0-indexed


  // Derived month-year strings for API calls and logic
  const monthYear = `${String(selectedMonth + 1).padStart(2, "0")}${selectedYear}`;
  const consolidateMonthYear = `${String(consolidateMonth + 1).padStart(2, "0")}${consolidateYear}`;

  useEffect(() => {
    if (selectedYear === currentYear && selectedMonth > currentMonth) {
      setSelectedMonth(currentMonth); // 0-indexed
    }
  }, [selectedYear, selectedMonth, currentYear, currentMonth]);

  useEffect(() => {
    if (consolidateYear === currentYear && consolidateMonth > currentMonth) {
      setConsolidateMonth(currentMonth);
    }
  }, [consolidateYear, consolidateMonth, currentYear, currentMonth]);


  useEffect(() => {
    // Update context's currency year when the year selection changes
    setCurrencyYear(String(selectedYear));
  }, [selectedYear, setCurrencyYear]);

  useEffect(() => {
    // Effect to fetch and display exchange rates for the selected entity/date
    if (selectedEntity) {
      // Use entities from context instead of reading from localStorage directly
      const entity = entities.find((e: any) => e.code === selectedEntity);
      if (entity) {
        setCurrency(entity.currency);

        const plData = currencyData.find(
          (c: any) =>
            c.currency === entity.currency &&
            parseInt(c.month, 10) === selectedMonth + 1 &&
            c.type === "PL"
        );

        const bsData = currencyData.find(
          (c: any) =>
            c.currency === entity.currency &&
            parseInt(c.month, 10) === selectedMonth + 1 &&
            c.type === "BS"
        );

        setPlExchangeRate(() => {
          const rate = plData ? plData.rate : null;
          if (rate === null || rate === undefined) return null;
          const trimmed = String(rate).trim();
          if (trimmed === "") return null;
          const num = parseFloat(trimmed);
          return isNaN(num) ? null : num;
        });
        setBsExchangeRate(() => {
          const rate = bsData ? bsData.rate : null;
          if (rate === null || rate === undefined) return null;
          const trimmed = String(rate).trim();
          if (trimmed === "") return null;
          const num = parseFloat(trimmed);
          return isNaN(num) ? null : num;
        });

        if (!plData || !bsData) setCurrency(null);
      } else {
        setCurrency(null);
        setPlExchangeRate(null);
        setBsExchangeRate(null);
      }
    } else {
      // Clear rates if no entity is selected
      setCurrency(null);
      setPlExchangeRate(null);
      setBsExchangeRate(null);
    }
  }, [selectedEntity, selectedMonth, selectedYear, currencyData, entities]);

  // Refactored API call logic
  const runProcessing = async (endpoint: string, body: object, processingKey: string, area: CodeType) => {
    setIsRunning(true);
    setProcessingStatus(prev => ({ ...prev, [processingKey]: { status: "Processing..." } }));

    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorResult = await response.json();
        throw new Error(errorResult.error || 'Processing failed');
      }

      const result = await response.json();
      setProcessingStatus(prev => ({ ...prev, [processingKey]: result }));
      alert(result.message?.message || result.conso_message?.message || result.message || 'Processing successful!');
      return result;
    } catch (error: any) {
      setProcessingStatus(prev => ({ ...prev, [processingKey]: { status: "Error", message: error.message } }));
      alert(`Processing failed: ${error.message}`);
      setErrorLogs(prev => [...prev, {
        area,
        entity: selectedEntity || 'N/A',
        type: 'Processing Error',
        file: `${area.replace(' ', '_')}_${monthYear}.xlsx`,
        fieldName: 'N/A',
        glNumber: 'N/A'
      }]);
    } finally {
      // Return false on failure, but not in a finally block that would override a success
      setIsRunning(false);
    }
    return null;
  };

  const handleConsolidateRun = () => {
    runProcessing('/process-consolidation', { run_duration: consolidateMonthYear }, 'consolidate-run', 'Consolidation');
  };

  const handleAllRun = async () => {
    setAllRunResults(null);
    setConsolidationResult(null);
    setAllRunDuration(null);
    localStorage.removeItem('allRunResults');
    localStorage.removeItem('consolidationResult');
    setIsAllRunning(true);

    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}${'/process-all-entities'}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ run_duration: consolidateMonthYear }),
      });

      if (!response.ok) {
        const errorResult = await response.json();
        throw new Error(errorResult.error || 'Processing failed');
      }

      const result = await response.json();
      const message = result.message;

      if (message && message.entities) {
        const processedEntities = message.entities.map((entity: any) => {
          if (typeof entity['TB_Processing Response'] === 'string') {
            try {
              entity['TB_Processing Response'] = JSON.parse(entity['TB_Processing Response']);
            } catch { /* ignore parse error, leave as string */ }
          }
          return entity;
        });
        setAllRunResults(processedEntities);
        localStorage.setItem('allRunResults', JSON.stringify(processedEntities));
        if (processedEntities.length > 0 && processedEntities[0].duration) {
          const duration = processedEntities[0].duration;
          setAllRunDuration(duration);
          localStorage.setItem('allRunDuration', duration);
        }
      }
      if (message && message.consolidation_response) {
        setConsolidationResult(message.consolidation_response);
        if (typeof message.consolidation_response.message === 'string') {
          try {
            message.consolidation_response.message = JSON.parse(message.consolidation_response.message);
          } catch { /* ignore parse error */ }
        }
        localStorage.setItem('consolidationResult', JSON.stringify(message.consolidation_response));
      }
    } catch (error: any) {
      alert(`Processing failed: ${error.message}`);
    } finally {
      setIsAllRunning(false);
    }
  };

  const handleDownloadLogs = async (logPaths: (string | undefined)[]) => {
    const pathsToDownload = logPaths.filter((p): p is string => !!p);
    if (pathsToDownload.length === 0) return;

    setIsDownloading(true);
    try {
      for (const logPath of pathsToDownload) {
        const filePath = logPath.replace('/sites/MISReporting/Shared Documents', '');
        await downloadFromSharePoint(filePath, true, 'z2');
      }
      alert('Log file(s) downloaded successfully!');
    } catch (error: any) {
      console.error("An error occurred during download:", error);
      alert(`Download failed: ${error.message}. Some files may not have been downloaded.`);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDownloadExceptions = async (exceptionPaths: (string | undefined)[]) => {
    const pathsToDownload = exceptionPaths.filter((p): p is string => !!p);
    if (pathsToDownload.length === 0) return;

    setIsDownloading(true);
    try {
      for (const exceptionPath of pathsToDownload) {
        const filePath = exceptionPath.replace('/sites/MISReporting/Shared Documents', '');
        await downloadFromSharePoint(filePath, true, 'z3');
      }
      alert('Exception file(s) downloaded successfully!');
    } catch (error: any) {
      console.error("An error occurred during exception download:", error);
      alert(`Download failed: ${error.message}. Some files may not have been downloaded.`);
    } finally {
      setIsDownloading(false);
    }
  };
  const StatusDisplay = ({ result, needsProcessing = true }: { result: any, needsProcessing?: boolean }) => {
    const message = typeof result === 'string' ? result : result.message?.message || result.conso_message?.message || result.status || result.message || 'Unknown';
    const shortStatus = getShortStatus(message, needsProcessing);

    let bgColor = "bg-gray-100";
    let textColor = "text-gray-800";
    let Icon = null;

    if (shortStatus === "Done") {
      bgColor = "bg-green-100";
      textColor = "text-green-800";
      Icon = <CheckCircle className="w-3 h-3" />;
    } else if (shortStatus === "Error") {
      bgColor = "bg-red-100";
      textColor = "text-red-800";
      Icon = <AlertCircle className="w-3 h-3" />;
    } else if (shortStatus === "Processing...") {
      bgColor = "bg-yellow-100";
      textColor = "text-yellow-800";
    }

    const fullMessage = message === "not applicable" ? "Not applicable" : message;

    if (shortStatus === "N/A") {
      return <span className="text-xs text-gray-500" title={fullMessage}>N/A</span>;
    }
    return (
      <span title={fullMessage} className={`flex items-center gap-1 text-xs font-medium ${bgColor} ${textColor} px-2 py-1 rounded-full cursor-default`}>
        {Icon}
        {shortStatus}
      </span>
    );
  };

  const getShortStatus = (status: string | undefined, needsProcessing: boolean) => {
    if (!status) {
      return needsProcessing ? "Ready" : "N/A";
    }
    if (status.toLowerCase().includes('success') || status.toLowerCase().includes('done')) {
      return "Done";
    }
    if (status.toLowerCase().includes('error') || status.toLowerCase().includes('fail')) {
      return "Error";
    }
    if (status === "Processing...") {
      return "Processing...";
    }
    return "Ready";
  };

  const closeResultsModal = () => {
    setAllRunResults(null);
    setConsolidationResult(null);
    setAllRunDuration(null);
    localStorage.removeItem('allRunResults');
    localStorage.removeItem('consolidationResult');
  };

  const handleTriggerCode = async (codeType: "Trial Balance" | "Cost Centre") => {
    if (!canEdit) return

    const key = `${selectedEntity}-${codeType}`;
    const endpoint = codeType === 'Trial Balance' ? '/process-tb' : '/process-cc';
    const body = { entity_code: selectedEntity, run_duration: monthYear };

    await runProcessing(endpoint, body, key, codeType);
    // if (codeType === 'Trial Balance' && result) {
    //   // Consolidation is now triggered automatically in the backend for TB processing
    //   // The response for TB will include consolidation message.
    // }
  }

  const entitiesWithData = entities

  const selectedEntityData: any = entities.find((e) => e.code === selectedEntity)
  const hasTrialBalance = true
  const hasCostCentre = selectedEntityData?.costCentre !== 'NA' ? true : false

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
        <CodeIcon className="w-6 h-6" />
        Code Trigger
      </h2>

      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8" aria-label="Tabs">
          <button
            onClick={() => setActiveTab("single")}
            className={`${activeTab === "single"
              ? "border-blue-500 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
          >
            Single Entity Processing
          </button>
          <button
            onClick={() => setActiveTab("batch")}
            className={`${activeTab === "batch"
              ? "border-blue-500 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
          >
            Multiple Entity Processing
          </button>
        </nav>
      </div>

      {activeTab === 'single' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold">Processing Configuration</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 mt-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Entity</label>
                <select
                  value={selectedEntity}
                  onChange={(e) => setSelectedEntity(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Entity</option>
                  {entitiesWithData.map((entity) => (
                    <option key={entity.id} value={entity.code}>
                      {entity.name} ({entity.code})
                    </option>
                  ))}
                </select>
                {entitiesWithData.length === 0 && (
                  <p className="text-sm text-red-600 mt-1">No entities with uploaded data found</p>
                )}
              </div>
              <div >
                <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
                <select
                  value={selectedMonth} // 0-indexed
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                >
                  {months.map((m, index) => (
                    <option key={m.value} value={index} disabled={selectedYear === currentYear && index > currentMonth}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div >
                <label className="block text-sm font-medium text-gray-700 mb-1">Year</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                >
                  {years.map(y => <option key={y} value={y} disabled={y > currentYear}>{y}</option>)}
                </select>
              </div>
            </div>

            {selectedEntity && monthYear && currency && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 p-4 border rounded-lg bg-gray-50">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                  <p className="text-lg font-semibold">{currency}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">PL Exchange Rate</label>
                  <p className="text-lg font-semibold">{plExchangeRate}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">BS Exchange Rate</label>
                  <p className="text-lg font-semibold">{bsExchangeRate}</p>
                </div>
              </div>
            )}

            {selectedEntity && monthYear && !currency && (
              <div className="text-center py-4 text-gray-500">
                <p>No exchange rate data found for the selected entity and month/year.</p>
              </div>
            )}

            {selectedEntity &&
              (plExchangeRate !== null && bsExchangeRate !== null ? (
                <div className="space-y-4">
                  {hasCostCentre && (
                    <div className="flex items-center justify-between p-4 border rounded-lg bg-green-50">
                      <div className="flex items-center gap-4">
                        <div className="bg-green-600 p-2 rounded-lg">
                          <Users className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-green-900">Cost Centre Processing</h4>
                          <p className="text-sm text-green-700">
                            Process uploaded cost centre data for {selectedEntityData?.name}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`px-3 py-1 rounded-full text-sm font-medium ${processingStatus[`${selectedEntity}-Cost Centre`]?.message?.message?.toLowerCase().includes('done')
                            ? "bg-green-100 text-green-800"
                            : processingStatus[`${selectedEntity}-Cost Centre`]?.status === "Error"
                              ? "bg-red-100 text-red-800"
                              : processingStatus[`${selectedEntity}-Cost Centre`]?.status === "Processing..."
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-gray-100 text-gray-800"
                            }`}
                        >
                          {processingStatus[`${selectedEntity}-Cost Centre`]?.message?.message || processingStatus[`${selectedEntity}-Cost Centre`]?.status || "Ready"}
                        </span>
                        {canEdit && (
                          <button
                            onClick={() => handleTriggerCode("Cost Centre")}
                            disabled={processingStatus[`${selectedEntity}-Cost Centre`] === "Processing..."}
                            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 disabled:bg-gray-400 transition-colors ml-2"
                          >
                            <Play className="w-4 h-4" />
                            Run
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {hasTrialBalance && (
                    <div className="flex items-center justify-between p-4 border rounded-lg bg-blue-50">
                      <div className="flex items-center gap-4">
                        <div className="bg-blue-600 p-2 rounded-lg">
                          <Database className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-blue-900">Trial Balance Processing</h4>
                          <p className="text-sm text-blue-700">
                            Process uploaded trial balance data for {selectedEntityData?.name}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`px-3 py-1 rounded-full text-sm font-medium ${processingStatus[`${selectedEntity}-Trial Balance`]?.message?.message?.toLowerCase().includes('success')
                            ? "bg-green-100 text-green-800"
                            : processingStatus[`${selectedEntity}-Trial Balance`]?.status === "Error"
                              ? "bg-red-100 text-red-800"
                              : processingStatus[`${selectedEntity}-Trial Balance`]?.status === "Processing..."
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-gray-100 text-gray-800"
                            }`}
                        >
                          {processingStatus[`${selectedEntity}-Trial Balance`]?.message?.message || processingStatus[`${selectedEntity}-Trial Balance`]?.status || "Ready"}
                        </span>
                        {canEdit && (
                          <button
                            onClick={() => handleTriggerCode("Trial Balance")}
                            disabled={processingStatus[`${selectedEntity}-Trial Balance`] === "Processing..."}
                            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:bg-gray-400 transition-colors ml-2"
                          >
                            <Play className="w-4 h-4" />
                            Run
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    {!hasTrialBalance && (
                      <div className="p-4 border border-red-300 rounded-lg bg-red-50">
                        <div className="flex items-center gap-3">
                          <AlertCircle className="w-5 h-5 text-red-500" />
                          <div>
                            <h4 className="font-semibold text-red-800">Trial Balance Data Missing</h4>
                            <p className="text-sm text-red-700">
                              Upload trial balance data first to enable processing.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* {hasTrialBalance && hasCostCentre && (
                  <div className="p-4 border border-green-300 rounded-lg bg-green-50">
                    <div className="flex items-center gap-3">
                      <CheckCircle className="w-5 h-5 text-green-500" />
                      <div>
                        <h4 className="font-semibold text-green-800">All Data Available</h4>
                        <p className="text-sm text-green-700">
                          Both trial balance and cost centre data are uploaded. Ready for processing.
                        </p>
                      </div>
                    </div>
                  </div>
                )} */}
                    {/* 
                {hasTrialBalance && !hasCostCentre && (
                  <div className="p-4 border border-blue-300 rounded-lg bg-blue-50">
                    <div className="flex items-center gap-3">
                      <CheckCircle className="w-5 h-5 text-blue-500" />
                      <div>
                        <h4 className="font-semibold text-blue-800">Ready for Processing</h4>
                        <p className="text-sm text-blue-700">Trial balance data is uploaded.</p>
                      </div>
                    </div>
                  </div>
                )} */}
                  </div>
                </div>
              ) : (
                <div className="text-center py-4 text-gray-500">
                  <p>
                    Exchange rate data for both PL and BS is required to run processing for the selected
                    month/year.
                  </p>
                </div>
              ))}
          </div>
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-semibold mb-4">Processing Status Summary</h3>
            <div className="overflow-x-auto">
              <table className="w-full table-auto">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-4 py-2 text-left">Entity</th>
                    {/* <th className="px-4 py-2 text-left">Cost Centre Enabled</th> */}
                    {/* <th className="px-4 py-2 text-left">Exchange Rate</th> */}
                    <th className="px-4 py-2 text-left">CC Processing</th>
                    <th className="px-4 py-2 text-left">TB Processing</th>
                    <th className="px-4 py-2 text-left">Exceptions</th>
                    <th className="px-4 py-2 text-left">Overall Status</th>
                  </tr>
                </thead>
                <tbody>
                  {
                    entitiesWithData.map((entity: any) => {
                      const tbResult = processingStatus[`${entity.code}-Trial Balance`];
                      const ccResult = processingStatus[`${entity.code}-Cost Centre`];
                      const tbStatus = tbResult?.message?.message || tbResult?.status;
                      const ccStatus = ccResult?.message?.message || ccResult?.status;
                      const needsCC = entity.costCentre && entity.costCentre !== "NA";

                      const plData = currencyData.find(
                        (c: any) =>
                          c.currency === entity.currency &&
                          parseInt(c.month, 10) === selectedMonth + 1 &&
                          c.type === "PL"
                      );

                      const bsData = currencyData.find(
                        (c: any) =>
                          c.currency === entity.currency &&
                          parseInt(c.month, 10) === selectedMonth + 1 &&
                          c.type === "BS"
                      );

                      const hasBothRatesForEntity = plData !== undefined && bsData !== undefined;

                      const overallComplete = tbStatus?.toLowerCase().includes('success') &&
                        (!needsCC || ccStatus?.toLowerCase().includes('done')) &&
                        hasBothRatesForEntity;

                      return (
                        <tr key={entity.id} className="border-t">
                          <td className="px-4 py-2 font-medium">
                            {entity.name} ({entity.code})
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex items-center gap-1">
                              <span
                                title={ccStatus || (needsCC ? "Ready to process" : "Not applicable")}
                                className={`px-2 py-1 rounded-full text-xs font-medium cursor-default ${ccStatus?.toLowerCase().includes('done')
                                  ? "bg-green-100 text-green-800"
                                  : ccStatus === "Error"
                                    ? "bg-red-100 text-red-800"
                                    : ccStatus === "Processing..."
                                      ? "bg-yellow-100 text-yellow-800"
                                      : "bg-gray-100 text-gray-800"
                                  }
                                  `}
                              >
                                {getShortStatus(ccStatus, needsCC)}
                              </span>
                              {ccResult?.message?.log_filename_z2 && (
                                <button
                                  onClick={() => handleDownloadLogs([ccResult.message.log_filename_z2])}
                                  disabled={isDownloading}
                                  className="p-1 text-blue-600 hover:text-blue-800 disabled:text-gray-400"
                                  title="Download Log"
                                >
                                  <Download className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex items-center gap-1">
                              <span
                                title={tbStatus || "Ready to process"}
                                className={`px-2 py-1 rounded-full text-xs font-medium cursor-default ${tbStatus?.toLowerCase().includes('success')
                                  ? "bg-green-100 text-green-800"
                                  : tbStatus === "Error"
                                    ? "bg-red-100 text-red-800"
                                    : tbStatus === "Processing..."
                                      ? "bg-yellow-100 text-yellow-800"
                                      : "bg-gray-100 text-gray-800"
                                  }
                                  `}
                              >
                                {getShortStatus(tbStatus, true)}
                              </span>
                              {(tbResult?.message?.log_filename_z2 || tbResult?.conso_message?.log_filename_z2) && (
                                <button
                                  onClick={() => handleDownloadLogs([tbResult.message?.log_filename_z2, tbResult.conso_message?.log_filename_z2])}
                                  disabled={isDownloading}
                                  className="p-1 text-blue-600 hover:text-blue-800 disabled:text-gray-400"
                                  title="Download Log"
                                >
                                  <Download className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-2">
                            {tbResult?.message?.tb_exception_files_z2?.length > 0 && (
                              <button
                                onClick={() => handleDownloadExceptions(tbResult.message.tb_exception_files_z2)}
                                disabled={isDownloading}
                                className="p-1 text-red-600 hover:text-red-800 disabled:text-gray-400"
                                title={`Download ${tbResult.message.tb_exception_files_z2.length} exception file(s)`}
                              >
                                <FileDown className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                          <td className="px-4 py-2">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-medium ${overallComplete ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"
                                }`}
                            >
                              {overallComplete ? "Complete" : "Pending"}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'batch' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-lg shadow-md">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Batch Processing Configuration</h3>
              <div className="flex gap-4">
                <div className="flex items-end gap-2">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
                    <select
                      value={consolidateMonth}
                      onChange={(e) => setConsolidateMonth(Number(e.target.value))}
                      className="w-32 p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 text-sm"
                    >
                      {months.map(m => (
                        <option key={m.value} value={m.value} disabled={consolidateYear === currentYear && m.value > currentMonth}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Year</label>
                    <select
                      value={consolidateYear}
                      onChange={(e) => setConsolidateYear(Number(e.target.value))}
                      className="w-24 p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 text-sm"
                    >
                      {years.map(y => <option key={y} value={y} disabled={y > currentYear}>{y}</option>)}
                    </select>
                  </div>
                </div>
                <button
                  onClick={() => handleAllRun()}
                  className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 self-end"
                  disabled={isAllRunning || isRunning}
                >
                  {isAllRunning ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      Running...
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      Run All Entities
                    </>
                  )}
                </button>
              </div>
            </div>

            {allRunResults && (
              <div className="bg-white p-6 rounded-lg shadow-md mt-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold">
                    "All Run" Processing Summary for{" "}
                    {allRunDuration ? `${allRunDuration.substring(0, 2)}/${allRunDuration.substring(2)}`
                      : `${String(consolidateMonth).padStart(2, '0')}/${consolidateYear}`}
                  </h3>
                  <button onClick={closeResultsModal} className="p-1 rounded-full hover:bg-gray-200">
                    <X className="w-5 h-5 text-gray-600" />
                  </button>
                </div>

                {consolidationResult && (
                  <div className="border-t pt-4 mt-4">
                    <h4 className="text-md font-semibold text-gray-700 mb-2">Final Step: Consolidation</h4>
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <Group className="w-5 h-5 text-purple-600" />
                        <div>
                          <p className="font-medium text-gray-800">Consolidation Status</p>
                          <p className="text-xs text-gray-500">{consolidationResult.message?.message || consolidationResult.message}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusDisplay result={consolidationResult} />
                        {(consolidationResult.log_filename_z2 || consolidationResult.message?.log_filename_z2) && (
                          <button
                            onClick={() => handleDownloadLogs([consolidationResult.log_filename_z2 || consolidationResult.message?.log_filename_z2])}
                            disabled={isDownloading}
                            className="p-1 text-purple-600 hover:text-purple-800 disabled:text-gray-400"
                            title="Download Consolidation Log"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto mt-4">
                  <table className="w-full table-auto text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left font-semibold text-gray-600">Entity</th>
                        <th className="px-4 py-2 text-left font-semibold text-gray-600">CC Processing</th>
                        <th className="px-4 py-2 text-left font-semibold text-gray-600">TB Processing</th>
                        <th className="px-4 py-2 text-left font-semibold text-gray-600">Exceptions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allRunResults.map(result => (
                        <tr key={result.entity} className="border-t hover:bg-gray-50">
                          <td className="px-4 py-2 font-medium text-gray-800">{result.entity}</td>
                          <td className="px-4 py-2">
                            <div className="flex items-center gap-1">
                              <StatusDisplay result={result.CC_Processing} needsProcessing={result.CC_Processing !== 'not applicable'} />
                              {(result['CC_Processing Response']?.log_filename_z2 || result['CC_Processing Response']?.message?.log_filename_z2) && (
                                <button
                                  onClick={() => handleDownloadLogs([result['CC_Processing Response'].log_filename_z2 || result['CC_Processing Response'].message.log_filename_z2])}
                                  disabled={isDownloading}
                                  className="p-1 text-blue-600 hover:text-blue-800 disabled:text-gray-400"
                                  title="Download Log"
                                >
                                  <Download className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex items-center gap-1">
                              <StatusDisplay result={result['TB_Processing Response']} />
                              {(result['TB_Processing Response']?.log_filename_z2 ||
                                result['TB_Processing Response']?.message?.log_filename_z2) && (
                                <div className="flex items-center">
                                  <button
                                    onClick={() => handleDownloadLogs([result['TB_Processing Response'].log_filename_z2 || result['TB_Processing Response'].message.log_filename_z2])}
                                    disabled={isDownloading}
                                    className="p-1 text-blue-600 hover:text-blue-800 disabled:text-gray-400 -mr-1"
                                    title="Download TB Log"
                                  >
                                    <Download className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-2">
                            {(result['TB_Processing Response']?.tb_exception_files_z2?.length > 0 || result['TB_Processing Response']?.message?.tb_exception_files_z2?.length > 0 || result['CC_Processing Response']?.cc_exception_files_z2?.length > 0 || result['CC_Processing Response']?.message?.cc_exception_files_z2?.length > 0) && (
                              <button
                                onClick={() => handleDownloadExceptions([...(result['TB_Processing Response']?.tb_exception_files_z2 || []), ...(result['TB_Processing Response']?.message?.tb_exception_files_z2 || []), ...(result['CC_Processing Response']?.cc_exception_files_z2 || []), ...(result['CC_Processing Response']?.message?.cc_exception_files_z2 || [])])}
                                disabled={isDownloading}
                                className="p-1 text-red-600 hover:text-red-800 disabled:text-gray-400"
                                title={`Download exception file(s)`}
                              >
                                <FileDown className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          </div>
        </div>
      )}
    </div>
  )
}

export default CodeTrigger