import { X, AlertTriangle } from "lucide-react";

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "danger" | "warning" | "info";
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  title,
  message,
  confirmText = "确认",
  cancelText = "取消",
  variant = "danger",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const variantStyles = {
    danger: {
      icon: "text-red-400",
      iconBg: "bg-red-600/20",
      btn: "bg-red-600 hover:bg-red-500",
    },
    warning: {
      icon: "text-amber-400",
      iconBg: "bg-amber-600/20",
      btn: "bg-amber-600 hover:bg-amber-500",
    },
    info: {
      icon: "text-blue-400",
      iconBg: "bg-blue-600/20",
      btn: "bg-blue-600 hover:bg-blue-500",
    },
  };

  const style = variantStyles[variant];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-2xl border border-slate-700 w-full max-w-sm">
        <div className="p-5">
          <div className="flex items-start gap-3">
            <div className={`p-2.5 rounded-xl ${style.iconBg} flex-shrink-0`}>
              <AlertTriangle className={`w-5 h-5 ${style.icon}`} />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-white">{title}</h3>
              <p className="text-sm text-slate-400 mt-1">{message}</p>
            </div>
          </div>
        </div>
        <div className="px-5 pb-5 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-slate-400 hover:text-white text-sm transition-colors"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className={`px-5 py-2 ${style.btn} text-white rounded-lg text-sm font-medium transition-colors`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
