import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  FieldLabel,
  IconButton,
  LoadingState,
  TextField,
} from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Sheet } from '@/components/ui/sheet';
import { radius, spacing, subjectColorOptions } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { LoadOptions, useFocusRefresh } from '@/hooks/use-focus-refresh';
import { confirmAction } from '@/lib/confirm';
import { addDays, daysUntil, formatCountdown, formatMinutes } from '@/lib/date';
import { supabase } from '@/lib/supabase';

type SubjectRow = {
  color: string;
  difficulty?: string | null;
  exam_date?: string | null;
  id: string;
  name: string;
};

type SubjectFormState = { color: string; name: string };

export default function SubjectsScreen() {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const userId = session?.user.id;
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [weeklyMinutes, setWeeklyMinutes] = useState<Map<string, number>>(new Map());
  const [openTasks, setOpenTasks] = useState<Map<string, number>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [screenError, setScreenError] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSheetVisible, setIsSheetVisible] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectRow | null>(null);
  const [form, setForm] = useState<SubjectFormState>({ color: subjectColorOptions[0], name: '' });

  const duplicateName = useMemo(
    () =>
      subjects.some(
        (subject) =>
          subject.id !== editingSubject?.id && subject.name.trim().toLowerCase() === form.name.trim().toLowerCase(),
      ),
    [editingSubject?.id, form.name, subjects],
  );
  const canSave = form.name.trim().length > 0 && !duplicateName && !isSaving;

  const fetchSubjects = useCallback(
    async (options?: LoadOptions) => {
      if (!userId) {
        setIsLoading(false);
        setScreenError('Log in to load your subjects.');
        return;
      }

      if (!options?.silent) {
        setIsLoading(true);
      }

      setScreenError('');

      const [subjectsResult, sessionsResult, tasksResult] = await Promise.all([
        supabase.from('subjects').select('*').eq('user_id', userId).order('name', { ascending: true }),
        supabase
          .from('focus_sessions')
          .select('subject_id,duration_minutes')
          .eq('user_id', userId)
          .eq('completed', true)
          .not('subject_id', 'is', null)
          .gte('started_at', addDays(new Date(), -7).toISOString()),
        supabase.from('tasks').select('subject_id,subject').eq('user_id', userId).neq('status', 'complete'),
      ]);

      setIsLoading(false);

      const error = subjectsResult.error ?? sessionsResult.error ?? tasksResult.error;

      if (error) {
        setScreenError(error.message);
        return;
      }

      const loadedSubjects = (subjectsResult.data ?? []) as SubjectRow[];
      const minutes = new Map<string, number>();
      (sessionsResult.data ?? []).forEach((row) => {
        const id = row.subject_id as string;
        minutes.set(id, (minutes.get(id) ?? 0) + (row.duration_minutes as number));
      });

      const idByName = new Map(loadedSubjects.map((subject) => [subject.name.trim().toLowerCase(), subject.id]));
      const tasksPerSubject = new Map<string, number>();
      (tasksResult.data ?? []).forEach((row) => {
        const id = (row.subject_id as string | null) ?? idByName.get(String(row.subject ?? '').trim().toLowerCase());

        if (id) {
          tasksPerSubject.set(id, (tasksPerSubject.get(id) ?? 0) + 1);
        }
      });

      setSubjects(loadedSubjects);
      setWeeklyMinutes(minutes);
      setOpenTasks(tasksPerSubject);
    },
    [userId],
  );

  useFocusRefresh(fetchSubjects);

  function openCreateSheet() {
    setEditingSubject(null);
    setForm({ color: subjectColorOptions[subjects.length % subjectColorOptions.length], name: '' });
    setFormError('');
    setIsSheetVisible(true);
  }

  function openEditSheet(subject: SubjectRow) {
    setEditingSubject(subject);
    setForm({ color: subject.color, name: subject.name });
    setFormError('');
    setIsSheetVisible(true);
  }

  function closeSheet() {
    if (!isSaving) {
      setIsSheetVisible(false);
    }
  }

  async function saveSubject() {
    if (!canSave || !userId) {
      return;
    }

    setIsSaving(true);
    setFormError('');

    const payload = { color: form.color, name: form.name.trim() };
    const request = editingSubject
      ? supabase.from('subjects').update(payload).eq('id', editingSubject.id).eq('user_id', userId)
      : supabase.from('subjects').insert({ ...payload, user_id: userId });
    const { data, error } = await request.select('*').single();

    setIsSaving(false);

    if (error) {
      setFormError(error.message);
      return;
    }

    const saved = data as SubjectRow;
    setSubjects((current) =>
      (editingSubject ? current.map((item) => (item.id === saved.id ? saved : item)) : [...current, saved]).sort(
        (first, second) => first.name.localeCompare(second.name),
      ),
    );
    setIsSheetVisible(false);
  }

  async function deleteSubject(subject: SubjectRow) {
    if (!userId) {
      return;
    }

    const confirmed = await confirmAction({
      message: `"${subject.name}" will be removed. Tasks keep their subject name, but lose the link.`,
      title: 'Delete subject?',
    });

    if (!confirmed) {
      return;
    }

    setIsDeleting(true);
    const { error } = await supabase.from('subjects').delete().eq('id', subject.id).eq('user_id', userId);
    setIsDeleting(false);

    if (error) {
      setFormError(error.message);
      return;
    }

    setSubjects((current) => current.filter((item) => item.id !== subject.id));
    setIsSheetVisible(false);
  }

  return (
    <Screen onRefresh={() => fetchSubjects({ silent: true })}>
      <ScreenHeader
        left={
          <IconButton
            accessibilityLabel="Go back"
            icon="arrow-back"
            onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}
          />
        }
        right={<IconButton accessibilityLabel="Add subject" icon="add" onPress={openCreateSheet} tone="primary" />}
        subtitle={`${subjects.length} subject${subjects.length === 1 ? '' : 's'}`}
        title="Subjects"
      />

      {screenError ? <Banner actionLabel="Retry" message={screenError} onAction={() => fetchSubjects()} /> : null}

      {isLoading ? (
        <LoadingState text="Loading your subjects…" />
      ) : subjects.length === 0 ? (
        <EmptyState
          actionLabel="Add subject"
          icon="menu-book"
          onAction={openCreateSheet}
          text="Add your classes to organize tasks, focus time and exam dates."
          title="No subjects yet"
        />
      ) : (
        <View style={styles.list}>
          {subjects.map((subject) => {
            const examIn = daysUntil(subject.exam_date);
            const minutes = weeklyMinutes.get(subject.id) ?? 0;
            const taskCount = openTasks.get(subject.id) ?? 0;

            return (
              <Card
                key={subject.id}
                onPress={() => router.push({ params: { id: subject.id }, pathname: '/subject/[id]' })}
                style={styles.card}>
                <View style={[styles.colorStrip, { backgroundColor: subject.color }]} />
                <View style={styles.cardBody}>
                  <View style={styles.cardTop}>
                    <View style={[styles.badge, { backgroundColor: `${subject.color}22` }]}>
                      <Text style={[styles.badgeText, { color: subject.color }]}>
                        {subject.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.flex}>
                      <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
                        {subject.name}
                      </Text>
                      <Text style={[styles.meta, { color: colors.muted }]}>
                        {formatMinutes(minutes)} this week · {taskCount} open task{taskCount === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <IconButton
                      accessibilityLabel={`Edit ${subject.name}`}
                      icon="edit"
                      onPress={() => openEditSheet(subject)}
                      size={36}
                    />
                  </View>
                  <View style={styles.badges}>
                    {examIn !== null && examIn >= 0 ? (
                      <Badge
                        color={examIn <= 7 ? colors.danger : colors.warning}
                        icon="school"
                        label={`Exam ${formatCountdown(subject.exam_date)}`}
                      />
                    ) : (
                      <Badge color={colors.muted} icon="event-busy" label="No exam date" />
                    )}
                    {subject.difficulty ? (
                      <Badge color={colors.primary} icon="trending-up" label={subject.difficulty} />
                    ) : null}
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      )}

      <Sheet
        footer={
          <>
            {editingSubject ? (
              <Button
                icon="delete-outline"
                label="Delete"
                loading={isDeleting}
                onPress={() => deleteSubject(editingSubject)}
                variant="danger"
              />
            ) : null}
            <Button
              disabled={!canSave}
              label={editingSubject ? 'Save changes' : 'Add subject'}
              loading={isSaving}
              onPress={saveSubject}
              style={styles.flex}
            />
          </>
        }
        onClose={closeSheet}
        subtitle="Exam date and notes live on the subject page."
        title={editingSubject ? 'Edit subject' : 'New subject'}
        visible={isSheetVisible}>
        {formError ? <Banner message={formError} /> : null}
        <TextField
          autoFocus={!editingSubject}
          error={duplicateName ? 'You already have a subject with this name.' : undefined}
          label="Name"
          onChangeText={(name) => setForm((current) => ({ ...current, name }))}
          placeholder="Mathematics"
          value={form.name}
        />
        <FieldLabel text="Color" />
        <View style={styles.colorGrid}>
          {subjectColorOptions.map((color) => {
            const active = form.color.toLowerCase() === color.toLowerCase();

            return (
              <Pressable
                key={color}
                accessibilityLabel={`Color ${color}`}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setForm((current) => ({ ...current, color }))}
                style={[
                  styles.swatch,
                  { backgroundColor: color, borderColor: active ? colors.text : 'transparent' },
                ]}>
                {active ? <MaterialIcons color="#FFFFFF" name="check" size={20} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  list: {
    gap: spacing.md,
  },
  card: {
    flexDirection: 'row',
    overflow: 'hidden',
    padding: 0,
  },
  colorStrip: {
    width: 5,
  },
  cardBody: {
    flex: 1,
    padding: 14,
  },
  cardTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  badge: {
    alignItems: 'center',
    borderRadius: radius.md,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  badgeText: {
    fontSize: 18,
    fontWeight: '800',
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
  },
  meta: {
    fontSize: 13,
    marginTop: 2,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: spacing.md,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  swatch: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 3,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
});
