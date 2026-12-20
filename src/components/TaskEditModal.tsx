import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Task, TaskPriority } from '../types';

interface TaskEditModalProps {
  task: Task | null;
  onClose: () => void;
  onSave: (
    id: string,
    patch: { title: string; due_date: string | null; priority: TaskPriority | null }
  ) => Promise<void>;
}

export function TaskEditModal({ task, onClose, onSave }: TaskEditModalProps) {
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDueDate(task.due_date ?? '');
      setPriority(task.priority ?? '');
      setError(null);
    }
  }, [task]);

  if (!task) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a task description.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(task.id, {
        title: title.trim(),
        due_date: dueDate || null,
        priority: (priority || null) as TaskPriority | null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-edit-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form className="modal-sheet" onSubmit={handleSubmit}>
        <div className="modal-handle" />
        <div className="modal-header">
          <h3 id="task-edit-title" className="modal-title">
            Edit task
          </h3>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {error ? <div className="alert alert-error" role="alert">{error}</div> : null}

          <div className="field">
            <label className="field-label" htmlFor="edit-task-title">
              Description
            </label>
            <textarea
              id="edit-task-title"
              className="textarea"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What do you need to do?"
              autoFocus
            />
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="edit-task-due">
                Due date (optional)
              </label>
              <input
                id="edit-task-due"
                type="date"
                className="input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="edit-task-priority">
                Priority (optional)
              </label>
              <select
                id="edit-task-priority"
                className="select"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="">None</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            id="save-task-edit-btn"
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={saving}
          >
            {saving ? <span className="spinner spinner-sm spinner-white" /> : null}
            Save changes
          </button>
        </div>
      </form>
    </div>
  );
}
