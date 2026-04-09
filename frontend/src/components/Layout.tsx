import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Settings,
  Box,
  Cpu,
  Zap,
  FileText,
  Activity,
  Sun,
  Moon,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";

const navItems = [
  { path: "/broker", label: "Broker 设置", icon: Settings },
  { path: "/templates", label: "模板管理", icon: Box },
  { path: "/instances", label: "实例管理", icon: Cpu },
  { path: "/rules", label: "规则配置", icon: Zap },
  { path: "/logs", label: "日志监控", icon: FileText },
  { path: "/monitor", label: "运行监控", icon: Activity },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { theme, toggleTheme } = useTheme();

  const isDark = theme === "dark";

  return (
    <div className={`flex h-screen transition-colors duration-300 ${isDark ? "bg-slate-950 text-slate-100" : "bg-gray-50 text-gray-900"}`}>
      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? "w-64" : "w-16"
        } ${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-gray-200"} border-r flex flex-col transition-all duration-300`}
      >
        <div className={`p-4 ${isDark ? "border-slate-800" : "border-gray-200"} border-b flex items-center justify-between`}>
          {sidebarOpen && (
            <h1 className="text-lg font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
              IoT Simulator
            </h1>
          )}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={`p-1.5 rounded-lg ${isDark ? "hover:bg-slate-800 text-slate-400 hover:text-white" : "hover:bg-gray-100 text-gray-500 hover:text-gray-900"} transition-colors`}
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d={sidebarOpen ? "M11 19l-7-7 7-7m8 14l-7-7 7-7" : "M13 5l7 7-7 7M5 5l7 7-7 7"}
              />
            </svg>
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 ${
                  isActive
                    ? isDark
                      ? "bg-blue-600/20 text-blue-400 border border-blue-600/30"
                      : "bg-blue-50 text-blue-600 border border-blue-200"
                    : isDark
                      ? "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                      : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                }`
              }
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {sidebarOpen && <span className="text-sm font-medium">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Theme toggle + Debug link */}
        <div className={`p-4 ${isDark ? "border-slate-800" : "border-gray-200"} border-t space-y-3`}>
          <button
            onClick={toggleTheme}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
              isDark
                ? "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"
            }`}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {sidebarOpen && (isDark ? "浅色模式" : "深色模式")}
          </button>
          <a
            href="/debug.html"
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center gap-2 text-xs ${isDark ? "text-slate-500 hover:text-slate-300" : "text-gray-400 hover:text-gray-600"} transition-colors`}
          >
            <span className={`w-2 h-2 rounded-full ${isDark ? "bg-amber-400" : "bg-amber-500"}`} />
            {sidebarOpen && "Debug Console"}
          </a>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
