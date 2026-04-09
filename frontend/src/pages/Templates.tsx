import { useState, useEffect } from "react";
import { Plus, Edit2, Trash2, Box, Save, X } from "lucide-react";
import ConfirmDialog from "../components/ConfirmDialog";
import { useTheme } from "../context/ThemeContext";

interface Property {
  name: string;
  type: "number" | "boolean" | "string";
  defaultValue: number | boolean | string;
  allowCommandOverride: boolean;
}

interface Template {
  id: number;
  name: string;
  deviceType: string;
  topicBusiness: string;
  topicControl: string;
  topicHeartbeat: string;
  reportIntervalMs: number;
  heartbeatIntervalMs: number;
  propertySchema: Property[];
  defaultStrategy: Record<string, unknown>;
  autoModeConfig: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export default function Templates() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Template | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const fetchTemplates = async () => {
    try {
      const res = await fetch("/api/templates");
      const data = await res.json();
      setTemplates(data.templates || []);
    } catch {
      console.error("Failed to fetch templates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleSave = async (template: Partial<Template>) => {
    const url = template.id ? `/api/templates/${template.id}` : "/api/templates";
    const method = template.id ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(template),
      });
      if (res.ok) {
        setShowForm(false);
        setEditing(null);
        fetchTemplates();
      }
    } catch {
      console.error("Failed to save template");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await fetch(`/api/templates/${id}`, { method: "DELETE" });
      fetchTemplates();
    } catch {
      console.error("Failed to delete template");
    }
    setDeleteTarget(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className={`p-3 ${isDark ? "bg-purple-600/20" : "bg-purple-100"} rounded-xl`}>
            <Box className="w-6 h-6 text-purple-400" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>模板管理</h1>
            <p className={`text-sm mt-1 ${isDark ? "text-slate-400" : "text-gray-500"}`}>创建设备模板，定义属性与上报频率</p>
          </div>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          新建模板
        </button>
      </div>

      {/* Template List */}
      <div className="grid gap-4">
        {templates.length === 0 ? (
          <div className={`${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} rounded-xl border p-12 text-center`}>
            <Box className={`w-12 h-12 mx-auto mb-4 ${isDark ? "text-slate-600" : "text-gray-300"}`} />
            <p className={isDark ? "text-slate-400" : "text-gray-500"}>暂无模板</p>
            <p className={`text-sm mt-1 ${isDark ? "text-slate-500" : "text-gray-400"}`}>点击"新建模板"开始创建</p>
          </div>
        ) : (
          templates.map((t) => (
            <div
              key={t.id}
              className={`${isDark ? "bg-slate-900 border-slate-800 hover:border-slate-700" : "bg-white border-gray-200 hover:border-gray-300"} rounded-xl border p-5 transition-colors`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-600/30 to-blue-600/30 flex items-center justify-center">
                    <span className="text-lg font-bold text-purple-400">
                      {t.deviceType.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <h3 className={`font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>{t.name}</h3>
                    <p className={`text-sm ${isDark ? "text-slate-400" : "text-gray-500"}`}>
                      {t.deviceType} · {t.propertySchema.length} 个属性
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setEditing(t);
                      setShowForm(true);
                    }}
                    className={`p-2 ${isDark ? "text-slate-400 hover:text-white hover:bg-slate-800" : "text-gray-400 hover:text-gray-900 hover:bg-gray-100"} rounded-lg transition-colors`}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(t.id)}
                    className={`p-2 ${isDark ? "text-slate-400 hover:text-red-400 hover:bg-slate-800" : "text-gray-400 hover:text-red-500 hover:bg-gray-100"} rounded-lg transition-colors`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className={`mt-3 flex flex-wrap gap-4 text-xs ${isDark ? "text-slate-500" : "text-gray-400"}`}>
                <span>上报: {t.reportIntervalMs}ms</span>
                <span>心跳: {t.heartbeatIntervalMs}ms</span>
                <span className="font-mono text-cyan-400/70">{t.topicBusiness}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Edit/Create Modal */}
      {showForm && (
        <TemplateForm
          template={editing}
          onSave={handleSave}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      {deleteTarget !== null && (
        <ConfirmDialog
          title="删除模板"
          message="确定删除此模板？关联的实例也会被删除。"
          confirmText="删除"
          variant="danger"
          onConfirm={() => handleDelete(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

function TemplateForm({
  template,
  onSave,
  onClose,
}: {
  template: Template | null;
  onSave: (t: Partial<Template>) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<Partial<Template>>(
    template || {
      name: "",
      deviceType: "",
      topicBusiness: "device/${deviceId}/telemetry",
      topicControl: "device/${deviceId}/command",
      topicHeartbeat: "device/${deviceId}/heartbeat",
      reportIntervalMs: 5000,
      heartbeatIntervalMs: 30000,
      propertySchema: [],
      defaultStrategy: {},
      autoModeConfig: {},
    }
  );
  const [error, setError] = useState("");
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const handleSubmit = () => {
    if (!form.name?.trim()) return setError("模板名称不能为空");
    if (!form.deviceType?.trim()) return setError("设备类型不能为空");
    if (!form.topicBusiness?.includes("${deviceId}"))
      return setError("业务Topic必须包含${deviceId}");
    setError("");
    onSave(form);
  };

  const addProperty = () => {
    const props = [...(form.propertySchema || [])];
    props.push({ name: "", type: "number", defaultValue: 0, allowCommandOverride: true });
    setForm({ ...form, propertySchema: props });
  };

  const updateProperty = (idx: number, field: keyof Property, value: unknown) => {
    const props = [...(form.propertySchema || [])];
    props[idx] = { ...props[idx], [field]: value };
    setForm({ ...form, propertySchema: props });
  };

  const removeProperty = (idx: number) => {
    const props = [...(form.propertySchema || [])];
    props.splice(idx, 1);
    setForm({ ...form, propertySchema: props });
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className={`${isDark ? "bg-slate-900 border-slate-700" : "bg-white border-gray-200"} rounded-2xl border w-full max-w-2xl max-h-[90vh] overflow-auto`}>
        <div className={`sticky top-0 ${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} border-b p-5 flex items-center justify-between`}>
          <h2 className={`text-lg font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>
            {template ? "编辑模板" : "新建模板"}
          </h2>
          <button onClick={onClose} className={`p-1.5 ${isDark ? "hover:bg-slate-800 text-slate-400" : "hover:bg-gray-100 text-gray-400"} rounded-lg`}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-red-600/20 border border-red-600/30 text-red-400 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>模板名称</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2 focus:outline-none focus:border-purple-500`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>设备类型</label>
              <input
                type="text"
                value={form.deviceType}
                onChange={(e) => setForm({ ...form, deviceType: e.target.value })}
                className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2 focus:outline-none focus:border-purple-500`}
              />
            </div>
          </div>

          <div>
            <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>业务 Topic</label>
            <input
              type="text"
              value={form.topicBusiness}
              onChange={(e) => setForm({ ...form, topicBusiness: e.target.value })}
              className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2 font-mono text-sm focus:outline-none focus:border-purple-500`}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>控制 Topic</label>
              <input
                type="text"
                value={form.topicControl}
                onChange={(e) => setForm({ ...form, topicControl: e.target.value })}
                className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2 font-mono text-sm focus:outline-none focus:border-purple-500`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>心跳 Topic</label>
              <input
                type="text"
                value={form.topicHeartbeat}
                onChange={(e) => setForm({ ...form, topicHeartbeat: e.target.value })}
                className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2 font-mono text-sm focus:outline-none focus:border-purple-500`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>上报间隔 (ms)</label>
              <input
                type="number"
                value={form.reportIntervalMs}
                onChange={(e) => setForm({ ...form, reportIntervalMs: parseInt(e.target.value) || 0 })}
                className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2 focus:outline-none focus:border-purple-500`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>心跳间隔 (ms)</label>
              <input
                type="number"
                value={form.heartbeatIntervalMs}
                onChange={(e) => setForm({ ...form, heartbeatIntervalMs: parseInt(e.target.value) || 0 })}
                className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2 focus:outline-none focus:border-purple-500`}
              />
            </div>
          </div>

          {/* Properties */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className={`block text-sm font-medium ${isDark ? "text-slate-300" : "text-gray-700"}`}>属性字段</label>
              <button
                onClick={addProperty}
                className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> 添加字段
              </button>
            </div>
            <div className="space-y-2">
              {(form.propertySchema || []).map((prop, idx) => (
                <div key={idx} className={`flex gap-2 items-center ${isDark ? "bg-slate-800" : "bg-gray-50"} rounded-lg p-3`}>
                  <input
                    type="text"
                    placeholder="字段名"
                    value={prop.name}
                    onChange={(e) => updateProperty(idx, "name", e.target.value)}
                    className={`flex-1 ${isDark ? "bg-slate-700 border-slate-600 text-white" : "bg-white border-gray-200 text-gray-900"} border rounded px-3 py-1.5 text-sm focus:outline-none focus:border-purple-500`}
                  />
                  <select
                    value={prop.type}
                    onChange={(e) => updateProperty(idx, "type", e.target.value)}
                    className={`${isDark ? "bg-slate-700 border-slate-600 text-white" : "bg-white border-gray-200 text-gray-900"} border rounded px-3 py-1.5 text-sm focus:outline-none`}
                  >
                    <option value="number">数字</option>
                    <option value="boolean">布尔</option>
                    <option value="string">字符串</option>
                  </select>
                  <button
                    onClick={() => removeProperty(idx)}
                    className={`p-1 ${isDark ? "text-slate-500 hover:text-red-400" : "text-gray-400 hover:text-red-500"}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {(form.propertySchema || []).length === 0 && (
                <p className={`text-xs text-center py-4 ${isDark ? "text-slate-500" : "text-gray-400"}`}>暂无属性字段</p>
              )}
            </div>
          </div>
        </div>

        <div className={`sticky bottom-0 ${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} border-t p-5 flex justify-end gap-3`}>
          <button
            onClick={onClose}
            className={`px-5 py-2 ${isDark ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"} transition-colors`}
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            className="flex items-center gap-2 px-6 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg font-medium transition-colors"
          >
            <Save className="w-4 h-4" />
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
