import { useState, useEffect } from "react";
import { Activity, Cpu, Zap, Wifi, WifiOff } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

interface RuntimeStatus {
  runningCount: number;
  blackboard: {
    deviceCount: number;
    autoModeCount: number;
    version: number;
    lastTickAt: string;
  };
  scheduler: {
    isRunning: boolean;
    intervalMs: number;
    tickCount: number;
  };
  devices: Array<{
    deviceId: string;
    templateId: number;
    mode: string;
    status: string;
  }>;
}

export default function Monitor() {
  const [status, setStatus] = useState<RuntimeStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const fetchStatus = async () => {
    try {
      const res = await fetch("/api/runtime/status");
      const data = await res.json();
      setStatus(data);
    } catch {
      console.error("Failed to fetch status");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 2000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-rose-600/20 rounded-xl">
          <Activity className="w-6 h-6 text-rose-400" />
        </div>
        <div>
          <h1 className={`text-2xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>运行监控</h1>
          <p className={`text-sm mt-1 ${isDark ? "text-slate-400" : "text-gray-500"}`}>实时查看系统运行状态</p>
        </div>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { icon: Cpu, iconColor: "text-emerald-400", value: status?.runningCount || 0, label: "运行中设备", dot: status?.scheduler.isRunning },
          { icon: Activity, iconColor: "text-blue-400", value: status?.blackboard.deviceCount || 0, label: "黑板设备数", badge: `v${status?.blackboard.version}` },
          { icon: Zap, iconColor: "text-purple-400", value: status?.blackboard.autoModeCount || 0, label: "自动模式" },
          { icon: Wifi, iconColor: "text-cyan-400", value: status?.scheduler.tickCount || 0, label: "Tick 次数" },
        ].map((card, i) => (
          <div key={i} className={`${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} rounded-xl border p-5`}>
            <div className="flex items-center justify-between mb-3">
              <card.icon className={`w-5 h-5 ${card.iconColor}`} />
              {card.badge && <span className={`text-xs ${isDark ? "text-slate-500" : "text-gray-400"}`}>{card.badge}</span>}
              {card.dot !== undefined && (
                <span className={`w-2 h-2 rounded-full ${card.dot ? "bg-emerald-400" : isDark ? "bg-slate-600" : "bg-gray-300"}`} />
              )}
            </div>
            <p className={`text-2xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>{card.value}</p>
            <p className={`text-xs mt-1 ${isDark ? "text-slate-500" : "text-gray-400"}`}>{card.label}</p>
          </div>
        ))}
      </div>

      {/* Scheduler Info */}
      <div className={`${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} rounded-xl border p-5 mb-6`}>
        <h2 className={`text-lg font-semibold mb-4 ${isDark ? "text-white" : "text-gray-900"}`}>调度器状态</h2>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className={`text-xs uppercase tracking-wider ${isDark ? "text-slate-500" : "text-gray-400"}`}>状态</p>
            <div className="flex items-center gap-2 mt-1">
              {status?.scheduler.isRunning ? (
                <Wifi className="w-4 h-4 text-emerald-400" />
              ) : (
                <WifiOff className={`w-4 h-4 ${isDark ? "text-slate-600" : "text-gray-400"}`} />
              )}
              <span className={status?.scheduler.isRunning ? "text-emerald-400" : isDark ? "text-slate-500" : "text-gray-400"}>
                {status?.scheduler.isRunning ? "运行中" : "已停止"}
              </span>
            </div>
          </div>
          <div>
            <p className={`text-xs uppercase tracking-wider ${isDark ? "text-slate-500" : "text-gray-400"}`}>间隔</p>
            <p className={`text-lg font-semibold mt-1 ${isDark ? "text-white" : "text-gray-900"}`}>{status?.scheduler.intervalMs}ms</p>
          </div>
          <div>
            <p className={`text-xs uppercase tracking-wider ${isDark ? "text-slate-500" : "text-gray-400"}`}>最后 Tick</p>
            <p className="text-sm font-mono text-cyan-400 mt-1">
              {status?.blackboard.lastTickAt
                ? new Date(status.blackboard.lastTickAt).toLocaleTimeString()
                : "-"}
            </p>
          </div>
        </div>
      </div>

      {/* Device List */}
      <div className={`${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} rounded-xl border p-5`}>
        <h2 className={`text-lg font-semibold mb-4 ${isDark ? "text-white" : "text-gray-900"}`}>设备列表</h2>
        {status?.devices.length === 0 ? (
          <p className={`text-sm ${isDark ? "text-slate-500" : "text-gray-400"}`}>暂无运行设备</p>
        ) : (
          <div className="space-y-2">
            {status?.devices.map((device) => (
              <div
                key={device.deviceId}
                className={`flex items-center justify-between ${isDark ? "bg-slate-800/50" : "bg-gray-50"} rounded-lg p-3`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      device.status === "running" ? "bg-emerald-400" : isDark ? "bg-slate-600" : "bg-gray-300"
                    }`}
                  />
                  <span className={`font-mono text-sm ${isDark ? "text-white" : "text-gray-900"}`}>{device.deviceId}</span>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className={isDark ? "text-slate-400" : "text-gray-500"}>
                    模板 #{device.templateId}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded ${
                      device.mode === "auto"
                        ? "bg-purple-600/20 text-purple-400"
                        : isDark
                          ? "bg-slate-700 text-slate-400"
                          : "bg-gray-200 text-gray-500"
                    }`}
                  >
                    {device.mode === "auto" ? "自动" : "手动"}
                  </span>
                  <span
                    className={
                      device.status === "running" ? "text-emerald-400" : isDark ? "text-slate-500" : "text-gray-400"
                    }
                  >
                    {device.status === "running" ? "运行中" : "已停止"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
