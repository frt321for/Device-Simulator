import { useState, useEffect } from "react";
import { Settings, Check, X, RefreshCw } from "lucide-react";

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
        <div className="p-3 bg-blue-600/20 rounded-xl">
          <Settings className="w-6 h-6 text-blue-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Broker 设置</h1>
          <p className="text-slate-400 text-sm mt-1">配置 MQTT Broker 连接</p>
        </div>
      </div>

      {/* Current Status Card */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 mb-6">
        <h2 className="text-lg font-semibold text-white mb-4">当前状态</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-800/50 rounded-lg p-4">
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">模式</p>
            <p className="text-lg font-semibold text-white capitalize">{brokerInfo?.mode}</p>
          </div>
          <div className="bg-slate-800/50 rounded-lg p-4">
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">状态</p>
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  brokerInfo?.connected ? "bg-emerald-400" : "bg-red-400"
                }`}
              />
              <span className="text-lg font-semibold text-white">
                {brokerInfo?.connected ? "已连接" : "未连接"}
              </span>
            </div>
          </div>
          <div className="bg-slate-800/50 rounded-lg p-4">
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">TCP 端口</p>
            <p className="text-lg font-semibold text-white">{brokerInfo?.tcpPort}</p>
          </div>
          <div className="bg-slate-800/50 rounded-lg p-4">
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">WS 端口</p>
            <p className="text-lg font-semibold text-white">{brokerInfo?.wsPort}</p>
          </div>
        </div>
        {brokerInfo?.wsUrl && (
          <div className="mt-4 p-3 bg-slate-800/50 rounded-lg">
            <p className="text-xs text-slate-500 mb-1">WebSocket URL</p>
            <p className="text-sm font-mono text-cyan-400">{brokerInfo.wsUrl}</p>
          </div>
        )}
      </div>

      {/* Configuration Form */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 mb-6">
        <h2 className="text-lg font-semibold text-white mb-4">连接配置</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Broker 模式</label>
            <div className="flex gap-4">
              <button
                onClick={() => setFormData({ ...formData, mode: "external" })}
                className={`flex-1 p-3 rounded-lg border transition-all ${
                  formData.mode === "external"
                    ? "bg-blue-600/20 border-blue-600/50 text-blue-400"
                    : "bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600"
                }`}
              >
                <p className="font-medium">外部 Broker</p>
                <p className="text-xs mt-1 opacity-70">连接到外部 MQTT 服务器</p>
              </button>
              <button
                onClick={() => setFormData({ ...formData, mode: "internal" })}
                className={`flex-1 p-3 rounded-lg border transition-all ${
                  formData.mode === "internal"
                    ? "bg-blue-600/20 border-blue-600/50 text-blue-400"
                    : "bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600"
                }`}
              >
                <p className="font-medium">内置 Broker</p>
                <p className="text-xs mt-1 opacity-70">使用内置 Aedes Broker</p>
              </button>
            </div>
          </div>

          {formData.mode === "external" && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">主机地址</label>
                  <input
                    type="text"
                    value={formData.host}
                    onChange={(e) => setFormData({ ...formData, host: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">TCP 端口</label>
                  <input
                    type="number"
                    value={formData.tcpPort}
                    onChange={(e) =>
                      setFormData({ ...formData, tcpPort: parseInt(e.target.value) || 0 })
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">WebSocket URL</label>
                <input
                  type="text"
                  value={formData.wsUrl}
                  onChange={(e) => setFormData({ ...formData, wsUrl: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors font-mono text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">用户名 (可选)</label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">密码 (可选)</label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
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
                ? "bg-emerald-600/20 border border-emerald-600/30 text-emerald-400"
                : "bg-red-600/20 border border-red-600/30 text-red-400"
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
      <div className="bg-slate-900 rounded-xl border border-slate-800 p-6">
        <h2 className="text-lg font-semibold text-white mb-4">连接信息</h2>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between py-2 border-b border-slate-800">
            <span className="text-slate-400">Broker 模式</span>
            <span className="text-white capitalize">{brokerInfo?.mode}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-800">
            <span className="text-slate-400">主机</span>
            <span className="text-white font-mono">{brokerInfo?.host}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-800">
            <span className="text-slate-400">TCP 端口</span>
            <span className="text-white font-mono">{brokerInfo?.tcpPort}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-800">
            <span className="text-slate-400">WebSocket 端口</span>
            <span className="text-white font-mono">{brokerInfo?.wsPort}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-slate-400">WebSocket URL</span>
            <span className="text-cyan-400 font-mono text-xs">{brokerInfo?.wsUrl}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
