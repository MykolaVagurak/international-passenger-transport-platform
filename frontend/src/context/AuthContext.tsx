import React, { createContext, useContext, useEffect, useState } from 'react';
import { setApiUserId } from '../api/client';
import { api } from '../api/endpoints';
import { User, UserRole } from '../types';

interface AuthContextValue {
  users: User[];
  currentUser: User | null;
  loading: boolean;
  switchUser: (userId: string) => void;
  switchRole: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_KEY = 'euroline_active_user_id';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const savedId = localStorage.getItem(STORAGE_KEY) || 'user-passenger-1';
    setApiUserId(savedId);

    api
      .getUsers()
      .then(({ users: loadedUsers }) => {
        if (!mounted) return;
        setUsers(loadedUsers);
        const found =
          loadedUsers.find((u) => u.id === savedId) ?? loadedUsers[0] ?? null;
        if (found) {
          setApiUserId(found.id);
          localStorage.setItem(STORAGE_KEY, found.id);
          setCurrentUser(found);
        }
      })
      .catch((err) => {
        console.error('Failed to load demo users:', err);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const switchUser = (userId: string) => {
    const found = users.find((u) => u.id === userId);
    if (!found) return;
    setApiUserId(found.id);
    localStorage.setItem(STORAGE_KEY, found.id);
    setCurrentUser(found);
  };

  const switchRole = (role: UserRole) => {
    const found = users.find((u) => u.role === role);
    if (found) {
      switchUser(found.id);
    }
  };

  return (
    <AuthContext.Provider
      value={{ users, currentUser, loading, switchUser, switchRole }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
