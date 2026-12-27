import React, { createContext, useContext, useEffect, useState } from "react";
import Cookies from "js-cookie";
import authApi from "../api/api";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(Cookies.get("token") || null);
  const [loading, setLoading] = useState(true);
  const [isLogin, setIsLogin] = useState(false);

  useEffect(() => {
    const t = Cookies.get("token");
    setToken(t || null);
    setIsLogin(Boolean(t));

    async function fetchMe() {
      if (!t) {
        setLoading(false);
        return;
      }
      try {
        const res = await authApi.get("/user/me");
        setUser(res?.data.data || null);
      } catch (err) {
        setUser(null);
        setToken(null);
        Cookies.remove("token");
      } finally {
        setLoading(false);
      }
    }
    fetchMe();
  }, []);

  async function login({ email, password }) {
    const res = await authApi.login({ email, password });
    const t = res?.token;
    setToken(t || null);
    setIsLogin(Boolean(t));
    if (t) {
      if (res?.user) setUser(res.user);
      try {
        const meRes = await authApi.get("/user/me");
        setUser(meRes?.data?.data || res?.user || null);
      } catch (err) {
        if (res?.user) setUser(res.user);
      }
    }
    return res;
  }

  async function register(payload) {
    const res = await authApi.register(payload);
    const t = res?.token;
    setToken(t || null);
    setIsLogin(Boolean(t));
    if (t) {
      try {
        const meRes = await authApi.get("/user/me");
        setUser(meRes?.data?.data || null);
      } catch (err) {
        setUser(null);
      }
    }
    return res;
  }

  async function updateUser(payload) {
    const res = await authApi.put("/user/me", payload);
    const updated = res?.data?.data?.user ?? res?.data?.user ?? null;
    if (updated) setUser(updated);
    return res;
  }

  async function logout() {
    setToken(null);
    setUser(null);
    await authApi.logout();
    setIsLogin(false);
  }

  return (
    <AuthContext.Provider
      value={{ user, token, loading, isLogin, login, register, logout, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
