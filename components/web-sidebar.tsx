import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Href, router } from 'expo-router';
import { TabList, TabSlot, Tabs, TabTrigger, TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { DockItem } from '@/components/dock';
import type { IconName } from '@/components/ui/primitives';
import { APP_NAME } from '@/constants/app';
import { usePreferences } from '@/contexts/preferences-context';
import { useProfile } from '@/contexts/profile-context';

const tabHrefs: Record<string, Href> = {
  habits: '/habits',
  index: '/',
  insights: '/insights',
  settings: '/settings',
  timer: '/timer',
};

const moreLinks: { href: Href; icon: IconName; label: string }[] = [
  { href: '/care', icon: 'spa', label: 'Self-care' },
  { href: '/todos', icon: 'checklist', label: 'To-dos' },
];

/**
 * Website on a wide screen only: the five tabs as a sidebar on the left instead of the
 * floating dock and swipe pager. The Android app never renders this.
 */
export function WebSidebarTabs({ items }: { items: DockItem[] }) {
  const { avatarUri, colors } = usePreferences();
  const { fullName } = useProfile();
  const name = fullName || 'You';

  return (
    <Tabs style={[styles.root, { backgroundColor: colors.background }]}>
      <TabList style={styles.sidebar}>
        <LinearGradient
          colors={['#6D28D9', '#4C1D95', '#2E1065']}
          end={{ x: 0.5, y: 1 }}
          start={{ x: 0.5, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.brand}>
          <Image cachePolicy="memory" source={require('@/assets/images/icon.png')} style={styles.brandIcon} />
          <Text style={styles.brandName}>{APP_NAME}</Text>
        </View>

        {items.map((item) => (
          <TabTrigger key={item.name} asChild href={tabHrefs[item.name]} name={item.name}>
            <SidebarItem icon={item.icon} iconActive={item.iconActive} label={item.label} />
          </TabTrigger>
        ))}

        <Text style={styles.sectionLabel}>More</Text>
        {moreLinks.map((link) => (
          <SidebarItem key={link.label} icon={link.icon} label={link.label} onPress={() => router.push(link.href)} />
        ))}

        <View style={styles.spacer} />
        <View style={styles.profile}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarLetter}>{name.charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <Text numberOfLines={1} style={styles.profileName}>
            {name}
          </Text>
        </View>
      </TabList>
      <View style={styles.content}>
        <TabSlot style={styles.slot} />
      </View>
    </Tabs>
  );
}

type SidebarItemProps = Omit<TabTriggerSlotProps, 'ref'> & { icon: IconName; iconActive?: IconName; label: string };

function SidebarItem({ icon, iconActive, isFocused, label, ...props }: SidebarItemProps) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ selected: isFocused }}
      {...props}
      style={({ hovered }: { hovered?: boolean }) => [styles.item, isFocused ? styles.itemActive : hovered ? styles.itemHover : null]}>
      <MaterialIcons color="#FFFFFF" name={isFocused && iconActive ? iconActive : icon} size={20} style={!isFocused && styles.dim} />
      <Text style={[styles.itemLabel, isFocused ? styles.itemLabelActive : styles.dim]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    flexDirection: 'column',
    gap: 2,
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 20,
    width: 232,
  },
  brand: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
    paddingHorizontal: 6,
  },
  brandIcon: {
    borderRadius: 11,
    height: 38,
    width: 38,
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  item: {
    alignItems: 'center',
    borderRadius: 12,
    cursor: 'pointer',
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  itemActive: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  itemHover: {
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  itemLabel: {
    color: '#FFFFFF',
    fontSize: 15,
  },
  itemLabelActive: {
    fontWeight: '700',
  },
  dim: {
    opacity: 0.8,
  },
  sectionLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 2,
    marginTop: 18,
    paddingHorizontal: 12,
    textTransform: 'uppercase',
  },
  spacer: {
    flex: 1,
  },
  profile: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 14,
    flexDirection: 'row',
    gap: 10,
    padding: 10,
  },
  avatar: {
    borderRadius: 18,
    height: 36,
    width: 36,
  },
  avatarFallback: {
    alignItems: 'center',
    backgroundColor: '#F5D0FE',
    justifyContent: 'center',
  },
  avatarLetter: {
    color: '#6D28D9',
    fontSize: 16,
    fontWeight: '800',
  },
  profileName: {
    color: '#FFFFFF',
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  // The tab page must not grow past the window, so its own list scrolls.
  slot: {
    flexShrink: 1,
    minHeight: 0,
  },
});
