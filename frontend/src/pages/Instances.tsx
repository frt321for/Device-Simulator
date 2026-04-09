import { useState, useEffect } from "react";
import { Plus, Play, Square, Cpu, Search, Copy } from "lucide-react";
import ConfirmDialog from "../components/ConfirmDialog";
import { useTheme } from "../context/ThemeContext";

interface Instance {
  id: number;
  deviceId: string;
  templateId: number;
  enabled: boolean;
  currentMode: "manual" | "auto";
  currentStatus: "stopped" | "running";
  onlineStatus: "offline" | "online";
  businessTopic?: string;
  controlTopic?: string;
  heartbeatTopic?: string;
}

interface Template {
  id: number;
  name: string;
  deviceType: string;
}

export default function Instances() {
  const [instances, setInstances] = useState<Instance[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showBatch, setShowBatch] = useState(false);
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<string>("all");
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const fetchData = async () => {
    try {
      const [instRes, tplRes] = await Promise.all([
        fetch("/api/instances"),
        fetch("/api/templates"),
      ]);
      const instData = await instRes.json();
      const tplData = await tplRes.json();
      setInstances(instData.instances || []);
      setTemplates(tplData.templates || []);
    } catch {
      console.error("Failed to fetch data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const toggleEnabled = async (id: number, enabled: boolean) => {
    await fetch(`/api/instances/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
    fetchData();
  };

  const toggleMode = async (id: number, mode: "manual" | "auto") => {
    await fetch(`/api/instances/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentMode: mode }),
    });
    fetchData();
  };

  const startDevice = async (deviceId: string) => {
    await fetch(`/api/runtime/devices/${deviceId}/start`, { method: "POST" });
    fetchData();
  };

  const stopDevice = async (deviceId: string) => {
    await fetch(`/api/runtime/devices/${deviceId}/stop`, { method: "POST" });
    fetchData();
  };

  const deleteInstance = async (id: number) => {
    try {
      await fetch(`/api/instances/${id}`, { method: "DELETE" });
      fetchData();
    } catch {
      console.error("Failed to delete instance");
    }
    setDeleteTarget(null);
  };

  const filtered = instances.filter((i) => {
    if (search && !i.deviceId.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterMode !== "all" && i.currentMode !== filterMode) return false;
    return true;
  });

  const stats = {
    total: instances.length,
    running: instances.filter((i) => i.currentStatus === "running").length,
    online: instances.filter((i) => i.onlineStatus === "online").length,
    auto: instances.filter((i) => i.currentMode === "auto").length,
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
          <div className={`p-3 ${isDark ? "bg-emerald-600/20" : "bg-emerald-100"} rounded-xl`}>
            <Cpu className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>实例管理</h1>
            <p className={`text-sm mt-1 ${isDark ? "text-slate-400" : "text-gray-500"}`}>管理设备实例，批量生成，控制运行</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowBatch(true)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-sm transition-colors"
          >
            <Copy className="w-4 h-4" />
            批量生成
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            新建实例
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: "总实例", value: stats.total, color: "text-white" },
          { label: "运行中", value: stats.running, color: "text-emerald-400" },
          { label: "在线", value: stats.online, color: "text-blue-400" },
          { label: "自动模式", value: stats.auto, color: "text-purple-400" },
        ].map((s) => (
          <div key={s.label} className="bg-slate-900 rounded-xl border border-slate-800 p-4">
            <p className="text-xs text-slate-500 uppercase tracking-wider">{s.label}</p>
            <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="搜索设备ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-10 pr-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 text-sm"
          />
        </div>
        <select
          value={filterMode}
          onChange={(e) => setFilterMode(e.target.value)}
          className="bg-slate-900 border border-slate-800 rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-emerald-500"
        >
          <option value="all">全部模式</option>
          <option value="manual">手动模式</option>
          <option value="auto">自动模式</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-800">
              <th className="text-left p-4 text-slate-400 font-medium">设备ID</th>
              <th className="text-left p-4 text-slate-400 font-medium">模板</th>
              <th className="text-left p-4 text-slate-400 font-medium">状态</th>
              <th className="text-left p-4 text-slate-400 font-medium">模式</th>
              <th className="text-left p-4 text-slate-400 font-medium">启用</th>
              <th className="text-right p-4 text-slate-400 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-12 text-center text-slate-500">
                  暂无实例
                </td>
              </tr>
            ) : (
              filtered.map((inst) => {
                const tpl = templates.find((t) => t.id === inst.templateId);
                return (
                  <tr key={inst.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                    <td className="p-4">
                      <span className="font-mono text-white">{inst.deviceId}</span>
                    </td>
                    <td className="p-4 text-slate-400">{tpl?.name || "-"}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            inst.currentStatus === "running" ? "bg-emerald-400" : "bg-slate-600"
                          }`}
                        />
                        <span
                          className={
                            inst.currentStatus === "running" ? "text-emerald-400" : "text-slate-500"
                          }
                        >
                          {inst.currentStatus === "running" ? "运行中" : "已停止"}
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      <button
                        onClick={() =>
                          toggleMode(inst.id, inst.currentMode === "manual" ? "auto" : "manual")
                        }
                        className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                          inst.currentMode === "auto"
                            ? "bg-purple-600/20 text-purple-400 border border-purple-600/30"
                            : "bg-slate-800 text-slate-400 border border-slate-700"
                        }`}
                      >
                        {inst.currentMode === "auto" ? "自动" : "手动"}
                      </button>
                    </td>
                    <td className="p-4">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={inst.enabled}
                          onChange={() => toggleEnabled(inst.id, !inst.enabled)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-slate-700 rounded-full peer peer-checked:bg-emerald-600 transition-colors" />
                        <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full transition-transform peer-checked:translate-x-4" />
                      </label>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {inst.currentStatus === "running" ? (
                          <button
                            onClick={() => stopDevice(inst.deviceId)}
                            className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded transition-colors"
                            title="停止"
                          >
                            <Square className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => startDevice(inst.deviceId)}
                            disabled={!inst.enabled}
                            className="p-1.5 text-slate-400 hover:text-emerald-400 hover:bg-slate-800 disabled:opacity-30 rounded transition-colors"
                            title="启动"
                          >
                            <Play className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => setDeleteTarget(inst.id)}
                          aria-label="删除实例"
                          className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded transition-colors"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <CreateModal
          templates={templates}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            fetchData();
          }}
        />
      )}

      {showBatch && (
        <BatchModal
          templates={templates}
          onClose={() => setShowBatch(false)}
          onCreated={() => {
            setShowBatch(false);
            fetchData();
          }}
        />
      )}

      {deleteTarget !== null && (
        <ConfirmDialog
          title="删除实例"
          message="确定删除此实例？"
          confirmText="删除"
          variant="danger"
          onConfirm={() => deleteInstance(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

function CreateModal({
  templates,
  onClose,
  onCreated,
}: {
  templates: Template[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [deviceId, setDeviceId] = useState("");
  const [templateId, setTemplateId] = useState(templates[0]?.id || 0);
  const [mode, setMode] = useState<"manual" | "auto">("manual");

  const handleSubmit = async () => {
    if (!deviceId.trim() || !templateId) return;
    const res = await fetch("/api/instances", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId, templateId, currentMode: mode }),
    });
    if (res.ok) onCreated();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-2xl border border-slate-700 w-full max-w-md">
        <div className="p-5 border-b border-slate-800">
          <h2 className="text-lg font-semibold text-white">新建实例</h2>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">设备ID</label>
            <input
              type="text"
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-emerald-500"
              placeholder="如: fan-001"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">模板</label>
            <select
              value={templateId}
              onChange={(e) => setTemplateId(parseInt(e.target.value))}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.deviceType})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">运行模式</label>
            <div className="flex gap-2">
              <button
                onClick={() => setMode("manual")}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                  mode === "manual"
                    ? "bg-emerald-600/20 text-emerald-400 border border-emerald-600/30"
                    : "bg-slate-800 text-slate-400 border border-slate-700"
                }`}
              >
                手动
              </button>
              <button
                onClick={() => setMode("auto")}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                  mode === "auto"
                    ? "bg-purple-600/20 text-purple-400 border border-purple-600/30"
                    : "bg-slate-800 text-slate-400 border border-slate-700"
                }`}
              >
                自动
              </button>
            </div>
          </div>
        </div>
        <div className="p-5 border-t border-slate-800 flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-slate-400 hover:text-white">
            取消
          </button>
          <button
            onClick={handleSubmit}
            className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors"
          >
            创建
          </button>
        </div>
      </div>
    </div>
  );
}

