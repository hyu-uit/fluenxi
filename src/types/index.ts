export type ApiResponse<T> = {
  data: T;
  message: string;
  status: number;
};

export type ApiListResponse<T> = {
  data: T[];
  message: string;
  status: number;
  total: number;
  page: number;
  limit: number;
};

export type ApiError = {
  success: boolean;
  message: string;
  error: string;
  timestamp: string;
  path: string;
  statusCode: number;
  translation: string;
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: string;
};
