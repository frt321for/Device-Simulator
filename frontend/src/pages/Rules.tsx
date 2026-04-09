import { useState, useEffect } from "react";
import { Plus, Edit2, Trash2, Zap, Save, X, ToggleLeft, ToggleRight } from "lucide-react";
import ConfirmDialog from "../components/ConfirmDialog";
import { useTheme } from "../context/ThemeContext";

interface Rule {
  id: number;
  name: string;
  ruleType: "control" | "physical";
  sourceDeviceId: string;
  targetDeviceId: string;
  condition: { field: string; operator: string; value: unknown };
  action: { command: Record<string, unknown> };
  cooldownMs: number;
  enabled: boolean;
}

const operators = [
  { value: "gte", label: "≥" },
  { value: "lte", label: "≤" },
  { value: "gt", label: ">" },
  { value: "lt", label: "<" },
  { value: "eq", label: "=" },
  { value: "neq", label: "≠" },
];

export default function Rules() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Rule | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [filterType, setFilterType] = useState<string>("all");
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const fetchRules = async () => {
    try {
      const url = filterType === "all" ? "/api/rules" : `/api/rules?ruleType=${filterType}`;
      const res = await fetch(url);
      const data = await res.json();
      setRules(data.rules || []);
    } catch {
      console.error("Failed to fetch rules");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRules();
  }, [filterType]);

  const handleSave = async (rule: Partial<Rule>) => {
    const url = rule.id ? `/api/rules/${rule.id}` : "/api/rules";
    const method = rule.id ? "PUT" : "POST";
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rule),
      });
      if (res.ok) {
        setShowForm(false);
        setEditing(null);
        fetchRules();
      }
    } catch {
      console.error("Failed to save rule");
    }
  };

  const toggleEnabled = async (id: number, enabled: boolean) => {
    await fetch(`/api/rules/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
    fetchRules();
  };

  const handleDelete = async (id: number) => {
    try {
      await fetch(`/api/rules/${id}`, { method: "DELETE" });
      fetchRules();
    } catch {
      console.error("Failed to delete rule");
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
          <div className={`p-3 ${isDark ? "bg-amber-600/20" : "bg-amber-100"} rounded-xl`}>
            <Zap className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>规则配置</h1>
            <p className={`text-sm mt-1 ${isDark ? "text-slate-400" : "text-gray-500"}`}>配置控制规则与物理反应规则</p>
          </div>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          新建规则
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-6">
        {[
          { value: "all", label: "全部" },
          { value: "control", label: "控制规则" },
          { value: "physical", label: "物理反应" },
        ].map((tab) => (
          <button
            key={tab.value}
            onClick={() => setFilterType(tab.value)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              filterType === tab.value
                ? isDark
                  ? "bg-amber-600/20 text-amber-400 border border-amber-600/30"
                  : "bg-amber-50 text-amber-600 border border-amber-200"
                : isDark
                  ? "bg-slate-900 text-slate-400 border border-slate-800 hover:border-slate-700"
                  : "bg-white text-gray-500 border border-gray-200 hover:border-gray-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Rule List */}
      <div className="space-y-3">
        {rules.length === 0 ? (
          <div className={`${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} rounded-xl border p-12 text-center`}>
            <Zap className={`w-12 h-12 mx-auto mb-4 ${isDark ? "text-slate-600" : "text-gray-300"}`} />
            <p className={isDark ? "text-slate-400" : "text-gray-500"}>暂无规则</p>
          </div>
        ) : (
          rules.map((rule) => (
            <div
              key={rule.id}
              className={`${isDark ? "border-slate-800 hover:border-slate-700" : "border-gray-200 hover:border-gray-300"} rounded-xl border p-5 transition-colors ${
                rule.enabled ? "" : "opacity-50"
              } ${isDark ? "bg-slate-900" : "bg-white"}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4 flex-1">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      rule.ruleType === "control"
                        ? isDark ? "bg-blue-600/20" : "bg-blue-100"
                        : isDark ? "bg-orange-600/20" : "bg-orange-100"
                    }`}
                  >
                    <Zap
                      className={`w-5 h-5 ${
                        rule.ruleType === "control" ? "text-blue-400" : "text-orange-400"
                      }`}
                    />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <h3 className={`font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>{rule.name}</h3>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${
                          rule.ruleType === "control"
                            ? "bg-blue-600/20 text-blue-400"
                            : "bg-orange-600/20 text-orange-400"
                        }`}
                      >
                        {rule.ruleType === "control" ? "控制" : "物理反应"}
                      </span>
                    </div>
                    <p className={`text-sm mt-1 ${isDark ? "text-slate-400" : "text-gray-500"}`}>
                      <span className="font-mono text-cyan-400">{rule.sourceDeviceId}</span>
                      <span className={`mx-2 ${isDark ? "text-slate-600" : "text-gray-300"}`}>→</span>
                      <span className="font-mono text-cyan-400">{rule.targetDeviceId}</span>
                      <span className={`mx-2 ${isDark ? "text-slate-600" : "text-gray-300"}`}>|</span>
                      {rule.condition.field} {operators.find((o) => o.value === rule.condition.operator)?.label}{" "}
                      {String(rule.condition.value)}
                      <span className={`mx-2 ${isDark ? "text-slate-600" : "text-gray-300"}`}>→</span>
                      {JSON.stringify(rule.action.command)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleEnabled(rule.id, !rule.enabled)}
                    className="p-1.5 text-slate-400 hover:text-white"
                  >
                    {rule.enabled ? (
                      <ToggleRight className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <ToggleLeft className="w-5 h-5 text-slate-600" />
                    )}
                  </button>
                  <button
                    onClick={() => {
                      setEditing(rule);
                      setShowForm(true);
                    }}
                    className={`p-1.5 ${isDark ? "text-slate-400 hover:text-white hover:bg-slate-800" : "text-gray-400 hover:text-gray-900 hover:bg-gray-100"} rounded`}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(rule.id)}
                    className={`p-1.5 ${isDark ? "text-slate-400 hover:text-red-400 hover:bg-slate-800" : "text-gray-400 hover:text-red-500 hover:bg-gray-100"} rounded`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className={`mt-2 text-xs ${isDark ? "text-slate-500" : "text-gray-400"}`}>
                冷却时间: {rule.cooldownMs}ms
              </div>
            </div>
          ))
        )}
      </div>

      {showForm && (
        <RuleForm
          rule={editing}
          onSave={handleSave}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      {deleteTarget !== null && (
        <ConfirmDialog
          title="删除规则"
          message="确定删除此规则？"
          confirmText="删除"
          variant="danger"
          onConfirm={() => handleDelete(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

function RuleForm({
  rule,
  onSave,
  onClose,
}: {
  rule: Rule | null;
  onSave: (r: Partial<Rule>) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<Partial<Rule>>(
    rule || {
      name: "",
      ruleType: "control",
      sourceDeviceId: "",
      targetDeviceId: "",
      condition: { field: "", operator: "gte", value: 0 },
      action: { command: {} },
      cooldownMs: 5000,
      enabled: true,
    }
  );
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const handleSubmit = () => {
    if (!form.name?.trim() || !form.sourceDeviceId || !form.targetDeviceId) return;
    onSave(form);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className={`${isDark ? "bg-slate-900 border-slate-700" : "bg-white border-gray-200"} rounded-2xl border w-full max-w-lg max-h-[90vh] overflow-auto`}>
        <div className={`sticky top-0 ${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} border-b p-5 flex items-center justify-between`}>
          <h2 className={`text-lg font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>{rule ? "编辑规则" : "新建规则"}</h2>
          <button onClick={onClose} className={`p-1.5 ${isDark ? "hover:bg-slate-800 text-slate-400" : "hover:bg-gray-100 text-gray-400"} rounded-lg`}>
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>规则名称</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2 focus:outline-none focus:border-amber-500`}
            />
          </div>
          <div>
            <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>规则类型</label>
            <div className="flex gap-2">
              <button
                onClick={() => setForm({ ...form, ruleType: "control" })}
                className={`flex-1 py-2 rounded-lg text-sm transition-colors ${
                  form.ruleType === "control"
                    ? isDark
                      ? "bg-blue-600/20 text-blue-400 border border-blue-600/30"
                      : "bg-blue-50 text-blue-600 border border-blue-200"
                    : isDark
                      ? "bg-slate-800 text-slate-400 border border-slate-700"
                      : "bg-gray-50 text-gray-500 border border-gray-200"
                }`}
              >
                控制规则
              </button>
              <button
                onClick={() => setForm({ ...form, ruleType: "physical" })}
                className={`flex-1 py-2 rounded-lg text-sm transition-colors ${
                  form.ruleType === "physical"
                    ? isDark
                      ? "bg-orange-600/20 text-orange-400 border border-orange-600/30"
                      : "bg-orange-50 text-orange-600 border border-orange-200"
                    : isDark
                      ? "bg-slate-800 text-slate-400 border border-slate-700"
                      : "bg-gray-50 text-gray-500 border border-gray-200"
                }`}
              >
                物理反应
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>源设备</label>
              <input
                type="text"
                value={form.sourceDeviceId}
                onChange={(e) => setForm({ ...form, sourceDeviceId: e.target.value })}
                className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2 font-mono text-sm focus:outline-none focus:border-amber-500`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>目标设备</label>
              <input
                type="text"
                value={form.targetDeviceId}
                onChange={(e) => setForm({ ...form, targetDeviceId: e.target.value })}
                className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2 font-mono text-sm focus:outline-none focus:border-amber-500`}
              />
            </div>
          </div>
          <div className={`${isDark ? "bg-slate-800" : "bg-gray-50"} rounded-lg p-4`}>
            <p className={`text-xs mb-2 ${isDark ? "text-slate-500" : "text-gray-400"}`}>条件</p>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="字段名"
                value={form.condition?.field || ""}
                onChange={(e) =>
                  setForm({ ...form, condition: { ...form.condition!, field: e.target.value } })
                }
                className={`flex-1 ${isDark ? "bg-slate-700 border-slate-600 text-white" : "bg-white border-gray-200 text-gray-900"} border rounded px-3 py-1.5 text-sm focus:outline-none`}
              />
              <select
                value={form.condition?.operator || "gte"}
                onChange={(e) =>
                  setForm({
                    ...form,
                    condition: { ...form.condition!, operator: e.target.value },
                  })
                }
                className={`${isDark ? "bg-slate-700 border-slate-600 text-white" : "bg-white border-gray-200 text-gray-900"} border rounded px-3 py-1.5 text-sm focus:outline-none`}
              >
                {operators.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="值"
                value={String(form.condition?.value || "")}
                onChange={(e) =>
                  setForm({
                    ...form,
                    condition: {
                      ...form.condition!,
                      value: parseFloat(e.target.value) || 0,
                    },
                  })
                }
                className={`w-24 ${isDark ? "bg-slate-700 border-slate-600 text-white" : "bg-white border-gray-200 text-gray-900"} border rounded px-3 py-1.5 text-sm focus:outline-none`}
              />
            </div>
          </div>
          <div className={`${isDark ? "bg-slate-800" : "bg-gray-50"} rounded-lg p-4`}>
            <p className={`text-xs mb-2 ${isDark ? "text-slate-500" : "text-gray-400"}`}>动作 (JSON命令)</p>
            <textarea
              value={JSON.stringify(form.action?.command || {}, null, 2)}
              onChange={(e) => {
                try {
                  setForm({
                    ...form,
                    action: { command: JSON.parse(e.target.value) },
                  });
                } catch {}
              }}
              className={`w-full ${isDark ? "bg-slate-700 border-slate-600 text-white" : "bg-white border-gray-200 text-gray-900"} border rounded px-3 py-2 text-sm font-mono focus:outline-none h-20 resize-none`}
            />
          </div>
          <div>
            <label className={`block text-sm font-medium mb-1 ${isDark ? "text-slate-300" : "text-gray-700"}`}>冷却时间 (ms)</label>
            <input
              type="number"
              value={form.cooldownMs}
              onChange={(e) => setForm({ ...form, cooldownMs: parseInt(e.target.value) || 0 })}
              className={`w-full ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-gray-50 border-gray-200 text-gray-900"} border rounded-lg px-4 py-2 focus:outline-none focus:border-amber-500`}
            />
          </div>
        </div>
        <div className={`sticky bottom-0 ${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} border-t p-5 flex justify-end gap-3`}>
          <button onClick={onClose} className={`px-5 py-2 ${isDark ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"}`}>
            取消
          </button>
          <button
            onClick={handleSubmit}
            className="flex items-center gap-2 px-6 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-medium transition-colors"
          >
            <Save className="w-4 h-4" />
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
