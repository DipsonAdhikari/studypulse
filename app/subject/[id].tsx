import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { supabase } from '@/lib/supabase';

type SubjectDetail = {
  color: string;
  description: string | null;
  difficulty: string | null;
  exam_date: string | null;
  id: string;
  name: string;
};

const difficultyOptions = ['Easy', 'Medium', 'Hard'];

export default function SubjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const { colors } = usePreferences();
  const userId = session?.user.id;
  const [subject, setSubject] = useState<SubjectDetail | null>(null);
  const [examDate, setExamDate] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [description, setDescription] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [screenError, setScreenError] = useState('');
  const [message, setMessage] = useState('');

  const loadSubject = useCallback(async () => {
    if (!id || !userId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setScreenError('');

    const { data, error } = await supabase
      .from('subjects')
      .select('id,name,color,exam_date,difficulty,description')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    setIsLoading(false);

    if (error) {
      setScreenError(`${error.message}. If this mentions missing columns, run supabase/subjects_metadata.sql.`);
      return;
    }

    const loadedSubject = data as SubjectDetail;
    setSubject(loadedSubject);
    setExamDate(loadedSubject.exam_date ?? '');
    setDifficulty(loadedSubject.difficulty ?? 'Medium');
    setDescription(loadedSubject.description ?? '');
  }, [id, userId]);

  useEffect(() => {
    loadSubject();
  }, [loadSubject]);

  async function saveSubjectDetails() {
    if (!id || !userId) {
      return;
    }

    setIsSaving(true);
    setScreenError('');
    setMessage('');

    const { error } = await supabase
      .from('subjects')
      .update({
        description: description.trim() || null,
        difficulty,
        exam_date: examDate.trim() || null,
      })
      .eq('id', id)
      .eq('user_id', userId);

    setIsSaving(false);

    if (error) {
      setScreenError(error.message);
      return;
    }

    setMessage('Subject details saved.');
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={[styles.iconButton, { backgroundColor: colors.elevated }]}>
            <MaterialIcons name="arrow-back" size={22} color={colors.primary} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={[styles.title, { color: colors.text }]}>{subject?.name ?? 'Subject'}</Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>Exam date, difficulty, and study notes.</Text>
          </View>
        </View>

        {screenError ? (
          <View style={[styles.feedbackCard, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <MaterialIcons name="error-outline" size={20} color={colors.danger} />
            <Text style={[styles.feedbackText, { color: colors.danger }]}>{screenError}</Text>
          </View>
        ) : null}

        {message ? (
          <View style={[styles.feedbackCard, { backgroundColor: colors.successSoft, borderColor: colors.success }]}>
            <MaterialIcons name="check-circle" size={20} color={colors.success} />
            <Text style={[styles.feedbackText, { color: colors.success }]}>{message}</Text>
          </View>
        ) : null}

        {isLoading ? (
          <View style={[styles.card, styles.loadingCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.muted }]}>Loading subject...</Text>
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.subjectBanner}>
              <View style={[styles.subjectDot, { backgroundColor: subject?.color ?? colors.primary }]} />
              <View style={styles.subjectBannerCopy}>
                <Text style={[styles.subjectName, { color: colors.text }]}>{subject?.name}</Text>
                <Text style={[styles.subjectMeta, { color: colors.muted }]}>
                  {examDate || 'No exam date'} · {difficulty}
                </Text>
              </View>
            </View>

            <Text style={[styles.inputLabel, { color: colors.muted }]}>Exam date</Text>
            <TextInput
              onChangeText={setExamDate}
              placeholder="2026-06-15"
              placeholderTextColor={colors.muted}
              style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
              value={examDate}
            />

            <Text style={[styles.inputLabel, { color: colors.muted }]}>Difficulty</Text>
            <View style={styles.chipRow}>
              {difficultyOptions.map((option) => (
                <Pressable
                  key={option}
                  onPress={() => setDifficulty(option)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: difficulty === option ? colors.primary : colors.background,
                      borderColor: colors.border,
                    },
                  ]}>
                  <Text style={[styles.chipText, { color: difficulty === option ? '#FFFFFF' : colors.text }]}>
                    {option}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.inputLabel, { color: colors.muted }]}>Description</Text>
            <TextInput
              multiline
              onChangeText={setDescription}
              placeholder="Add study notes, exam scope, or teacher reminders."
              placeholderTextColor={colors.muted}
              style={[
                styles.input,
                styles.textArea,
                { backgroundColor: colors.background, borderColor: colors.border, color: colors.text },
              ]}
              textAlignVertical="top"
              value={description}
            />

            <Pressable
              disabled={isSaving}
              onPress={saveSubjectDetails}
              style={[styles.primaryButton, { backgroundColor: isSaving ? colors.muted : colors.primary }]}>
              {isSaving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryButtonText}>Save subject</Text>}
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    padding: 20,
    paddingBottom: 100,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  iconButton: {
    alignItems: 'center',
    borderRadius: 16,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
    marginTop: 3,
  },
  feedbackCard: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
    padding: 12,
  },
  feedbackText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
  },
  loadingCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '700',
  },
  subjectBanner: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  subjectDot: {
    borderRadius: 18,
    height: 48,
    width: 48,
  },
  subjectBannerCopy: {
    flex: 1,
  },
  subjectName: {
    fontSize: 20,
    fontWeight: '900',
  },
  subjectMeta: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 4,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '900',
    marginBottom: 8,
    marginTop: 12,
    textTransform: 'uppercase',
  },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    fontSize: 15,
    fontWeight: '800',
    minHeight: 50,
    paddingHorizontal: 14,
  },
  textArea: {
    minHeight: 110,
    paddingTop: 14,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 14,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '900',
  },
  primaryButton: {
    alignItems: 'center',
    borderRadius: 18,
    justifyContent: 'center',
    marginTop: 18,
    minHeight: 52,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
});
