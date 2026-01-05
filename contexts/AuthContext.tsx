import createContextHook from '@nkzw/create-context-hook';
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type UserRole = 'admin' | 'viewer' | null;

const ADMIN_PASSWORD = 'simple200#';
const VIEWER_PASSWORD = 'hamkor';
const AUTH_STORAGE_KEY = '@auth_role';

export const [AuthProvider, useAuth] = createContextHook(() => {
  const [role, setRole] = useState<UserRole>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadAuthState();
  }, []);

  const loadAuthState = async () => {
    try {
      const storedRole = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
      if (storedRole === 'admin' || storedRole === 'viewer') {
        setRole(storedRole);
      }
    } catch (error) {
      console.error('Failed to load auth state:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (password: string): Promise<boolean> => {
    let userRole: UserRole = null;

    if (password === ADMIN_PASSWORD) {
      userRole = 'admin';
    } else if (password === VIEWER_PASSWORD) {
      userRole = 'viewer';
    }

    if (userRole) {
      try {
        await AsyncStorage.setItem(AUTH_STORAGE_KEY, userRole);
        setRole(userRole);
        return true;
      } catch (error) {
        console.error('Failed to save auth state:', error);
        return false;
      }
    }

    return false;
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
      setRole(null);
    } catch (error) {
      console.error('Failed to logout:', error);
    }
  };

  return {
    isAuthenticated: role !== null,
    role,
    isLoading,
    login,
    logout,
  };
});
