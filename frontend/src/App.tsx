import { useState, useEffect } from "react";

function App() {
  const [backendStatus, setBackendStatus] = useState<"ok" | "error" | "loading">("loading");
  const [healthData, setHealthData] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((res) => {
        if (!res.ok) throw new Error("Backend unavailable");
        return res.json();
      })
      .then((data) => {
        setBackendStatus("ok");
        setHealthData(data);
      })
      .catch(() => {
        setBackendStatus("error");
      });
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-4">IoT Device Simulator</h1>
        <p className="text-slate-400 mb-6">纯本地物联网设备模拟器</p>

        <div className="inline-flex items-center gap-3 px-6 py-3 bg-slate-800 rounded-xl border border-slate-700">
          {backendStatus === "loading" && (
            <>
              <div className="w-3 h-3 rounded-full bg-yellow-400 animate-pulse" />
              <span className="text-yellow-400">连接后端中...</span>
            </>
          )}
          {backendStatus === "ok" && (
            <>
              <div className="w-3 h-3 rounded-full bg-emerald-400" />
              <span className="text-emerald-400">后端已连接</span>
            </>
          )}
          {backendStatus === "error" && (
            <>
              <div className="w-3 h-3 rounded-full bg-red-400" />
              <span className="text-red-400">后端不可用</span>
            </>
          )}
        </div>

        {healthData && (
          <div className="mt-6 text-sm text-slate-500">
            <p>版本: {healthData.version as string}</p>
            <p>Broker 模式: {healthData.brokerMode as string}</p>
          </div>
        )}

        <div className="mt-8 text-xs text-slate-600">
          <p>Debug 页面: <a href="/debug.html" className="text-blue-400 hover:underline">/debug.html</a>（独立静态页面）</p>
        </div>
      </div>
    </div>
  );
}

export default App;
