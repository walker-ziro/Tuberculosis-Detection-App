import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

import { initDb } from "./src/data/db";
import { registerBackgroundSync } from "./src/data/backgroundSync";
import { requestAutoSync } from "./src/data/sync";
import { colors } from "./src/theme/colors";
import { RootStackParamList, TabsParamList } from "./src/navigation/types";
import NewScreeningScreen from "./src/screens/NewScreeningScreen";
import HistoryScreen from "./src/screens/HistoryScreen";
import ReportsScreen from "./src/screens/ReportsScreen";
import ScreeningResultScreen from "./src/screens/ScreeningResultScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import AboutScreen from "./src/screens/AboutScreen";
import WelcomeScreen from "./src/screens/WelcomeScreen";

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabsParamList>();

const tabIcons: Record<
  keyof TabsParamList,
  {
    active: React.ComponentProps<typeof Ionicons>["name"];
    inactive: React.ComponentProps<typeof Ionicons>["name"];
  }
> = {
  Screening: { active: "clipboard", inactive: "clipboard-outline" },
  History: { active: "time", inactive: "time-outline" },
  Reports: { active: "bar-chart", inactive: "bar-chart-outline" },
  Settings: { active: "settings", inactive: "settings-outline" },
  About: {
    active: "information-circle",
    inactive: "information-circle-outline",
  },
};

function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ color, focused, size }) => {
          const icon = tabIcons[route.name];
          return (
            <Ionicons
              name={focused ? icon.active : icon.inactive}
              color={color}
              size={size}
            />
          );
        },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 72,
          paddingTop: 8,
          paddingBottom: 12,
          shadowColor: colors.shadow,
          shadowOpacity: 0.08,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: -6 },
          elevation: 8,
        },
        tabBarLabelStyle: { fontWeight: "800", fontSize: 12 },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
      })}
    >
      <Tab.Screen
        name="Screening"
        component={NewScreeningScreen}
        options={{ title: "New Screening" }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{ title: "History" }}
      />
      <Tab.Screen
        name="Reports"
        component={ReportsScreen}
        options={{ title: "Reports" }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: "Settings" }}
      />
      <Tab.Screen
        name="About"
        component={AboutScreen}
        options={{ title: "About" }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    initDb()
      .then(async () => {
        try {
          await registerBackgroundSync();
        } catch {
          // Ignore background registration failures.
        }
        requestAutoSync();
        if (active) {
          setDbReady(true);
        }
      })
      .catch((error) => {
        if (active) {
          setDbError(String(error));
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && dbReady) {
        requestAutoSync();
      }
    });
    return () => subscription.remove();
  }, [dbReady]);

  const theme = useMemo(
    () => ({
      ...DefaultTheme,
      colors: {
        ...DefaultTheme.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.card,
        text: colors.text,
        border: colors.border,
        notification: colors.accent,
      },
    }),
    [],
  );

  if (dbError) {
    return (
      <SafeAreaProvider>
        <View style={styles.centered}>
          <StatusBar style="dark" />
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.errorText}>Database unavailable</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  if (!dbReady) {
    return (
      <SafeAreaProvider>
        <View style={styles.centered}>
          <StatusBar style="dark" />
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={theme}>
        <StatusBar style="dark" />
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Tabs" component={TabNavigator} />
          <Stack.Screen
            name="EditScreening"
            component={NewScreeningScreen}
            options={{
              headerShown: true,
              title: "Edit Screening",
              headerStyle: { backgroundColor: colors.card },
              headerTitleStyle: { color: colors.text, fontWeight: "900" },
              headerTintColor: colors.primary,
              headerShadowVisible: false,
            }}
          />
          <Stack.Screen
            name="ScreeningResult"
            component={ScreeningResultScreen}
            options={{
              headerShown: true,
              title: "Screening Result",
              headerStyle: { backgroundColor: colors.card },
              headerTitleStyle: { color: colors.text, fontWeight: "900" },
              headerTintColor: colors.primary,
              headerShadowVisible: false,
            }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  errorText: {
    color: colors.muted,
    marginTop: 12,
  },
});