function BatchModal({
  templates,
  onClose,
  onCreated,
}: {
  templates: Template[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [templateId, setTemplateId] = useState(templates[0]?.id || 0);
  const [prefix, setPrefix] = useState("");
  const [count, setCount] = useState(10);
  const [startIndex, setStartIndex] = useState(1);
  const [padding, setPadding] = useState(3);

  const handleSubmit = async () => {
    if (!prefix.trim() || !templateId || count < 1) return;
    const res = await fetch("/api/instances/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateId, prefix, count, startIndex, padding }),
    });
    if (res.ok) onCreated();
  };

  const preview = Array.from({ length: Math.min(count, 5) }, (_, i) =>
    prefix + String(startIndex + i).padStart(padding, "0")
  );

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-2xl border border-slate-700 w-full max-w-md">
        <div className="p-5 border-b border-slate-800">
          <h2 className="text-lg font-semibold text-white">批量生成实例</h2>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">模板</label>
            <select
              value={templateId}
              onChange={(e) => setTemplateId(parseInt(e.target.value))}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">前缀</label>
            <input
              type="text"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-emerald-500"
              placeholder="如: temp-"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">数量</label>
              <input
                type="number"
                value={count}
                onChange={(e) => setCount(parseInt(e.target.value) || 0)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">起始序号</label>
              <input
                type="number"
                value={startIndex}
                onChange={(e) => setStartIndex(parseInt(e.target.value) || 1)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">位数</label>
              <input
                type="number"
                value={padding}
                onChange={(e) => setPadding(parseInt(e.target.value) || 3)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none"
              />
            </div>
          </div>
          {prefix && (
            <div className="bg-slate-800 rounded-lg p-3">
              <p className="text-xs text-slate-500 mb-1">预览</p>
              <div className="flex flex-wrap gap-2">
                {preview.map((id) => (
                  <span key={id} className="text-xs font-mono text-cyan-400 bg-slate-700 px-2 py-1 rounded">
                    {id}
                  </span>
                ))}
                {count > 5 && (
                  <span className="text-xs text-slate-500 self-center">+{count - 5} more</span>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="p-5 border-t border-slate-800 flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-slate-400 hover:text-white">
            取消
          </button>
          <button
            onClick={handleSubmit}
            className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors"
          >
            批量创建
          </button>
        </div>
      </div>
    </div>
  );
}
