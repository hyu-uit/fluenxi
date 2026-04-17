import apiClient from "../client";
import type { LoginRequest } from "./auth.request";

export const authApi = {
  login: async (data: LoginRequest) => {
    const response = await apiClient.post("/auth/login", data);
    return response.data;
  },
};
