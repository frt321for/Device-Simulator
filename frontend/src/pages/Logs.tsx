import { useState, useEffect, useRef } from "react";
import { FileText, RefreshCw, Trash2, Search } from "lucide-react";
import ConfirmDialog from "../components/ConfirmDialog";
import { useTheme } from "../context/ThemeContext";

interface LogEntry {
  id: number;
  timestamp: string;
  level: string;
  eventType: string;
  deviceId?: string;
  topic?: string;
  message: string;
  dataJson?: string;
}

export default function Logs() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDevice, setFilterDevice] = useState("");
  const [filterEvent, setFilterEvent] = useState("");
  const [filterLevel, setFilterLevel] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const fetchLogs = async () => {
    try {
      const params = new URLSearchParams();
      if (filterDevice) params.set("deviceId", filterDevice);
      if (filterEvent) params.set("eventType", filterEvent);
      if (filterLevel) params.set("level", filterLevel);
      params.set("limit", "100");

      const res = await fetch(`/api/logs?${params}`);
      const data = await res.json();
      setLogs(data.entries || []);
    } catch {
      console.error("Failed to fetch logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [filterDevice, filterEvent, filterLevel]);

  useEffect(() => {
    if (autoRefresh) {
      intervalRef.current = setInterval(fetchLogs, 3000);
      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }
  }, [autoRefresh, filterDevice, filterEvent, filterLevel]);

  const handleClear = async () => {
    try {
      await fetch("/api/logs/clear", { method: "POST" });
      fetchLogs();
    } catch {
      console.error("Failed to clear logs");
    }
    setShowClearConfirm(false);
  };

  const levelColor = (level: string) => {
    switch (level) {
      case "error": return isDark ? "text-red-400 bg-red-600/20" : "text-red-600 bg-red-100";
      case "warn": return isDark ? "text-amber-400 bg-amber-600/20" : "text-amber-600 bg-amber-100";
      case "debug": return isDark ? "text-slate-400 bg-slate-600/20" : "text-gray-500 bg-gray-100";
      default: return isDark ? "text-blue-400 bg-blue-600/20" : "text-blue-600 bg-blue-100";
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className={`p-3 ${isDark ? "bg-cyan-600/20" : "bg-cyan-100"} rounded-xl`}>
            <FileText className="w-6 h-6 text-cyan-400" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>日志监控</h1>
            <p className={`text-sm mt-1 ${isDark ? "text-slate-400" : "text-gray-500"}`}>查看系统运行日志，支持筛选</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchLogs}
            className={`p-2 ${isDark ? "text-slate-400 hover:text-white hover:bg-slate-800" : "text-gray-400 hover:text-gray-900 hover:bg-gray-100"} rounded-lg transition-colors`}
            title="刷新"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowClearConfirm(true)}
            aria-label="清空日志"
            className={`p-2 ${isDark ? "text-slate-400 hover:text-red-400 hover:bg-slate-800" : "text-gray-400 hover:text-red-500 hover:bg-gray-100"} rounded-lg transition-colors`}
            title="清空日志"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              autoRefresh
                ? isDark
                  ? "bg-emerald-600/20 text-emerald-400 border border-emerald-600/30"
                  : "bg-emerald-50 text-emerald-600 border border-emerald-200"
                : isDark
                  ? "bg-slate-800 text-slate-400 border border-slate-700"
                  : "bg-gray-100 text-gray-500 border border-gray-200"
            }`}
          >
            自动刷新 {autoRefresh ? "开" : "关"}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <div className="flex-1 relative">
          <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? "text-slate-500" : "text-gray-400"}`} />
          <input
            type="text"
            placeholder="设备ID..."
            value={filterDevice}
            onChange={(e) => setFilterDevice(e.target.value)}
            className={`w-full ${isDark ? "bg-slate-900 border-slate-800 text-white placeholder-slate-500" : "bg-white border-gray-200 text-gray-900 placeholder-gray-400"} border rounded-lg pl-10 pr-4 py-2 focus:outline-none focus:border-cyan-500 text-sm`}
          />
        </div>
        <input
          type="text"
          placeholder="事件类型..."
          value={filterEvent}
          onChange={(e) => setFilterEvent(e.target.value)}
          className={`${isDark ? "bg-slate-900 border-slate-800 text-white placeholder-slate-500" : "bg-white border-gray-200 text-gray-900 placeholder-gray-400"} border rounded-lg px-4 py-2 focus:outline-none focus:border-cyan-500 text-sm w-48`}
        />
        <select
          value={filterLevel}
          onChange={(e) => setFilterLevel(e.target.value)}
          className={`${isDark ? "bg-slate-900 border-slate-800 text-white" : "bg-white border-gray-200 text-gray-900"} border rounded-lg px-4 py-2 text-sm focus:outline-none`}
        >
          <option value="">全部级别</option>
          <option value="info">Info</option>
          <option value="warn">Warn</option>
          <option value="error">Error</option>
          <option value="debug">Debug</option>
        </select>
      </div>

      {/* Log count */}
      <div className={`text-xs mb-3 ${isDark ? "text-slate-500" : "text-gray-400"}`}>{logs.length} 条日志</div>

      {/* Log table */}
      <div className={`${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} rounded-xl border overflow-hidden`}>
        <div className="max-h-[calc(100vh-320px)] overflow-auto">
          {logs.length === 0 ? (
            <div className={`p-12 text-center ${isDark ? "text-slate-500" : "text-gray-400"}`}>暂无日志</div>
          ) : (
            <table className="w-full text-sm">
              <thead className={`sticky top-0 ${isDark ? "bg-slate-900" : "bg-white"}`}>
                <tr className={isDark ? "border-b border-slate-800" : "border-b border-gray-200"}>
                  <th className={`text-left p-3 font-medium w-36 ${isDark ? "text-slate-400" : "text-gray-500"}`}>时间</th>
                  <th className={`text-left p-3 font-medium w-20 ${isDark ? "text-slate-400" : "text-gray-500"}`}>级别</th>
                  <th className={`text-left p-3 font-medium w-40 ${isDark ? "text-slate-400" : "text-gray-500"}`}>事件</th>
                  <th className={`text-left p-3 font-medium w-28 ${isDark ? "text-slate-400" : "text-gray-500"}`}>设备</th>
                  <th className={`text-left p-3 font-medium ${isDark ? "text-slate-400" : "text-gray-500"}`}>消息</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className={`${isDark ? "border-b border-slate-800/50 hover:bg-slate-800/30" : "border-b border-gray-100 hover:bg-gray-50"}`}>
                    <td className="p-3 font-mono text-xs text-slate-500">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${levelColor(log.level)}`}>
                        {log.level.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3">
                      <span className="font-mono text-xs text-cyan-400">{log.eventType}</span>
                    </td>
                    <td className={`p-3 text-xs ${isDark ? "text-slate-400" : "text-gray-500"}`}>
                      {log.deviceId || "-"}
                    </td>
                    <td className={`p-3 text-xs truncate max-w-md ${isDark ? "text-slate-300" : "text-gray-600"}`}>
                      {log.message}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {showClearConfirm && (
        <ConfirmDialog
          title="清空日志"
          message="确定清空所有日志？此操作不可恢复。"
          confirmText="清空"
          variant="danger"
          onConfirm={handleClear}
          onCancel={() => setShowClearConfirm(false)}
        />
      )}
    </div>
  );
}
