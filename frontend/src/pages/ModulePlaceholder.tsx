import React from 'react';
import { LucideIcon } from 'lucide-react';

interface ModulePlaceholderProps {
  title: string;
  phase: string;
  description: string;
  icon: LucideIcon;
}

export const ModulePlaceholder: React.FC<ModulePlaceholderProps> = ({
  title,
  phase,
  description,
  icon: Icon,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 rounded-2xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {phase} • FinTrack Personal Finance Management
          </p>
        </div>
      </div>

      <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-3">
        <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center mx-auto">
          <Icon className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white">{title} Module</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {description}
        </p>
        <div className="pt-2">
          <span className="inline-block px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 text-xs font-semibold">
            Scheduled for {phase}
          </span>
        </div>
      </div>
    </div>
  );
};
