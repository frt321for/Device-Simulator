import { useState, useEffect } from "react";
import { Activity, Cpu, Zap, Wifi, WifiOff } from "lucide-react";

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
          <h1 className="text-2xl font-bold text-white">运行监控</h1>
          <p className="text-slate-400 text-sm mt-1">实时查看系统运行状态</p>
        </div>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-5">
          <div className="flex items-center justify-between mb-3">
            <Cpu className="w-5 h-5 text-emerald-400" />
            <span
              className={`w-2 h-2 rounded-full ${
                status?.scheduler.isRunning ? "bg-emerald-400" : "bg-slate-600"
              }`}
            />
          </div>
          <p className="text-2xl font-bold text-white">{status?.runningCount || 0}</p>
          <p className="text-xs text-slate-500 mt-1">运行中设备</p>
        </div>

        <div className="bg-slate-900 rounded-xl border border-slate-800 p-5">
          <div className="flex items-center justify-between mb-3">
            <Activity className="w-5 h-5 text-blue-400" />
            <span className="text-xs text-slate-500">v{status?.blackboard.version}</span>
          </div>
          <p className="text-2xl font-bold text-white">{status?.blackboard.deviceCount || 0}</p>
          <p className="text-xs text-slate-500 mt-1">黑板设备数</p>
        </div>

        <div className="bg-slate-900 rounded-xl border border-slate-800 p-5">
          <div className="flex items-center justify-between mb-3">
            <Zap className="w-5 h-5 text-purple-400" />
          </div>
          <p className="text-2xl font-bold text-white">{status?.blackboard.autoModeCount || 0}</p>
          <p className="text-xs text-slate-500 mt-1">自动模式</p>
        </div>

        <div className="bg-slate-900 rounded-xl border border-slate-800 p-5">
          <div className="flex items-center justify-between mb-3">
            <Wifi className="w-5 h-5 text-cyan-400" />
          </div>
          <p className="text-2xl font-bold text-white">{status?.scheduler.tickCount || 0}</p>
          <p className="text-xs text-slate-500 mt-1">Tick 次数</p>
        </div>
      </div>

      {/* Scheduler Info */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 p-5 mb-6">
        <h2 className="text-lg font-semibold text-white mb-4">调度器状态</h2>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wider">状态</p>
            <div className="flex items-center gap-2 mt-1">
              {status?.scheduler.isRunning ? (
                <Wifi className="w-4 h-4 text-emerald-400" />
              ) : (
                <WifiOff className="w-4 h-4 text-slate-600" />
              )}
              <span className={status?.scheduler.isRunning ? "text-emerald-400" : "text-slate-500"}>
                {status?.scheduler.isRunning ? "运行中" : "已停止"}
              </span>
            </div>
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wider">间隔</p>
            <p className="text-lg font-semibold text-white mt-1">{status?.scheduler.intervalMs}ms</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wider">最后 Tick</p>
            <p className="text-sm font-mono text-cyan-400 mt-1">
              {status?.blackboard.lastTickAt
                ? new Date(status.blackboard.lastTickAt).toLocaleTimeString()
                : "-"}
            </p>
          </div>
        </div>
      </div>

      {/* Device List */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 p-5">
        <h2 className="text-lg font-semibold text-white mb-4">设备列表</h2>
        {status?.devices.length === 0 ? (
          <p className="text-slate-500 text-sm">暂无运行设备</p>
        ) : (
          <div className="space-y-2">
            {status?.devices.map((device) => (
              <div
                key={device.deviceId}
                className="flex items-center justify-between bg-slate-800/50 rounded-lg p-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      device.status === "running" ? "bg-emerald-400" : "bg-slate-600"
                    }`}
                  />
                  <span className="font-mono text-sm text-white">{device.deviceId}</span>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="text-slate-400">
                    模板 #{device.templateId}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded ${
                      device.mode === "auto"
                        ? "bg-purple-600/20 text-purple-400"
                        : "bg-slate-700 text-slate-400"
                    }`}
                  >
                    {device.mode === "auto" ? "自动" : "手动"}
                  </span>
                  <span
                    className={
                      device.status === "running" ? "text-emerald-400" : "text-slate-500"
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
