import React, { useState, useCallback } from "react";
import { Text, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { AuthProvider, useAuth } from "./src/AuthContext";
import { SkinVibeProvider, useVibe } from "./src/SkinVibeContext";

import AnimatedSplash from "./src/components/AnimatedSplash";
import LoginScreen from "./src/screens/LoginScreen";
import OnboardingScreen from "./src/screens/OnboardingScreen";
import HomeScreen from "./src/screens/HomeScreen";
import ScanScreen from "./src/screens/ScanScreen";
import ResultScreen from "./src/screens/ResultScreen";
import CompareScreen from "./src/screens/CompareScreen";
import TrackerScreen from "./src/screens/TrackerScreen";
import LiveSentryScreen from "./src/screens/LiveSentryScreen";
import BiologicalIdScreen from "./src/screens/BiologicalIdScreen";
import ShelfScreen from "./src/screens/ShelfScreen";
import VaultScreen from "./src/screens/VaultScreen";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const C = {
  bg: "#0a0a0f",
  surface: "#12121a",
  text: "#e8e8f0",
  dim: "#8888a0",
  border: "#2a2a3a",
};

function HomeTabs() {
  const { vibeColor } = useVibe();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: "rgba(18, 18, 26, 0.92)",
          borderTopColor: "rgba(255, 255, 255, 0.06)",
          borderTopWidth: 1,
          height: 56 + insets.bottom,
          paddingBottom: insets.bottom + 4,
          paddingTop: 8,
        },
        tabBarActiveTintColor: vibeColor,
        tabBarInactiveTintColor: C.dim,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          tabBarLabel: "Home",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              size={22}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="ScanTab"
        component={ScanScreen}
        options={{
          tabBarLabel: "Scan",
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? "atom" : "atom"}
              size={22}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="TrackerTab"
        component={TrackerScreen}
        options={{
          tabBarLabel: "Tracker",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "bar-chart" : "bar-chart-outline"}
              size={22}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="ShelfTab"
        component={ShelfScreen}
        options={{
          tabBarLabel: "Shelf",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "bookmarks" : "bookmarks-outline"}
              size={22}
              color={color}
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(e) {
    return { error: e };
  }
  render() {
    if (this.state.error) {
      return (
        <View
          style={{
            flex: 1,
            backgroundColor: "#0a0a0f",
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
          }}
        >
          <Text
            style={{
              color: "#e17055",
              fontSize: 18,
              fontWeight: "700",
              marginBottom: 12,
            }}
          >
            Something went wrong
          </Text>
          <Text style={{ color: "#8888a0", fontSize: 13, textAlign: "center" }}>
            {String(this.state.error)}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

function AppNavigator() {
  const { user, profile, ready } = useAuth();

  if (!ready) return <View style={{ flex: 1, backgroundColor: "#0a0a0f" }} />;

  return (
    <NavigationContainer>
      <StatusBar style="light" />
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: C.bg },
          animation: "slide_from_right",
        }}
      >
        {!user ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : !profile ? (
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        ) : (
          <>
            <Stack.Screen name="Main" component={HomeTabs} />
            <Stack.Screen
              name="Result"
              component={ResultScreen}
              options={{ presentation: "modal" }}
            />
            <Stack.Screen name="Compare" component={CompareScreen} />
            <Stack.Screen
              name="LiveSentry"
              component={LiveSentryScreen}
              options={{ presentation: "fullScreenModal", animation: "fade" }}
            />
            <Stack.Screen
              name="BiologicalId"
              component={BiologicalIdScreen}
              options={{ animation: "slide_from_bottom" }}
            />
            <Stack.Screen name="Vault" component={VaultScreen} />
            <Stack.Screen
              name="RescanFace"
              component={OnboardingScreen}
              options={{ presentation: "modal", animation: "slide_from_bottom" }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  // Called once the root View layout is committed — hide the native splash
  // at this exact moment so our AnimatedSplash takes over with zero gap.
  const onRootLayout = useCallback(async () => {
    await SplashScreen.hideAsync();
  }, []);

  return (
    <SafeAreaProvider onLayout={onRootLayout}>
      <ErrorBoundary>
        <AuthProvider>
          <SkinVibeProvider>
            <AppNavigator />
            {showSplash && (
              <AnimatedSplash onDone={() => setShowSplash(false)} />
            )}
          </SkinVibeProvider>
        </AuthProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
