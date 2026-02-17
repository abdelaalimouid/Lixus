import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, verdictColor } from "../theme";
import { useAuth } from "../AuthContext";
import { useVibe } from "../SkinVibeContext";
import GlassCard from "../components/GlassCard";

function timeAgo(ts) {
  const diff = (Date.now() - new Date(ts).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function VaultScreen({ navigation }) {
  const { user } = useAuth();
  const { vibeColor } = useVibe();
  const insets = useSafeAreaInsets();

  const [vault, setVault] = useState([]);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState(new Set());

  const storageKey = `vault_${user?.id || "default"}`;

  const loadVault = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(storageKey);
      if (stored) setVault(JSON.parse(stored).slice().reverse());
    } catch {}
  }, [storageKey]);

  useEffect(() => {
    loadVault();
  }, [loadVault]);

  useEffect(() => {
    const unsub = navigation.addListener("focus", loadVault);
    return unsub;
  }, [navigation, loadVault]);

  function toggleEdit() {
    setEditing((e) => !e);
    setSelected(new Set());
  }

  function toggleItem(index) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === vault.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(vault.map((_, i) => i)));
    }
  }

  async function deleteSelected() {
    if (selected.size === 0) return;
    Alert.alert(
      "Delete Items",
      `Remove ${selected.size} item${selected.size > 1 ? "s" : ""} from your Vault?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            // vault is reversed — map back to original indices
            const originalLength = vault.length;
            const indicesToRemove = new Set(
              [...selected].map((i) => originalLength - 1 - i),
            );
            try {
              const stored = await AsyncStorage.getItem(storageKey);
              const original = stored ? JSON.parse(stored) : [];
              const updated = original.filter(
                (_, i) => !indicesToRemove.has(i),
              );
              await AsyncStorage.setItem(storageKey, JSON.stringify(updated));
              setVault(updated.slice().reverse());
            } catch {}
            setSelected(new Set());
            setEditing(false);
          },
        },
      ],
    );
  }

  const allSelected = vault.length > 0 && selected.size === vault.length;

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={s.title}>Vault Log</Text>
        <TouchableOpacity onPress={toggleEdit} style={s.editBtn}>
          <Text style={[s.editBtnText, { color: editing ? vibeColor : colors.textDim }]}>
            {editing ? "Done" : "Edit"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Select All bar */}
      {editing && vault.length > 0 && (
        <TouchableOpacity onPress={toggleAll} activeOpacity={0.7}>
          <View style={s.selectAllBar}>
            <View style={[s.checkbox, allSelected && { borderColor: vibeColor, backgroundColor: vibeColor + "30" }]}>
              {allSelected && <Ionicons name="checkmark" size={13} color={vibeColor} />}
            </View>
            <Text style={s.selectAllText}>
              {allSelected ? "Deselect All" : "Select All"}
            </Text>
            {selected.size > 0 && (
              <Text style={s.selectedCount}>{selected.size} selected</Text>
            )}
          </View>
        </TouchableOpacity>
      )}

      {vault.length === 0 ? (
        <View style={s.emptyWrap}>
          <Ionicons name="archive-outline" size={44} color={colors.textDim} />
          <Text style={s.emptyText}>No scans in your vault yet.</Text>
        </View>
      ) : (
        <FlatList
          data={vault}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={s.list}
          renderItem={({ item, index }) => {
            const isSelected = selected.has(index);
            return (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  if (editing) {
                    toggleItem(index);
                  } else if (item.report) {
                    navigation.navigate("Result", {
                      report: item.report,
                      readOnly: true,
                    });
                  }
                }}
                onLongPress={() => {
                  if (!editing) {
                    setEditing(true);
                    setSelected(new Set([index]));
                  }
                }}
              >
                <GlassCard
                  style={[
                    s.card,
                    isSelected && {
                      borderColor: vibeColor + "70",
                      backgroundColor: vibeColor + "0A",
                    },
                  ]}
                >
                  <View style={s.row}>
                    {editing && (
                      <View
                        style={[
                          s.checkbox,
                          isSelected && {
                            borderColor: vibeColor,
                            backgroundColor: vibeColor + "30",
                          },
                        ]}
                      >
                        {isSelected && (
                          <Ionicons name="checkmark" size={13} color={vibeColor} />
                        )}
                      </View>
                    )}
                    <View
                      style={[
                        s.dot,
                        { backgroundColor: verdictColor(item.verdict) },
                      ]}
                    />
                    <View style={s.info}>
                      <Text style={s.productName} numberOfLines={1}>
                        {item.productName || item.url || "Unknown Product"}
                      </Text>
                      <View style={s.metaRow}>
                        <Text style={s.time}>{timeAgo(item.timestamp)}</Text>
                        {item.conflicts > 0 && (
                          <View style={s.conflictBadge}>
                            <Ionicons
                              name="warning-outline"
                              size={10}
                              color={colors.caution}
                            />
                            <Text style={s.conflictText}>
                              {item.conflicts} conflict{item.conflicts > 1 ? "s" : ""}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <View style={s.scoreCol}>
                      <Text
                        style={[s.score, { color: verdictColor(item.verdict) }]}
                      >
                        {item.score}
                      </Text>
                      <Text style={s.scoreLabel}>/100</Text>
                      {!editing && item.report && (
                        <Ionicons
                          name="chevron-forward"
                          size={13}
                          color={colors.textDim}
                          style={{ marginTop: 2 }}
                        />
                      )}
                    </View>
                  </View>
                </GlassCard>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Delete button */}
      {editing && selected.size > 0 && (
        <View style={[s.deleteBarWrap, { paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity
            style={s.deleteBar}
            onPress={deleteSelected}
            activeOpacity={0.8}
          >
            <Ionicons name="trash-outline" size={18} color="#fff" />
            <Text style={s.deleteBarText}>
              Delete {selected.size} Item{selected.size > 1 ? "s" : ""}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border + "60",
  },
  backBtn: { padding: 4, marginRight: 4 },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: 0.5,
  },
  editBtn: { padding: 8 },
  editBtnText: { fontSize: 15, fontWeight: "600" },
  selectAllBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border + "40",
    backgroundColor: colors.surface + "80",
  },
  selectAllText: { fontSize: 14, color: colors.text, fontWeight: "600", flex: 1 },
  selectedCount: { fontSize: 12, color: colors.textDim, fontWeight: "600" },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.textDim,
    alignItems: "center",
    justifyContent: "center",
  },
  list: { padding: spacing.md, paddingBottom: 120, gap: 8 },
  card: { marginBottom: 0 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  dot: { width: 9, height: 9, borderRadius: 5, flexShrink: 0 },
  info: { flex: 1 },
  productName: { fontSize: 14, fontWeight: "600", color: colors.text },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 3 },
  time: { fontSize: 11, color: colors.textDim },
  conflictBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.cautionBg,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  conflictText: { fontSize: 10, color: colors.caution, fontWeight: "600" },
  scoreCol: { alignItems: "flex-end" },
  score: { fontSize: 18, fontWeight: "800", fontFamily: "monospace" },
  scoreLabel: { fontSize: 10, color: colors.textDim, marginTop: -2 },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyText: { fontSize: 14, color: colors.textDim },
  deleteBarWrap: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.md,
    paddingTop: 12,
    backgroundColor: colors.bg + "F0",
    borderTopWidth: 1,
    borderTopColor: colors.border + "60",
  },
  deleteBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.danger,
    borderRadius: 14,
    paddingVertical: 14,
  },
  deleteBarText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});
