import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme";

export default function ScreenHeader({
  title,
  showBack = false,
  onBack,
  rightAction,
  rightIcon,
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[s.container, { paddingTop: insets.top + 8 }]}>
      <View style={s.row}>
        {showBack ? (
          <TouchableOpacity style={s.iconBtn} onPress={onBack} hitSlop={12}>
            <Ionicons name="chevron-back" size={28} color={colors.text} />
          </TouchableOpacity>
        ) : (
          <View style={s.iconBtn} />
        )}

        <Text style={s.title} numberOfLines={1}>
          {title}
        </Text>

        {rightAction ? (
          <TouchableOpacity
            style={s.iconBtn}
            onPress={rightAction}
            hitSlop={12}
          >
            <Ionicons
              name={rightIcon || "ellipsis-horizontal"}
              size={22}
              color={colors.textDim}
            />
          </TouchableOpacity>
        ) : (
          <View style={s.iconBtn} />
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.04)",
    paddingBottom: 10,
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconBtn: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
    letterSpacing: 0.3,
  },
});
