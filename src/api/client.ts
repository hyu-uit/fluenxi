import axios, { AxiosError } from "axios";
import type {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";
import { toast } from "react-toastify";

import type { ApiError, ApiResponse } from "@/types";

import { useAuthStore } from "@/store/authStore";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: Error | null, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Request interceptor to add auth token
const addAuthToken = async (
  config: InternalAxiosRequestConfig,
): Promise<InternalAxiosRequestConfig> => {
  try {
    const authState = useAuthStore.getState();

    if (authState.token && config.headers) {
      config.headers.Authorization = `Bearer ${authState.token}`;
    }
  } catch (error) {
    console.warn("Failed to get auth token:", error);
  }

  return config;
};

// Build API error object
const buildApiError = (error: AxiosError): ApiError => {
  const errorData = error.response?.data as ApiError;

  if (errorData && typeof errorData === "object" && "success" in errorData) {
    return {
      success: errorData.success || false,
      message: errorData.message || "An error occurred",
      error: errorData.error || error.message,
      timestamp: errorData.timestamp || new Date().toISOString(),
      path: errorData.path || error.config?.url || "",
      statusCode: errorData.statusCode || error.response?.status || 500,
      translation: errorData.translation || "An error occurred",
    };
  }

  return {
    success: false,
    message: (error.response as any)?.data?.message || "An error occurred",
    error: error.message || "Unknown error",
    timestamp: new Date().toISOString(),
    path: error.config?.url || "",
    statusCode: error.response?.status || 500,
    translation: (errorData as any)?.translation || "An error occurred",
  };
};

// Refresh token API call (using raw axios to avoid interceptor loop)
// const refreshAccessToken = async (): Promise<RefreshTokenResponse | null> => {
//   try {
//     const response = await axios.post<ApiResponse<RefreshTokenResponse>>(
//       `${BASE_URL}/auth/refresh`,
//       {},
//       {
//         headers: {
//           "Content-Type": "application/json",
//           Accept: "application/json",
//         },
//         withCredentials: true,
//       },
//     );
//     const tokenData = response.data.data;
//     if (tokenData?.access_token?.token) {
//       useAuthStore.getState();
//       // .setTokens(tokenData.access_token.token, tokenData.refresh_token.token);
//       return tokenData;
//     }
//     return null;
//   } catch {
//     return null;
//   }
// };

// Create axios instance
const createApiClient = (): AxiosInstance => {
  const client = axios.create({
    baseURL: BASE_URL,
    timeout: 10000,
    withCredentials: true,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });

  // Request interceptor
  client.interceptors.request.use(addAuthToken, (error) =>
    Promise.reject(error),
  );

  // Response interceptor with refresh token logic
  client.interceptors.response.use(
    (response: AxiosResponse) => {
      const responseData = response.data;

      if (responseData && typeof responseData === "object") {
        if ("success" in responseData && "data" in responseData) {
          return response;
        }

        return {
          ...response,
          data: {
            success: true,
            message: responseData.message || "Success",
            data: responseData.data || responseData,
            timestamp: responseData.timestamp || new Date().toISOString(),
            path: response.config.url || "",
            statusCode: response.status,
          },
        };
      }

      return response;
    },
    async (error: AxiosError) => {
      const originalRequest = error.config as InternalAxiosRequestConfig & {
        _retry?: boolean;
      };

      // Handle 401 errors with refresh token
      if (
        error.response?.status === 401 &&
        originalRequest &&
        !originalRequest._retry
      ) {
        // Skip refresh for auth endpoints where 401 is expected
        if (
          originalRequest.url?.includes("/auth/refresh") ||
          originalRequest.url?.includes("/auth/login")
        ) {
          const apiError = buildApiError(error);
          apiError.error = "Authentication failed";
          toast.error(apiError.translation || apiError.message);
          return Promise.reject(apiError);
        }

        if (isRefreshing) {
          // Queue request while refresh is in progress
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          })
            .then((token) => {
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${token}`;
              }
              return client(originalRequest);
            })
            .catch((err) => Promise.reject(err));
        }

        originalRequest._retry = true;
        isRefreshing = true;

        // const tokenData = await refreshAccessToken();

        // if (tokenData?.access_token?.token) {
        //   const newToken = tokenData.access_token.token;
        //   // Update original request with new token
        //   if (originalRequest.headers) {
        //     originalRequest.headers.Authorization = `Bearer ${newToken}`;
        //   }
        //   // Process queued requests
        //   processQueue(null, newToken);
        //   isRefreshing = false;
        //   // Retry original request
        //   return client(originalRequest);
        // } else {
        //   // Refresh failed - logout user
        //   processQueue(error, null);
        //   isRefreshing = false;
        //   useAuthStore.getState().logout();
        //   const apiError = buildApiError(error);
        //   apiError.error = "Session expired. Please login again.";
        //   return Promise.reject(apiError);
        // }
      }

      // Handle other error cases
      const apiError = buildApiError(error);

      if (error.response?.status === 403) {
        apiError.message =
          "Access denied. You do not have permission to perform this action.";
        apiError.error = "Forbidden";
      } else if (error.response?.status === 404) {
        apiError.message = "Resource not found.";
        apiError.error = "Not found";
      } else if (error.response?.status && error.response.status >= 500) {
        apiError.message = "Server error. Please try again later.";
        apiError.error = "Internal server error";
      }

      toast.error(apiError.translation || apiError.message);

      return Promise.reject(apiError);
    },
  );

  return client;
};

// API Client class
export class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = createApiClient();
  }

  // Generic request methods
  async get<T = any>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<ApiResponse<T>> {
    const response = await this.client.get(url, config);
    return response.data;
  }

  async post<T = any>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig,
  ): Promise<ApiResponse<T>> {
    const response = await this.client.post(url, data, config);
    return response.data;
  }

  async put<T = any>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig,
  ): Promise<ApiResponse<T>> {
    const response = await this.client.put(url, data, config);
    return response.data;
  }

  async patch<T = any>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig,
  ): Promise<ApiResponse<T>> {
    const response = await this.client.patch(url, data, config);
    return response.data;
  }

  async delete<T = any>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<ApiResponse<T>> {
    const response = await this.client.delete(url, config);
    return response.data;
  }

  // Upload file method
  async uploadFile<T = any>(
    url: string,
    file: FormData,
    config?: AxiosRequestConfig,
  ): Promise<ApiResponse<T>> {
    const response = await this.client.post(url, file, {
      ...config,
      headers: {
        ...config?.headers,
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  }

  // Update base URL (useful for environment switching)
  updateBaseURL(newBaseURL: string): void {
    this.client.defaults.baseURL = newBaseURL;
  }

  // Get the underlying axios instance for advanced usage
  getAxiosInstance(): AxiosInstance {
    return this.client;
  }
}

// Create singleton instance
export const apiClient = new ApiClient();

export default apiClient;
