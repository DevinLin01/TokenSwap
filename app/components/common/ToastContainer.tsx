/*
 * @Description: 全局toast通知容器
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-30 16:03:06
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-30 16:23:55
 */
// // components/ToastContainer.tsx
// "use client";

// import { useToast } from "@/lib/useToast";
// import { motion, AnimatePresence } from "framer-motion";
// import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from "lucide-react";

// const icons = {
//   success: <CheckCircle2 className="w-5 h-5" />,
//   error: <AlertCircle className="w-5 h-5" />,
//   warning: <AlertTriangle className="w-5 h-5" />,
//   info: <Info className="w-5 h-5" />,
// };

// export default function ToastContainer() {
//   const { toasts, removeToast } = useToast();

//   return (
//     <div className="fixed top-4 right-4 z-50 space-y-3 pointer-events-none">
//       <AnimatePresence>
//         {toasts.map((toast) => (
//           <motion.div
//             key={toast.id}
//             initial={{ opacity: 0, x: 100, scale: 0.9 }}
//             animate={{ opacity: 1, x: 0, scale: 1 }}
//             exit={{ opacity: 0, x: 100, scale: 0.9 }}
//             transition={{ duration: 0.3, ease: "easeOut" }}
//             className="pointer-events-auto"
//           >
//             <div
//               className={`
//                 flex items-start gap-3 p-4 rounded-xl shadow-lg backdrop-blur-xl
//                 border min-w-80 max-w-sm
//                 ${toast.type === "success" && "bg-green-50/90 border-green-200 dark:bg-green-900/20 dark:border-green-800"}
//                 ${toast.type === "error" && "bg-red-50/90 border-red-200 dark:bg-red-900/20 dark:border-red-800"}
//                 ${toast.type === "warning" && "bg-amber-50/90 border-amber-200 dark:bg-amber-900/20 dark:border-amber-800"}
//                 ${toast.type === "info" && "bg-blue-50/90 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800"}
//                 transition-all duration-200
//               `}
//             >
//               <div
//                 className={`
//                   mt-0.5 flex-shrink-0
//                   ${toast.type === "success" && "text-green-600 dark:text-green-400"}
//                   ${toast.type === "error" && "text-red-600 dark:text-red-400"}
//                   ${toast.type === "warning" && "text-amber-600 dark:text-amber-400"}
//                   ${toast.type === "info" && "text-blue-600 dark:text-blue-400"}
//                 `}
//               >
//                 {icons[toast.type]}
//               </div>

//               <div className="flex-1 min-w-0">
//                 <p className="font-semibold text-sm text-gray-900 dark:text-gray-100">
//                   {toast.title}
//                 </p>
//                 <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
//                   {toast.message}
//                 </p>
//               </div>

//               <button
//                 onClick={() => removeToast(toast.id)}
//                 className="ml-2 opacity-60 hover:opacity-100 transition-opacity"
//               >
//                 <X className="w-4 h-4 text-gray-500 dark:text-gray-400" />
//               </button>
//             </div>
//           </motion.div>
//         ))}
//       </AnimatePresence>
//     </div>
//   );
// }
// components/ToastContainer.tsx
"use client";

import { useToast } from "@/lib/useToast";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from "lucide-react";

const icons = {
  success: <CheckCircle2 className="w-5 h-5" />,
  error: <AlertCircle className="w-5 h-5" />,
  warning: <AlertTriangle className="w-5 h-5" />,
  info: <Info className="w-5 h-5" />,
};

export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  return (
    <div className="fixed inset-x-0 top-4 z-50 flex flex-col items-center pointer-events-none px-4">
      <AnimatePresence>
        {toasts.map((toast, index) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -100, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -50, scale: 0.9 }}
            transition={{
              duration: 0.4,
              delay: index * 0.1,
              ease: [0.25, 0.8, 0.25, 1],
            }}
            className="pointer-events-auto mb-3 w-full max-w-md"
          >
            <div
              className={`
                flex items-start gap-3 p-4 rounded-xl shadow-xl backdrop-blur-xl
                border transition-all duration-200
                ${toast.type === "success" && "bg-green-50/95 border-green-200 dark:bg-green-900/30 dark:border-green-700"}
                ${toast.type === "error" && "bg-red-50/95 border-red-200 dark:bg-red-900/30 dark:border-red-700"}
                ${toast.type === "warning" && "bg-amber-50/95 border-amber-200 dark:bg-amber-900/30 dark:border-amber-700"}
                ${toast.type === "info" && "bg-blue-50/95 border-blue-200 dark:bg-blue-900/30 dark:border-blue-700"}
              `}
            >
              <div
                className={`
                  mt-0.5 flex-shrink-0
                  ${toast.type === "success" && "text-green-600 dark:text-green-400"}
                  ${toast.type === "error" && "text-red-600 dark:text-red-400"}
                  ${toast.type === "warning" && "text-amber-600 dark:text-amber-400"}
                  ${toast.type === "info" && "text-blue-600 dark:text-blue-400"}
                `}
              >
                {icons[toast.type]}
              </div>

              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-gray-900 dark:text-gray-100">
                  {toast.title}
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                  {toast.message}
                </p>
              </div>

              <button
                onClick={() => removeToast(toast.id)}
                className="ml-2 opacity-60 hover:opacity-100 transition-opacity"
              >
                <X className="w-4 h-4 text-gray-500 dark:text-gray-400" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}