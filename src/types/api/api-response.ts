export interface ApiValidationErrorDetail {
    readonly field?: string;
    readonly message: string;
}

/** API failure with its HTTP status and original validation details */
export interface ApiError {
    readonly status?: number;
    readonly code: string;
    readonly message: string;
    readonly details?: ApiValidationErrorDetail | readonly ApiValidationErrorDetail[];
}

/** Result of an API operation, preserving either its data or its error */
export type ApiResponse<T> =
    { readonly success: true; readonly data: T } | { readonly success: false; readonly error: ApiError };
