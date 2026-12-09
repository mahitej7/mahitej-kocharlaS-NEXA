import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckSquare,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  TaskPriority,
  TaskViewFilter,
  WorkspaceTask,
} from '../types/workspace';
import { getLocalTodayString, isTaskOverdue } from '../services/storage';
import { ConfirmDialog } from './ConfirmDialog';

const TASK_CATEGORIES = ['Work', 'Study', 'Personal', 'Development'];

interface TaskManagerViewProps {
  tasks: WorkspaceTask[];
  onCreateTask: (
    task: Omit<WorkspaceTask, 'id' | 'createdAt' | 'updatedAt' | 'completed'>
  ) => void;
  onUpdateTask: (taskId: string, patch: Partial<WorkspaceTask>) => void;
  onToggleTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
}

export function TaskManagerView({
  tasks,
  onCreateTask,
  onUpdateTask,
  onToggleTask,
  onDeleteTask,
}: TaskManagerViewProps) {
  const [viewFilter, setViewFilter] = useState<TaskViewFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState(getLocalTodayString());
  const [category, setCategory] = useState('Work');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const today = getLocalTodayString();

  const totalCount = tasks.length;
  const completedCount = tasks.filter((t) => t.completed).length;
  const completionPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...tasks]
      .filter((task) => {
        if (viewFilter === 'today') {
          if (task.completed) return false;
          if (task.dueDate !== today && !isTaskOverdue(task.dueDate, task.completed)) {
            return false;
          }
        } else if (viewFilter === 'upcoming') {
          if (task.completed) return false;
          if (task.dueDate && task.dueDate < today) return false;
        } else if (viewFilter === 'completed') {
          if (!task.completed) return false;
        }

        if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
          return false;
        }
        if (categoryFilter !== 'all' && task.category !== categoryFilter) {
          return false;
        }
        if (q) {
          return (
            task.title.toLowerCase().includes(q) ||
            task.description.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [tasks, viewFilter, priorityFilter, categoryFilter, searchQuery, today]);

  const openCreateForm = () => {
    setEditingTaskId(null);
    setTitle('');
    setDescription('');
    setPriority('medium');
    setDueDate(today);
    setCategory('Work');
    setFormOpen(true);
  };

  const openEditForm = (task: WorkspaceTask) => {
    setEditingTaskId(task.id);
    setTitle(task.title);
    setDescription(task.description);
    setPriority(task.priority);
    setDueDate(task.dueDate);
    setCategory(task.category);
    setFormOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    if (editingTaskId) {
      onUpdateTask(editingTaskId, {
        title: trimmed,
        description: description.trim(),
        priority,
        dueDate,
        category,
      });
    } else {
      onCreateTask({
        title: trimmed,
        description: description.trim(),
        priority,
        dueDate,
        category,
      });
    }
    setFormOpen(false);
    setEditingTaskId(null);
  };

  const viewTabs: Array<{ id: TaskViewFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'today', label: 'Today' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'completed', label: 'Completed' },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6 dark:border-white/[0.08]">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#F4F5F7]">
            Tasks
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#9298A5]">
            Manage priorities, deadlines, and execution across your workspace.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#3B62F6] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#2F54E8] whitespace-nowrap shrink-0 dark:bg-[#6D8DFF] dark:text-[#08090B] dark:hover:bg-[#829EFF]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Task</span>
        </button>
      </div>

      {/* Linear Progress Indicator */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-white/[0.08] dark:bg-[#121419]">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-600 dark:text-[#9298A5]">
            Completion Rate
          </span>
          <span className="font-mono tabular-nums text-slate-900 dark:text-[#F4F5F7]">
            {completedCount} / {totalCount} completed · {completionPct}%
          </span>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.08]">
          <div
            className="h-full rounded-full bg-[#3B62F6] transition-[width] duration-300 dark:bg-[#6D8DFF]"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </div>

      {/* Create / Edit Task Drawer */}
      {formOpen && (
        <form
          onSubmit={handleSaveTask}
          className="rounded-xl border border-[#3B62F6]/35 bg-white p-5 shadow-sm dark:border-[#6D8DFF]/35 dark:bg-[#121419]"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#F4F5F7]">
              {editingTaskId ? 'Edit Task' : 'New Task'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-[#F4F5F7]"
              aria-label="Close task form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9298A5]">
                Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Ship authentication edge-case tests"
                className="min-h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#08090B] dark:text-[#F4F5F7] dark:focus:border-[#6D8DFF]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9298A5]">
                Notes (optional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Context or acceptance criteria..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#08090B] dark:text-[#F4F5F7] dark:focus:border-[#6D8DFF]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9298A5]">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="min-h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#08090B] dark:text-[#F4F5F7]"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9298A5]">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="min-h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#08090B] dark:text-[#F4F5F7]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9298A5]">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#08090B] dark:text-[#F4F5F7]"
              >
                {TASK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-9 rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-white/[0.08] dark:bg-[#191C23] dark:text-[#CBD5E1]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-9 rounded-lg bg-[#3B62F6] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#2F54E8] dark:bg-[#6D8DFF] dark:text-[#08090B]"
            >
              {editingTaskId ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      )}

      {/* Segmented Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-white/[0.08] dark:bg-[#121419]">
          {viewTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewFilter(tab.id)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-[#191C23] dark:text-[#F4F5F7]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#9298A5] dark:hover:text-[#F4F5F7]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-[#6B7280]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              className="min-h-8 rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#F4F5F7] dark:placeholder:text-[#6B7280]"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            aria-label="Filter by priority"
            className="min-h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#CBD5E1]"
          >
            <option value="all">All priorities</option>
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="min-h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#3B62F6] focus:outline-none dark:border-white/[0.08] dark:bg-[#121419] dark:text-[#CBD5E1]"
          >
            <option value="all">All categories</option>
            {TASK_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* High-Density Linear Task List */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-[#121419]">
        {filteredTasks.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <CheckSquare className="mx-auto h-7 w-7 text-slate-300 dark:text-[#555B66]" />
            <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-[#F4F5F7]">
              {tasks.length === 0 ? 'No tasks scheduled' : 'No matching tasks'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#9298A5]">
              {tasks.length === 0
                ? 'Add your first task to organize deadlines and daily priorities.'
                : 'Try changing the view tab or search filter.'}
            </p>
            {tasks.length === 0 && (
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#3B62F6] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#2F54E8] dark:bg-[#6D8DFF] dark:text-[#08090B]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create First Task</span>
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {filteredTasks.map((task) => {
              const overdue = isTaskOverdue(task.dueDate, task.completed);
              return (
                <li
                  key={task.id}
                  className={`group flex items-start justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50 dark:hover:bg-[#191C23] ${
                    overdue ? 'bg-red-500/[0.025]' : ''
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={
                        task.completed
                          ? `Mark "${task.title}" incomplete`
                          : `Mark "${task.title}" complete`
                      }
                      className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-colors ${
                        task.completed
                          ? 'border-[#3B62F6] bg-[#3B62F6] text-white dark:border-[#6D8DFF] dark:bg-[#6D8DFF] dark:text-[#08090B]'
                          : 'border-slate-300 text-transparent hover:border-[#6D8DFF] dark:border-white/20'
                      }`}
                    >
                      <Check className="h-3 w-3" />
                    </button>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          task.completed
                            ? 'text-slate-400 line-through dark:text-[#6B7280]'
                            : 'text-slate-900 dark:text-[#F4F5F7]'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-[#9298A5]">
                          {task.description}
                        </p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-[#6B7280]">
                        <span
                          className={`font-medium capitalize ${
                            task.priority === 'high'
                              ? 'text-amber-600 dark:text-amber-400'
                              : task.priority === 'medium'
                              ? 'text-[#3B62F6] dark:text-[#6D8DFF]'
                              : 'text-slate-500 dark:text-[#9298A5]'
                          }`}
                        >
                          {task.priority}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{task.category}</span>
                        {task.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                              <Calendar className="h-3 w-3" />
                              {task.dueDate}
                            </span>
                          </>
                        )}
                        {overdue && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-medium text-red-600 dark:text-red-400">
                              <AlertTriangle className="h-3 w-3" />
                              Overdue
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 opacity-80 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => openEditForm(task)}
                      aria-label={`Edit "${task.title}"`}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-800 dark:text-[#9298A5] dark:hover:bg-[#121419] dark:hover:text-[#F4F5F7]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(task.id)}
                      aria-label={`Delete "${task.title}"`}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-[#9298A5] dark:hover:bg-red-500/10 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this task?"
        description="This permanently removes the task from your workspace."
        confirmLabel="Delete Task"
        onConfirm={() => {
          if (deleteId) onDeleteTask(deleteId);
          setDeleteId(null);
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
