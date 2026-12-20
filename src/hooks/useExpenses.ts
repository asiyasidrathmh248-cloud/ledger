import { useCallback, useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Expense, ExpenseCategory, ExpenseFormData } from '../types';
import { DEFAULT_EXPENSE_CATEGORIES } from '../lib/categories';

const RECEIPT_BUCKET = 'receipts';

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-60);
}

export function useExpenses(
  client: SupabaseClient | null,
  userId: string | null
) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    if (!client || !userId) {
      setExpenses([]);
      setCategories([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [catRes, expRes, settingsRes] = await Promise.all([
        client
          .from('expense_categories')
          .select('*')
          .eq('user_id', userId)
          .order('sort_order', { ascending: true })
          .order('name', { ascending: true }),
        client
          .from('expenses')
          .select('*')
          .eq('user_id', userId)
          .order('expense_date', { ascending: false })
          .order('created_at', { ascending: false }),
        client
          .from('user_settings')
          .select('categories_initialized')
          .eq('user_id', userId)
          .maybeSingle(),
      ]);

      if (catRes.error) throw catRes.error;
      if (expRes.error) throw expRes.error;

      let loadedCats = (catRes.data ?? []) as ExpenseCategory[];

      // Fallback one-time initialization if user existed before trigger was created.
      // Never re-seeds once categories_initialized is true.
      if (
        loadedCats.length === 0 &&
        settingsRes.data &&
        settingsRes.data.categories_initialized === false
      ) {
        const seedRows = DEFAULT_EXPENSE_CATEGORIES.map((name, i) => ({
          user_id: userId,
          name,
          sort_order: i + 1,
        }));
        const { data: seeded, error: seedError } = await client
          .from('expense_categories')
          .insert(seedRows)
          .select('*');
        if (!seedError && seeded) {
          loadedCats = seeded as ExpenseCategory[];
          await client
            .from('user_settings')
            .update({ categories_initialized: true })
            .eq('user_id', userId);
        }
      }

      const normalizedExpenses = ((expRes.data ?? []) as Expense[]).map((e) => ({
        ...e,
        amount: Number(e.amount),
      }));

      setCategories(loadedCats);
      setExpenses(normalizedExpenses);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load expense data.'
      );
    } finally {
      setLoading(false);
    }
  }, [client, userId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // --- Storage helpers ---
  const uploadReceipt = useCallback(
    async (
      expenseId: string,
      file: File
    ): Promise<{ path: string; name: string }> => {
      if (!client || !userId) throw new Error('Not signed in.');
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('Receipt file must be 10 MB or smaller.');
      }
      const safeName = sanitizeFileName(file.name || 'receipt.jpg');
      const path = `${userId}/${expenseId}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await client.storage
        .from(RECEIPT_BUCKET)
        .upload(path, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type || undefined,
        });
      if (uploadError) throw uploadError;
      return { path, name: file.name || safeName };
    },
    [client, userId]
  );

  const removeReceiptFile = useCallback(
    async (path: string | null) => {
      if (!client || !path) return;
      try {
        await client.storage.from(RECEIPT_BUCKET).remove([path]);
      } catch {
        // Non-fatal cleanup error
      }
    },
    [client]
  );

  const getReceiptSignedUrl = useCallback(
    async (path: string): Promise<string> => {
      if (!client) throw new Error('Not signed in.');
      const { data, error: urlError } = await client.storage
        .from(RECEIPT_BUCKET)
        .createSignedUrl(path, 300); // Valid for 5 minutes
      if (urlError || !data?.signedUrl) {
        throw urlError ?? new Error('Unable to generate receipt preview URL.');
      }
      return data.signedUrl;
    },
    [client]
  );

  // --- Expenses CRUD ---
  const addExpense = useCallback(
    async (form: ExpenseFormData) => {
      if (!client || !userId) throw new Error('Not signed in.');
      if (!(form.amount > 0)) throw new Error('Amount must be greater than 0.');

      const { data: inserted, error: insertError } = await client
        .from('expenses')
        .insert({
          user_id: userId,
          category_id: form.category_id,
          category_name_snapshot: form.category_name_snapshot || 'Uncategorized',
          amount: Number(form.amount.toFixed(2)),
          description: form.description.trim(),
          expense_date: form.expense_date,
          payment_method: form.payment_method,
          receipt_path: null,
          receipt_name: null,
        })
        .select('*')
        .single();

      if (insertError) throw insertError;
      let record = { ...(inserted as Expense), amount: Number(inserted.amount) };

      if (form.receipt_file) {
        const uploaded = await uploadReceipt(record.id, form.receipt_file);
        const { data: updated, error: patchError } = await client
          .from('expenses')
          .update({
            receipt_path: uploaded.path,
            receipt_name: uploaded.name,
          })
          .eq('id', record.id)
          .eq('user_id', userId)
          .select('*')
          .single();

        if (patchError) throw patchError;
        record = { ...(updated as Expense), amount: Number(updated.amount) };
      }

      setExpenses((prev) =>
        [record, ...prev].sort((a, b) =>
          b.expense_date.localeCompare(a.expense_date) ||
          b.created_at.localeCompare(a.created_at)
        )
      );
      return record;
    },
    [client, userId, uploadReceipt]
  );

  const updateExpense = useCallback(
    async (existing: Expense, form: ExpenseFormData) => {
      if (!client || !userId) throw new Error('Not signed in.');
      if (!(form.amount > 0)) throw new Error('Amount must be greater than 0.');

      let nextReceiptPath = existing.receipt_path;
      let nextReceiptName = existing.receipt_name;

      if (form.receipt_file) {
        const uploaded = await uploadReceipt(existing.id, form.receipt_file);
        if (existing.receipt_path) {
          await removeReceiptFile(existing.receipt_path);
        }
        nextReceiptPath = uploaded.path;
        nextReceiptName = uploaded.name;
      } else if (form.remove_receipt && existing.receipt_path) {
        await removeReceiptFile(existing.receipt_path);
        nextReceiptPath = null;
        nextReceiptName = null;
      }

      const { data: updated, error: updateError } = await client
        .from('expenses')
        .update({
          category_id: form.category_id,
          category_name_snapshot: form.category_name_snapshot || 'Uncategorized',
          amount: Number(form.amount.toFixed(2)),
          description: form.description.trim(),
          expense_date: form.expense_date,
          payment_method: form.payment_method,
          receipt_path: nextReceiptPath,
          receipt_name: nextReceiptName,
        })
        .eq('id', existing.id)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (updateError) throw updateError;
      const record = { ...(updated as Expense), amount: Number(updated.amount) };

      setExpenses((prev) =>
        prev
          .map((e) => (e.id === existing.id ? record : e))
          .sort(
            (a, b) =>
              b.expense_date.localeCompare(a.expense_date) ||
              b.created_at.localeCompare(a.created_at)
          )
      );
      return record;
    },
    [client, userId, uploadReceipt, removeReceiptFile]
  );

  const deleteExpense = useCallback(
    async (expense: Expense) => {
      if (!client || !userId) throw new Error('Not signed in.');
      const { error: deleteError } = await client
        .from('expenses')
        .delete()
        .eq('id', expense.id)
        .eq('user_id', userId);

      if (deleteError) throw deleteError;
      if (expense.receipt_path) {
        await removeReceiptFile(expense.receipt_path);
      }
      setExpenses((prev) => prev.filter((e) => e.id !== expense.id));
    },
    [client, userId, removeReceiptFile]
  );

  // --- Categories CRUD ---
  const addCategory = useCallback(
    async (name: string) => {
      if (!client || !userId) throw new Error('Not signed in.');
      const trimmed = name.trim();
      if (!trimmed) throw new Error('Category name cannot be empty.');
      const nextOrder =
        categories.reduce((max, c) => Math.max(max, c.sort_order), 0) + 1;

      const { data, error: insertError } = await client
        .from('expense_categories')
        .insert({ user_id: userId, name: trimmed, sort_order: nextOrder })
        .select('*')
        .single();

      if (insertError) {
        if (insertError.code === '23505') {
          throw new Error('A category with that name already exists.');
        }
        throw insertError;
      }
      const created = data as ExpenseCategory;
      setCategories((prev) => [...prev, created]);
      return created;
    },
    [client, userId, categories]
  );

  const renameCategory = useCallback(
    async (id: string, name: string) => {
      if (!client || !userId) throw new Error('Not signed in.');
      const trimmed = name.trim();
      if (!trimmed) throw new Error('Category name cannot be empty.');

      const { data, error: updateError } = await client
        .from('expense_categories')
        .update({ name: trimmed })
        .eq('id', id)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (updateError) {
        if (updateError.code === '23505') {
          throw new Error('A category with that name already exists.');
        }
        throw updateError;
      }

      const updated = data as ExpenseCategory;
      setCategories((prev) => prev.map((c) => (c.id === id ? updated : c)));
      // Keep local snapshot synced immediately (DB trigger handles persistence)
      setExpenses((prev) =>
        prev.map((e) =>
          e.category_id === id ? { ...e, category_name_snapshot: trimmed } : e
        )
      );
      return updated;
    },
    [client, userId]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      if (!client || !userId) throw new Error('Not signed in.');
      // DB FK is ON DELETE SET NULL so expense rows and category_name_snapshot stay intact.
      const { error: deleteError } = await client
        .from('expense_categories')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);

      if (deleteError) throw deleteError;
      setCategories((prev) => prev.filter((c) => c.id !== id));
      setExpenses((prev) =>
        prev.map((e) => (e.category_id === id ? { ...e, category_id: null } : e))
      );
    },
    [client, userId]
  );

  return {
    expenses,
    categories,
    loading,
    error,
    refresh: fetchAll,
    addExpense,
    updateExpense,
    deleteExpense,
    addCategory,
    renameCategory,
    deleteCategory,
    getReceiptSignedUrl,
  };
}
