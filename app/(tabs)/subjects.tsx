import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { supabase } from '@/lib/supabase';

type SubjectRow = {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at?: string;
};

type StudySubject = {
  id: string;
  name: string;
  color: string;
};

type SubjectFormState = {
  name: string;
  color: string;
};

type SubjectMutationPayload = {
  user_id?: string;
  name: string;
  color: string;
};

const subjectColumns = 'id,user_id,name,color,created_at';
const colorOptions = ['#2563EB', '#16A34A', '#DB2777', '#F59E0B', '#7C3AED', '#0891B2'];

const emptyForm: SubjectFormState = {
  name: '',
  color: colorOptions[0],
};

export default function SubjectsScreen() {
  const { session } = useAuth();
  const { colors } = usePreferences();
  const userId = session?.user.id;
  const [subjects, setSubjects] = useState<StudySubject[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [screenError, setScreenError] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [form, setForm] = useState<SubjectFormState>(emptyForm);

  const canSave = form.name.trim().length > 0 && !isSaving;

  const fetchSubjects = useCallback(async () => {
    if (!userId) {
      setIsLoading(false);
      setScreenError('Log in to load your subjects.');
      return;
    }

    setIsLoading(true);
    setScreenError('');

    const { data, error } = await supabase
      .from('subjects')
      .select(subjectColumns)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      setScreenError(error.message);
      setIsLoading(false);
      return;
    }

    setSubjects((data ?? []).map(mapSubjectRow));
    setIsLoading(false);
  }, [userId]);

  useEffect(() => {
    fetchSubjects();
  }, [fetchSubjects]);

  function openCreateModal() {
    setEditingSubjectId(null);
    setForm(emptyForm);
    setFormError('');
    setIsModalVisible(true);
  }

  function openEditModal(subject: StudySubject) {
    setEditingSubjectId(subject.id);
    setForm({
      name: subject.name,
      color: subject.color,
    });
    setFormError('');
    setIsModalVisible(true);
  }

  function closeModal() {
    if (isSaving) {
      return;
    }

    setIsModalVisible(false);
    setEditingSubjectId(null);
    setForm(emptyForm);
    setFormError('');
  }

  async function saveSubject() {
    if (!canSave || !userId) {
      return;
    }

    setIsSaving(true);
    setFormError('');
    setScreenError('');

    const payload = buildSubjectPayload(form, {
      user_id: userId,
      includeUserId: !editingSubjectId,
    });

    if (editingSubjectId) {
      const { data, error } = await supabase
        .from('subjects')
        .update(payload)
        .eq('id', editingSubjectId)
        .eq('user_id', userId)
        .select(subjectColumns)
        .single();

      setIsSaving(false);

      if (error) {
        setFormError(error.message);
        return;
      }

      setSubjects((currentSubjects) =>
        currentSubjects.map((subject) =>
          subject.id === editingSubjectId ? mapSubjectRow(data as SubjectRow) : subject,
        ),
      );
      closeModal();
      return;
    }

    const { data, error } = await supabase
      .from('subjects')
      .insert(payload)
      .select(subjectColumns)
      .single();

    setIsSaving(false);

    if (error) {
      setFormError(error.message);
      return;
    }

    setSubjects((currentSubjects) => [mapSubjectRow(data as SubjectRow), ...currentSubjects]);
    closeModal();
  }

  async function deleteSubject(subjectId: string) {
    if (!userId) {
      return;
    }

    setActiveSubjectId(subjectId);
    setScreenError('');
    setFormError('');

    const { error } = await supabase
      .from('subjects')
      .delete()
      .eq('id', subjectId)
      .eq('user_id', userId);

    setActiveSubjectId(null);

    if (error) {
      setScreenError(error.message);
      setFormError(error.message);
      return;
    }

    setSubjects((currentSubjects) =>
      currentSubjects.filter((subject) => subject.id !== subjectId),
    );

    if (editingSubjectId === subjectId) {
      closeModal();
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: colors.text }]}>Subjects</Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>Track your classes by color.</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable onPress={openCreateModal} style={[styles.addButton, { backgroundColor: colors.primary }]}>
              <MaterialIcons name="add" size={24} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        {screenError ? (
          <View style={[styles.errorCard, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <MaterialIcons name="error-outline" size={22} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>{screenError}</Text>
            <Pressable onPress={fetchSubjects} style={[styles.retryButton, { backgroundColor: colors.card }]}>
              <Text style={[styles.retryButtonText, { color: colors.danger }]}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {isLoading ? (
          <View style={[styles.loadingCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.muted }]}>Loading your subjects...</Text>
          </View>
        ) : subjects.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <MaterialIcons name="menu-book" size={30} color={colors.muted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No subjects yet</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>Add a class to organize tasks and focus sessions.</Text>
          </View>
        ) : (
          subjects.map((subject) => (
            <View key={subject.id} style={[styles.subjectCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.cardHeader}>
                <Pressable
                  onPress={() =>
                    router.push({ pathname: '/subject/[id]', params: { id: subject.id } })
                  }
                  style={styles.subjectNameRow}>
                  <View style={[styles.subjectBadge, { backgroundColor: subject.color }]}>
                    <MaterialIcons name="menu-book" size={20} color="#FFFFFF" />
                  </View>
                  <View style={styles.subjectCopy}>
                    <Text style={[styles.subjectName, { color: colors.text }]}>{subject.name}</Text>
                    <Text style={[styles.teacher, { color: colors.muted }]}>StudyPulse subject</Text>
                  </View>
                </Pressable>

                <View style={styles.actionRow}>
                  <Pressable onPress={() => openEditModal(subject)} style={[styles.iconButton, { backgroundColor: colors.elevated }]}>
                    <MaterialIcons name="edit" size={20} color={colors.primary} />
                  </Pressable>
                  <Pressable
                    disabled={activeSubjectId === subject.id}
                    onPress={() => deleteSubject(subject.id)}
                    style={[styles.iconButton, { backgroundColor: colors.elevated }]}>
                    {activeSubjectId === subject.id ? (
                      <ActivityIndicator color={colors.danger} size="small" />
                    ) : (
                      <MaterialIcons name="delete-outline" size={21} color={colors.danger} />
                    )}
                  </Pressable>
                </View>
              </View>

              <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                <View
                  style={[
                    styles.progressFill,
                    { backgroundColor: subject.color, width: '100%' },
                  ]}
                />
              </View>

              <View style={styles.cardFooter}>
                <View>
                  <Text style={[styles.footerLabel, { color: colors.muted }]}>Color</Text>
                  <Text style={[styles.footerValue, { color: colors.text }]}>{subject.color}</Text>
                </View>
                <View style={styles.hoursBox}>
                  <Text style={[styles.hoursValue, { color: colors.text }]}>Active</Text>
                  <Text style={[styles.hoursLabel, { color: colors.muted }]}>Subject</Text>
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal animationType="slide" transparent visible={isModalVisible} onRequestClose={closeModal}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {editingSubjectId ? 'Edit subject' : 'Add subject'}
                </Text>
                <Text style={[styles.modalSubtitle, { color: colors.muted }]}>Choose a name and a color.</Text>
              </View>
              <Pressable onPress={closeModal} style={[styles.closeButton, { backgroundColor: colors.elevated }]}>
                <MaterialIcons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>

            <Text style={[styles.inputLabel, { color: colors.muted }]}>Name</Text>
            <TextInput
              onChangeText={(name) => setForm((currentForm) => ({ ...currentForm, name }))}
              placeholder="Mathematics"
              placeholderTextColor={colors.muted}
              style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
              value={form.name}
            />

            <Text style={[styles.inputLabel, { color: colors.muted }]}>Color</Text>
            <View style={styles.colorGrid}>
              {colorOptions.map((color) => (
                <Pressable
                  key={color}
                  onPress={() => setForm((currentForm) => ({ ...currentForm, color }))}
                  style={[
                    styles.colorSwatch,
                    { backgroundColor: color },
                    form.color === color && styles.colorSwatchActive,
                  ]}>
                  {form.color === color ? (
                    <MaterialIcons name="check" size={20} color="#FFFFFF" />
                  ) : null}
                </Pressable>
              ))}
            </View>

            {formError ? <Text style={[styles.formErrorText, { color: colors.danger }]}>{formError}</Text> : null}

            <View style={styles.modalActions}>
              {editingSubjectId ? (
                <Pressable
                  disabled={activeSubjectId === editingSubjectId}
                  onPress={() => deleteSubject(editingSubjectId)}
                  style={[styles.deleteButton, { backgroundColor: colors.dangerSoft }]}>
                  <MaterialIcons name="delete-outline" size={20} color={colors.danger} />
                  <Text style={[styles.deleteButtonText, { color: colors.danger }]}>Delete</Text>
                </Pressable>
              ) : null}
              <Pressable
                disabled={!canSave}
                onPress={saveSubject}
                style={[styles.saveButton, { backgroundColor: canSave ? colors.primary : colors.muted }]}>
                {isSaving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {editingSubjectId ? 'Save subject' : 'Add subject'}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function mapSubjectRow(row: SubjectRow): StudySubject {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
  };
}

function buildSubjectPayload(
  form: SubjectFormState,
  options: { includeUserId: boolean; user_id: string },
): SubjectMutationPayload {
  const payload: SubjectMutationPayload = {
    name: form.name.trim(),
    color: form.color,
  };

  if (options.includeUserId) {
    payload.user_id = options.user_id;
  }

  return payload;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  container: {
    padding: 20,
    paddingBottom: 100,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  title: {
    color: '#0F172A',
    fontSize: 32,
    fontWeight: '800',
  },
  subtitle: {
    color: '#64748B',
    fontSize: 15,
    marginTop: 8,
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 8,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 10,
  },
  loadingCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    marginBottom: 14,
    padding: 18,
  },
  loadingText: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '700',
  },
  errorCard: {
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
    padding: 14,
  },
  errorText: {
    color: '#B91C1C',
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  retryButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  retryButtonText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '900',
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    padding: 28,
  },
  emptyTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '900',
    marginTop: 12,
  },
  emptyText: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 5,
    textAlign: 'center',
  },
  subjectCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 14,
    padding: 16,
  },
  cardHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  subjectNameRow: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    paddingRight: 12,
  },
  subjectBadge: {
    alignItems: 'center',
    borderRadius: 8,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  subjectCopy: {
    flex: 1,
  },
  subjectName: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '800',
  },
  teacher: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 3,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  progressTrack: {
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    height: 8,
    marginTop: 18,
    overflow: 'hidden',
  },
  progressFill: {
    borderRadius: 999,
    height: '100%',
  },
  cardFooter: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  footerLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  footerValue: {
    color: '#334155',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  hoursBox: {
    alignItems: 'flex-end',
  },
  hoursValue: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '900',
  },
  hoursLabel: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 3,
  },
  modalOverlay: {
    backgroundColor: 'rgba(15, 23, 42, 0.38)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    maxHeight: '92%',
    padding: 20,
  },
  modalHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#0F172A',
    fontSize: 24,
    fontWeight: '900',
  },
  modalSubtitle: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 4,
  },
  closeButton: {
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  inputLabel: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 8,
    marginTop: 12,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderRadius: 8,
    borderWidth: 1,
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '700',
    minHeight: 50,
    paddingHorizontal: 14,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorSwatch: {
    alignItems: 'center',
    borderColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 3,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  colorSwatchActive: {
    borderColor: '#0F172A',
  },
  formErrorText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
    marginTop: 14,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
    paddingBottom: 12,
  },
  deleteButton: {
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 7,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  deleteButtonText: {
    color: '#DC2626',
    fontSize: 15,
    fontWeight: '900',
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 8,
    flex: 1,
    minHeight: 52,
    justifyContent: 'center',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
});
