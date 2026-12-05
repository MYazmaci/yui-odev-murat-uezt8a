export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: Pagination;
}

export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
  requestId: string;
  timestamp: string;
}

export interface HealthResponse {
  status: "ok";
  application: string;
  version: string;
  timestamp: string;
}

export type ServiceStatus = "up" | "down";

export interface ReadinessResponse {
  status: "ok" | "unavailable";

  services: {
    postgres: ServiceStatus;
    redis: ServiceStatus;
  };

  timestamp: string;
}
