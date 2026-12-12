import { supabase } from '@/lib/supabase';

export type Todo = {
  completed_at: string | null;
  created_at: string;
  due_date: string | null;
  id: string;
  status: 'complete' | 'pending';
  title: string;
};

const columns = 'id,title,status,due_date,created_at,completed_at';

/** Open to-dos plus anything finished in the last 7 days. */
export async function fetchTodos(userId: string) {
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from('tasks')
    .select(columns)
    .eq('user_id', userId)
    .or(`status.neq.complete,completed_at.gte.${weekAgo}`)
    .order('due_date', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true });

  if (error) throw error;
  return ((data ?? []) as Todo[]).map((row) => ({ ...row, status: row.status === 'complete' ? 'complete' : 'pending' }) as Todo);
}

export async function addTodo(userId: string, title: string, dueDate: string | null) {
  const { data, error } = await supabase
    .from('tasks')
    .insert({ due_date: dueDate, priority: 'medium', status: 'pending', subject: '', title, user_id: userId })
    .select(columns)
    .single();

  if (error) throw error;
  return data as Todo;
}

export async function setTodoDone(userId: string, id: string, done: boolean) {
  const { error } = await supabase
    .from('tasks')
    .update({ completed_at: done ? new Date().toISOString() : null, status: done ? 'complete' : 'pending' })
    .eq('id', id)
    .eq('user_id', userId);

  if (error) throw error;
}

export async function updateTodo(userId: string, id: string, patch: { due_date?: string | null; title?: string }) {
  const { error } = await supabase.from('tasks').update(patch).eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

export async function deleteTodo(userId: string, id: string) {
  const { error } = await supabase.from('tasks').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}
