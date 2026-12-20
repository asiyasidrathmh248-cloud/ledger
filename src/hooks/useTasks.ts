import { useCallback, useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Task, TaskPriority } from '../types';

export function useTasks(
  client: SupabaseClient | null,
  userId: string | null
) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    if (!client || !userId) {
      setTasks([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await client
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;
      setTasks((data ?? []) as Task[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load tasks.');
    } finally {
      setLoading(false);
    }
  }, [client, userId]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const addTask = useCallback(
    async (input: {
      title: string;
      due_date?: string | null;
      priority?: TaskPriority | null;
    }) => {
      if (!client || !userId) throw new Error('Not signed in.');
      const trimmed = input.title.trim();
      if (!trimmed) throw new Error('Task description cannot be empty.');

      const { data, error: insertError } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: trimmed,
          completed: false,
          completed_at: null,
          due_date: input.due_date || null,
          priority: input.priority || null,
        })
        .select('*')
        .single();

      if (insertError) throw insertError;
      const created = data as Task;
      setTasks((prev) => [created, ...prev]);
      return created;
    },
    [client, userId]
  );

  const toggleTask = useCallback(
    async (task: Task) => {
      if (!client || !userId) throw new Error('Not signed in.');
      const nextCompleted = !task.completed;
      const nextCompletedAt = nextCompleted ? new Date().toISOString() : null;

      // Optimistic UI update for crisp mobile responsiveness
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? { ...t, completed: nextCompleted, completed_at: nextCompletedAt }
            : t
        )
      );

      const { data, error: updateError } = await client
        .from('tasks')
        .update({
          completed: nextCompleted,
          completed_at: nextCompletedAt,
        })
        .eq('id', task.id)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (updateError) {
        // Revert on error
        setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
        throw updateError;
      }

      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? (data as Task) : t))
      );
      return data as Task;
    },
    [client, userId]
  );

  const updateTask = useCallback(
    async (
      id: string,
      patch: {
        title: string;
        due_date: string | null;
        priority: TaskPriority | null;
      }
    ) => {
      if (!client || !userId) throw new Error('Not signed in.');
      const trimmed = patch.title.trim();
      if (!trimmed) throw new Error('Task description cannot be empty.');

      const { data, error: updateError } = await client
        .from('tasks')
        .update({
          title: trimmed,
          due_date: patch.due_date || null,
          priority: patch.priority || null,
        })
        .eq('id', id)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (updateError) throw updateError;
      const updated = data as Task;
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      return updated;
    },
    [client, userId]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      if (!client || !userId) throw new Error('Not signed in.');
      const { error: deleteError } = await client
        .from('tasks')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);

      if (deleteError) throw deleteError;
      setTasks((prev) => prev.filter((t) => t.id !== id));
    },
    [client, userId]
  );

  const clearCompleted = useCallback(async () => {
    if (!client || !userId) throw new Error('Not signed in.');
    const { error: deleteError } = await client
      .from('tasks')
      .delete()
      .eq('user_id', userId)
      .eq('completed', true);

    if (deleteError) throw deleteError;
    setTasks((prev) => prev.filter((t) => !t.completed));
  }, [client, userId]);

  const pendingCount = tasks.filter((t) => !t.completed).length;
  const completedCount = tasks.length - pendingCount;

  return {
    tasks,
    pendingCount,
    completedCount,
    loading,
    error,
    refresh: fetchTasks,
    addTask,
    toggleTask,
    updateTask,
    deleteTask,
    clearCompleted,
  };
}
