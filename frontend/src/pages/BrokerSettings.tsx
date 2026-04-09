import { useState, useEffect } from "react";
import { Settings, Check, X, RefreshCw } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

interface BrokerInfo {
  mode: "external" | "internal";
  host: string;
  tcpPort: number;
  wsPort: number;
  wsUrl: string;
  connected: boolean;
  lastTestAt?: string;
  connectionTest?: {
    success: boolean;
    message: string;
    wsUrl: string;
  };
}

export default function BrokerSettings() {
  const [brokerInfo, setBrokerInfo] = useState<BrokerInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [formData, setFormData] = useState({
    mode: "external" as "external" | "internal",
    host: "127.0.0.1",
    tcpPort: 1883,
    wsPort: 8083,
    wsUrl: "ws://127.0.0.1:8083/mqtt",
    username: "",
    password: "",
  });
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const fetchBrokerInfo = async () => {
    try {
      const res = await fetch("/api/broker/info");
      const data = await res.json();
      setBrokerInfo(data);
      setFormData({
        mode: data.mode,
        host: data.host,
        tcpPort: data.tcpPort,
        wsPort: data.wsPort,
        wsUrl: data.wsUrl,
        username: "",
        password: "",
      });
    } catch {
      console.error("Failed to fetch broker info");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBrokerInfo();
  }, []);

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await fetch("/api/broker/info");
      const data = await res.json();
      setBrokerInfo(data);
    } catch {
      console.error("Test failed");
    } finally {
      setTesting(false);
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
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <div className={`p-3 ${isDark ? "bg-blue-600/20" : "bg-blue-100"} rounded-xl`}>
          <Settings className="w-6 h-6 text-blue-400" />
        </div>
        <div>
          <h1 className={`text-2xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>Broker 设置</h1>
          <p className={`text-sm mt-1 ${isDark ? "text-slate-400" : "text-gray-500"}`}>配置 MQTT Broker 连接</p>
        </div>
      </div>

      {/* Current Status Card */}
      <div className={`${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} rounded-xl border p-6 mb-6`}>
        <h2 className={`text-lg font-semibold ${isDark ? "text-white" : "text-gray-900"} mb-4`}>当前状态</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className={`${isDark ? "bg-slate-800/50" : "bg-gray-50"} rounded-lg p-4`}>
            <p className={`text-xs uppercase tracking-wider mb-1 ${isDark ? "text-slate-500" : "text-gray-400"}`}>模式</p>
            <p className={`text-lg font-semibold ${isDark ? "text-white" : "text-gray-900"} capitalize`}>{brokerInfo?.mode}</p>
          </div>
          <div className={`${isDark ? "bg-slate-800/50" : "bg-gray-50"} rounded-lg p-4`}>
            <p className={`text-xs uppercase tracking-wider mb-1 ${isDark ? "text-slate-500" : "text-gray-400"}`}>状态</p>
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  brokerInfo?.connected ? "bg-emerald-400" : "bg-red-400"
                }`}
              />
              <span className={`text-lg font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>
                {brokerInfo?.connected ? "已连接" : "未连接"}
              </span>
            </div>
          </div>
          <div className={`${isDark ? "bg-slate-800/50" : "bg-gray-50"} rounded-lg p-4`}>
            <p className={`text-xs uppercase tracking-wider mb-1 ${isDark ? "text-slate-500" : "text-gray-400"}`}>TCP 端口</p>
            <p className={`text-lg font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>{brokerInfo?.tcpPort}</p>
          </div>
          <div className={`${isDark ? "bg-slate-800/50" : "bg-gray-50"} rounded-lg p-4`}>
            <p className={`text-xs uppercase tracking-wider mb-1 ${isDark ? "text-slate-500" : "text-gray-400"}`}>WS 端口</p>
            <p className={`text-lg font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>{brokerInfo?.wsPort}</p>
          </div>
        </div>
        {brokerInfo?.wsUrl && (
          <div className={`mt-4 p-3 ${isDark ? "bg-slate-800/50" : "bg-gray-50"} rounded-lg`}>
            <p className={`text-xs mb-1 ${isDark ? "text-slate-500" : "text-gray-400"}`}>WebSocket URL</p>
            <p className="text-sm font-mono text-cyan-400">{brokerInfo.wsUrl}</p>
          </div>
        )}
      </div>

      {/* Configuration Form */}
      <div className={`${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} rounded-xl border p-6 mb-6`}>
        <h2 className={`text-lg font-semibold ${isDark ? "text-white" : "text-gray-900"} mb-4`}>连接配置</h2>

        <div className="space-y-4">
          <div>
            <label className={`block text-sm font-medium mb-2 ${isDark ? "text-slate-300" : "text-gray-700"}`}>Broker 模式</label>
            <div className="flex gap-4">
              <button
                onClick={() => setFormData({ ...formData, mode: "external" })}
                className={`flex-1 p-3 rounded-lg border transition-all ${
                  formData.mode === "external"
                    ? isDark
                      ? "bg-blue-600/20 border-blue-600/50 text-blue-400"
                      : "bg-blue-50 border-blue-300 text-blue-600"
                    : isDark
                      ? "bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600"
                      : "bg-gray-50 border-gray-200 text-gray-500 hover:border-gray-300"
                }`}
              >
                <p className="font-medium">外部 Broker</p>
                <p className={`text-xs mt-1 ${isDark ? "opacity-70" : "opacity-60"}`}>连接到外部 MQTT 服务器</p>
              </button>
              <button
                onClick={() => setFormData({ ...formData, mode: "internal" })}
                className={`flex-1 p-3 rounded-lg border transition-all ${
                  formData.mode === "internal"
                    ? isDark
                      ? "bg-blue-600/20 border-blue-600/50 text-blue-400"
                      : "bg-blue-50 border-blue-300 text-blue-600"
                    : isDark
                      ? "bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600"
                      : "bg-gray-50 border-gray-200 text-gray-500 hover:border-gray-300"
                }`}
              >
                <p className="font-medium">内置 Broker</p>
                <p className={`text-xs mt-1 ${isDark ? "opacity-70" : "opacity-60"}`}>使用内置 Aedes Broker</p>
              </button>
            </div>
          </div>

          {formData.mode === "external" && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>主机地址</label>
                  <input
                    type="text"
                    value={formData.host}
                    onChange={(e) => setFormData({ ...formData, host: e.target.value })}
                    className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2.5 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors`}
                  />
                </div>
                <div>
                  <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>TCP 端口</label>
                  <input
                    type="number"
                    value={formData.tcpPort}
                    onChange={(e) =>
                      setFormData({ ...formData, tcpPort: parseInt(e.target.value) || 0 })
                    }
                    className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2.5 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors`}
                  />
                </div>
              </div>
              <div>
                <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>WebSocket URL</label>
                <input
                  type="text"
                  value={formData.wsUrl}
                  onChange={(e) => setFormData({ ...formData, wsUrl: e.target.value })}
                  className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2.5 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors font-mono text-sm`}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>用户名 (可选)</label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2.5 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors`}
                  />
                </div>
                <div>
                  <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>密码 (可选)</label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2.5 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors`}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={handleTest}
            disabled={testing}
            className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg font-medium transition-colors"
          >
            {testing ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            测试连接
          </button>
        </div>

        {brokerInfo?.connectionTest && (
          <div
            className={`mt-4 p-3 rounded-lg flex items-center gap-2 ${
              brokerInfo.connectionTest.success
                ? isDark
                  ? "bg-emerald-600/20 border border-emerald-600/30 text-emerald-400"
                  : "bg-emerald-50 border border-emerald-200 text-emerald-700"
                : isDark
                  ? "bg-red-600/20 border border-red-600/30 text-red-400"
                  : "bg-red-50 border border-red-200 text-red-700"
            }`}
          >
            {brokerInfo.connectionTest.success ? (
              <Check className="w-4 h-4" />
            ) : (
              <X className="w-4 h-4" />
            )}
            <span className="text-sm">{brokerInfo.connectionTest.message}</span>
          </div>
        )}
      </div>

      {/* Connection Info */}
      <div className={`${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} rounded-xl border p-6`}>
        <h2 className={`text-lg font-semibold ${isDark ? "text-white" : "text-gray-900"} mb-4`}>连接信息</h2>
        <div className={`space-y-3 text-sm ${isDark ? "text-slate-400" : "text-gray-600"}`}>
          {[
            { label: "Broker 模式", value: brokerInfo?.mode },
            { label: "主机", value: brokerInfo?.host },
            { label: "TCP 端口", value: brokerInfo?.tcpPort },
            { label: "WebSocket 端口", value: brokerInfo?.wsPort },
          ].map((item) => (
            <div key={item.label} className={`flex justify-between py-2 ${isDark ? "border-slate-800" : "border-gray-100"} border-b last:border-b-0`}>
              <span>{item.label}</span>
              <span className={`font-mono ${isDark ? "text-white" : "text-gray-900"}`}>{item.value}</span>
            </div>
          ))}
          <div className={`flex justify-between py-2`}>
            <span>WebSocket URL</span>
            <span className="text-cyan-400 font-mono text-xs">{brokerInfo?.wsUrl}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
