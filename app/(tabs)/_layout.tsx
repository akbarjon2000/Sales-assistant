import { Tabs } from "expo-router";
import { Home, Package, ShoppingCart, Receipt, LogOut } from "lucide-react-native";
import React from "react";
import { TouchableOpacity, Text, View, StyleSheet, Alert } from "react-native";
import { useAuth } from "@/contexts/AuthContext";

export default function TabLayout() {
  const { logout, role } = useAuth();

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: logout,
        },
      ]
    );
  };

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#0EA5E9",
        headerShown: true,
        headerStyle: {
          backgroundColor: '#FFFFFF',
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: '#E5E7EB',
        },
        headerTitleStyle: {
          fontSize: 18,
          fontWeight: '700' as const,
          color: '#111827',
        },
        headerRight: () => (
          <View style={styles.headerRight}>
            <View style={[styles.roleBadge, role === 'admin' ? styles.adminBadge : styles.viewerBadge]}>
              <Text style={styles.roleText}>{role?.toUpperCase()}</Text>
            </View>
            <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
              <LogOut color="#EF4444" size={20} />
            </TouchableOpacity>
          </View>
        ),
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopWidth: 1,
          borderTopColor: "#E5E7EB",
          height: 60,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "600" as const,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => <Home color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: "Products",
          tabBarIcon: ({ color }) => <Package color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="sales"
        options={{
          title: "Sales",
          tabBarIcon: ({ color }) => <ShoppingCart color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="expenses"
        options={{
          title: "Expenses",
          tabBarIcon: ({ color }) => <Receipt color={color} size={24} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 16,
  },
  roleBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  adminBadge: {
    backgroundColor: '#DBEAFE',
  },
  viewerBadge: {
    backgroundColor: '#FEF3C7',
  },
  roleText: {
    fontSize: 11,
    fontWeight: '700' as const,
    color: '#111827',
  },
  logoutButton: {
    padding: 8,
  },
});
