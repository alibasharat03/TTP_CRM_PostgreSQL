import axios from "axios";

export const TOKEN_KEY = "ttp_crm_token";

const api = axios.create({
  timeout: 15000,
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res.data,
  (error) => {
    const status = error.response?.status;
    const message =
      error.response?.data?.message ||
      (error.code === "ECONNABORTED"
        ? "The request took too long. Please try again."
        : error.code === "ERR_NETWORK"
        ? "Cannot reach the backend. Check that it is running."
        : error.message) || "Something went wrong";

    const path = window.location.pathname;
    if (status === 401 && !path.startsWith("/login") && !path.startsWith("/register")) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = "/login";
    }

    return Promise.reject({ status, message });
  }
);

export default api;