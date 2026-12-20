import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Theme } from './Theme';

interface PermissionCardProps {
  title: string;
  description: string;
  badgeText: string;
  granted: boolean;
  optional?: boolean;
  onAction: () => void;
}

export const PermissionCard: React.FC<PermissionCardProps> = ({
  title,
  description,
  badgeText,
  granted,
  optional,
  onAction,
}) => (
  <View style={[styles.card, granted && styles.cardGranted]}>
    <View style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      <View
        style={[
          styles.badge,
          granted
            ? styles.badgeOk
            : optional
            ? styles.badgeOptional
            : styles.badgePending,
        ]}
      >
        <Text style={styles.badgeText}>{granted ? 'GRANTED' : badgeText}</Text>
      </View>
    </View>
    <Text style={styles.description}>{description}</Text>
    {!granted ? (
      <Pressable onPress={onAction} style={styles.button}>
        <Text style={styles.buttonText}>{optional ? 'Configure (Optional)' : 'Enable Permission'}</Text>
      </Pressable>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    padding: Theme.spacing.lg,
    marginBottom: Theme.spacing.md,
  },
  cardGranted: {
    borderColor: '#14532D',
    backgroundColor: '#0B1B15',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  title: { color: Theme.colors.text, fontSize: 15, fontWeight: '700', flex: 1 },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Theme.radius.pill,
  },
  badgeOk: { backgroundColor: '#166534' },
  badgeOptional: { backgroundColor: '#334155' },
  badgePending: { backgroundColor: '#92400E' },
  badgeText: { color: '#F8FAFC', fontSize: 10, fontWeight: '700' },
  description: { color: Theme.colors.textMuted, fontSize: 12, lineHeight: 17 },
  button: {
    marginTop: Theme.spacing.md,
    backgroundColor: Theme.colors.primaryDeep,
    paddingVertical: 9,
    borderRadius: Theme.radius.sm,
    alignItems: 'center',
  },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
